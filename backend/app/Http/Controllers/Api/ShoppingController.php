<?php

namespace App\Http\Controllers\Api;

use App\Actions\CreateMultiStoreOrderAction;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\CheckoutRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\ProductResource;
use App\Http\Resources\StoreOrderResource;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderDispute;
use App\Models\PaymentTransaction;
use App\Models\Product;
use App\Models\PromoCode;
use App\Models\StoreOrder;
use App\Models\User;
use App\Models\UserAddress;
use App\Models\Wishlist;
use App\Notifications\PlatformStatusNotification;
use App\Services\CatalogCacheService;
use App\Services\EscrowPayoutService;
use App\Services\MidtransService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ShoppingController extends Controller
{
    /**
     * List products saved in the authenticated customer's wishlist.
     */
    public function wishlists(Request $request): JsonResponse
    {
        $items = Wishlist::query()
            ->where('user_id', $request->user()->id)
            ->with(['product' => fn ($q) => $q->with(['store', 'category', 'petType', 'medicineDetail'])])
            ->get()
            ->pluck('product')
            ->filter();

        return response()->json([
            'data' => ProductResource::collection($items->values()),
        ]);
    }

    /**
     * Toggle a product inside the authenticated customer's wishlist.
     */
    public function toggleWishlist(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
        ]);

        $userId = $request->user()->id;
        $productId = (int) $validated['product_id'];

        $existing = Wishlist::query()
            ->where('user_id', $userId)
            ->where('product_id', $productId)
            ->first();

        if ($existing) {
            $existing->delete();

            return response()->json([
                'data' => ['productId' => $productId, 'wishlisted' => false],
                'message' => 'Produk dihapus dari wishlist.',
            ]);
        }

        Wishlist::query()->create([
            'user_id' => $userId,
            'product_id' => $productId,
        ]);

        return response()->json([
            'data' => ['productId' => $productId, 'wishlisted' => true],
            'message' => 'Produk ditambahkan ke wishlist.',
        ], 201);
    }

    /**
     * Return persisted shopping cart items for the authenticated user.
     */
    public function cart(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->buildCartPayload($request->user(), createIfMissing: true),
        ]);
    }

    /**
     * Query and transform shopping cart items for a user.
     *
     * @return array<int, array<string, mixed>>
     */
    public function buildCartPayload(User $user, bool $createIfMissing = false): array
    {
        $cart = $createIfMissing
            ? Cart::query()->firstOrCreate(['user_id' => $user->id])
            : Cart::query()->where('user_id', $user->id)->first();

        if (! $cart) {
            return [];
        }

        $cart->load([
            'items.product.store',
            'items.product.category',
            'items.product.petType',
            'items.product.medicineDetail',
        ]);

        return $cart->items->map(fn (CartItem $item): array => [
            'id' => $item->id,
            'productId' => $item->product_id,
            'qty' => $item->qty,
            'product' => $item->product ? new ProductResource($item->product) : null,
        ])->values()->all();
    }

    /**
     * Add or increment a published product in the authenticated user's cart.
     */
    public function addToCart(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'qty' => ['sometimes', 'integer', 'min:1', 'max:99'],
        ]);

        $product = Product::query()->publishedForCatalog()->find($validated['product_id']);
        if (! $product) {
            return response()->json([
                'message' => 'Produk tidak tersedia untuk dibeli.',
            ], 422);
        }

        $qty = (int) ($validated['qty'] ?? 1);
        $cart = Cart::query()->firstOrCreate(['user_id' => $request->user()->id]);

        $item = CartItem::query()
            ->where('cart_id', $cart->id)
            ->where('product_id', $product->id)
            ->first();

        if ($item) {
            $nextQty = $item->qty + $qty;
            if ($nextQty > $product->stock) {
                return response()->json(['message' => 'Jumlah melebihi stok tersedia.'], 422);
            }
            $item->update(['qty' => $nextQty]);
        } else {
            if ($qty > $product->stock) {
                return response()->json(['message' => 'Jumlah melebihi stok tersedia.'], 422);
            }
            $item = CartItem::query()->create([
                'cart_id' => $cart->id,
                'product_id' => $product->id,
                'qty' => $qty,
            ]);
        }

        return response()->json([
            'data' => [
                'id' => $item->id,
                'productId' => $item->product_id,
                'qty' => $item->qty,
            ],
            'message' => 'Produk berhasil ditambahkan ke keranjang.',
        ], 201);
    }

    /**
     * Update quantity of a cart item owned by the authenticated user.
     */
    public function updateCartItem(Request $request, CartItem $cartItem): JsonResponse
    {
        $cartItem->loadMissing(['cart:id,user_id', 'product:id,stock']);

        if ($cartItem->cart?->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Item keranjang tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'qty' => ['required', 'integer', 'min:1', 'max:99'],
        ]);

        if ($cartItem->product && $validated['qty'] > $cartItem->product->stock) {
            return response()->json(['message' => 'Jumlah melebihi stok tersedia.'], 422);
        }

        $cartItem->update(['qty' => $validated['qty']]);

        return response()->json([
            'data' => ['id' => $cartItem->id, 'qty' => $cartItem->qty],
        ]);
    }

    /**
     * Remove an item from the authenticated user's cart.
     */
    public function removeCartItem(Request $request, CartItem $cartItem): JsonResponse
    {
        $cartItem->loadMissing('cart:id,user_id');

        if ($cartItem->cart?->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Item keranjang tidak ditemukan.'], 404);
        }

        $cartItem->delete();

        return response()->json([
            'message' => 'Item berhasil dihapus dari keranjang.',
        ]);
    }

    /**
     * List saved shipping addresses of the authenticated user.
     */
    public function addresses(Request $request): JsonResponse
    {
        $addresses = UserAddress::query()
            ->where('user_id', $request->user()->id)
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => $addresses,
        ]);
    }

    /**
     * Save a new shipping address for the authenticated user.
     */
    public function storeAddress(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'address_line_1' => ['required', 'string', 'max:255'],
            'address_line_2' => ['nullable', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:80'],
            'province' => ['required', 'string', 'max:80'],
            'postal_code' => ['required', 'string', 'max:15'],
            'is_default' => ['sometimes', 'boolean'],
        ]);

        $address = DB::transaction(function () use ($request, $validated): UserAddress {
            $userId = $request->user()->id;

            if (! empty($validated['is_default'])) {
                UserAddress::query()->where('user_id', $userId)->update(['is_default' => false]);
            }

            return UserAddress::query()->create([
                ...$validated,
                'user_id' => $userId,
                'is_default' => (bool) ($validated['is_default'] ?? false),
            ]);
        });

        return response()->json([
            'data' => $address,
        ], 201);
    }

    /**
     * Update a saved shipping address belonging to the authenticated user.
     */
    public function updateAddress(Request $request, UserAddress $userAddress): JsonResponse
    {
        if ($userAddress->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Alamat tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'address_line_1' => ['required', 'string', 'max:255'],
            'address_line_2' => ['nullable', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:80'],
            'province' => ['required', 'string', 'max:80'],
            'postal_code' => ['required', 'string', 'max:15'],
            'is_default' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($request, $userAddress, $validated): void {
            if (! empty($validated['is_default'])) {
                UserAddress::query()
                    ->where('user_id', $request->user()->id)
                    ->where('id', '!=', $userAddress->id)
                    ->update(['is_default' => false]);
            }

            $userAddress->update([
                ...$validated,
                'is_default' => array_key_exists('is_default', $validated)
                    ? (bool) $validated['is_default']
                    : $userAddress->is_default,
            ]);
        });

        return response()->json([
            'data' => $userAddress->fresh(),
            'message' => 'Alamat pengiriman berhasil diperbarui.',
        ]);
    }

    /**
     * Delete a saved shipping address belonging to the authenticated user.
     */
    public function destroyAddress(Request $request, UserAddress $userAddress): JsonResponse
    {
        if ($userAddress->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Alamat tidak ditemukan.'], 404);
        }

        $wasDefault = (bool) $userAddress->is_default;
        $userId = $request->user()->id;
        $userAddress->delete();

        if ($wasDefault) {
            $nextAddress = UserAddress::query()->where('user_id', $userId)->latest('id')->first();
            if ($nextAddress) {
                $nextAddress->update(['is_default' => true]);
            }
        }

        return response()->json([
            'message' => 'Alamat berhasil dihapus.',
        ]);
    }

    /**
     * Return public-safe Midtrans Snap configuration for sandbox/production checkout.
     */
    public function midtransConfig(MidtransService $midtrans): JsonResponse
    {
        return response()->json([
            'data' => $midtrans->getPublicConfig(),
        ]);
    }

    /**
     * Validate a promo code against a checkout subtotal.
     */
    public function validatePromo(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'subtotal' => ['required', 'integer', 'min:0'],
        ]);

        $promo = PromoCode::query()
            ->where('code', strtoupper(trim($validated['code'])))
            ->first();

        if (! $promo || ! $promo->isValidForSubtotal((int) $validated['subtotal'])) {
            return response()->json([
                'message' => 'Kode promo tidak berlaku atau belum mencapai minimum belanja.',
            ], 422);
        }

        $discount = $promo->calculateDiscount((int) $validated['subtotal']);

        return response()->json([
            'data' => [
                'code' => $promo->code,
                'discountType' => $promo->discount_type,
                'discountValue' => $promo->discount_value,
                'discountAmount' => $discount,
            ],
        ]);
    }

    /**
     * Create a multi-store order atomically with pessimistic inventory locks.
     */
    public function checkout(CheckoutRequest $request, CreateMultiStoreOrderAction $checkoutAction, CatalogCacheService $catalogCache): JsonResponse
    {
        $buyer = $request->user();
        $order = $checkoutAction->handle($buyer, $request->validated());
        $catalogCache->forgetProducts();
        $order->load(['storeOrders.store.owner']);

        $formattedTotal = number_format((int) $order->grand_total, 0, ',', '.');
        $buyer->notify(new PlatformStatusNotification(
            title: 'Pesanan Dibuat',
            message: "Pesanan {$order->order_number} berhasil dibuat dengan total Rp {$formattedTotal}.",
            category: 'order',
            meta: ['order_number' => $order->order_number],
        ));

        foreach ($order->storeOrders as $storeOrder) {
            $storeName = $storeOrder->store?->name ?? 'Toko Mitra Animora';
            $subTotalFormatted = number_format((int) $storeOrder->subtotal, 0, ',', '.');
            $storeOrder->store?->owner?->notify(new PlatformStatusNotification(
                title: 'Pesanan Baru Diterima Toko',
                message: "Pesanan baru {$storeOrder->invoice_code} masuk untuk {$storeName} senilai Rp {$subTotalFormatted}.",
                category: 'order',
                meta: ['store_order_id' => $storeOrder->id, 'order_number' => $order->order_number],
            ));
        }

        return response()->json([
            'data' => new OrderResource($order),
            'message' => 'Pesanan checkout berhasil dibuat.',
        ], 201);
    }

    /**
     * List orders belonging to the authenticated customer.
     */
    public function orders(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->buildOrdersPayload($request->user()),
        ]);
    }

    /**
     * Query and transform orders belonging to a customer.
     *
     * @return array<int, array<string, mixed>>
     */
    public function buildOrdersPayload(User $user): array
    {
        $orders = Order::query()
            ->where('user_id', $user->id)
            ->with([
                'storeOrders.store:id,name,type',
                'storeOrders.items.product:id,visual_key,category_id,pet_type_id',
                'storeOrders.items.product.category:id,name',
                'storeOrders.items.product.petType:id,name',
                'storeOrders.items.product.medicineDetail:id,product_id,doctor_label_number',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        return OrderResource::collection($orders)->resolve();
    }

    /**
     * Show detail for a single order belonging to the customer.
     */
    public function showOrder(string $orderNumber): JsonResponse
    {
        $order = Order::query()
            ->with(['storeOrders.store:id,name,type', 'storeOrders.items.product:id,visual_key'])
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order) {
            return response()->json(['message' => 'Pesanan tidak ditemukan.'], 404);
        }

        Gate::authorize('view', $order);

        return response()->json([
            'data' => new OrderResource($order),
        ]);
    }

    /**
     * Generate or refresh a Midtrans Snap token for an unpaid customer order.
     */
    public function createMidtransToken(string $orderNumber, MidtransService $midtrans): JsonResponse
    {
        $order = Order::query()->with(['storeOrders.items', 'paymentTransactions', 'user'])->where('order_number', $orderNumber)->first();

        if (! $order) {
            return response()->json(['message' => 'Pesanan tidak ditemukan.'], 404);
        }

        Gate::authorize('pay', $order);

        if ($order->payment_status === PaymentStatus::Paid) {
            return response()->json(['message' => 'Pesanan ini sudah lunas dibayar.'], 422);
        }

        $snap = $midtrans->createSnapTransaction($order);

        if (! ($snap['configured'] ?? false)) {
            return response()->json([
                'data' => $snap,
                'message' => $snap['message'] ?? 'Midtrans Sandbox belum dikonfigurasi di .env.',
            ]);
        }

        if (! ($snap['ok'] ?? false)) {
            return response()->json([
                'data' => $snap,
                'message' => $snap['message'] ?? 'Gagal membuat token transaksi Midtrans.',
            ], 422);
        }

        $transaction = $order->paymentTransactions()->latest('id')->first();
        if ($transaction) {
            $transaction->update([
                'gateway' => 'midtrans',
                'external_id' => $snap['midtransOrderId'] ?? $transaction->external_id,
                'gateway_payload' => array_merge($transaction->gateway_payload ?? [], [
                    'midtrans_order_id' => $snap['midtransOrderId'] ?? $order->order_number,
                    'snap_token' => $snap['snapToken'] ?? null,
                    'redirect_url' => $snap['redirectUrl'] ?? null,
                ]),
            ]);
        }

        return response()->json([
            'data' => $snap,
        ]);
    }

    /**
     * Check live transaction status against Midtrans API (useful for QRIS/VA on localhost) and settle if paid.
     */
    public function checkMidtransStatus(string $orderNumber, MidtransService $midtrans): JsonResponse
    {
        $order = Order::query()->with(['storeOrders', 'paymentTransactions'])->where('order_number', $orderNumber)->first();

        if (! $order) {
            return response()->json(['message' => 'Pesanan tidak ditemukan.'], 404);
        }

        Gate::authorize('pay', $order);

        if ($order->payment_status === PaymentStatus::Paid) {
            return response()->json([
                'data' => [
                    'paid' => true,
                    'transactionStatus' => 'settlement',
                    'order' => new OrderResource($order->fresh([
                        'storeOrders.store:id,name,type',
                        'storeOrders.items.product:id,visual_key,category_id,pet_type_id',
                        'storeOrders.items.product.category:id,name',
                        'storeOrders.items.product.petType:id,name',
                        'storeOrders.items.product.medicineDetail:id,product_id,doctor_label_number',
                    ])),
                ],
                'message' => 'Pembayaran pesanan sudah lunas.',
            ]);
        }

        $transaction = $order->paymentTransactions()->latest('id')->first();
        $lookupIds = array_values(array_unique(array_filter([
            $transaction?->gateway_payload['midtrans_order_id'] ?? null,
            $transaction?->external_id && ! str_starts_with($transaction->external_id, 'PAY-')
                ? $transaction->external_id
                : null,
            $order->order_number,
        ])));

        $statusResult = null;
        foreach ($lookupIds as $lookupId) {
            $res = $midtrans->checkTransactionStatus($lookupId);
            $statusResult = $res;
            if (! ($res['configured'] ?? true) || ($res['ok'] ?? false)) {
                break;
            }
        }

        if (! ($statusResult['configured'] ?? false)) {
            return response()->json([
                'data' => ['paid' => false, 'transactionStatus' => 'unconfigured'],
                'message' => $statusResult['message'] ?? 'Midtrans belum dikonfigurasi.',
            ], 422);
        }

        if (! ($statusResult['ok'] ?? false)) {
            return response()->json([
                'data' => [
                    'paid' => false,
                    'transactionStatus' => $statusResult['transactionStatus'] ?? 'pending',
                ],
                'message' => $statusResult['message'] ?? 'Transaksi belum tercatat selesai di Midtrans. Selesaikan pembayaran pada popup Midtrans atau simulator terlebih dahulu.',
            ]);
        }

        $txStatus = $statusResult['transactionStatus'] ?? 'pending';
        $fraudStatus = $statusResult['fraudStatus'] ?? 'accept';

        if ($txStatus === 'settlement' || ($txStatus === 'capture' && $fraudStatus === 'accept')) {
            $reference = (string) ($statusResult['transactionId'] ?? ('MID-'.strtoupper(substr($order->order_number, -6))));
            $this->settleOrderPayment($order, $reference, $statusResult['payload'] ?? []);

            return response()->json([
                'data' => [
                    'paid' => true,
                    'transactionStatus' => $txStatus,
                    'order' => new OrderResource($order->fresh([
                        'storeOrders.store:id,name,type',
                        'storeOrders.items.product:id,visual_key,category_id,pet_type_id',
                        'storeOrders.items.product.category:id,name',
                        'storeOrders.items.product.petType:id,name',
                        'storeOrders.items.product.medicineDetail:id,product_id,doctor_label_number',
                    ])),
                ],
                'message' => 'Pembayaran Midtrans terkonfirmasi lunas.',
            ]);
        }

        return response()->json([
            'data' => [
                'paid' => false,
                'transactionStatus' => $txStatus,
            ],
            'message' => match ($txStatus) {
                'pending' => 'Status Midtrans masih menunggu pembayaran (pending). Jika baru saja memindai QRIS, pastikan menggunakan simulator Sandbox atau tunggu beberapa detik lalu cek lagi.',
                'expire' => 'Batas waktu pembayaran QRIS/VA sudah kedaluwarsa. Klik bayar ulang untuk membuat kode baru.',
                'cancel', 'deny' => 'Transaksi dibatalkan atau ditolak oleh penyedia pembayaran. Silakan buat pembayaran ulang.',
                default => "Status transaksi Midtrans saat ini: {$txStatus}.",
            },
        ]);
    }

    /**
     * Handle Midtrans HTTP notification webhook callbacks.
     */
    public function midtransNotification(Request $request, MidtransService $midtrans): JsonResponse
    {
        $payload = $request->all();

        if (! $midtrans->isValidNotificationSignature($payload)) {
            return response()->json(['message' => 'Invalid Midtrans signature.'], 403);
        }

        $incomingOrderId = (string) ($payload['order_id'] ?? '');
        $order = Order::query()->with(['storeOrders', 'paymentTransactions'])
            ->where('order_number', $incomingOrderId)
            ->first();

        if (! $order && $incomingOrderId !== '') {
            $tx = PaymentTransaction::query()
                ->where('external_id', $incomingOrderId)
                ->first();
            if ($tx && $tx->payable_type === Order::class) {
                $order = Order::query()
                    ->with(['storeOrders', 'paymentTransactions'])
                    ->find($tx->payable_id);
            }
        }

        if (! $order) {
            return response()->json(['message' => 'Pesanan tidak ditemukan.'], 404);
        }

        $txStatus = strtolower((string) ($payload['transaction_status'] ?? ''));
        $fraudStatus = strtolower((string) ($payload['fraud_status'] ?? 'accept'));

        if (($txStatus === 'settlement' || ($txStatus === 'capture' && $fraudStatus === 'accept'))
            && $order->payment_status !== PaymentStatus::Paid) {
            $reference = (string) ($payload['transaction_id'] ?? 'MID-'.strtoupper(substr($order->order_number, -6)));
            $this->settleOrderPayment($order, $reference, $payload);
        }

        return response()->json([
            'message' => 'Notifikasi Midtrans diproses.',
        ]);
    }

    /**
     * Mark an order as paid and advance awaiting sub-orders into processing.
     */
    public function payOrder(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::query()->with(['storeOrders', 'paymentTransactions'])->where('order_number', $orderNumber)->first();

        if (! $order) {
            return response()->json(['message' => 'Pesanan tidak ditemukan.'], 404);
        }

        Gate::authorize('pay', $order);

        if ($order->payment_status === PaymentStatus::Paid) {
            return response()->json(['message' => 'Pesanan ini sudah lunas dibayar.'], 422);
        }

        $validated = $request->validate([
            'payment_reference' => ['nullable', 'string', 'max:120'],
            'gateway_payload' => ['nullable', 'array'],
        ]);

        $reference = $validated['payment_reference'] ?? 'CONF-'.strtoupper(substr($order->order_number, -6));
        $this->settleOrderPayment($order, $reference, $validated['gateway_payload'] ?? []);

        return response()->json([
            'data' => new OrderResource($order->fresh([
                'storeOrders.store:id,name,type',
                'storeOrders.items.product:id,visual_key,category_id,pet_type_id',
                'storeOrders.items.product.category:id,name',
                'storeOrders.items.product.petType:id,name',
                'storeOrders.items.product.medicineDetail:id,product_id,doctor_label_number',
            ])),
            'message' => 'Pembayaran pesanan berhasil dikonfirmasi.',
        ]);
    }

    /**
     * Persist settled payment status and dispatch buyer/seller notifications atomically.
     *
     * @param  array<string, mixed>  $gatewayPayload
     */
    private function settleOrderPayment(Order $order, string $paymentReference, array $gatewayPayload = []): void
    {
        DB::transaction(function () use ($order, $paymentReference, $gatewayPayload): void {
            $order->update([
                'payment_status' => PaymentStatus::Paid,
                'paid_at' => now(),
                'payment_reference' => $paymentReference,
            ]);

            $order->storeOrders()
                ->where('status', OrderStatus::AwaitingPayment)
                ->update(['status' => OrderStatus::Processing]);

            foreach ($order->paymentTransactions as $transaction) {
                $transaction->update([
                    'status' => 'settled',
                    'paid_at' => now(),
                    'gateway_payload' => array_merge($transaction->gateway_payload ?? [], $gatewayPayload),
                ]);
            }
        });

        $order->load([
            'user',
            'storeOrders.store.owner',
        ]);

        $order->user?->notify(new PlatformStatusNotification(
            title: 'Pembayaran Dikonfirmasi',
            message: "Pembayaran pesanan {$order->order_number} telah lunas dan diteruskan ke penjual untuk diproses.",
            category: 'payment',
            meta: ['order_number' => $order->order_number],
        ));

        foreach ($order->storeOrders as $storeOrder) {
            $storeOrder->store?->owner?->notify(new PlatformStatusNotification(
                title: 'Pembayaran Pesanan Lunas',
                message: "Pembayaran sub-pesanan {$storeOrder->invoice_code} sudah diterima platform (Escrow). Segera kemas pesanan.",
                category: 'payment',
                meta: ['store_order_id' => $storeOrder->id, 'order_number' => $order->order_number],
            ));
        }

        User::query()
            ->where('role', UserRole::Admin)
            ->get()
            ->each(function (User $admin) use ($order): void {
                $formattedTotal = 'Rp '.number_format((int) $order->grand_total, 0, ',', '.');
                $admin->notify(new PlatformStatusNotification(
                    title: 'Pembayaran Masuk Escrow',
                    message: "Pembayaran pesanan {$order->order_number} sebesar {$formattedTotal} masuk ke escrow platform.",
                    category: 'payment',
                    meta: ['order_number' => $order->order_number, 'amount' => (int) $order->grand_total],
                ));
            });
    }

    /**
     * Allow customer to mark a shipped store sub-order as completed and release escrow into Admin payout queue.
     */
    public function completeStoreOrder(StoreOrder $storeOrder, EscrowPayoutService $escrowPayouts): JsonResponse
    {
        Gate::authorize('completeAsBuyer', $storeOrder);

        if ($storeOrder->status === OrderStatus::Completed) {
            return response()->json(['message' => 'Sub-pesanan sudah berstatus selesai.'], 422);
        }

        $storeOrder->update([
            'status' => OrderStatus::Completed,
            'completed_at' => now(),
        ]);

        $storeOrder->load(['order.user', 'store:id,user_id,name,type,payout_bank_name,payout_account_number,payout_account_holder', 'store.owner:id,name', 'items.product:id,visual_key']);

        $storeOrder->order?->user?->notify(new PlatformStatusNotification(
            title: 'Pesanan Diterima & Selesai',
            message: "Sub-pesanan {$storeOrder->invoice_code} telah dikonfirmasi diterima. Dana diteruskan ke proses pencairan penjual.",
            category: 'order',
            meta: ['store_order_id' => $storeOrder->id],
        ));

        $storeOrder->store?->owner?->notify(new PlatformStatusNotification(
            title: 'Pesanan Diterima Pembeli',
            message: "Pembeli telah mengonfirmasi sub-pesanan {$storeOrder->invoice_code} diterima dengan baik.",
            category: 'order',
            meta: ['store_order_id' => $storeOrder->id],
        ));

        $payout = $escrowPayouts->releaseForStoreOrder($storeOrder);

        return response()->json([
            'data' => new StoreOrderResource($storeOrder),
            'payout' => $payout,
            'message' => 'Pesanan toko dikonfirmasi selesai dan dana siap dicairkan ke penjual.',
        ]);
    }

    /**
     * Allow customer to submit a dispute against a store sub-order.
     */
    public function storeDispute(Request $request, StoreOrder $storeOrder): JsonResponse
    {
        Gate::authorize('completeAsBuyer', $storeOrder);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $dispute = OrderDispute::query()->create([
            'store_order_id' => $storeOrder->id,
            'opened_by' => $request->user()->id,
            'reason' => $validated['reason'],
            'description' => $validated['description'] ?? null,
            'status' => 'open',
        ]);

        return response()->json([
            'data' => $dispute,
            'message' => 'Komplain pesanan berhasil dikirim ke tim Admin.',
        ], 201);
    }
}
