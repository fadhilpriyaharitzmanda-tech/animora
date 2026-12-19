<?php

namespace App\Actions;

use App\Enums\ApprovalStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\StoreType;
use App\Enums\VerificationStatus;
use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PaymentTransaction;
use App\Models\Product;
use App\Models\PromoCode;
use App\Models\StoreOrder;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CreateMultiStoreOrderAction
{
    /**
     * Shipping costs in Rupiah indexed by shipping method code.
     *
     * @var array<string, int>
     */
    private const SHIPPING_RATES = [
        'reguler' => 0,
        'ekspres' => 18000,
        'instan' => 28000,
    ];

    /**
     * Execute an atomic multi-store checkout transaction with pessimistic stock locking.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ValidationException
     */
    public function handle(User $user, array $payload): Order
    {
        return DB::transaction(function () use ($user, $payload): Order {
            $requestedItems = $this->resolveItems($user, $payload);

            if ($requestedItems === []) {
                throw ValidationException::withMessages([
                    'items' => ['Keranjang atau daftar item checkout tidak boleh kosong.'],
                ]);
            }

            $productIds = array_keys($requestedItems);

            $products = Product::query()
                ->whereIn('id', $productIds)
                ->with(['store', 'medicineDetail'])
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $groupedByStore = [];
            $subtotal = 0;

            foreach ($requestedItems as $productId => $qty) {
                /** @var Product|null $product */
                $product = $products->get($productId);

                if (! $product || ! $this->isProductEligibleForSale($product)) {
                    throw ValidationException::withMessages([
                        'items' => ["Produk ID {$productId} tidak tersedia atau belum lolos verifikasi katalog."],
                    ]);
                }

                if ($product->stock < $qty) {
                    throw ValidationException::withMessages([
                        'items' => ["Stok produk {$product->name} hanya tersisa {$product->stock}."],
                    ]);
                }

                $lineTotal = $product->price * $qty;
                $subtotal += $lineTotal;

                $groupedByStore[$product->store_id][] = [
                    'product' => $product,
                    'qty' => $qty,
                    'line_total' => $lineTotal,
                ];
            }

            $promoCode = null;
            $discountTotal = 0;
            $rawPromoCode = strtoupper(trim((string) ($payload['promo_code'] ?? '')));

            if ($rawPromoCode !== '') {
                $promoCode = PromoCode::query()
                    ->where('code', $rawPromoCode)
                    ->lockForUpdate()
                    ->first();

                if (! $promoCode || ! $promoCode->isValidForSubtotal($subtotal)) {
                    throw ValidationException::withMessages([
                        'promo_code' => ['Kode promo tidak valid, kedaluwarsa, atau belum memenuhi minimum belanja.'],
                    ]);
                }

                $discountTotal = $promoCode->calculateDiscount($subtotal);
            }

            $shippingPreferences = $payload['shipping_methods'] ?? [];
            $shippingTotal = 0;
            $storeAllocations = [];

            foreach ($groupedByStore as $storeId => $entries) {
                $method = strtolower((string) ($shippingPreferences[(string) $storeId] ?? 'reguler'));
                if (! array_key_exists($method, self::SHIPPING_RATES)) {
                    $method = 'reguler';
                }

                $shippingCost = self::SHIPPING_RATES[$method];
                $storeSubtotal = array_sum(array_column($entries, 'line_total'));
                $shippingTotal += $shippingCost;

                $storeAllocations[$storeId] = [
                    'method' => $method,
                    'shipping_cost' => $shippingCost,
                    'subtotal' => $storeSubtotal,
                    'entries' => $entries,
                ];
            }

            $grandTotal = max(0, $subtotal + $shippingTotal - $discountTotal);
            $paymentMethod = PaymentMethod::from((string) ($payload['payment_method'] ?? PaymentMethod::VirtualAccount->value));
            $address = $payload['shipping_address'];

            $order = Order::query()->create([
                'order_number' => 'ORD-ANM-'.strtoupper(Str::random(6)),
                'user_id' => $user->id,
                'promo_code_id' => $promoCode?->id,
                'subtotal' => $subtotal,
                'shipping_total' => $shippingTotal,
                'discount_total' => $discountTotal,
                'grand_total' => $grandTotal,
                'payment_method' => $paymentMethod,
                'payment_status' => PaymentStatus::Unpaid,
                'shipping_recipient_name' => (string) $address['recipient_name'],
                'shipping_phone' => (string) $address['phone'],
                'shipping_address_line_1' => (string) $address['address_line_1'],
                'shipping_address_line_2' => $address['address_line_2'] ?? null,
                'shipping_city' => (string) $address['city'],
                'shipping_province' => (string) $address['province'],
                'shipping_postal_code' => (string) $address['postal_code'],
            ]);

            $initialStoreStatus = $paymentMethod === PaymentMethod::Cod
                ? OrderStatus::Processing
                : OrderStatus::AwaitingPayment;

            foreach ($storeAllocations as $storeId => $allocation) {
                $storeOrder = StoreOrder::query()->create([
                    'order_id' => $order->id,
                    'store_id' => $storeId,
                    'invoice_code' => 'ORD-'.strtoupper(Str::random(6)),
                    'shipping_method' => $allocation['method'],
                    'shipping_cost' => $allocation['shipping_cost'],
                    'subtotal' => $allocation['subtotal'],
                    'status' => $initialStoreStatus,
                ]);

                foreach ($allocation['entries'] as $entry) {
                    /** @var Product $product */
                    $product = $entry['product'];
                    $qty = $entry['qty'];

                    OrderItem::query()->create([
                        'store_order_id' => $storeOrder->id,
                        'product_id' => $product->id,
                        'product_name_snapshot' => $product->name,
                        'unit_price_snapshot' => $product->price,
                        'is_medicine_snapshot' => $product->is_medicine,
                        'qty' => $qty,
                        'line_total' => $entry['line_total'],
                    ]);

                    $product->decrement('stock', $qty);
                }
            }

            if ($promoCode !== null) {
                $promoCode->increment('used_count');
            }

            PaymentTransaction::query()->create([
                'payable_type' => Order::class,
                'payable_id' => $order->id,
                'user_id' => $user->id,
                'gateway' => $paymentMethod === PaymentMethod::Cod ? 'cod' : 'midtrans',
                'external_id' => 'PAY-'.$order->order_number,
                'payment_method' => $paymentMethod->value,
                'amount' => $grandTotal,
                'status' => 'pending',
            ]);

            if (empty($payload['items'])) {
                $cart = Cart::query()->where('user_id', $user->id)->first();
                if ($cart !== null) {
                    $cart->items()->whereIn('product_id', $productIds)->delete();
                }
            }

            return $order->load([
                'storeOrders.store:id,user_id,name,type',
                'storeOrders.items.product:id,visual_key,category_id,pet_type_id',
                'storeOrders.items.product.category:id,name',
                'storeOrders.items.product.petType:id,name',
                'storeOrders.items.product.medicineDetail:id,product_id,doctor_label_number',
            ]);
        });
    }

    /**
     * Resolve product quantities indexed by product ID from request payload or persisted cart.
     *
     * @param  array<string, mixed>  $payload
     * @return array<int, int>
     */
    private function resolveItems(User $user, array $payload): array
    {
        $resolved = [];

        if (! empty($payload['items']) && is_array($payload['items'])) {
            foreach ($payload['items'] as $item) {
                $productId = (int) ($item['product_id'] ?? 0);
                $qty = max(1, (int) ($item['qty'] ?? 1));
                if ($productId > 0) {
                    $resolved[$productId] = ($resolved[$productId] ?? 0) + $qty;
                }
            }

            return $resolved;
        }

        $cart = Cart::query()->with('items')->where('user_id', $user->id)->first();
        if (! $cart) {
            return [];
        }

        foreach ($cart->items as $cartItem) {
            $resolved[$cartItem->product_id] = ($resolved[$cartItem->product_id] ?? 0) + $cartItem->qty;
        }

        return $resolved;
    }

    /**
     * Enforce catalog publishing invariants including verified medicine pharmacy rules.
     */
    private function isProductEligibleForSale(Product $product): bool
    {
        if (! $product->is_active || ! $product->store || ! $product->store->is_active) {
            return false;
        }

        if (! $product->is_medicine) {
            return true;
        }

        return $product->store->type === StoreType::Medicine
            && $product->store->verification_status === VerificationStatus::Verified
            && $product->medicineDetail?->approval_status === ApprovalStatus::Approved;
    }
}
