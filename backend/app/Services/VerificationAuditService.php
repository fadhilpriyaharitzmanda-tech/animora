<?php

namespace App\Services;

use App\Enums\ApprovalStatus;
use App\Enums\VerificationStatus;
use App\Models\ExpertProfile;
use App\Models\MedicineDetail;
use App\Models\Store;
use App\Models\User;
use App\Models\VerificationLog;
use App\Notifications\PlatformStatusNotification;
use Illuminate\Support\Facades\DB;

class VerificationAuditService
{
    public function __construct(private readonly CatalogCacheService $catalogCache) {}

    /**
     * Record Admin approval or rejection decision for a pharmacy/general store.
     */
    public function decideStore(
        Store $store,
        User $admin,
        VerificationStatus $status,
        ?string $note = null,
    ): Store {
        $updated = DB::transaction(function () use ($store, $admin, $status, $note): Store {
            $isApproved = $status === VerificationStatus::Verified;

            $store->update([
                'verification_status' => $status,
                'rejection_reason' => $status === VerificationStatus::Rejected ? $note : null,
                'verified_by' => $admin->id,
                'verified_at' => $isApproved ? now() : null,
            ]);

            VerificationLog::query()->create([
                'verifiable_type' => Store::class,
                'verifiable_id' => $store->id,
                'admin_id' => $admin->id,
                'action' => $isApproved ? 'approved' : 'rejected',
                'notes' => $note,
            ]);

            $store->loadMissing('owner');
            $store->owner?->notify(new PlatformStatusNotification(
                title: $isApproved ? 'Verifikasi Toko Disetujui' : 'Verifikasi Toko Ditolak',
                message: $isApproved
                    ? "Toko {$store->name} telah diverifikasi Admin dan aktif beroperasi."
                    : "Pengajuan toko {$store->name} ditolak: ".($note ?: 'Mohon periksa kelengkapan dokumen.'),
                category: 'verification',
                meta: ['store_id' => $store->id, 'status' => $status->value],
            ));

            return $store->fresh(['owner']);
        });

        $this->catalogCache->forgetProducts();

        return $updated;
    }

    /**
     * Record Admin approval or rejection decision for a medicine doctor-label record.
     */
    public function decideMedicine(
        MedicineDetail $detail,
        User $admin,
        ApprovalStatus $status,
        ?string $note = null,
    ): MedicineDetail {
        $updated = DB::transaction(function () use ($detail, $admin, $status, $note): MedicineDetail {
            $isApproved = $status === ApprovalStatus::Approved;

            $detail->update([
                'approval_status' => $status,
                'rejection_reason' => $status === ApprovalStatus::Rejected ? $note : null,
                'approved_by' => $admin->id,
                'approved_at' => $isApproved ? now() : null,
            ]);

            VerificationLog::query()->create([
                'verifiable_type' => MedicineDetail::class,
                'verifiable_id' => $detail->id,
                'admin_id' => $admin->id,
                'action' => $isApproved ? 'approved' : 'rejected',
                'notes' => $note,
            ]);

            $detail->loadMissing('product.store.owner');
            $product = $detail->product;
            $product?->store?->owner?->notify(new PlatformStatusNotification(
                title: $isApproved ? 'Obat Label Dokter Disetujui' : 'Pengajuan Obat Ditolak',
                message: $isApproved
                    ? "Produk obat {$product->name} telah lulus kurasi label dokter dan tayang di katalog."
                    : "Produk obat {$product->name} perlu revisi: ".($note ?: 'Lampirkan foto label dokter yang jelas.'),
                category: 'medicine_approval',
                meta: ['product_id' => $product?->id, 'status' => $status->value],
            ));

            return $detail->fresh(['product.store']);
        });

        $this->catalogCache->forgetProducts();

        return $updated;
    }

    /**
     * Record Admin approval or rejection decision for an expert profile.
     */
    public function decideExpert(
        ExpertProfile $expertProfile,
        User $admin,
        VerificationStatus $status,
        ?string $note = null,
    ): ExpertProfile {
        $updated = DB::transaction(function () use ($expertProfile, $admin, $status, $note): ExpertProfile {
            $isApproved = $status === VerificationStatus::Verified;

            $expertProfile->update([
                'verification_status' => $status,
                'rejection_reason' => $status === VerificationStatus::Rejected ? $note : null,
                'verified_by' => $admin->id,
                'verified_at' => $isApproved ? now() : null,
            ]);

            VerificationLog::query()->create([
                'verifiable_type' => ExpertProfile::class,
                'verifiable_id' => $expertProfile->id,
                'admin_id' => $admin->id,
                'action' => $isApproved ? 'approved' : 'rejected',
                'notes' => $note,
            ]);

            $expertProfile->loadMissing('user');
            $expertProfile->user?->notify(new PlatformStatusNotification(
                title: $isApproved ? 'Akun Ahli Pakar Terverifikasi' : 'Verifikasi Ahli Pakar Ditolak',
                message: $isApproved
                    ? 'Profil Ahli Pakar Anda telah diverifikasi Admin dan tampil pada direktori Animora.'
                    : 'Pengajuan sertifikasi Ahli Pakar ditolak: '.($note ?: 'Mohon periksa berkas STRV Anda.'),
                category: 'verification',
                meta: ['expert_profile_id' => $expertProfile->id, 'status' => $status->value],
            ));

            return $expertProfile->fresh(['user']);
        });

        $this->catalogCache->forgetExperts();

        return $updated;
    }
}
