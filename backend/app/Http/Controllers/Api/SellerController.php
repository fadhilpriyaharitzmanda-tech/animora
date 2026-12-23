<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApprovalStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StoreType;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductRequest;
use App\Http\Resources\ProductResource;
use App\Http\Resources\StoreOrderResource;
use App\Models\Category;
use App\Models\MedicineDetail;
use App\Models\Product;
use App\Models\Store;
use App\Models\StoreOrder;
use App\Models\StorePayout;
use App\Models\User;
use App\Notifications\PlatformStatusNotification;
use App\Services\CatalogCacheService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class SellerController extends Controller
{
    /**
     * Return merchant store dashboard metrics, verification state, products, and sub-orders.
     */
    public function dashboard(Request $request, CatalogCacheService $cache): JsonResponse
    {
        $payload = $this->buildDashboardData($request->user(), $cache);

        if ($payload === null) {
            return response()->json(['message' => 'Profil toko tidak ditemukan.'], 404);
        }

        return response()->json([
            'data' => $payload,
        ]);
    }

    /**
     * Build merchant store dashboard data array shared with workspace login bundle.
     *
     * @return array<string, mixed>|null
     */
    public function buildDashboardData(User $user, CatalogCacheService $cache): ?array
    {
        /** @var Store|null $store */
        $store = $user->store()->first();

        if (! $store) {
            return null;
        }

        $products = Product::query()
            ->where('store_id', $store->id)
            ->with('medicineDetail')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $products->each(fn (Product $product) => $product->setRelation('store', $store));
        $cache->attachCategoryAndPetType($products);

        $orders = StoreOrder::query()
            ->where('store_id', $store->id)
            ->with([
                'order:id,order_number,payment_status,shipping_recipient_name,shipping_city',
                'items.product:id,visual_key,category_id,pet_type_id',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $petTypesById = $cache->getPetTypes()->keyBy('id');
        $orders->each(function (StoreOrder $storeOrder) use ($store, $petTypesById): void {
            $storeOrder->setRelation('store', $store);
            $storeOrder->items->each(function ($item) use ($petTypesById): void {
                if ($item->product) {
                    $item->product->setRelation(
                        'petType',
                        $item->product->pet_type_id ? $petTypesById->get($item->product->pet_type_id) : null,
                    );
                }
            });
        });

        $paidOrders = $orders->filter(
            fn (StoreOrder $so) => $so->order?->payment_status === PaymentStatus::Paid && $so->status !== OrderStatus::Cancelled
        );

        $paidRevenue = (int) $paidOrders->sum(fn (StoreOrder $so) => (int) $so->subtotal + (int) $so->shipping_cost);

        $escrowHeldAmount = (int) $paidOrders
            ->filter(fn (StoreOrder $so) => $so->status !== OrderStatus::Completed)
            ->sum(fn (StoreOrder $so) => (int) $so->subtotal + (int) $so->shipping_cost);

        $payouts = StorePayout::query()
            ->where('store_id', $store->id)
            ->with(['storeOrder:id,order_id,invoice_code', 'storeOrder.order:id,order_number'])
            ->orderByDesc('created_at')
            ->get();

        $pendingPayoutAmount = (int) $payouts->where('status', 'pending')->sum('amount');
        $disbursedPayoutAmount = (int) $payouts->where('status', 'processed')->sum('amount');

        $pendingMedicinesCount = $products
            ->filter(fn (Product $p) => $p->is_medicine && $p->medicineDetail?->approval_status === ApprovalStatus::Pending)
            ->count();

        return [
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
                'type' => $store->type->value,
                'city' => $store->city,
                'mainCategory' => $store->main_category,
                'licenseNumber' => $store->license_number,
                'vetSupervisor' => $store->vet_supervisor_name,
                'verificationStatus' => $store->verification_status->value,
                'rejectionReason' => $store->rejection_reason,
                'isActive' => $store->is_active,
                'bankName' => $store->payout_bank_name ?: 'BCA',
                'bankAccount' => $store->payout_account_number ?: '',
                'bankHolder' => $store->payout_account_holder ?: ($user->name ?? $store->name),
            ],
            'metrics' => [
                'totalProducts' => $products->count(),
                'pendingMedicines' => $pendingMedicinesCount,
                'totalOrders' => $orders->count(),
                'paidRevenue' => $paidRevenue,
                'escrowHeldAmount' => $escrowHeldAmount,
                'pendingPayoutAmount' => $pendingPayoutAmount,
                'disbursedPayoutAmount' => $disbursedPayoutAmount,
            ],
            'products' => ProductResource::collection($products)->resolve(),
            'orders' => StoreOrderResource::collection($orders)->resolve(),
            'payouts' => $payouts->map(fn (StorePayout $payout) => [
                'id' => $payout->id,
                'storeOrderId' => $payout->store_order_id,
                'invoiceCode' => $payout->storeOrder?->invoice_code,
                'orderNumber' => $payout->storeOrder?->order?->order_number,
                'amount' => $payout->amount,
                'bankName' => $payout->bank_name,
                'accountNumber' => $payout->account_number,
                'accountHolder' => $payout->account_holder,
                'status' => $payout->status,
                'processedAt' => $payout->processed_at?->toIso8601String(),
                'createdAt' => $payout->created_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }

    /**
     * Update store profile details, bank payout settings, or resubmit verification documents.
     */
    public function updateStore(Request $request, CatalogCacheService $cache): JsonResponse
    {
        /** @var Store|null $store */
        $store = $request->user()->store()->first();

        if (! $store) {
            return response()->json(['message' => 'Profil toko tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'city' => ['sometimes', 'string', 'max:80'],
            'main_category' => ['nullable', 'string', 'max:60'],
            'license_number' => ['nullable', 'string', 'max:100'],
            'vet_supervisor_name' => ['nullable', 'string', 'max:120'],
            'payout_bank_name' => ['nullable', 'string', 'max:60'],
            'payout_account_number' => ['nullable', 'string', 'max:60'],
            'payout_account_holder' => ['nullable', 'string', 'max:120'],
            'verification_document' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        if ($request->hasFile('verification_document')) {
            $validated['verification_document_path'] = $request->file('verification_document')?->store('verifications', 'local');
            if ($store->type === StoreType::Medicine && $store->verification_status === VerificationStatus::Rejected) {
                $validated['verification_status'] = VerificationStatus::Pending;
                $validated['rejection_reason'] = null;
            }
        }

        $store->update($validated);

        if (
            array_key_exists('payout_bank_name', $validated)
            || array_key_exists('payout_account_number', $validated)
            || array_key_exists('payout_account_holder', $validated)
        ) {
            StorePayout::query()
                ->where('store_id', $store->id)
                ->where('status', 'pending')
                ->update([
                    'bank_name' => $store->payout_bank_name ?: 'BCA',
                    'account_number' => $store->payout_account_number ?: 'Belum diatur toko',
                    'account_holder' => $store->payout_account_holder ?: ($request->user()->name ?? $store->name),
                ]);
        }

        $fresh = $store->fresh();
        $cache->forgetProducts();

        return response()->json([
            'data' => [
                'id' => $fresh->id,
                'name' => $fresh->name,
                'city' => $fresh->city,
                'bankName' => $fresh->payout_bank_name ?: 'BCA',
                'bankAccount' => $fresh->payout_account_number ?: '',
                'bankHolder' => $fresh->payout_account_holder ?: ($request->user()->name ?? $fresh->name),
            ],
            'message' => 'Profil toko berhasil diperbarui.',
        ]);
    }

    /**
     * List all products belonging to the authenticated merchant's store.
     */
    public function products(Request $request): JsonResponse
    {
        $store = $request->user()->store()->first();

        if (! $store) {
            return response()->json(['message' => 'Profil toko tidak ditemukan.'], 404);
        }

        $products = Product::query()
            ->where('store_id', $store->id)
            ->with(['store:id,name,type,verification_status,is_active', 'category:id,name', 'petType:id,name', 'medicineDetail'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => ProductResource::collection($products),
        ]);
    }

    /**
     * Create a new general or doctor-labeled medicine product enforcing zero-trust RBAC policies.
     */
    public function storeProduct(StoreProductRequest $request, CatalogCacheService $cache): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $validated = $request->validated();
        $category = Category::query()->findOrFail($validated['category_id']);
        $isMedicine = (bool) ($validated['is_medicine'] ?? false) || $category->is_medicine_category;

        if ($isMedicine) {
            Gate::authorize('createMedicine', Product::class);

            if (
                empty($validated['doctor_label_number']) ||
                empty($validated['active_ingredients']) ||
                empty($validated['dosage_instruction']) ||
                empty($validated['warnings'])
            ) {
                return response()->json([
                    'message' => 'Produk obat wajib melengkapi nomor label dokter, kandungan aktif, dosis, dan peringatan keamanan.',
                ], 422);
            }
        }

        /** @var Store $store */
        $store = $request->user()->store()->firstOrFail();

        $imagePath = $request->hasFile('image')
            ? $request->file('image')?->store('products', 'public')
            : null;

        $labelImagePath = $request->hasFile('doctor_label_image')
            ? $request->file('doctor_label_image')?->store('medicine-labels', 'local')
            : ($validated['doctor_label_image_path'] ?? 'medicine-labels/label-dokter.jpg');

        $product = DB::transaction(function () use ($validated, $store, $isMedicine, $imagePath, $labelImagePath): Product {
            $product = Product::query()->create([
                'store_id' => $store->id,
                'category_id' => $validated['category_id'],
                'pet_type_id' => $validated['pet_type_id'],
                'name' => $validated['name'],
                'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(5)),
                'short_description' => $validated['short_description'] ?? Str::limit($validated['description'], 180),
                'description' => $validated['description'],
                'specs' => $validated['specs'] ?? null,
                'price' => $validated['price'],
                'stock' => $validated['stock'],
                'image_path' => $imagePath,
                'visual_key' => $validated['visual_key'] ?? ($isMedicine ? 'medicine-dropper' : 'food-cat'),
                'is_medicine' => $isMedicine,
                'is_new' => (bool) ($validated['is_new'] ?? true),
                'is_active' => true,
            ]);

            if ($isMedicine) {
                MedicineDetail::query()->create([
                    'product_id' => $product->id,
                    'doctor_label_number' => $validated['doctor_label_number'],
                    'doctor_label_image_path' => (string) $labelImagePath,
                    'verified_doctor_name' => $validated['verified_doctor_name'] ?? $store->vet_supervisor_name,
                    'active_ingredients' => $validated['active_ingredients'],
                    'dosage_instruction' => $validated['dosage_instruction'],
                    'warnings' => $validated['warnings'],
                    'approval_status' => ApprovalStatus::Pending,
                ]);
            }

            return $product->load(['store', 'category', 'petType', 'medicineDetail']);
        });

        $cache->forgetProducts();

        return response()->json([
            'data' => new ProductResource($product),
            'message' => $isMedicine
                ? 'Produk obat diajukan dan menunggu verifikasi label dokter oleh Admin.'
                : 'Produk toko berhasil ditambahkan ke katalog.',
        ], 201);
    }

    /**
     * Update an existing store product while blocking unauthorized medicine escalation.
     */
    public function updateProduct(Request $request, Product $product, CatalogCacheService $cache): JsonResponse
    {
        Gate::authorize('update', $product);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:160'],
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'pet_type_id' => ['sometimes', 'integer', 'exists:pet_types,id'],
            'short_description' => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'string', 'max:5000'],
            'specs' => ['nullable', 'array'],
            'price' => ['sometimes', 'integer', 'min:100'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'is_medicine' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        if (! empty($validated['category_id'])) {
            $targetCategory = Category::query()->findOrFail($validated['category_id']);
            if ($targetCategory->is_medicine_category) {
                Gate::authorize('createMedicine', Product::class);
            }
        }

        if (! empty($validated['is_medicine'])) {
            Gate::authorize('createMedicine', Product::class);
        }

        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')?->store('products', 'public');
        }
        unset($validated['image']);

        $product->update($validated);
        $product->load(['store', 'category', 'petType', 'medicineDetail']);
        $cache->forgetProducts();

        return response()->json([
            'data' => new ProductResource($product),
            'message' => 'Produk berhasil diperbarui.',
        ]);
    }

    /**
     * Soft delete a product owned by the merchant store.
     */
    public function destroyProduct(Product $product, CatalogCacheService $cache): JsonResponse
    {
        Gate::authorize('delete', $product);

        $product->delete();
        $cache->forgetProducts();

        return response()->json([
            'message' => 'Produk berhasil dihapus dari toko.',
        ]);
    }

    /**
     * List all sub-orders received by the merchant store.
     */
    public function orders(Request $request): JsonResponse
    {
        $store = $request->user()->store()->first();

        if (! $store) {
            return response()->json(['message' => 'Profil toko tidak ditemukan.'], 404);
        }

        $orders = StoreOrder::query()
            ->where('store_id', $store->id)
            ->with([
                'order:id,order_number,payment_status,shipping_recipient_name,shipping_city',
                'store:id,name,type',
                'items.product:id,visual_key,category_id,pet_type_id',
                'items.product.petType:id,name',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => StoreOrderResource::collection($orders),
        ]);
    }

    /**
     * Move a store sub-order into processing once paid or COD.
     */
    public function processOrder(StoreOrder $storeOrder): JsonResponse
    {
        Gate::authorize('manageAsSeller', $storeOrder);

        $storeOrder->loadMissing('order');

        if ($storeOrder->order?->payment_status !== PaymentStatus::Paid && $storeOrder->order?->payment_method?->value !== 'cod') {
            return response()->json([
                'message' => 'Menunggu konfirmasi pembayaran pembeli sebelum diproses.',
            ], 422);
        }

        $storeOrder->update(['status' => OrderStatus::Processing]);
        $storeOrder->load(['order.user', 'store:id,name,type', 'items.product:id,visual_key']);

        $storeName = $storeOrder->store?->name ?? 'Penjual';
        $storeOrder->order?->user?->notify(new PlatformStatusNotification(
            title: 'Pesanan Sedang Dikemas',
            message: "Sub-pesanan {$storeOrder->invoice_code} sedang disiapkan oleh {$storeName}.",
            category: 'order',
            meta: ['store_order_id' => $storeOrder->id],
        ));

        return response()->json([
            'data' => new StoreOrderResource($storeOrder),
            'message' => 'Pesanan toko ditandai sedang diproses.',
        ]);
    }

    /**
     * Mark a store sub-order as shipped with courier name and tracking number.
     */
    public function shipOrder(Request $request, StoreOrder $storeOrder): JsonResponse
    {
        Gate::authorize('manageAsSeller', $storeOrder);

        $validated = $request->validate([
            'courier_name' => ['required', 'string', 'max:60'],
            'tracking_number' => ['required', 'string', 'max:80'],
        ]);

        $storeOrder->update([
            'status' => OrderStatus::Shipped,
            'courier_name' => $validated['courier_name'],
            'tracking_number' => $validated['tracking_number'],
            'shipped_at' => now(),
        ]);

        $storeOrder->loadMissing('order.user');
        $storeOrder->order?->user?->notify(new PlatformStatusNotification(
            title: 'Pesanan Dikirim',
            message: "Sub-pesanan {$storeOrder->invoice_code} telah dikirim melalui {$validated['courier_name']} ({$validated['tracking_number']}).",
            category: 'order',
            meta: ['store_order_id' => $storeOrder->id],
        ));

        $storeOrder->load(['order', 'store:id,name,type', 'items.product:id,visual_key']);

        return response()->json([
            'data' => new StoreOrderResource($storeOrder),
            'message' => 'Nomor resi berhasil disimpan dan status pesanan menjadi dikirim.',
        ]);
    }
}
