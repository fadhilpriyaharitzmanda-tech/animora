<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApprovalStatus;
use App\Enums\StoreType;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\ExpertProfile;
use App\Models\MedicineDetail;
use App\Models\Order;
use App\Models\OrderDispute;
use App\Models\PetType;
use App\Models\Product;
use App\Models\Store;
use App\Models\StorePayout;
use App\Services\VerificationAuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    /**
     * Return all Admin verification queues: medicine stores, doctor-labeled medicines, and experts.
     */
    public function verifications(): JsonResponse
    {
        $stores = Store::query()
            ->with('owner:id,name,email')
            ->where('type', StoreType::Medicine)
            ->orderByRaw("CASE WHEN verification_status = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Store $store) => [
                'id' => $store->id,
                'storeName' => $store->name,
                'ownerName' => $store->owner?->name,
                'email' => $store->owner?->email,
                'type' => $store->type->value,
                'city' => $store->city,
                'licenseNumber' => $store->license_number,
                'vetSupervisor' => $store->vet_supervisor_name,
                'documentName' => $store->verification_document_path ? basename($store->verification_document_path) : null,
                'submittedAt' => $store->created_at?->toIso8601String(),
                'status' => $store->verification_status->value,
                'note' => $store->rejection_reason ?? '',
            ]);

        $medicines = MedicineDetail::query()
            ->with(['product.store:id,name', 'product.petType:id,name'])
            ->orderByRaw("CASE WHEN approval_status = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (MedicineDetail $detail) => [
                'id' => $detail->id,
                'productId' => $detail->product_id,
                'productName' => $detail->product?->name,
                'storeName' => $detail->product?->store?->name,
                'petType' => $detail->product?->petType?->name,
                'price' => $detail->product?->price,
                'stock' => $detail->product?->stock,
                'doctorLabelNumber' => $detail->doctor_label_number,
                'verifiedDoctorName' => $detail->verified_doctor_name,
                'labelImageName' => basename($detail->doctor_label_image_path),
                'activeIngredients' => $detail->active_ingredients,
                'dosage' => $detail->dosage_instruction,
                'warning' => $detail->warnings,
                'submittedAt' => $detail->created_at?->toIso8601String(),
                'status' => $detail->approval_status->value,
                'note' => $detail->rejection_reason ?? '',
            ]);

        $experts = ExpertProfile::query()
            ->with('user:id,name,email')
            ->orderByRaw("CASE WHEN verification_status = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ExpertProfile $expert) => [
                'id' => $expert->id,
                'name' => $expert->user?->name,
                'email' => $expert->user?->email,
                'specialty' => $expert->specialty,
                'specialtyCategory' => $expert->specialty_category,
                'petFocus' => $expert->pet_focus,
                'licenseNumber' => $expert->license_number,
                'documentName' => $expert->certificate_path ? basename($expert->certificate_path) : null,
                'chatRate' => $expert->chat_rate,
                'hireRate' => $expert->hire_rate,
                'submittedAt' => $expert->created_at?->toIso8601String(),
                'status' => $expert->verification_status->value,
                'note' => $expert->rejection_reason ?? '',
            ]);

        return response()->json([
            'data' => [
                'stores' => $stores->values()->all(),
                'medicines' => $medicines->values()->all(),
                'experts' => $experts->values()->all(),
            ],
        ]);
    }

    /**
     * Approve or reject a merchant store application.
     */
    public function decideStore(
        Request $request,
        Store $store,
        VerificationAuditService $auditService,
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in([VerificationStatus::Verified->value, VerificationStatus::Rejected->value])],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $auditService->decideStore(
            store: $store,
            admin: $request->user(),
            status: VerificationStatus::from($validated['status']),
            note: $validated['note'] ?? null,
        );

        return response()->json([
            'data' => [
                'id' => $updated->id,
                'status' => $updated->verification_status->value,
                'note' => $updated->rejection_reason,
            ],
            'message' => 'Keputusan verifikasi toko berhasil disimpan.',
        ]);
    }

    /**
     * Approve or reject a medicine product's veterinary doctor label.
     */
    public function decideMedicine(
        Request $request,
        MedicineDetail $medicineDetail,
        VerificationAuditService $auditService,
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in([ApprovalStatus::Approved->value, ApprovalStatus::Rejected->value])],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $auditService->decideMedicine(
            detail: $medicineDetail,
            admin: $request->user(),
            status: ApprovalStatus::from($validated['status']),
            note: $validated['note'] ?? null,
        );

        return response()->json([
            'data' => [
                'id' => $updated->id,
                'productId' => $updated->product_id,
                'status' => $updated->approval_status->value,
                'note' => $updated->rejection_reason,
            ],
            'message' => 'Keputusan kurasi label dokter obat berhasil disimpan.',
        ]);
    }

    /**
     * Approve or reject an expert certification application.
     */
    public function decideExpert(
        Request $request,
        ExpertProfile $expertProfile,
        VerificationAuditService $auditService,
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in([VerificationStatus::Verified->value, VerificationStatus::Rejected->value])],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $auditService->decideExpert(
            expertProfile: $expertProfile,
            admin: $request->user(),
            status: VerificationStatus::from($validated['status']),
            note: $validated['note'] ?? null,
        );

        return response()->json([
            'data' => [
                'id' => $updated->id,
                'status' => $updated->verification_status->value,
                'note' => $updated->rejection_reason,
            ],
            'message' => 'Keputusan verifikasi Ahli Pakar berhasil disimpan.',
        ]);
    }

    /**
     * List all products including admin-suspended items for catalog moderation.
     */
    public function products(): JsonResponse
    {
        $products = Product::query()
            ->with(['store:id,name,type,verification_status,is_active', 'category:id,name,slug', 'petType:id,name,slug', 'medicineDetail'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => ProductResource::collection($products),
        ]);
    }

    /**
     * Toggle active catalog status on any product for platform moderation.
     */
    public function toggleProductActive(Product $product): JsonResponse
    {
        $product->update(['is_active' => ! $product->is_active]);
        $product->load(['store', 'category', 'petType', 'medicineDetail']);

        return response()->json([
            'data' => new ProductResource($product),
            'message' => $product->is_active ? 'Produk diaktifkan kembali.' : 'Produk ditangguhkan oleh Admin.',
        ]);
    }

    /**
     * List platform orders, open disputes, and merchant/expert payouts for Admin monitoring.
     */
    public function transactions(): JsonResponse
    {
        $orders = Order::query()
            ->with(['storeOrders.store:id,name,type', 'storeOrders.items.product:id,visual_key'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        $disputes = OrderDispute::query()
            ->with(['storeOrder.order:id,order_number', 'storeOrder.store:id,name', 'opener:id,name'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (OrderDispute $dispute) => [
                'id' => $dispute->id,
                'storeOrderId' => $dispute->store_order_id,
                'orderNumber' => $dispute->storeOrder?->order?->order_number,
                'invoiceCode' => $dispute->storeOrder?->invoice_code,
                'buyerName' => $dispute->opener?->name,
                'storeName' => $dispute->storeOrder?->store?->name,
                'reason' => $dispute->reason,
                'description' => $dispute->description,
                'amount' => $dispute->storeOrder?->subtotal ?? 0,
                'status' => $dispute->status,
                'submittedAt' => $dispute->created_at?->translatedFormat('j M Y') ?? 'Baru saja',
            ]);

        $payouts = StorePayout::query()
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (StorePayout $payout) => [
                'id' => $payout->id,
                'recipientName' => $payout->recipient_name_snapshot ?: $payout->account_holder,
                'roleLabel' => $payout->role_label_snapshot ?: 'Mitra',
                'bankInfo' => "{$payout->bank_name} ··· {$payout->account_number}",
                'amount' => $payout->amount,
                'status' => $payout->status,
            ]);

        return response()->json([
            'data' => [
                'orders' => OrderResource::collection($orders),
                'disputes' => $disputes->values()->all(),
                'payouts' => $payouts->values()->all(),
            ],
        ]);
    }

    /**
     * Resolve an order dispute opened by a buyer.
     */
    public function resolveDispute(Request $request, OrderDispute $orderDispute): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:investigating,resolved_refund,resolved_release,closed'],
            'resolution_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $isFinal = str_starts_with($validated['status'], 'resolved_') || $validated['status'] === 'closed';

        $orderDispute->update([
            'status' => $validated['status'],
            'resolution_notes' => $validated['resolution_notes'] ?? $orderDispute->resolution_notes,
            'resolved_by' => $isFinal ? $request->user()->id : null,
            'resolved_at' => $isFinal ? now() : null,
        ]);

        return response()->json([
            'data' => $orderDispute->fresh(),
            'message' => 'Status komplain pesanan diperbarui.',
        ]);
    }

    /**
     * Process a pending store or expert payout disbursement.
     */
    public function processPayout(Request $request, StorePayout $storePayout): JsonResponse
    {
        if ($storePayout->status === 'processed') {
            return response()->json(['message' => 'Pencairan dana ini sudah diproses sebelumnya.'], 422);
        }

        $storePayout->update([
            'status' => 'processed',
            'processed_by' => $request->user()->id,
            'processed_at' => now(),
        ]);

        return response()->json([
            'data' => $storePayout->fresh(),
            'message' => 'Pencairan dana ditandai selesai diproses.',
        ]);
    }

    /**
     * List all catalog categories.
     */
    public function categories(): JsonResponse
    {
        return response()->json([
            'data' => Category::query()->orderBy('sort_order')->get(),
        ]);
    }

    /**
     * Create a new catalog category.
     */
    public function storeCategory(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'is_medicine_category' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $category = Category::query()->create([
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(3)),
            'is_medicine_category' => (bool) ($validated['is_medicine_category'] ?? false),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json(['data' => $category], 201);
    }

    /**
     * Update an existing catalog category.
     */
    public function updateCategory(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'is_medicine_category' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $category->update($validated);

        return response()->json(['data' => $category->fresh()]);
    }

    /**
     * Delete a category if unused.
     */
    public function destroyCategory(Category $category): JsonResponse
    {
        if ($category->products()->exists()) {
            return response()->json(['message' => 'Kategori sedang digunakan produk aktif.'], 422);
        }

        $category->delete();

        return response()->json(['message' => 'Kategori berhasil dihapus.']);
    }

    /**
     * List all supported pet types.
     */
    public function petTypes(): JsonResponse
    {
        return response()->json([
            'data' => PetType::query()->orderBy('sort_order')->get(),
        ]);
    }

    /**
     * Create a new pet type.
     */
    public function storePetType(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $petType = PetType::query()->create([
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(3)),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json(['data' => $petType], 201);
    }

    /**
     * Update an existing pet type.
     */
    public function updatePetType(Request $request, PetType $petType): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:60'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $petType->update($validated);

        return response()->json(['data' => $petType->fresh()]);
    }

    /**
     * Delete an unused pet type.
     */
    public function destroyPetType(PetType $petType): JsonResponse
    {
        if ($petType->products()->exists()) {
            return response()->json(['message' => 'Jenis hewan sedang digunakan produk aktif.'], 422);
        }

        $petType->delete();

        return response()->json(['message' => 'Jenis hewan berhasil dihapus.']);
    }
}
