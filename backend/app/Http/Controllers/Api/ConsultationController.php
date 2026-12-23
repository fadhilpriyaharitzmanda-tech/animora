<?php

namespace App\Http\Controllers\Api;

use App\Enums\ConsultationStatus;
use App\Enums\ConsultationType;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreConsultationRequest;
use App\Http\Resources\ConsultationMessageResource;
use App\Http\Resources\ConsultationResource;
use App\Models\AiDiagnosis;
use App\Models\Consultation;
use App\Models\ConsultationMessage;
use App\Models\ExpertProfile;
use App\Models\PaymentTransaction;
use App\Notifications\PlatformStatusNotification;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ConsultationController extends Controller
{
    /**
     * List consultation and hire sessions belonging to the authenticated customer.
     */
    public function index(Request $request): JsonResponse
    {
        $consultations = Consultation::query()
            ->where('user_id', $request->user()->id)
            ->with([
                'user:id,name',
                'expertProfile.user:id,name',
                'aiDiagnosis.recommendedProducts',
                'messages' => fn ($q) => $q->with([
                    'recommendedProduct:id,name,price,is_medicine',
                    'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
                ])->orderBy('created_at')->orderBy('id'),
            ])
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => ConsultationResource::collection($consultations),
        ]);
    }

    /**
     * Create a new consultation chat or scheduled hire request with a verified expert.
     */
    public function store(StoreConsultationRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $expert = ExpertProfile::query()->with('user:id,name')->findOrFail($validated['expert_profile_id']);

        if ($expert->verification_status !== VerificationStatus::Verified) {
            return response()->json([
                'message' => 'Ahli Pakar tujuan belum terverifikasi Admin.',
            ], 422);
        }

        if (! empty($validated['ai_diagnosis_id'])) {
            $diagnosis = AiDiagnosis::query()->findOrFail($validated['ai_diagnosis_id']);
            Gate::authorize('view', $diagnosis);
        }

        $type = ConsultationType::from($validated['type']);
        $fee = $type === ConsultationType::Hire ? $expert->hire_rate : $expert->chat_rate;

        if ($type === ConsultationType::Chat) {
            /** @var Consultation|null $existingChat */
            $existingChat = Consultation::query()
                ->where('user_id', $user->id)
                ->where('expert_profile_id', $expert->id)
                ->where('type', ConsultationType::Chat)
                ->where('status', ConsultationStatus::Active)
                ->orderByDesc('updated_at')
                ->orderByDesc('id')
                ->first();

            if ($existingChat) {
                $existingChat = DB::transaction(function () use ($validated, $user, $existingChat): Consultation {
                    $updates = [];
                    if (! empty($validated['ai_diagnosis_id']) && ! $existingChat->ai_diagnosis_id) {
                        $updates['ai_diagnosis_id'] = $validated['ai_diagnosis_id'];
                    }
                    if (! empty($validated['notes']) && empty($existingChat->notes)) {
                        $updates['notes'] = $validated['notes'];
                    }
                    if ($updates !== []) {
                        $existingChat->update($updates);
                    }

                    if (! empty($validated['ai_diagnosis_id'])) {
                        $existingChat->messages()->create([
                            'sender_id' => $user->id,
                            'sender_role' => 'user',
                            'message_type' => 'ai_scan_share',
                            'message' => 'Melampirkan hasil Mora AI Scan untuk ditinjau pakar.',
                            'ai_diagnosis_id' => $validated['ai_diagnosis_id'],
                        ]);
                    }

                    if (! empty($validated['initial_message'])) {
                        $existingChat->messages()->create([
                            'sender_id' => $user->id,
                            'sender_role' => 'user',
                            'message_type' => 'text',
                            'message' => $validated['initial_message'],
                        ]);
                    }

                    $existingChat->touch();

                    return $existingChat->load([
                        'user:id,name',
                        'expertProfile.user:id,name',
                        'aiDiagnosis.recommendedProducts',
                        'messages' => fn ($q) => $q->with([
                            'recommendedProduct:id,name,price,is_medicine',
                            'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
                        ])->orderBy('created_at')->orderBy('id'),
                    ]);
                });

                return response()->json([
                    'data' => new ConsultationResource($existingChat),
                    'message' => 'Melanjutkan sesi konsultasi chat aktif bersama pakar.',
                ], 200);
            }
        }

        $consultation = DB::transaction(function () use ($validated, $user, $expert, $type, $fee): Consultation {
            $consultation = Consultation::query()->create([
                'consultation_code' => ($type === ConsultationType::Hire ? 'HIRE-' : 'CNS-').strtoupper(Str::random(6)),
                'user_id' => $user->id,
                'expert_profile_id' => $expert->id,
                'type' => $type,
                'ai_diagnosis_id' => $validated['ai_diagnosis_id'] ?? null,
                'pet_name_type' => $validated['pet_name_type'],
                'notes' => $validated['notes'] ?? null,
                'status' => $type === ConsultationType::Hire
                    ? ConsultationStatus::Requested
                    : ConsultationStatus::Active,
                'fee' => $fee,
                'payment_status' => PaymentStatus::Unpaid,
                'scheduled_at' => $validated['scheduled_at'] ?? null,
                'started_at' => $type === ConsultationType::Chat ? now() : null,
            ]);

            if (! empty($validated['ai_diagnosis_id'])) {
                $consultation->messages()->create([
                    'sender_id' => $user->id,
                    'sender_role' => 'user',
                    'message_type' => 'ai_scan_share',
                    'message' => 'Melampirkan hasil Mora AI Scan untuk ditinjau pakar.',
                    'ai_diagnosis_id' => $validated['ai_diagnosis_id'],
                ]);
            }

            if (! empty($validated['initial_message'])) {
                $consultation->messages()->create([
                    'sender_id' => $user->id,
                    'sender_role' => 'user',
                    'message_type' => 'text',
                    'message' => $validated['initial_message'],
                ]);
            }

            return $consultation->load([
                'user:id,name',
                'expertProfile.user:id,name',
                'aiDiagnosis.recommendedProducts',
                'messages',
            ]);
        });

        $expertName = $expert->user?->name ?? 'Ahli Pakar';
        $user->notify(new PlatformStatusNotification(
            title: $type === ConsultationType::Hire ? 'Permintaan Hire Dikirim' : 'Konsultasi Dimulai',
            message: $type === ConsultationType::Hire
                ? "Permintaan pendampingan {$consultation->consultation_code} dengan {$expertName} telah dikirim."
                : "Sesi chat konsultasi {$consultation->consultation_code} bersama {$expertName} siap digunakan.",
            category: 'consultation',
            meta: ['consultation_id' => $consultation->id],
        ));

        $expert->user?->notify(new PlatformStatusNotification(
            title: $type === ConsultationType::Hire ? 'Permintaan Hire Baru' : 'Konsultasi Chat Baru',
            message: "{$user->name} membuka sesi {$consultation->consultation_code} untuk {$consultation->pet_name_type}.",
            category: 'consultation',
            meta: ['consultation_id' => $consultation->id],
        ));

        return response()->json([
            'data' => new ConsultationResource($consultation),
            'message' => $type === ConsultationType::Hire
                ? 'Permintaan hire pakar berhasil diajukan.'
                : 'Sesi konsultasi chat pakar siap digunakan.',
        ], 201);
    }

    /**
     * List messages inside a consultation and mark counterparty messages as read.
     */
    public function messages(Request $request, Consultation $consultation): JsonResponse
    {
        Gate::authorize('view', $consultation);

        $user = $request->user();

        ConsultationMessage::query()
            ->where('consultation_id', $consultation->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        $consultation->load([
            'messages' => fn ($q) => $q->with([
                'recommendedProduct:id,name,price,is_medicine',
                'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
            ])->orderBy('created_at')->orderBy('id'),
        ]);

        return response()->json([
            'data' => ConsultationMessageResource::collection($consultation->messages),
        ]);
    }

    /**
     * Update inbox organization state (archived/follow-up) for the consultation owner.
     */
    public function updateState(Request $request, Consultation $consultation): JsonResponse
    {
        Gate::authorize('payAsBuyer', $consultation);

        $validated = $request->validate([
            'is_archived_by_user' => ['sometimes', 'boolean'],
            'is_follow_up' => ['sometimes', 'boolean'],
        ]);

        $consultation->update($validated);
        $consultation->load([
            'user:id,name',
            'expertProfile.user:id,name',
            'aiDiagnosis.recommendedProducts',
            'messages' => fn ($q) => $q->with([
                'recommendedProduct:id,name,price,is_medicine',
                'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
            ])->orderBy('created_at')->orderBy('id'),
        ]);

        return response()->json([
            'data' => new ConsultationResource($consultation),
        ]);
    }

    /**
     * Send a text, image, AI scan share, or product recommendation message inside a consultation.
     */
    public function sendMessage(Request $request, Consultation $consultation): JsonResponse
    {
        Gate::authorize('view', $consultation);

        if (in_array($consultation->status, [ConsultationStatus::Rejected, ConsultationStatus::Cancelled], true)) {
            return response()->json([
                'message' => 'Tidak dapat mengirim pesan pada sesi yang telah ditolak atau dibatalkan.',
            ], 422);
        }

        $validated = $request->validate([
            'message_type' => ['sometimes', 'string', 'in:text,image,ai_scan_share,product_recommendation'],
            'message' => ['required_without_all:attachment,recommended_product_id', 'nullable', 'string', 'max:2000'],
            'ai_diagnosis_id' => ['nullable', 'integer', 'exists:ai_diagnoses,id'],
            'recommended_product_id' => ['nullable', 'integer', 'exists:products,id'],
            'attachment' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $attachmentPath = $request->hasFile('attachment')
            ? $request->file('attachment')?->store('consultations', 'local')
            : null;

        $user = $request->user();
        $consultation->loadMissing('expertProfile:id,user_id');
        $senderRole = $user->hasRole(UserRole::Expert) && $consultation->expertProfile?->user_id === $user->id
            ? 'expert'
            : 'user';

        $message = DB::transaction(function () use ($consultation, $user, $senderRole, $validated, $attachmentPath): ConsultationMessage {
            $msg = $consultation->messages()->create([
                'sender_id' => $user->id,
                'sender_role' => $senderRole,
                'message_type' => $validated['message_type'] ?? ($attachmentPath ? 'image' : 'text'),
                'message' => $validated['message'] ?? null,
                'attachment_path' => $attachmentPath,
                'ai_diagnosis_id' => $validated['ai_diagnosis_id'] ?? null,
                'recommended_product_id' => $validated['recommended_product_id'] ?? null,
            ]);

            $consultation->touch();

            return $msg;
        });

        $message->loadMissing([
            'recommendedProduct:id,name,price,is_medicine',
            'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
        ]);

        $consultation->loadMissing(['user', 'expertProfile.user']);
        $recipient = $senderRole === 'expert' ? $consultation->user : $consultation->expertProfile?->user;
        if ($recipient && $recipient->id !== $user->id) {
            $hasUnreadAlert = $recipient->unreadNotifications()
                ->latest()
                ->limit(25)
                ->get(['id', 'data'])
                ->contains(function ($notification) use ($consultation): bool {
                    $meta = $notification->data['meta'] ?? [];

                    return ($notification->data['category'] ?? null) === 'consultation'
                        && ($meta['event'] ?? null) === 'message'
                        && (int) ($meta['consultation_id'] ?? 0) === $consultation->id;
                });

            if (! $hasUnreadAlert) {
                $preview = Str::limit(trim((string) ($message->message ?? 'Mengirim lampiran foto')), 80);
                $recipient->notify(new PlatformStatusNotification(
                    title: $senderRole === 'expert' ? 'Balasan Baru dari Ahli Pakar' : 'Pesan Baru dari Pengguna',
                    message: "{$user->name} ({$consultation->consultation_code}): {$preview}",
                    category: 'consultation',
                    meta: ['consultation_id' => $consultation->id, 'event' => 'message'],
                ));
            }
        }

        return response()->json([
            'data' => new ConsultationMessageResource($message),
        ], 201);
    }

    /**
     * Stream a signed consultation photo attachment from private local storage.
     */
    public function attachment(Consultation $consultation, ConsultationMessage $message): StreamedResponse
    {
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        if (
            $message->consultation_id !== $consultation->id
            || empty($message->attachment_path)
            || ! $disk->exists($message->attachment_path)
        ) {
            abort(404);
        }

        return $disk->response($message->attachment_path);
    }

    /**
     * Pay consultation or approved hire fee and activate session.
     */
    public function pay(Request $request, Consultation $consultation): JsonResponse
    {
        Gate::authorize('payAsBuyer', $consultation);

        if ($consultation->payment_status === PaymentStatus::Paid) {
            return response()->json(['message' => 'Biaya konsultasi sudah dibayar.'], 422);
        }

        if ($consultation->type === ConsultationType::Hire
            && $consultation->status !== ConsultationStatus::ApprovedByExpert
            && $consultation->status !== ConsultationStatus::AwaitingPayment
        ) {
            return response()->json([
                'message' => 'Pengajuan hire harus disetujui Ahli Pakar terlebih dahulu sebelum dibayar.',
            ], 422);
        }

        DB::transaction(function () use ($request, $consultation): void {
            $consultation->update([
                'payment_status' => PaymentStatus::Paid,
                'status' => ConsultationStatus::Active,
                'started_at' => $consultation->started_at ?? now(),
            ]);

            PaymentTransaction::query()->create([
                'payable_type' => Consultation::class,
                'payable_id' => $consultation->id,
                'user_id' => $request->user()->id,
                'gateway' => 'midtrans',
                'external_id' => 'PAY-'.$consultation->consultation_code.'-'.time(),
                'payment_method' => (string) $request->input('payment_method', 'qris'),
                'amount' => $consultation->fee,
                'status' => 'settled',
                'paid_at' => now(),
            ]);
        });

        $consultation->load([
            'user:id,name',
            'expertProfile.user:id,name',
            'aiDiagnosis.recommendedProducts',
            'messages' => fn ($q) => $q->with([
                'recommendedProduct:id,name,price,is_medicine',
                'recommendedProduct.medicineDetail:id,product_id,doctor_label_number',
            ])->orderBy('created_at')->orderBy('id'),
        ]);

        $consultation->expertProfile?->user?->notify(new PlatformStatusNotification(
            title: 'Pembayaran Sesi Diterima',
            message: "{$request->user()->name} telah melunasi sesi {$consultation->consultation_code}. Sesi kini aktif.",
            category: 'consultation',
            meta: ['consultation_id' => $consultation->id],
        ));

        return response()->json([
            'data' => new ConsultationResource($consultation),
            'message' => 'Pembayaran sesi pakar berhasil dan sesi aktif.',
        ]);
    }
}
