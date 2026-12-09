<?php

namespace App\Http\Resources;

use App\Models\EducationArticle;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin EducationArticle */
class EducationArticleResource extends JsonResource
{
    /**
     * Transform an education article or discussion topic into JSON.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'category' => $this->category,
            'petType' => $this->whenLoaded('petType', fn () => $this->petType?->name),
            'author' => $this->whenLoaded('author', fn () => $this->author?->name),
            'date' => $this->published_at?->translatedFormat('j F Y') ?? $this->created_at?->toIso8601String(),
            'readTime' => $this->read_time ?: '3 menit baca',
            'visual' => $this->visual_key ?: 'edu-skin',
            'featured' => $this->is_featured,
            'featuredSide' => $this->is_featured_side,
            'isDiscussion' => $this->is_discussion,
            'excerpt' => $this->excerpt,
            'content' => $this->content ?? [],
            'relatedProductIds' => $this->whenLoaded('relatedProducts', fn () => $this->relatedProducts->pluck('id')->values()->all()),
            'comments' => $this->whenLoaded('comments', function () {
                return $this->comments->map(fn ($comment) => [
                    'id' => $comment->id,
                    'author' => $comment->author_name_snapshot,
                    'role' => $comment->author_role_snapshot,
                    'text' => $comment->body,
                    'time' => $comment->created_at?->diffForHumans() ?? 'Baru saja',
                    'createdAt' => $comment->created_at?->toIso8601String(),
                ])->values()->all();
            }),
        ];
    }
}
