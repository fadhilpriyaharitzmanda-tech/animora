<?php

namespace App\Models;

use Database\Factories\EducationArticleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'author_id',
    'pet_type_id',
    'title',
    'slug',
    'category',
    'excerpt',
    'content',
    'visual_key',
    'visual_path',
    'read_time',
    'is_featured',
    'is_featured_side',
    'is_discussion',
    'published_at',
])]
class EducationArticle extends Model
{
    /** @use HasFactory<EducationArticleFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'content' => 'array',
            'is_featured' => 'boolean',
            'is_featured_side' => 'boolean',
            'is_discussion' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    /**
     * Get the author of this article or community discussion topic.
     *
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    /**
     * Get the target pet type of this article.
     *
     * @return BelongsTo<PetType, $this>
     */
    public function petType(): BelongsTo
    {
        return $this->belongsTo(PetType::class);
    }

    /**
     * Get discussion comments posted on this article.
     *
     * @return HasMany<ArticleComment, $this>
     */
    public function comments(): HasMany
    {
        return $this->hasMany(ArticleComment::class);
    }

    /**
     * Get related catalog products highlighted in this article.
     *
     * @return BelongsToMany<Product, $this>
     */
    public function relatedProducts(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'article_products');
    }
}
