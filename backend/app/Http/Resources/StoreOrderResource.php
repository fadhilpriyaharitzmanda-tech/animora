<?php

namespace App\Http\Resources;

use App\Enums\StoreType;
use App\Models\StoreOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StoreOrder */
class StoreOrderResource extends JsonResource
{
    /**
     * Transform a store sub-order for customer tracking and seller order panels.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $shippingLabel = match ($this->shipping_method) {
            'ekspres' => 'Ekspres Besok Sampai',
            'instan' => 'Kurir Instan Kota',
            default => 'Reguler (Gratis)',
        };

        return [
            'id' => $this->id,
            'orderId' => $this->order_id,
            'orderNumber' => $this->whenLoaded('order', fn () => $this->order?->order_number),
            'invoiceCode' => $this->invoice_code,
            'storeId' => $this->store_id,
            'storeName' => $this->whenLoaded('store', fn () => $this->store?->name),
            'isMedicineStore' => $this->whenLoaded('store', fn () => $this->store?->type === StoreType::Medicine),
            'shippingMethod' => $this->shipping_method,
            'shippingLabel' => $shippingLabel,
            'shippingCost' => $this->shipping_cost,
            'subtotal' => $this->subtotal,
            'status' => $this->status?->value,
            'courierName' => $this->courier_name ?: $shippingLabel,
            'trackingNumber' => $this->tracking_number ?? '',
            'shippedAt' => $this->shipped_at?->toIso8601String(),
            'completedAt' => $this->completed_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
            'buyerName' => $this->whenLoaded('order', fn () => $this->order?->shipping_recipient_name),
            'buyerCity' => $this->whenLoaded('order', fn () => $this->order?->shipping_city),
            'items' => $this->whenLoaded('items', function () {
                return $this->items->map(function ($item) {
                    $product = $item->relationLoaded('product') ? $item->product : null;

                    return [
                        'id' => $item->id,
                        'productId' => $item->product_id,
                        'name' => $item->product_name_snapshot,
                        'price' => $item->unit_price_snapshot,
                        'qty' => $item->qty,
                        'lineTotal' => $item->line_total,
                        'isMedicine' => $item->is_medicine_snapshot,
                        'visual' => $product?->visual_key ?: 'food-cat',
                        'category' => $product && $product->relationLoaded('category') ? $product->category?->name : null,
                        'petType' => $product && $product->relationLoaded('petType') ? $product->petType?->name : null,
                        'labelNumber' => $product && $product->relationLoaded('medicineDetail')
                            ? ($product->medicineDetail?->doctor_label_number ?? '')
                            : '',
                    ];
                })->values()->all();
            }),
        ];
    }
}
