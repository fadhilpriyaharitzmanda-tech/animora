<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApprovalStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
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
use App\Models\StoreOrder;
use App\Models\StorePayout;
use App\Notifications\PlatformStatusNotification;
use App\Services\CatalogCacheService;
use App\Services\EscrowPayoutService;
use App\Services\VerificationAuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    /**
     * Return all Admin dashboard queues, products, and master filters in one response.
     */
    public function dashboard(CatalogCacheService $cache): JsonResponse
    {
        return response()->json([
            'data' => $this->buildDashboardData($cache),
        ]);
    }

    /**
     * Build the combined Admin dashboard payload shared with the workspace bootstrap.
     *
     * @return array<string, mixed>
     */
    public function buildDashboardData(CatalogCacheService $cache): array
    {
        $verifications = $this->buildVerificationsPayload();
        $transactions = $this->buildTransactionsPayload(includeOrders: false);

        return [
            'stores' => $verifications['stores'],
            'medicines' => $verifications['medicines'],
            'experts' => $verifications['experts'],
            'disputes' => $transactions['disputes'],
            'payouts' => $transactions['payouts'],
            'escrowOrders' => $transactions['escrowOrders'],
            'escrowSummary' => $transactions['escrowSummary'],
            'products' => $this->buildProductsPayload($cache),
            'categories' => $cache->getCategories()->values()->all(),
            'petTypes' => $cache->getPetTypes()->values()->all(),
        ];
    }

    /**
     * Return all Admin verification queues: medicine stores, doctor-labeled medicines, and experts.
     */
    public function verifications(): JsonResponse
    {
        return response()->json([
            'data' => $this->buildVerificationsPayload(),
        ]);
    }

    /**
     * Query and format Admin verification queues.
     *
     * @return array{
     *     stores: array<int, array<string, mixed>>,
     *     medicines: array<int, array<string, mixed>>,
     *     experts: array<int, array<string, mixed>>
     * }
     */
    private function buildVerificationsPayload(): array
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

        return [
            'stores' => $stores->values()->all(),
            'medicines' => $medicines->values()->all(),
            'experts' => $experts->values()->all(),
        ];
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
    public function products(CatalogCacheService $cache): JsonResponse
    {
        return response()->json([
            'data' => $this->buildProductsPayload($cache),
        ]);
    }

    /**
     * Query and transform all products using cached master lookups.
     *
     * @return array<int, array<string, mixed>>
     */
    private function buildProductsPayload(CatalogCacheService $cache): array
    {
        $products = Product::query()
            ->with(['store:id,name,type,verification_status,is_active', 'medicineDetail'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $cache->attachCategoryAndPetType($products);

        return ProductResource::collection($products)->resolve();
    }

    /**
     * Toggle active catalog status on any product for platform moderation.
     */
    public function toggleProductActive(Product $product, CatalogCacheService $cache): JsonResponse
    {
        $product->update(['is_active' => ! $product->is_active]);
        $product->load(['store', 'category', 'petType', 'medicineDetail']);
        $cache->forgetProducts();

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
        return response()->json([
            'data' => $this->buildTransactionsPayload(includeOrders: true),
        ]);
    }

    /**
     * Query and format disputes, payouts, escrow summary, and optional recent orders.
     *
     * @return array<string, mixed>
     */
    private function buildTransactionsPayload(bool $includeOrders): array
    {
        $orders = $includeOrders
            ? Order::query()
                ->with(['storeOrders.store:id,name,type', 'storeOrders.items.product:id,visual_key'])
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(50)
                ->get()
            : collect();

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
            ->with(['storeOrder:id,order_id,invoice_code', 'storeOrder.order:id,order_number', 'store:id,name,type,payout_bank_name,payout_account_number,payout_account_holder'])
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (StorePayout $payout) => [
                'id' => $payout->id,
                'storeOrderId' => $payout->store_order_id,
                'invoiceCode' => $payout->storeOrder?->invoice_code,
                'orderNumber' => $payout->storeOrder?->order?->order_number,
                'recipientName' => $payout->recipient_name_snapshot ?: ($payout->store?->name ?: $payout->account_holder),
                'roleLabel' => $payout->role_label_snapshot ?: ($payout->store?->type === StoreType::Medicine ? 'Penjual Obat' : 'Mitra'),
                'bankName' => $payout->bank_name,
                'accountNumber' => $payout->account_number,
                'accountHolder' => $payout->account_holder,
                'bankInfo' => "{$payout->bank_name} ··· {$payout->account_number}",
                'amount' => $payout->amount,
                'status' => $payout->status,
                'processedAt' => $payout->processed_at?->toIso8601String(),
                'createdAt' => $payout->created_at?->toIso8601String(),
            ]);

        $heldStoreOrders = StoreOrder::query()
            ->whereHas('order', fn ($q) => $q->where('payment_status', PaymentStatus::Paid))
            ->whereNotIn('status', [OrderStatus::Completed->value, OrderStatus::Cancelled->value])
            ->with(['order:id,order_number,shipping_recipient_name,paid_at', 'store:id,name,type'])
            ->orderByDesc('created_at')
            ->get();

        $paidHeldTotal = (int) $heldStoreOrders->sum(fn (StoreOrder $so) => (int) $so->subtotal + (int) $so->shipping_cost);
        $pendingPayoutTotal = (int) $payouts->where('status', 'pending')->sum('amount');
        $processedPayoutTotal = (int) $payouts->where('status', 'processed')->sum('amount');

        $escrowOrders = $heldStoreOrders->map(fn (StoreOrder $so) => [
            'id' => $so->id,
            'orderNumber' => $so->order?->order_number,
            'invoiceCode' => $so->invoice_code,
            'storeName' => $so->store?->name,
            'storeType' => $so->store?->type?->value,
            'buyerName' => $so->order?->shipping_recipient_name,
            'status' => $so->status?->value,
            'amount' => (int) $so->subtotal + (int) $so->shipping_cost,
            'paidAt' => $so->order?->paid_at?->toIso8601String(),
        ]);

        $payload = [
            'escrowOrders' => $escrowOrders->values()->all(),
            'escrowSummary' => [
                'paidHeldTotal' => $paidHeldTotal,
                'paidHeldCount' => $escrowOrders->count(),
                'pendingPayoutTotal' => $pendingPayoutTotal,
                'pendingPayoutCount' => $payouts->where('status', 'pending')->count(),
                'processedPayoutTotal' => $processedPayoutTotal,
            ],
            'disputes' => $disputes->values()->all(),
            'payouts' => $payouts->values()->all(),
        ];

        if ($includeOrders) {
            $payload['orders'] = OrderResource::collection($orders)->resolve();
        }

        return $payload;
    }

    /**
     * Resolve an order dispute opened by a buyer.
     */
    public function resolveDispute(
        Request $request,
        OrderDispute $orderDispute,
        EscrowPayoutService $escrowPayouts,
    ): JsonResponse {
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

        if ($validated['status'] === 'resolved_release') {
            $orderDispute->loadMissing('storeOrder.order');
            if ($orderDispute->storeOrder) {
                if ($orderDispute->storeOrder->status !== OrderStatus::Completed) {
                    $orderDispute->storeOrder->update([
                        'status' => OrderStatus::Completed,
                        'completed_at' => now(),
                    ]);
                }
                $escrowPayouts->releaseForStoreOrder($orderDispute->storeOrder);
            }
        }

        return response()->json([
            'data' => $orderDispute->fresh(),
            'message' => 'Status komplain pesanan diperbarui.',
        ]);
    }

    /**
     * Process a pending store or expert payout disbursement and notify recipient.
     */
    public function processPayout(Request $request, StorePayout $storePayout): JsonResponse
    {
        if ($storePayout->status === 'processed') {
            return response()->json(['message' => 'Pencairan dana ini sudah diproses sebelumnya.'], 422);
        }

        $storePayout->loadMissing(['recipient', 'store.owner', 'storeOrder:id,invoice_code,order_id']);

        $storePayout->update([
            'status' => 'processed',
            'processed_by' => $request->user()->id,
            'processed_at' => now(),
        ]);

        $recipient = $storePayout->recipient ?: $storePayout->store?->owner;
        $formattedAmount = 'Rp '.number_format((int) $storePayout->amount, 0, ',', '.');
        $invoiceText = $storePayout->storeOrder?->invoice_code
            ? " untuk {$storePayout->storeOrder->invoice_code}"
            : '';

        $recipient?->notify(new PlatformStatusNotification(
            title: 'Dana Telah Dicairkan ke Rekening',
            message: "Admin telah mentransfer dana sebesar {$formattedAmount}{$invoiceText} ke rekening {$storePayout->bank_name} ({$storePayout->account_number}).",
            category: 'payout',
            meta: [
                'store_payout_id' => $storePayout->id,
                'store_order_id' => $storePayout->store_order_id,
                'amount' => (int) $storePayout->amount,
            ],
        ));

        return response()->json([
            'data' => $storePayout->fresh(),
            'message' => 'Pencairan dana berhasil ditransfer ke rekening mitra.',
        ]);
    }

    /**
     * List all catalog categories.
     */
    public function categories(CatalogCacheService $cache): JsonResponse
    {
        return response()->json([
            'data' => $cache->getCategories()->values()->all(),
        ]);
    }

    /**
     * Create a new catalog category.
     */
    public function storeCategory(Request $request, CatalogCacheService $cache): JsonResponse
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
        $cache->forgetMasters();

        return response()->json(['data' => $category], 201);
    }

    /**
     * Update an existing catalog category.
     */
    public function updateCategory(Request $request, Category $category, CatalogCacheService $cache): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'is_medicine_category' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $category->update($validated);
        $cache->forgetMasters();

        return response()->json(['data' => $category->fresh()]);
    }

    /**
     * Delete a category if unused.
     */
    public function destroyCategory(Category $category, CatalogCacheService $cache): JsonResponse
    {
        if ($category->products()->exists()) {
            return response()->json(['message' => 'Kategori sedang digunakan produk aktif.'], 422);
        }

        $category->delete();
        $cache->forgetMasters();

        return response()->json(['message' => 'Kategori berhasil dihapus.']);
    }

    /**
     * List all supported pet types.
     */
    public function petTypes(CatalogCacheService $cache): JsonResponse
    {
        return response()->json([
            'data' => $cache->getPetTypes()->values()->all(),
        ]);
    }

    /**
     * Create a new pet type.
     */
    public function storePetType(Request $request, CatalogCacheService $cache): JsonResponse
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
        $cache->forgetMasters();

        return response()->json(['data' => $petType], 201);
    }

    /**
     * Update an existing pet type.
     */
    public function updatePetType(Request $request, PetType $petType, CatalogCacheService $cache): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:60'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $petType->update($validated);
        $cache->forgetMasters();

        return response()->json(['data' => $petType->fresh()]);
    }

    /**
     * Delete an unused pet type.
     */
    public function destroyPetType(PetType $petType, CatalogCacheService $cache): JsonResponse
    {
        if ($petType->products()->exists()) {
            return response()->json(['message' => 'Jenis hewan sedang digunakan produk aktif.'], 422);
        }

        $petType->delete();
        $cache->forgetMasters();

        return response()->json(['message' => 'Jenis hewan berhasil dihapus.']);
    }
}
