<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'order_id',
    'store_id',
    'invoice_code',
    'shipping_method',
    'shipping_cost',
    'subtotal',
    'status',
    'courier_name',
    'tracking_number',
    'shipped_at',
    'completed_at',
    'cancelled_reason',
])]
class StoreOrder extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'shipping_cost' => 'integer',
            'subtotal' => 'integer',
            'status' => OrderStatus::class,
            'shipped_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    /**
     * Get the parent checkout order.
     *
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * Get the merchant store fulfilling this sub-order.
     *
     * @return BelongsTo<Store, $this>
     */
    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    /**
     * Get purchased items inside this store sub-order.
     *
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * Get customer disputes opened against this store sub-order.
     *
     * @return HasMany<OrderDispute, $this>
     */
    public function disputes(): HasMany
    {
        return $this->hasMany(OrderDispute::class);
    }

    /**
     * Get the escrow payout record associated with this store sub-order.
     *
     * @return HasOne<StorePayout, $this>
     */
    public function payout(): HasOne
    {
        return $this->hasOne(StorePayout::class);
    }
}
