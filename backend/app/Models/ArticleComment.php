<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'education_article_id',
    'user_id',
    'author_name_snapshot',
    'author_role_snapshot',
    'body',
])]
class ArticleComment extends Model
{
    use SoftDeletes;

    /**
     * Get the parent education article.
     *
     * @return BelongsTo<EducationArticle, $this>
     */
    public function article(): BelongsTo
    {
        return $this->belongsTo(EducationArticle::class, 'education_article_id');
    }

    /**
     * Get the registered user who commented if available.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
