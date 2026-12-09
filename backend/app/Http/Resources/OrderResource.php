<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderResource extends JsonResource
{
    /**
     * Transform the parent checkout order along with per-store sub-orders.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'orderNumber' => $this->order_number,
            'createdAt' => $this->created_at?->toIso8601String(),
            'subtotal' => $this->subtotal,
            'shippingTotal' => $this->shipping_total,
            'discountTotal' => $this->discount_total,
            'grandTotal' => $this->grand_total,
            'paymentMethod' => $this->payment_method?->label() ?? $this->payment_method?->value,
            'paymentMethodCode' => $this->payment_method?->value,
            'paymentStatus' => $this->payment_status?->value,
            'paidAt' => $this->paid_at?->toIso8601String(),
            'shippingAddress' => [
                'fullName' => $this->shipping_recipient_name,
                'phone' => $this->shipping_phone,
                'addressLine1' => $this->shipping_address_line_1,
                'addressLine2' => $this->shipping_address_line_2,
                'city' => $this->shipping_city,
                'province' => $this->shipping_province,
                'postalCode' => $this->shipping_postal_code,
            ],
            'storeOrders' => StoreOrderResource::collection($this->whenLoaded('storeOrders')),
        ];
    }
}
