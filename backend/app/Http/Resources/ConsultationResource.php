<?php

namespace App\Http\Resources;

use App\Models\Consultation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Consultation */
class ConsultationResource extends JsonResource
{
    /**
     * Transform a consultation or hire session into JSON compatible with customer & expert views.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewerId = $request->user('api')?->id;

        return [
            'id' => $this->id,
            'code' => $this->consultation_code,
            'type' => $this->type?->value,
            'status' => $this->status?->value,
            'fee' => $this->fee,
            'paymentStatus' => $this->payment_status?->value,
            'userName' => $this->whenLoaded('user', fn () => $this->user?->name),
            'petInfo' => $this->pet_name_type,
            'petNameType' => $this->pet_name_type,
            'notes' => $this->notes,
            'schedule' => $this->scheduled_at?->translatedFormat('D, j M Y · H.i').' WIB',
            'scheduledAt' => $this->scheduled_at?->toIso8601String(),
            'startedAt' => $this->started_at?->toIso8601String(),
            'endedAt' => $this->ended_at?->toIso8601String(),
            'isFollowUp' => $this->is_follow_up,
            'isArchivedByUser' => $this->is_archived_by_user,
            'attachedScanTitle' => $this->whenLoaded('aiDiagnosis', fn () => $this->aiDiagnosis?->title),
            'attachedScanUrgency' => $this->whenLoaded('aiDiagnosis', fn () => $this->aiDiagnosis?->urgency_level?->label()),
            'attachedScanSummary' => $this->whenLoaded('aiDiagnosis', fn () => $this->aiDiagnosis?->ai_summary),
            'unread' => $this->whenLoaded('messages', function () use ($viewerId) {
                return $this->messages
                    ->whereNull('read_at')
                    ->filter(fn ($m) => $viewerId ? $m->sender_id !== $viewerId : $m->sender_role !== 'expert')
                    ->count();
            }, 0),
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user?->id,
                'name' => $this->user?->name,
            ]),
            'expert' => $this->whenLoaded('expertProfile', fn () => [
                'id' => $this->expertProfile?->id,
                'name' => $this->expertProfile?->relationLoaded('user') ? $this->expertProfile->user?->name : null,
                'specialty' => $this->expertProfile?->specialty,
                'visual' => $this->expertProfile?->visual_key,
            ]),
            'aiDiagnosis' => $this->whenLoaded('aiDiagnosis', fn () => $this->aiDiagnosis ? new AiDiagnosisResource($this->aiDiagnosis) : null),
            'messages' => $this->whenLoaded('messages', function () {
                return $this->messages->map(function ($message) {
                    $product = $message->relationLoaded('recommendedProduct') ? $message->recommendedProduct : null;

                    return [
                        'id' => $message->id,
                        'senderId' => $message->sender_id,
                        'sender' => $message->sender_role,
                        'senderRole' => $message->sender_role,
                        'type' => $message->message_type === 'product_recommendation' ? 'recommendation' : $message->message_type,
                        'messageType' => $message->message_type,
                        'text' => $message->message,
                        'message' => $message->message,
                        'productName' => $product?->name,
                        'productPrice' => $product?->price,
                        'isMedicine' => (bool) $product?->is_medicine,
                        'labelNumber' => $product && $product->relationLoaded('medicineDetail')
                            ? ($product->medicineDetail?->doctor_label_number ?? '')
                            : '',
                        'aiDiagnosisId' => $message->ai_diagnosis_id,
                        'recommendedProductId' => $message->recommended_product_id,
                        'time' => $message->created_at?->format('H.i').' WIB',
                        'readAt' => $message->read_at?->toIso8601String(),
                        'createdAt' => $message->created_at?->toIso8601String(),
                    ];
                })->values()->all();
            }),
            'updatedAt' => $this->updated_at?->diffForHumans() ?? $this->updated_at?->toIso8601String(),
        ];
    }
}
