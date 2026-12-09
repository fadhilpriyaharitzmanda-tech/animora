<?php

namespace App\Http\Controllers\Api;

use App\Actions\CreateMultiStoreOrderAction;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CheckoutRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\ProductResource;
use App\Http\Resources\StoreOrderResource;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderDispute;
use App\Models\Product;
use App\Models\PromoCode;
use App\Models\StoreOrder;
use App\Models\UserAddress;
use App\Models\Wishlist;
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
        $cart = Cart::query()
            ->firstOrCreate(['user_id' => $request->user()->id])
            ->load(['items.product.store', 'items.product.category', 'items.product.petType', 'items.product.medicineDetail']);

        return response()->json([
            'data' => $cart->items->map(fn (CartItem $item) => [
                'id' => $item->id,
                'productId' => $item->product_id,
                'qty' => $item->qty,
                'product' => $item->product ? new ProductResource($item->product) : null,
            ])->values()->all(),
        ]);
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
    public function checkout(CheckoutRequest $request, CreateMultiStoreOrderAction $checkoutAction): JsonResponse
    {
        $order = $checkoutAction->handle($request->user(), $request->validated());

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
        $orders = Order::query()
            ->where('user_id', $request->user()->id)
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

        return response()->json([
            'data' => OrderResource::collection($orders),
        ]);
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

        DB::transaction(function () use ($order): void {
            $order->update([
                'payment_status' => PaymentStatus::Paid,
                'paid_at' => now(),
                'payment_reference' => 'CONF-'.strtoupper(substr($order->order_number, -6)),
            ]);

            $order->storeOrders()
                ->where('status', OrderStatus::AwaitingPayment)
                ->update(['status' => OrderStatus::Processing]);

            $order->paymentTransactions()->update([
                'status' => 'settled',
                'paid_at' => now(),
            ]);
        });

        $order->load([
            'storeOrders.store:id,name,type',
            'storeOrders.items.product:id,visual_key,category_id,pet_type_id',
            'storeOrders.items.product.category:id,name',
            'storeOrders.items.product.petType:id,name',
            'storeOrders.items.product.medicineDetail:id,product_id,doctor_label_number',
        ]);

        return response()->json([
            'data' => new OrderResource($order),
            'message' => 'Pembayaran pesanan berhasil dikonfirmasi.',
        ]);
    }

    /**
     * Allow customer to mark a shipped store sub-order as completed.
     */
    public function completeStoreOrder(StoreOrder $storeOrder): JsonResponse
    {
        Gate::authorize('completeAsBuyer', $storeOrder);

        if ($storeOrder->status === OrderStatus::Completed) {
            return response()->json(['message' => 'Sub-pesanan sudah berstatus selesai.'], 422);
        }

        $storeOrder->update([
            'status' => OrderStatus::Completed,
            'completed_at' => now(),
        ]);

        $storeOrder->load(['order', 'store:id,name,type', 'items.product:id,visual_key']);

        return response()->json([
            'data' => new StoreOrderResource($storeOrder),
            'message' => 'Pesanan toko dikonfirmasi selesai.',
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
