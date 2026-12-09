<?php

namespace App\Models;

use Database\Factories\PromoCodeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'code',
    'discount_type',
    'discount_value',
    'max_discount',
    'min_subtotal',
    'starts_at',
    'ends_at',
    'usage_limit',
    'used_count',
    'is_active',
])]
class PromoCode extends Model
{
    /** @use HasFactory<PromoCodeFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'discount_value' => 'integer',
            'max_discount' => 'integer',
            'min_subtotal' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'usage_limit' => 'integer',
            'used_count' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Calculate applicable discount in Rupiah for a given subtotal.
     */
    public function calculateDiscount(int $subtotal): int
    {
        if (! $this->isValidForSubtotal($subtotal)) {
            return 0;
        }

        if ($this->discount_type === 'percentage') {
            $discount = (int) floor(($subtotal * $this->discount_value) / 100);
            if ($this->max_discount !== null && $discount > $this->max_discount) {
                return $this->max_discount;
            }

            return min($discount, $subtotal);
        }

        return min($this->discount_value, $subtotal);
    }

    /**
     * Determine whether this promo code is active, within schedule, within quota, and meets minimum subtotal.
     */
    public function isValidForSubtotal(int $subtotal): bool
    {
        if (! $this->is_active || $subtotal < $this->min_subtotal) {
            return false;
        }

        $now = now();

        if ($this->starts_at !== null && $now->lt($this->starts_at)) {
            return false;
        }

        if ($this->ends_at !== null && $now->gt($this->ends_at)) {
            return false;
        }

        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            return false;
        }

        return true;
    }

    /**
     * Get orders that used this promo code.
     *
     * @return HasMany<Order, $this>
     */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}
