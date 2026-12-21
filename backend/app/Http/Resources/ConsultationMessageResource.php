<?php

namespace App\Http\Resources;

use App\Models\ConsultationMessage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\URL;

/** @mixin ConsultationMessage */
class ConsultationMessageResource extends JsonResource
{
    /**
     * Transform a consultation message into the shared frontend chat contract.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $product = $this->relationLoaded('recommendedProduct') ? $this->recommendedProduct : null;

        return [
            'id' => $this->id,
            'senderId' => $this->sender_id,
            'sender' => $this->sender_role,
            'senderRole' => $this->sender_role,
            'type' => $this->message_type === 'product_recommendation' ? 'recommendation' : $this->message_type,
            'messageType' => $this->message_type,
            'text' => $this->message,
            'message' => $this->message,
            'productName' => $product?->name,
            'productPrice' => $product?->price,
            'isMedicine' => (bool) $product?->is_medicine,
            'labelNumber' => $product && $product->relationLoaded('medicineDetail')
                ? ($product->medicineDetail?->doctor_label_number ?? '')
                : '',
            'aiDiagnosisId' => $this->ai_diagnosis_id,
            'recommendedProductId' => $this->recommended_product_id,
            'imageUrl' => $this->attachment_path
                ? URL::temporarySignedRoute(
                    'consultations.messages.attachment',
                    now()->addHours(12),
                    [
                        'consultation' => $this->consultation_id,
                        'message' => $this->id,
                    ],
                    absolute: false,
                )
                : null,
            'time' => $this->created_at?->timezone('Asia/Jakarta')->format('H.i').' WIB',
            'readAt' => $this->read_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
