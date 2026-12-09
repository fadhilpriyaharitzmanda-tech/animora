<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'store_order_id',
    'product_id',
    'product_name_snapshot',
    'unit_price_snapshot',
    'is_medicine_snapshot',
    'qty',
    'line_total',
])]
class OrderItem extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'unit_price_snapshot' => 'integer',
            'is_medicine_snapshot' => 'boolean',
            'qty' => 'integer',
            'line_total' => 'integer',
        ];
    }

    /**
     * Get the store sub-order containing this item.
     *
     * @return BelongsTo<StoreOrder, $this>
     */
    public function storeOrder(): BelongsTo
    {
        return $this->belongsTo(StoreOrder::class);
    }

    /**
     * Get the referenced catalog product.
     *
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
