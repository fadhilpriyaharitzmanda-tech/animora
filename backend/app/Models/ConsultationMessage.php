<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'consultation_id',
    'sender_id',
    'sender_role',
    'message_type',
    'message',
    'attachment_path',
    'ai_diagnosis_id',
    'recommended_product_id',
    'read_at',
])]
class ConsultationMessage extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
        ];
    }

    /**
     * Get the parent consultation.
     *
     * @return BelongsTo<Consultation, $this>
     */
    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class);
    }

    /**
     * Get the sender user account.
     *
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    /**
     * Get the shared AI diagnosis if attached to this message.
     *
     * @return BelongsTo<AiDiagnosis, $this>
     */
    public function aiDiagnosis(): BelongsTo
    {
        return $this->belongsTo(AiDiagnosis::class);
    }

    /**
     * Get the product recommended inside this message.
     *
     * @return BelongsTo<Product, $this>
     */
    public function recommendedProduct(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'recommended_product_id');
    }
}
