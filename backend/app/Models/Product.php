<?php

namespace App\Models;

use App\Enums\ApprovalStatus;
use App\Enums\StoreType;
use App\Enums\VerificationStatus;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'store_id',
    'category_id',
    'pet_type_id',
    'name',
    'slug',
    'short_description',
    'description',
    'specs',
    'price',
    'stock',
    'image_path',
    'visual_key',
    'is_medicine',
    'is_new',
    'is_active',
    'rating_avg',
    'review_count',
])]
class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'specs' => 'array',
            'price' => 'integer',
            'stock' => 'integer',
            'is_medicine' => 'boolean',
            'is_new' => 'boolean',
            'is_active' => 'boolean',
            'rating_avg' => 'float',
            'review_count' => 'integer',
        ];
    }

    /**
     * Scope query strictly to public catalog-eligible products (medicine requires verified store and admin approval).
     *
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    #[Scope]
    protected function publishedForCatalog(Builder $query): Builder
    {
        return $query
            ->where('is_active', true)
            ->whereHas('store', function (Builder $storeQuery): void {
                $storeQuery->where('is_active', true);
            })
            ->where(function (Builder $medicineFilter): void {
                $medicineFilter
                    ->where('is_medicine', false)
                    ->orWhere(function (Builder $verifiedMedicine): void {
                        $verifiedMedicine
                            ->where('is_medicine', true)
                            ->whereHas('store', function (Builder $storeQuery): void {
                                $storeQuery
                                    ->where('type', StoreType::Medicine)
                                    ->where('verification_status', VerificationStatus::Verified)
                                    ->where('is_active', true);
                            })
                            ->whereHas('medicineDetail', function (Builder $detailQuery): void {
                                $detailQuery->where('approval_status', ApprovalStatus::Approved);
                            });
                    });
            });
    }

    /**
     * Get the store selling this product.
     *
     * @return BelongsTo<Store, $this>
     */
    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    /**
     * Get the category of this product.
     *
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * Get the target pet type of this product.
     *
     * @return BelongsTo<PetType, $this>
     */
    public function petType(): BelongsTo
    {
        return $this->belongsTo(PetType::class);
    }

    /**
     * Get medicine doctor-label metadata when this product is veterinary medicine.
     *
     * @return HasOne<MedicineDetail, $this>
     */
    public function medicineDetail(): HasOne
    {
        return $this->hasOne(MedicineDetail::class);
    }

    /**
     * Get customer reviews submitted for this product.
     *
     * @return HasMany<ProductReview, $this>
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class);
    }

    /**
     * Get AI diagnoses recommending this product.
     *
     * @return BelongsToMany<AiDiagnosis, $this>
     */
    public function aiDiagnoses(): BelongsToMany
    {
        return $this->belongsToMany(AiDiagnosis::class, 'ai_diagnosis_products');
    }

    /**
     * Get education articles linked to this product.
     *
     * @return BelongsToMany<EducationArticle, $this>
     */
    public function educationArticles(): BelongsToMany
    {
        return $this->belongsToMany(EducationArticle::class, 'article_products');
    }
}
