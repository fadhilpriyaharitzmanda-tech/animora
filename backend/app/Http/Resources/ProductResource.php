<?php

namespace App\Http\Resources;

use App\Enums\StoreType;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Product */
class ProductResource extends JsonResource
{
    /**
     * Transform the product resource into an array matching frontend API contracts.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'shortDescription' => $this->short_description,
            'description' => $this->description,
            'price' => $this->price,
            'stock' => $this->stock,
            'category' => $this->whenLoaded('category', fn () => $this->category?->name),
            'categoryId' => $this->category_id,
            'petType' => $this->whenLoaded('petType', fn () => $this->petType?->name),
            'petTypeId' => $this->pet_type_id,
            'storeId' => $this->store_id,
            'sellerName' => $this->whenLoaded('store', fn () => $this->store?->name),
            'sellerType' => $this->whenLoaded('store', function () {
                if (! $this->store) {
                    return null;
                }

                return $this->store->type === StoreType::Medicine
                    ? StoreType::Medicine->label()
                    : StoreType::General->label();
            }),
            'visual' => $this->visual_key ?: 'food-cat',
            'imageUrl' => $this->image_path ? asset('storage/'.$this->image_path) : null,
            'isNew' => $this->is_new,
            'isMedicine' => $this->is_medicine,
            'isActive' => $this->is_active,
            'isSuspended' => ! $this->is_active,
            'rating' => $this->rating_avg,
            'reviewCount' => $this->review_count,
            'specs' => $this->specs ?? [],
            'doctorLabel' => $this->whenLoaded('medicineDetail', function () {
                if (! $this->is_medicine || ! $this->medicineDetail) {
                    return null;
                }

                return [
                    'labelNumber' => $this->medicineDetail->doctor_label_number,
                    'verifiedBy' => $this->medicineDetail->verified_doctor_name
                        ? "{$this->medicineDetail->verified_doctor_name} (Terverifikasi Admin)"
                        : 'Dokter Hewan Terverifikasi',
                    'activeIngredients' => $this->medicineDetail->active_ingredients,
                    'dosage' => $this->medicineDetail->dosage_instruction,
                    'warning' => $this->medicineDetail->warnings,
                    'approvalStatus' => $this->medicineDetail->approval_status?->value,
                ];
            }),
            'reviews' => $this->whenLoaded('reviews', function () {
                return $this->reviews->map(fn ($review) => [
                    'id' => $review->id,
                    'author' => $review->relationLoaded('user') ? $review->user?->name : 'Pemilik Hewan',
                    'pet' => $review->pet_context,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'createdAt' => $review->created_at?->toIso8601String(),
                ])->values()->all();
            }),
        ];
    }
}
