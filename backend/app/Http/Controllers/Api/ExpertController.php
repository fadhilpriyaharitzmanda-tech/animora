<?php

namespace App\Http\Controllers\Api;

use App\Enums\ConsultationStatus;
use App\Enums\ConsultationType;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ConsultationResource;
use App\Http\Resources\ExpertResource;
use App\Models\Consultation;
use App\Models\ExpertProfile;
use App\Models\User;
use App\Notifications\PlatformStatusNotification;
use App\Services\CatalogCacheService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ExpertController extends Controller
{
    /**
     * Return expert dashboard summary, consultation inbox, and hire bookings.
     */
    public function dashboard(Request $request): JsonResponse
    {
        $payload = $this->buildDashboardData($request->user());

        if ($payload === null) {
            return response()->json(['message' => 'Profil Ahli Pakar tidak ditemukan.'], 404);
        }

        return response()->json([
            'data' => $payload,
        ]);
    }

    /**
     * Build expert dashboard data array shared with workspace login bundle.
     *
     * @return array<string, mixed>|null
     */
    public function buildDashboardData(User $user): ?array
    {
        /** @var ExpertProfile|null $profile */
        $profile = $user->expertProfile()->with(['user:id,name', 'petTypes:id,name'])->first();

        if (! $profile) {
            return null;
        }

        $consultations = Consultation::query()
            ->where('expert_profile_id', $profile->id)
            ->with([
                'user:id,name',
                'aiDiagnosis.recommendedProducts',
                'messages' => fn ($q) => $q->with([
                    'recommendedProduct:id,name,price,is_medicine',
                    'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
                ])->orderBy('created_at')->orderBy('id'),
            ])
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->get();

        $consultations->each(fn (Consultation $consultation) => $consultation->setRelation('expertProfile', $profile));

        return [
            'profile' => (new ExpertResource($profile))->resolve(),
            'chats' => ConsultationResource::collection($consultations->where('type', ConsultationType::Chat)->values())->resolve(),
            'hires' => ConsultationResource::collection($consultations->where('type', ConsultationType::Hire)->values())->resolve(),
        ];
    }

    /**
     * Update expert service bio, schedule summary, availability, and consultation rates.
     */
    public function updateProfile(Request $request, CatalogCacheService $cache): JsonResponse
    {
        /** @var ExpertProfile|null $profile */
        $profile = $request->user()->expertProfile()->first();

        if (! $profile) {
            return response()->json(['message' => 'Profil Ahli Pakar tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'specialty' => ['sometimes', 'string', 'min:2', 'max:150'],
            'bio' => ['sometimes', 'string', 'max:2000'],
            'schedule_summary' => ['sometimes', 'string', 'max:150'],
            'chat_rate' => ['sometimes', 'integer', 'min:0'],
            'hire_rate' => ['sometimes', 'integer', 'min:0'],
            'is_available' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['name'])) {
            $request->user()->update(['name' => trim($validated['name'])]);
            unset($validated['name']);
        }

        if (isset($validated['specialty'])) {
            $validated['specialty'] = trim($validated['specialty']);
        }

        if ($validated !== []) {
            $profile->update($validated);
        }

        $profile->load(['user:id,name', 'petTypes:id,name']);
        $cache->forgetExperts();

        return response()->json([
            'data' => new ExpertResource($profile),
            'message' => 'Profil Ahli Pakar berhasil diperbarui.',
        ]);
    }

    /**
     * Approve a customer's hire booking request.
     */
    public function approveConsultation(Consultation $consultation): JsonResponse
    {
        Gate::authorize('manageAsExpert', $consultation);

        if ($consultation->status !== ConsultationStatus::Requested) {
            return response()->json(['message' => 'Hanya pengajuan berstatus pending yang dapat disetujui.'], 422);
        }

        $consultation->update([
            'status' => ConsultationStatus::ApprovedByExpert,
        ]);

        $consultation->loadMissing('user');
        $consultation->user?->notify(new PlatformStatusNotification(
            title: 'Pengajuan Hire Disetujui Pakar',
            message: "Permintaan layanan {$consultation->consultation_code} telah disetujui. Silakan lanjutkan pembayaran.",
            category: 'consultation',
            meta: ['consultation_id' => $consultation->id],
        ));

        $this->loadConsultationRelations($consultation);

        return response()->json([
            'data' => new ConsultationResource($consultation),
            'message' => 'Pengajuan hire pakar disetujui.',
        ]);
    }

    /**
     * Reject a customer's hire booking request.
     */
    public function rejectConsultation(Request $request, Consultation $consultation): JsonResponse
    {
        Gate::authorize('manageAsExpert', $consultation);

        if ($consultation->status !== ConsultationStatus::Requested) {
            return response()->json(['message' => 'Pengajuan ini sudah diproses sebelumnya.'], 422);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $consultation->update([
            'status' => ConsultationStatus::Rejected,
            'notes' => trim(($consultation->notes ?? '').(! empty($validated['reason']) ? "\nCatatan Pakar: ".$validated['reason'] : '')),
        ]);

        $consultation->loadMissing('user');
        $consultation->user?->notify(new PlatformStatusNotification(
            title: 'Pengajuan Hire Ditolak',
            message: "Permintaan layanan {$consultation->consultation_code} belum dapat diterima oleh pakar saat ini.",
            category: 'consultation',
            meta: ['consultation_id' => $consultation->id],
        ));

        $this->loadConsultationRelations($consultation);

        return response()->json([
            'data' => new ConsultationResource($consultation),
            'message' => 'Pengajuan hire ditolak.',
        ]);
    }

    /**
     * Transition a paid and approved hire booking into an active session.
     */
    public function startConsultation(Consultation $consultation): JsonResponse
    {
        Gate::authorize('manageAsExpert', $consultation);

        if ($consultation->status === ConsultationStatus::Active) {
            $this->loadConsultationRelations($consultation);

            return response()->json([
                'data' => new ConsultationResource($consultation),
                'message' => 'Sesi pendampingan sudah aktif.',
            ]);
        }

        if (! in_array($consultation->status, [ConsultationStatus::ApprovedByExpert, ConsultationStatus::AwaitingPayment], true)) {
            return response()->json([
                'message' => 'Sesi hanya dapat dimulai setelah pengajuan disetujui.',
            ], 422);
        }

        if ($consultation->payment_status !== PaymentStatus::Paid) {
            return response()->json([
                'message' => 'Menunggu pembayaran user sebelum sesi pendampingan dapat dimulai.',
            ], 422);
        }

        $consultation->update([
            'status' => ConsultationStatus::Active,
            'started_at' => $consultation->started_at ?? now(),
        ]);

        $this->loadConsultationRelations($consultation);

        return response()->json([
            'data' => new ConsultationResource($consultation),
            'message' => 'Sesi pendampingan dimulai.',
        ]);
    }

    /**
     * Mark an active consultation or hire session as completed.
     */
    public function completeConsultation(Consultation $consultation): JsonResponse
    {
        Gate::authorize('manageAsExpert', $consultation);

        if ($consultation->status !== ConsultationStatus::Active) {
            return response()->json([
                'message' => 'Hanya sesi yang sedang berjalan yang dapat ditandai selesai.',
            ], 422);
        }

        $consultation->update([
            'status' => ConsultationStatus::Completed,
            'ended_at' => now(),
        ]);

        $consultation->loadMissing('user');
        $consultation->user?->notify(new PlatformStatusNotification(
            title: 'Sesi Konsultasi Selesai',
            message: "Sesi {$consultation->consultation_code} telah ditandai selesai oleh Ahli Pakar.",
            category: 'consultation',
            meta: ['consultation_id' => $consultation->id],
        ));

        $this->loadConsultationRelations($consultation);

        return response()->json([
            'data' => new ConsultationResource($consultation),
            'message' => 'Sesi konsultasi pakar ditandai selesai.',
        ]);
    }

    /**
     * Eager load consistent consultation details and messages for expert dashboard responses.
     */
    private function loadConsultationRelations(Consultation $consultation): void
    {
        $consultation->load([
            'user:id,name',
            'expertProfile.user:id,name',
            'aiDiagnosis.recommendedProducts',
            'messages' => fn ($q) => $q->with([
                'recommendedProduct:id,name,price,is_medicine',
                'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
            ])->orderBy('created_at')->orderBy('id'),
        ]);
    }
}
