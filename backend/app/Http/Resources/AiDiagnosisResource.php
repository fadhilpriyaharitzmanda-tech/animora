<?php

namespace App\Http\Resources;

use App\Models\AiDiagnosis;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin AiDiagnosis */
class AiDiagnosisResource extends JsonResource
{
    /**
     * Transform a Mora AI diagnosis result matching the frontend Mora AI contract.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'petType' => $this->pet_type_label,
            'notes' => $this->user_notes,
            'urgency' => $this->urgency_level?->label() ?? 'Pantau & Konsultasi',
            'urgencyCode' => $this->urgency_level?->value,
            'summary' => $this->ai_summary,
            'solutions' => $this->recommended_solutions ?? [],
            'recommendedProductIds' => $this->whenLoaded(
                'recommendedProducts',
                fn () => $this->recommendedProducts->pluck('id')->values()->all(),
                [],
            ),
            'recommendedProducts' => ProductResource::collection($this->whenLoaded('recommendedProducts')),
            'disclaimer' => $this->disclaimer,
            'status' => $this->status,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
