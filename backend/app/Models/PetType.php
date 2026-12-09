<?php

namespace App\Models;

use Database\Factories\PetTypeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'slug', 'sort_order'])]
class PetType extends Model
{
    /** @use HasFactory<PetTypeFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }

    /**
     * Get products targeted for this pet type.
     *
     * @return HasMany<Product, $this>
     */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /**
     * Get verified experts handling this pet type.
     *
     * @return BelongsToMany<ExpertProfile, $this>
     */
    public function expertProfiles(): BelongsToMany
    {
        return $this->belongsToMany(ExpertProfile::class, 'expert_pet_types');
    }
}
