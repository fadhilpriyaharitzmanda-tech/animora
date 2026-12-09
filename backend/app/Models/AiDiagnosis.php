<?php

namespace App\Models;

use App\Enums\AiUrgencyLevel;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable([
    'user_id',
    'pet_type_id',
    'pet_type_label',
    'title',
    'image_path',
    'user_notes',
    'preset_key',
    'ai_summary',
    'urgency_level',
    'recommended_solutions',
    'disclaimer',
    'ai_provider',
    'raw_ai_response',
    'latency_ms',
    'status',
])]
class AiDiagnosis extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'urgency_level' => AiUrgencyLevel::class,
            'recommended_solutions' => 'array',
            'raw_ai_response' => 'array',
            'latency_ms' => 'integer',
        ];
    }

    /**
     * Get the user who ran this AI scan.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the matched pet type master record.
     *
     * @return BelongsTo<PetType, $this>
     */
    public function petType(): BelongsTo
    {
        return $this->belongsTo(PetType::class);
    }

    /**
     * Get catalog products recommended alongside this scan.
     *
     * @return BelongsToMany<Product, $this>
     */
    public function recommendedProducts(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'ai_diagnosis_products')
            ->withPivot(['relevance_reason', 'sort_order'])
            ->orderByPivot('sort_order');
    }
}
