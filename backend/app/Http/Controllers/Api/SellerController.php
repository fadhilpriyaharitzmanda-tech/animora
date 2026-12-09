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
use App\Notifications\PlatformStatusNotification;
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
    public function dashboard(Request $request): JsonResponse
    {
        /** @var Store|null $store */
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

        $paidRevenue = $orders
            ->filter(fn (StoreOrder $so) => $so->order?->payment_status === PaymentStatus::Paid && $so->status !== OrderStatus::Cancelled)
            ->sum('subtotal');

        $pendingMedicinesCount = $products
            ->filter(fn (Product $p) => $p->is_medicine && $p->medicineDetail?->approval_status === ApprovalStatus::Pending)
            ->count();

        return response()->json([
            'data' => [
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
                ],
                'metrics' => [
                    'totalProducts' => $products->count(),
                    'pendingMedicines' => $pendingMedicinesCount,
                    'totalOrders' => $orders->count(),
                    'paidRevenue' => $paidRevenue,
                ],
                'products' => ProductResource::collection($products),
                'orders' => StoreOrderResource::collection($orders),
            ],
        ]);
    }

    /**
     * Update store profile details or resubmit verification documents.
     */
    public function updateStore(Request $request): JsonResponse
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

        return response()->json([
            'data' => $store->fresh(),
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
    public function storeProduct(StoreProductRequest $request): JsonResponse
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
    public function updateProduct(Request $request, Product $product): JsonResponse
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

        $product->update($validated);
        $product->load(['store', 'category', 'petType', 'medicineDetail']);

        return response()->json([
            'data' => new ProductResource($product),
            'message' => 'Produk berhasil diperbarui.',
        ]);
    }

    /**
     * Soft delete a product owned by the merchant store.
     */
    public function destroyProduct(Product $product): JsonResponse
    {
        Gate::authorize('delete', $product);

        $product->delete();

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
        $storeOrder->load(['order', 'store:id,name,type', 'items.product:id,visual_key']);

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
