<?php

namespace App\Models;

use App\Enums\VerificationStatus;
use Database\Factories\ExpertProfileFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'user_id',
    'specialty',
    'specialty_category',
    'pet_focus',
    'bio',
    'license_number',
    'certificate_path',
    'certifications',
    'experience_years',
    'schedule_summary',
    'chat_rate',
    'hire_rate',
    'is_available',
    'visual_key',
    'verification_status',
    'rejection_reason',
    'verified_by',
    'verified_at',
    'rating_avg',
    'review_count',
])]
class ExpertProfile extends Model
{
    /** @use HasFactory<ExpertProfileFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'certifications' => 'array',
            'experience_years' => 'integer',
            'chat_rate' => 'integer',
            'hire_rate' => 'integer',
            'is_available' => 'boolean',
            'verification_status' => VerificationStatus::class,
            'verified_at' => 'datetime',
            'rating_avg' => 'float',
            'review_count' => 'integer',
        ];
    }

    /**
     * Scope query to experts verified by an Admin.
     *
     * @param  Builder<ExpertProfile>  $query
     * @return Builder<ExpertProfile>
     */
    #[Scope]
    protected function verified(Builder $query): Builder
    {
        return $query->where('verification_status', VerificationStatus::Verified);
    }

    /**
     * Get the user account for this expert.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the admin who verified this expert.
     *
     * @return BelongsTo<User, $this>
     */
    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /**
     * Get pet types supported by this expert.
     *
     * @return BelongsToMany<PetType, $this>
     */
    public function petTypes(): BelongsToMany
    {
        return $this->belongsToMany(PetType::class, 'expert_pet_types');
    }

    /**
     * Get consultations handled by this expert.
     *
     * @return HasMany<Consultation, $this>
     */
    public function consultations(): HasMany
    {
        return $this->hasMany(Consultation::class);
    }

    /**
     * Get reviews submitted for this expert.
     *
     * @return HasMany<ExpertReview, $this>
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(ExpertReview::class);
    }

    /**
     * Get verification audit logs for this expert profile.
     *
     * @return MorphMany<VerificationLog, $this>
     */
    public function verificationLogs(): MorphMany
    {
        return $this->morphMany(VerificationLog::class, 'verifiable');
    }
}
