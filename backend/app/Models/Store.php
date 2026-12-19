<?php

namespace App\Models;

use App\Enums\StoreType;
use App\Enums\VerificationStatus;
use Database\Factories\StoreFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'user_id',
    'name',
    'slug',
    'type',
    'city',
    'main_category',
    'license_number',
    'vet_supervisor_name',
    'verification_document_path',
    'verification_status',
    'rejection_reason',
    'verified_by',
    'verified_at',
    'is_active',
    'payout_bank_name',
    'payout_account_number',
    'payout_account_holder',
])]
class Store extends Model
{
    /** @use HasFactory<StoreFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => StoreType::class,
            'verification_status' => VerificationStatus::class,
            'verified_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Determine whether this store is verified to publish medicine products.
     */
    public function isVerifiedMedicineStore(): bool
    {
        return $this->type === StoreType::Medicine
            && $this->verification_status === VerificationStatus::Verified
            && $this->is_active;
    }

    /**
     * Get the merchant owner of this store.
     *
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Get the admin who verified this store.
     *
     * @return BelongsTo<User, $this>
     */
    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /**
     * Get all products belonging to this store.
     *
     * @return HasMany<Product, $this>
     */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /**
     * Get all store sub-orders received by this store.
     *
     * @return HasMany<StoreOrder, $this>
     */
    public function storeOrders(): HasMany
    {
        return $this->hasMany(StoreOrder::class);
    }

    /**
     * Get admin verification audit logs for this store.
     *
     * @return MorphMany<VerificationLog, $this>
     */
    public function verificationLogs(): MorphMany
    {
        return $this->morphMany(VerificationLog::class, 'verifiable');
    }
}
