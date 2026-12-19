<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\MedicineDetail;
use App\Models\Order;
use App\Models\PetType;
use App\Models\Product;
use App\Models\PromoCode;
use App\Models\Store;
use App\Models\StoreOrder;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class CheckoutAndOrdersTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_can_checkout_multi_store_cart_with_promo_and_complete_delivery_lifecycle(): void
    {
        Notification::fake();

        $customer = User::factory()->create();
        $sellerA = User::factory()->seller()->create();
        $sellerB = User::factory()->seller()->create();
        $storeA = Store::factory()->create(['user_id' => $sellerA->id, 'name' => 'Toko A']);
        $storeB = Store::factory()->create(['user_id' => $sellerB->id, 'name' => 'Toko B']);
        $category = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);

        $productA = Product::factory()->create([
            'store_id' => $storeA->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
            'price' => 200000,
            'stock' => 10,
        ]);
        $productB = Product::factory()->create([
            'store_id' => $storeB->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
            'price' => 100000,
            'stock' => 5,
        ]);

        PromoCode::factory()->create([
            'code' => 'ANIMORA10',
            'discount_type' => 'percentage',
            'discount_value' => 10,
            'max_discount' => 50000,
            'min_subtotal' => 100000,
        ]);

        $this->actingAs($customer, 'api')->postJson('/api/cart/items', [
            'product_id' => $productA->id,
            'qty' => 2,
        ])->assertCreated();

        $this->actingAs($customer, 'api')->postJson('/api/cart/items', [
            'product_id' => $productB->id,
            'qty' => 1,
        ])->assertCreated();

        // Subtotal: 2*200000 + 1*100000 = 500000; 10% capped at 50000; ekspres shipping storeB = 18000 => 468000
        $checkoutResponse = $this->actingAs($customer, 'api')->postJson('/api/checkout', [
            'payment_method' => 'va',
            'promo_code' => 'ANIMORA10',
            'shipping_methods' => [
                (string) $storeA->id => 'reguler',
                (string) $storeB->id => 'ekspres',
            ],
            'shipping_address' => [
                'recipient_name' => 'Rina Kusuma',
                'phone' => '081234567890',
                'address_line_1' => 'Jl. Diponegoro No. 48',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40115',
            ],
        ]);

        $checkoutResponse->assertCreated()
            ->assertJsonPath('data.subtotal', 500000)
            ->assertJsonPath('data.shippingTotal', 18000)
            ->assertJsonPath('data.discountTotal', 50000)
            ->assertJsonPath('data.grandTotal', 468000)
            ->assertJsonPath('data.paymentStatus', PaymentStatus::Unpaid->value)
            ->assertJsonCount(2, 'data.storeOrders');

        $this->assertSame(8, $productA->fresh()->stock);
        $this->assertSame(4, $productB->fresh()->stock);
        $this->assertSame(0, Cart::query()->where('user_id', $customer->id)->first()->items()->count());

        $orderNumber = (string) $checkoutResponse->json('data.orderNumber');
        $order = Order::query()->with('storeOrders')->where('order_number', $orderNumber)->firstOrFail();

        $this->actingAs($customer, 'api')
            ->postJson("/api/orders/{$orderNumber}/pay")
            ->assertOk()
            ->assertJsonPath('data.paymentStatus', PaymentStatus::Paid->value);

        /** @var StoreOrder $subOrderA */
        $subOrderA = $order->storeOrders()->where('store_id', $storeA->id)->firstOrFail();
        $this->assertSame(OrderStatus::Processing, $subOrderA->fresh()->status);

        $this->actingAs($sellerA, 'api')
            ->postJson("/api/seller/orders/{$subOrderA->id}/ship", [
                'courier_name' => 'JNE Reguler',
                'tracking_number' => 'JNE-11223344',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', OrderStatus::Shipped->value)
            ->assertJsonPath('data.trackingNumber', 'JNE-11223344');

        $this->actingAs($customer, 'api')
            ->postJson("/api/store-orders/{$subOrderA->id}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', OrderStatus::Completed->value);
    }

    public function test_checkout_rejects_insufficient_stock_without_modifying_inventory(): void
    {
        $customer = User::factory()->create();
        $store = Store::factory()->create();
        $product = Product::factory()->create([
            'store_id' => $store->id,
            'price' => 150000,
            'stock' => 2,
        ]);

        $response = $this->actingAs($customer, 'api')->postJson('/api/checkout', [
            'payment_method' => 'qris',
            'items' => [
                ['product_id' => $product->id, 'qty' => 5],
            ],
            'shipping_address' => [
                'recipient_name' => 'Buyer',
                'phone' => '0812345',
                'address_line_1' => 'Jl. Merdeka 1',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40111',
            ],
        ]);

        $response->assertUnprocessable();
        $this->assertSame(2, $product->fresh()->stock);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_enforces_cross_tenant_isolation_on_cart_items_and_orders(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $product = Product::factory()->create(['stock' => 10]);

        $cart = Cart::query()->create(['user_id' => $owner->id]);
        $cartItem = CartItem::query()->create([
            'cart_id' => $cart->id,
            'product_id' => $product->id,
            'qty' => 1,
        ]);

        $this->actingAs($intruder, 'api')
            ->patchJson("/api/cart/items/{$cartItem->id}", ['qty' => 3])
            ->assertNotFound();

        $order = Order::query()->create([
            'order_number' => 'ORD-ANM-ISOLATE',
            'user_id' => $owner->id,
            'subtotal' => 125000,
            'shipping_total' => 0,
            'discount_total' => 0,
            'grand_total' => 125000,
            'payment_method' => 'va',
            'payment_status' => 'unpaid',
            'shipping_recipient_name' => 'Owner',
            'shipping_phone' => '08123',
            'shipping_address_line_1' => 'Jl. Mawar',
            'shipping_city' => 'Bandung',
            'shipping_province' => 'Jawa Barat',
            'shipping_postal_code' => '40111',
        ]);

        $this->actingAs($intruder, 'api')
            ->getJson("/api/orders/{$order->order_number}")
            ->assertForbidden();
    }

    public function test_platform_notifications_record_login_order_created_and_order_received_events(): void
    {
        $buyer = User::factory()->create([
            'email' => 'notif-buyer@animora.id',
            'password' => 'password',
        ]);
        $seller = User::factory()->seller()->create();
        $store = Store::factory()->create(['user_id' => $seller->id]);
        $product = Product::factory()->create([
            'store_id' => $store->id,
            'stock' => 10,
            'is_active' => true,
            'is_medicine' => false,
        ]);

        // 1. Login triggers notification
        $loginRes = $this->postJson('/api/login', [
            'role' => 'user',
            'email' => 'notif-buyer@animora.id',
            'password' => 'password',
        ])->assertOk();

        $token = $loginRes->json('token');

        // 2. Checkout creates order + seller & buyer notifications
        $checkoutRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/checkout', [
                'payment_method' => 'va',
                'items' => [['product_id' => $product->id, 'qty' => 1]],
                'shipping_address' => [
                    'recipient_name' => 'Pembeli Notif',
                    'phone' => '0812345',
                    'address_line_1' => 'Jl. Sudirman 10',
                    'city' => 'Bandung',
                    'province' => 'Jawa Barat',
                    'postal_code' => '40111',
                ],
            ])->assertCreated();

        $orderNumber = $checkoutRes->json('data.orderNumber');
        $storeOrderId = $checkoutRes->json('data.storeOrders.0.id');

        // 3. Pay, ship, and complete order
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/orders/{$orderNumber}/pay")
            ->assertOk();

        $this->actingAs($seller, 'api')
            ->postJson("/api/seller/orders/{$storeOrderId}/ship", [
                'courier_name' => 'JNE',
                'tracking_number' => 'JNE-123456',
            ])->assertOk();

        $this->actingAs($buyer, 'api')
            ->postJson("/api/store-orders/{$storeOrderId}/complete")
            ->assertOk();

        $buyerNotifs = $this->actingAs($buyer, 'api')
            ->getJson('/api/notifications')
            ->assertOk();

        $titles = collect($buyerNotifs->json('data'))->pluck('data.title')->all();
        $this->assertContains('Berhasil Masuk Akun', $titles);
        $this->assertContains('Pesanan Dibuat', $titles);
        $this->assertContains('Pembayaran Dikonfirmasi', $titles);
        $this->assertContains('Pesanan Dikirim', $titles);
        $this->assertContains('Pesanan Diterima & Selesai', $titles);
    }

    public function test_saved_addresses_crud_and_midtrans_snap_token_and_webhook_work(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test-key',
            'services.midtrans.client_key' => 'SB-Mid-client-test-key',
            'services.midtrans.is_production' => false,
        ]);

        Http::fake([
            'https://app.sandbox.midtrans.com/*' => Http::response([
                'token' => 'snap-demo-token-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-demo-token-123',
            ], 201),
            'https://api.sandbox.midtrans.com/*' => Http::response([
                'transaction_status' => 'settlement',
                'fraud_status' => 'accept',
                'payment_type' => 'qris',
                'transaction_id' => 'QRIS-TX-777',
            ], 200),
        ]);

        $buyer = User::factory()->create();
        $product = Product::factory()->create(['price' => 150000, 'stock' => 5, 'is_active' => true, 'is_medicine' => false]);

        // 1. Address create, update & default handling
        $createdAddr = $this->actingAs($buyer, 'api')->postJson('/api/addresses', [
            'recipient_name' => 'Budi Santoso',
            'phone' => '081299988877',
            'address_line_1' => 'Jl. Asia Afrika No. 10',
            'city' => 'Bandung',
            'province' => 'Jawa Barat',
            'postal_code' => '40111',
            'is_default' => true,
        ])->assertCreated();

        $addrId = $createdAddr->json('data.id');

        $this->actingAs($buyer, 'api')->putJson("/api/addresses/{$addrId}", [
            'recipient_name' => 'Budi Santoso',
            'phone' => '081299988877',
            'address_line_1' => 'Jl. Asia Afrika No. 99',
            'city' => 'Bandung',
            'province' => 'Jawa Barat',
            'postal_code' => '40111',
            'is_default' => true,
        ])->assertOk()->assertJsonPath('data.address_line_1', 'Jl. Asia Afrika No. 99');

        // 2. Public config never leaks server key
        $this->getJson('/api/payments/midtrans/config')
            ->assertOk()
            ->assertJsonPath('data.isConfigured', true)
            ->assertJsonPath('data.clientKey', 'SB-Mid-client-test-key')
            ->assertJsonMissing(['serverKey' => 'SB-Mid-server-test-key']);

        // 3. Checkout with midtrans + fetch snap token
        $checkoutRes = $this->actingAs($buyer, 'api')->postJson('/api/checkout', [
            'payment_method' => 'midtrans',
            'items' => [['product_id' => $product->id, 'qty' => 1]],
            'shipping_address' => [
                'recipient_name' => 'Budi Santoso',
                'phone' => '081299988877',
                'address_line_1' => 'Jl. Asia Afrika No. 99',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40111',
            ],
        ])->assertCreated();

        $orderNumber = $checkoutRes->json('data.orderNumber');
        $grossAmount = (string) $checkoutRes->json('data.grandTotal').'.00';

        $tokenRes1 = $this->actingAs($buyer, 'api')
            ->postJson("/api/orders/{$orderNumber}/midtrans-token")
            ->assertOk()
            ->assertJsonPath('data.snapToken', 'snap-demo-token-123');

        $tokenRes2 = $this->actingAs($buyer, 'api')
            ->postJson("/api/orders/{$orderNumber}/midtrans-token")
            ->assertOk();

        $midtransOrderId1 = $tokenRes1->json('data.midtransOrderId');
        $midtransOrderId2 = $tokenRes2->json('data.midtransOrderId');
        $this->assertNotEmpty($midtransOrderId2);
        $this->assertNotSame($midtransOrderId1, $midtransOrderId2);
        $this->assertStringStartsWith($orderNumber.'-', $midtransOrderId2);

        // 4. Status check API settles unpaid QRIS order cleanly
        $this->actingAs($buyer, 'api')
            ->postJson("/api/orders/{$orderNumber}/midtrans-status")
            ->assertOk()
            ->assertJsonPath('data.paid', true)
            ->assertJsonPath('data.order.paymentStatus', 'paid');

        $this->assertDatabaseHas('orders', [
            'order_number' => $orderNumber,
            'payment_status' => 'paid',
        ]);

        // 5. Webhook also accepts attempt midtransOrderId cleanly on fresh order
        $order2Res = $this->actingAs($buyer, 'api')->postJson('/api/checkout', [
            'payment_method' => 'midtrans',
            'items' => [['product_id' => $product->id, 'qty' => 1]],
            'shipping_address' => [
                'recipient_name' => 'Budi Santoso',
                'phone' => '081299988877',
                'address_line_1' => 'Jl. Asia Afrika No. 99',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40111',
            ],
        ])->assertCreated();

        $order2Number = $order2Res->json('data.orderNumber');
        $gross2 = (string) $order2Res->json('data.grandTotal').'.00';
        $attemptId = $this->actingAs($buyer, 'api')
            ->postJson("/api/orders/{$order2Number}/midtrans-token")
            ->assertOk()
            ->json('data.midtransOrderId');

        $statusCode = '200';
        $signature = hash('sha512', $attemptId.$statusCode.$gross2.'SB-Mid-server-test-key');

        $this->postJson('/api/payments/midtrans/notification', [
            'order_id' => $attemptId,
            'status_code' => $statusCode,
            'gross_amount' => $gross2,
            'signature_key' => $signature,
            'transaction_status' => 'settlement',
            'transaction_id' => 'MID-TX-999',
        ])->assertOk();

        $this->assertDatabaseHas('orders', [
            'order_number' => $order2Number,
            'payment_status' => 'paid',
        ]);
    }

    public function test_escrow_is_held_on_payment_released_on_buyer_receipt_and_disbursed_by_admin(): void
    {
        $admin = User::factory()->admin()->create();
        $buyer = User::factory()->create(['name' => 'Citra Pembeli']);
        $medicineSeller = User::factory()->medicineSeller()->create(['name' => 'Apt. Farma']);
        $store = Store::factory()->verifiedMedicine()->create([
            'user_id' => $medicineSeller->id,
            'name' => 'Apotek Satwa Sehat',
        ]);
        $product = Product::factory()->medicine()->create([
            'store_id' => $store->id,
            'price' => 120000,
            'stock' => 10,
        ]);
        MedicineDetail::factory()->create(['product_id' => $product->id]);

        // Seller saves bank payout account via PUT /api/seller/store
        $this->actingAs($medicineSeller, 'api')
            ->putJson('/api/seller/store', [
                'payout_bank_name' => 'Mandiri',
                'payout_account_number' => '1370019988776',
                'payout_account_holder' => 'Apotek Satwa Sehat',
            ])
            ->assertOk()
            ->assertJsonPath('data.bankName', 'Mandiri')
            ->assertJsonPath('data.bankAccount', '1370019988776');

        // Buyer checks out & pays
        $checkoutRes = $this->actingAs($buyer, 'api')
            ->postJson('/api/checkout', [
                'payment_method' => 'midtrans',
                'shipping_methods' => [(string) $store->id => 'ekspres'],
                'items' => [['product_id' => $product->id, 'qty' => 2]],
                'shipping_address' => [
                    'recipient_name' => 'Citra Pembeli',
                    'phone' => '081234567890',
                    'address_line_1' => 'Jl. Riau No. 12',
                    'city' => 'Bandung',
                    'province' => 'Jawa Barat',
                    'postal_code' => '40115',
                ],
            ])
            ->assertCreated();

        $orderNumber = (string) $checkoutRes->json('data.orderNumber');
        $storeOrderId = (int) $checkoutRes->json('data.storeOrders.0.id');

        $this->actingAs($buyer, 'api')
            ->postJson("/api/orders/{$orderNumber}/pay")
            ->assertOk()
            ->assertJsonPath('data.paymentStatus', PaymentStatus::Paid->value);

        // Seller received purchase + payment notifications
        $sellerNotifs = $this->actingAs($medicineSeller, 'api')
            ->getJson('/api/notifications')
            ->assertOk()
            ->json('data');
        $this->assertNotEmpty($sellerNotifs);

        // Funds are currently held in escrow before buyer confirms receipt
        $this->actingAs($medicineSeller, 'api')
            ->getJson('/api/seller/dashboard')
            ->assertOk()
            ->assertJsonPath('data.metrics.escrowHeldAmount', 258000)
            ->assertJsonPath('data.metrics.pendingPayoutAmount', 0);

        $this->actingAs($admin, 'api')
            ->getJson('/api/admin/transactions')
            ->assertOk()
            ->assertJsonPath('data.escrowSummary.paidHeldTotal', 258000)
            ->assertJsonPath('data.escrowSummary.pendingPayoutTotal', 0);

        // Seller ships and buyer confirms receipt
        $this->actingAs($medicineSeller, 'api')
            ->postJson("/api/seller/orders/{$storeOrderId}/ship", [
                'courier_name' => 'JNE Ekspres',
                'tracking_number' => 'JNE-ESCROW-1',
            ])
            ->assertOk();

        $completeRes = $this->actingAs($buyer, 'api')
            ->postJson("/api/store-orders/{$storeOrderId}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', OrderStatus::Completed->value);

        $payoutId = (int) $completeRes->json('payout.id');
        $this->assertDatabaseHas('store_payouts', [
            'id' => $payoutId,
            'store_id' => $store->id,
            'store_order_id' => $storeOrderId,
            'amount' => 258000,
            'bank_name' => 'Mandiri',
            'account_number' => '1370019988776',
            'status' => 'pending',
        ]);

        // Seller sees pending payout, Admin sees ready-to-transfer payout
        $this->actingAs($medicineSeller, 'api')
            ->getJson('/api/seller/dashboard')
            ->assertOk()
            ->assertJsonPath('data.metrics.escrowHeldAmount', 0)
            ->assertJsonPath('data.metrics.pendingPayoutAmount', 258000);

        $this->actingAs($admin, 'api')
            ->postJson("/api/admin/payouts/{$payoutId}/process")
            ->assertOk()
            ->assertJsonPath('data.status', 'processed');

        $this->actingAs($medicineSeller, 'api')
            ->getJson('/api/seller/dashboard')
            ->assertOk()
            ->assertJsonPath('data.metrics.pendingPayoutAmount', 0)
            ->assertJsonPath('data.metrics.disbursedPayoutAmount', 258000);

        $sellerNotifTitles = collect($this->actingAs($medicineSeller, 'api')->getJson('/api/notifications')->json('data'))
            ->pluck('data.title')
            ->all();
        $this->assertContains('Dana Telah Dicairkan ke Rekening', $sellerNotifTitles);
        $this->assertContains('Pesanan Baru Diterima Toko', $sellerNotifTitles);
        $this->assertContains('Pembayaran Pesanan Lunas', $sellerNotifTitles);
        $this->assertContains('Dana Pesanan Siap Dicairkan', $sellerNotifTitles);
    }
}
