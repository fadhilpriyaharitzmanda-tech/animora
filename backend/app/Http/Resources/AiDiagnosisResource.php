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
        $raw = is_array($this->raw_ai_response) ? $this->raw_ai_response : [];
        $isPetRelated = array_key_exists('is_pet_related', $raw) ? (bool) $raw['is_pet_related'] : true;
        $isGreeting = (bool) ($raw['is_greeting'] ?? false);

        return [
            'id' => $this->id,
            'title' => $this->title,
            'petType' => $this->pet_type_label,
            'notes' => $this->user_notes,
            'urgency' => $isGreeting
                ? 'Sapaan Singkat'
                : (! $isPetRelated ? 'Luar Topik Hewan' : ($this->urgency_level?->label() ?? 'Pantau & Konsultasi')),
            'urgencyCode' => $this->urgency_level?->value,
            'isPetRelated' => $isPetRelated,
            'isGreeting' => $isGreeting,
            'summary' => $this->ai_summary,
            'solutions' => $this->recommended_solutions ?? [],
            'redFlags' => is_array($raw['red_flags'] ?? null)
                ? array_values($raw['red_flags'])
                : [],
            'alternativeAdvice' => is_array($raw['alternative_advice'] ?? null)
                ? $raw['alternative_advice']
                : null,
            'expertSpecialtyHint' => isset($raw['expert_specialty_hint']) && is_string($raw['expert_specialty_hint'])
                ? $raw['expert_specialty_hint']
                : null,
            'recommendedProductIds' => $this->whenLoaded(
                'recommendedProducts',
                fn () => $this->recommendedProducts->pluck('id')->values()->all(),
                [],
            ),
            'recommendedProducts' => ProductResource::collection($this->whenLoaded('recommendedProducts')),
            'keywords' => is_array($raw['keywords'] ?? null)
                ? array_values($raw['keywords'])
                : [],
            'disclaimer' => $this->disclaimer,
            'aiProvider' => $this->ai_provider,
            'status' => $this->status,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
