<?php

namespace App\Models;

use App\Enums\ConsultationStatus;
use App\Enums\ConsultationType;
use App\Enums\PaymentStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'consultation_code',
    'user_id',
    'expert_profile_id',
    'type',
    'ai_diagnosis_id',
    'pet_name_type',
    'notes',
    'status',
    'fee',
    'payment_status',
    'scheduled_at',
    'started_at',
    'ended_at',
    'is_follow_up',
    'is_archived_by_user',
])]
class Consultation extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => ConsultationType::class,
            'status' => ConsultationStatus::class,
            'fee' => 'integer',
            'payment_status' => PaymentStatus::class,
            'scheduled_at' => 'datetime',
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'is_follow_up' => 'boolean',
            'is_archived_by_user' => 'boolean',
        ];
    }

    /**
     * Get the customer who opened this consultation.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the assigned expert profile.
     *
     * @return BelongsTo<ExpertProfile, $this>
     */
    public function expertProfile(): BelongsTo
    {
        return $this->belongsTo(ExpertProfile::class);
    }

    /**
     * Get the attached AI scan diagnosis if shared during creation.
     *
     * @return BelongsTo<AiDiagnosis, $this>
     */
    public function aiDiagnosis(): BelongsTo
    {
        return $this->belongsTo(AiDiagnosis::class);
    }

    /**
     * Get chat messages sent inside this consultation.
     *
     * @return HasMany<ConsultationMessage, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(ConsultationMessage::class);
    }

    /**
     * Get the customer review for this consultation.
     *
     * @return HasOne<ExpertReview, $this>
     */
    public function review(): HasOne
    {
        return $this->hasOne(ExpertReview::class);
    }

    /**
     * Get payment transactions for this consultation.
     *
     * @return MorphMany<PaymentTransaction, $this>
     */
    public function paymentTransactions(): MorphMany
    {
        return $this->morphMany(PaymentTransaction::class, 'payable');
    }
}
