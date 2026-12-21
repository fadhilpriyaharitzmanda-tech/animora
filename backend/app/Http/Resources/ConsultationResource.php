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
            'schedule' => $this->scheduled_at?->timezone('Asia/Jakarta')->translatedFormat('D, j M Y · H.i').' WIB',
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
            'messages' => ConsultationMessageResource::collection($this->whenLoaded('messages')),
            'updatedAt' => $this->updated_at?->diffForHumans() ?? $this->updated_at?->toIso8601String(),
        ];
    }
}
