<?php

namespace App\Http\Resources;

use App\Models\ExpertProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ExpertProfile */
class ExpertResource extends JsonResource
{
    /**
     * Transform the expert profile into the frontend directory contract.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'userId' => $this->user_id,
            'name' => $this->whenLoaded('user', fn () => $this->user?->name),
            'specialty' => $this->specialty,
            'specialtyCategory' => $this->specialty_category,
            'petFocus' => $this->pet_focus,
            'petTypes' => $this->whenLoaded('petTypes', fn () => $this->petTypes->pluck('name')->values()->all()),
            'license' => $this->license_number,
            'experienceYears' => $this->experience_years,
            'rating' => $this->rating_avg,
            'reviewCount' => $this->review_count,
            'bio' => $this->bio,
            'certifications' => $this->certifications ?? [],
            'chatRate' => $this->chat_rate,
            'hireRate' => $this->hire_rate,
            'schedule' => $this->schedule_summary,
            'available' => $this->is_available,
            'statusLabel' => $this->is_available ? 'Tersedia' : 'Sedang Sibuk',
            'verificationStatus' => $this->verification_status?->value,
            'visual' => $this->visual_key ?: 'expert-nadia',
            'reviews' => $this->whenLoaded('reviews', function () {
                return $this->reviews->map(fn ($review) => [
                    'id' => $review->id,
                    'author' => $review->relationLoaded('user') ? $review->user?->name : 'Pemilik Hewan',
                    'pet' => $review->pet_context,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'createdAt' => $review->created_at?->toIso8601String(),
                ])->values()->all();
            }),
        ];
    }
}
