<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\Order;
use App\Models\PetType;
use App\Models\Product;
use App\Models\PromoCode;
use App\Models\Store;
use App\Models\StoreOrder;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
