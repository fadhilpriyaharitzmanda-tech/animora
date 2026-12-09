<?php

namespace App\Models;

use App\Enums\ApprovalStatus;
use Database\Factories\MedicineDetailFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'product_id',
    'doctor_label_number',
    'doctor_label_image_path',
    'verified_doctor_name',
    'active_ingredients',
    'dosage_instruction',
    'warnings',
    'approval_status',
    'rejection_reason',
    'approved_by',
    'approved_at',
])]
class MedicineDetail extends Model
{
    /** @use HasFactory<MedicineDetailFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'approval_status' => ApprovalStatus::class,
            'approved_at' => 'datetime',
        ];
    }

    /**
     * Get the medicine product owning this doctor label record.
     *
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * Get the admin who approved this medicine label.
     *
     * @return BelongsTo<User, $this>
     */
    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    /**
     * Get admin verification audit logs for this medicine label.
     *
     * @return MorphMany<VerificationLog, $this>
     */
    public function verificationLogs(): MorphMany
    {
        return $this->morphMany(VerificationLog::class, 'verifiable');
    }
}
