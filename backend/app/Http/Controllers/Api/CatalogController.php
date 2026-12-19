<?php

namespace App\Http\Controllers\Api;

use App\Enums\StoreType;
use App\Enums\UserRole;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AiDiagnosisResource;
use App\Http\Resources\EducationArticleResource;
use App\Http\Resources\ExpertResource;
use App\Http\Resources\ProductResource;
use App\Models\AiDiagnosis;
use App\Models\EducationArticle;
use App\Models\ExpertProfile;
use App\Models\ExpertReview;
use App\Models\PetType;
use App\Models\Product;
use App\Models\ProductReview;
use App\Services\AiVisionService;
use App\Services\CatalogCacheService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class CatalogController extends Controller
{
    /**
     * Return REST API health status for the React frontend.
     */
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'Animora Backend REST API',
            'version' => '1.0.0',
        ]);
    }

    /**
     * Return all public catalog landing data in one bundled response.
     */
    public function bootstrap(CatalogCacheService $cache): JsonResponse
    {
        return response()->json([
            'data' => $cache->getBootstrapPayload(),
        ]);
    }

    /**
     * Return filter master options (categories, pet types, and seller types).
     */
    public function filters(CatalogCacheService $cache): JsonResponse
    {
        return response()->json([
            'data' => $cache->getFilters(),
        ]);
    }

    /**
     * Return published products from the database matching optional catalog filters.
     */
    public function products(Request $request, CatalogCacheService $cache): JsonResponse
    {
        $search = mb_strtolower(trim((string) $request->query('search', '')));
        $category = trim((string) $request->query('category', ''));
        $petType = trim((string) $request->query('pet_type', ''));
        $sellerType = trim((string) $request->query('seller_type', ''));
        $onlyNew = filter_var($request->query('only_new', false), FILTER_VALIDATE_BOOLEAN);
        $maxPrice = $request->query('max_price');

        if (
            $search === '' &&
            $category === '' &&
            $petType === '' &&
            $sellerType === '' &&
            ! $onlyNew &&
            ($maxPrice === null || ! is_numeric($maxPrice))
        ) {
            $cachedProducts = $cache->getPublishedProducts();

            return response()->json([
                'data' => $cachedProducts,
                'meta' => [
                    'total' => count($cachedProducts),
                ],
            ]);
        }

        $query = Product::query()
            ->publishedForCatalog()
            ->with(['store:id,name,type,verification_status,is_active', 'category:id,name,slug', 'petType:id,name,slug', 'medicineDetail'])
            ->orderBy('id');

        if ($search !== '') {
            $pattern = '%'.$search.'%';
            $query->where(function (Builder $builder) use ($pattern): void {
                $builder
                    ->whereRaw('LOWER(name) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(description) LIKE ?', [$pattern])
                    ->orWhereHas('category', fn (Builder $q) => $q->whereRaw('LOWER(name) LIKE ?', [$pattern]));
            });
        }

        if ($category !== '') {
            $query->whereHas('category', fn (Builder $q) => $q->where('name', $category));
        }

        if ($petType !== '') {
            $query->whereHas('petType', fn (Builder $q) => $q->where('name', $petType));
        }

        if ($sellerType !== '') {
            if ($sellerType === StoreType::Medicine->label()) {
                $query->whereHas('store', fn (Builder $q) => $q->where('type', StoreType::Medicine));
            } elseif ($sellerType === StoreType::General->label()) {
                $query->whereHas('store', fn (Builder $q) => $q->where('type', StoreType::General));
            }
        }

        if ($onlyNew) {
            $query->where('is_new', true);
        }

        if ($maxPrice !== null && is_numeric($maxPrice)) {
            $query->where('price', '<=', (int) $maxPrice);
        }

        $products = $query->get();

        return response()->json([
            'data' => ProductResource::collection($products),
            'meta' => [
                'total' => $products->count(),
            ],
        ]);
    }

    /**
     * Return a single published product detail by slug.
     */
    public function showProduct(string $slug): JsonResponse
    {
        $product = Product::query()
            ->publishedForCatalog()
            ->with(['store', 'category', 'petType', 'medicineDetail', 'reviews.user:id,name'])
            ->where('slug', $slug)
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produk tidak ditemukan atau belum lolos verifikasi Admin.',
            ], 404);
        }

        return response()->json([
            'data' => new ProductResource($product),
        ]);
    }

    /**
     * Store a review for a published product and recalculate rating metrics.
     */
    public function storeProductReview(Request $request, string $slug, CatalogCacheService $cache): JsonResponse
    {
        $product = Product::query()->publishedForCatalog()->where('slug', $slug)->first();

        if (! $product) {
            return response()->json(['message' => 'Produk tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['required', 'string', 'max:1000'],
            'pet_context' => ['nullable', 'string', 'max:80'],
        ]);

        $review = ProductReview::query()->create([
            'product_id' => $product->id,
            'user_id' => $request->user()->id,
            'pet_context' => $validated['pet_context'] ?? null,
            'rating' => $validated['rating'],
            'comment' => $validated['comment'],
        ]);

        $stats = ProductReview::query()
            ->where('product_id', $product->id)
            ->selectRaw('COUNT(*) as total_count, AVG(rating) as avg_rating')
            ->first();

        $product->update([
            'review_count' => (int) ($stats?->total_count ?? 1),
            'rating_avg' => round((float) ($stats?->avg_rating ?? $validated['rating']), 2),
        ]);

        $review->load('user:id,name');
        $cache->forgetProducts();

        return response()->json([
            'data' => [
                'id' => $review->id,
                'author' => $review->user?->name,
                'pet' => $review->pet_context,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'createdAt' => $review->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * Return verified pet experts available in the directory.
     */
    public function experts(Request $request, CatalogCacheService $cache): JsonResponse
    {
        $specialtyCategory = trim((string) $request->query('specialty_category', ''));
        $petType = trim((string) $request->query('pet_type', ''));

        if ($specialtyCategory === '' && $petType === '') {
            return response()->json([
                'data' => $cache->getVerifiedExperts(),
            ]);
        }

        $query = ExpertProfile::query()
            ->verified()
            ->with(['user:id,name', 'petTypes:id,name', 'reviews.user:id,name'])
            ->orderBy('id');

        if ($specialtyCategory !== '') {
            $query->where('specialty_category', $specialtyCategory);
        }

        if ($petType !== '') {
            $query->whereHas('petTypes', fn (Builder $q) => $q->where('name', $petType));
        }

        $experts = $query->get();

        return response()->json([
            'data' => ExpertResource::collection($experts),
        ]);
    }

    /**
     * Return a verified expert profile detail by ID.
     */
    public function showExpert(ExpertProfile $expertProfile): JsonResponse
    {
        if ($expertProfile->verification_status !== VerificationStatus::Verified) {
            return response()->json(['message' => 'Profil Ahli Pakar tidak ditemukan.'], 404);
        }

        $expertProfile->load(['user:id,name', 'petTypes:id,name', 'reviews.user:id,name']);

        return response()->json([
            'data' => new ExpertResource($expertProfile),
        ]);
    }

    /**
     * Store a review for a verified pet expert.
     */
    public function storeExpertReview(Request $request, ExpertProfile $expertProfile, CatalogCacheService $cache): JsonResponse
    {
        if ($expertProfile->verification_status !== VerificationStatus::Verified) {
            return response()->json(['message' => 'Profil Ahli Pakar tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['required', 'string', 'max:1000'],
            'pet_context' => ['nullable', 'string', 'max:80'],
            'consultation_id' => ['nullable', 'integer', 'exists:consultations,id'],
        ]);

        $review = ExpertReview::query()->create([
            'expert_profile_id' => $expertProfile->id,
            'user_id' => $request->user()->id,
            'consultation_id' => $validated['consultation_id'] ?? null,
            'pet_context' => $validated['pet_context'] ?? null,
            'rating' => $validated['rating'],
            'comment' => $validated['comment'],
        ]);

        $stats = ExpertReview::query()
            ->where('expert_profile_id', $expertProfile->id)
            ->selectRaw('COUNT(*) as total_count, AVG(rating) as avg_rating')
            ->first();

        $expertProfile->update([
            'review_count' => (int) ($stats?->total_count ?? 1),
            'rating_avg' => round((float) ($stats?->avg_rating ?? $validated['rating']), 2),
        ]);

        $review->load('user:id,name');
        $cache->forgetExperts();

        return response()->json([
            'data' => [
                'id' => $review->id,
                'author' => $review->user?->name,
                'pet' => $review->pet_context,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'createdAt' => $review->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * Process an animal health photo scan via Mora AI and match published catalog products.
     */
    /**
     * Analyze pet health symptoms/photo with Mora AI for authenticated users within daily token quota.
     */
    public function aiScan(Request $request, AiVisionService $aiVisionService): JsonResponse
    {
        $validated = $request->validate([
            'pet_type' => ['required', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:500'],
            'preset_id' => ['nullable', 'string', 'max:60'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'history' => ['nullable', 'array', 'max:4'],
            'history.*.role' => ['nullable', 'string', 'max:20'],
            'history.*.text' => ['nullable', 'string', 'max:250'],
        ]);

        $user = $request->user();
        $image = $request->file('image');
        $quota = $aiVisionService->getUserQuota($user);

        $isGreeting = $aiVisionService->isPureGreeting(
            $validated['notes'] ?? null,
            $validated['preset_id'] ?? null,
            $image,
        );

        if (! $isGreeting && $quota['remainingToday'] <= 0) {
            return response()->json([
                'message' => "Batas konsultasi harian Mora AI ({$quota['dailyLimit']} kali/hari) untuk akun Anda telah tercapai. Silakan lanjutkan besok atau langsung konsultasi dengan Ahli Pakar Animora.",
                'quota' => $quota,
            ], 429);
        }

        $diagnosis = $aiVisionService->analyzeAndRecord(
            petTypeLabel: $validated['pet_type'],
            notes: $validated['notes'] ?? null,
            presetKey: $validated['preset_id'] ?? null,
            image: $image,
            user: $user,
            history: $validated['history'] ?? [],
        );

        return response()->json([
            'data' => new AiDiagnosisResource($diagnosis),
            'quota' => $aiVisionService->getUserQuota($user),
        ]);
    }

    /**
     * Return remaining daily Mora AI consultation quota for the authenticated account.
     */
    public function aiQuota(Request $request, AiVisionService $aiVisionService): JsonResponse
    {
        return response()->json([
            'data' => $aiVisionService->getUserQuota($request->user()),
        ]);
    }

    /**
     * List AI diagnosis history belonging to the authenticated user.
     */
    public function aiDiagnoses(Request $request): JsonResponse
    {
        $diagnoses = AiDiagnosis::query()
            ->where('user_id', $request->user()->id)
            ->with('recommendedProducts')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => AiDiagnosisResource::collection($diagnoses),
        ]);
    }

    /**
     * Show a specific AI diagnosis guarded by AiDiagnosisPolicy.
     */
    public function showAiDiagnosis(AiDiagnosis $aiDiagnosis): JsonResponse
    {
        Gate::authorize('view', $aiDiagnosis);

        $aiDiagnosis->load('recommendedProducts');

        return response()->json([
            'data' => new AiDiagnosisResource($aiDiagnosis),
        ]);
    }

    /**
     * Delete a specific AI diagnosis record owned by the authenticated user.
     */
    public function destroyAiDiagnosis(AiDiagnosis $aiDiagnosis): JsonResponse
    {
        Gate::authorize('delete', $aiDiagnosis);

        $aiDiagnosis->delete();

        return response()->json([
            'message' => 'Riwayat analisis Mora AI berhasil dihapus.',
        ]);
    }

    /**
     * Clear all AI diagnosis history belonging to the authenticated user.
     */
    public function clearAiDiagnoses(Request $request): JsonResponse
    {
        AiDiagnosis::query()
            ->where('user_id', $request->user()->id)
            ->delete();

        return response()->json([
            'message' => 'Seluruh riwayat analisis Mora AI berhasil dihapus.',
        ]);
    }

    /**
     * List published education articles and community discussion topics.
     */
    public function articles(Request $request, CatalogCacheService $cache): JsonResponse
    {
        $category = trim((string) $request->query('category', ''));

        if ($category === '') {
            return response()->json([
                'data' => $cache->getPublishedArticles(),
            ]);
        }

        $query = EducationArticle::query()
            ->with([
                'author:id,name',
                'petType:id,name',
                'relatedProducts:id',
                'comments' => fn ($q) => $q->orderBy('created_at')->orderBy('id'),
            ])
            ->whereNotNull('published_at')
            ->orderByDesc('published_at')
            ->orderByDesc('id');

        if ($category !== '') {
            $query->where('category', $category);
        }

        $articles = $query->get();

        return response()->json([
            'data' => EducationArticleResource::collection($articles),
        ]);
    }

    /**
     * Return an education article detail by slug.
     */
    public function showArticle(string $slug): JsonResponse
    {
        $article = EducationArticle::query()
            ->with([
                'author:id,name',
                'petType:id,name',
                'relatedProducts:id',
                'comments' => fn ($q) => $q->orderBy('created_at')->orderBy('id'),
            ])
            ->where('slug', $slug)
            ->first();

        if (! $article) {
            return response()->json(['message' => 'Artikel tidak ditemukan.'], 404);
        }

        return response()->json([
            'data' => new EducationArticleResource($article),
        ]);
    }

    /**
     * Create a new education article or community discussion topic.
     */
    public function storeArticle(Request $request, CatalogCacheService $cache): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'category' => ['required', 'string', 'in:Kesehatan,Nutrisi,Perawatan'],
            'pet_type' => ['nullable', 'string', 'max:60'],
            'excerpt' => ['required', 'string', 'max:400'],
            'content' => ['required', 'array', 'min:1'],
            'content.*' => ['required', 'string', 'max:2000'],
            'is_discussion' => ['sometimes', 'boolean'],
        ]);

        $petTypeId = null;
        if (! empty($validated['pet_type'])) {
            $petTypeId = PetType::query()->where('name', $validated['pet_type'])->value('id');
        }

        $article = EducationArticle::query()->create([
            'author_id' => $request->user()->id,
            'pet_type_id' => $petTypeId,
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']).'-'.Str::lower(Str::random(5)),
            'category' => $validated['category'],
            'excerpt' => $validated['excerpt'],
            'content' => $validated['content'],
            'visual_key' => 'edu-skin',
            'read_time' => '3 menit baca',
            'is_discussion' => (bool) ($validated['is_discussion'] ?? true),
            'published_at' => now(),
        ]);

        $article->load(['author:id,name', 'petType:id,name', 'relatedProducts:id', 'comments']);
        $cache->forgetArticles();

        return response()->json([
            'data' => new EducationArticleResource($article),
        ], 201);
    }

    /**
     * Store a community discussion comment on an education article.
     */
    public function storeArticleComment(Request $request, string $slug, CatalogCacheService $cache): JsonResponse
    {
        $validated = $request->validate([
            'text' => ['required', 'string', 'max:1000'],
        ]);

        $article = EducationArticle::query()->where('slug', $slug)->first();

        if (! $article) {
            return response()->json(['message' => 'Artikel tidak ditemukan.'], 404);
        }

        $authUser = $request->user();
        $roleLabel = $authUser->role instanceof UserRole
            ? $authUser->role->label()
            : 'User';

        $comment = $article->comments()->create([
            'user_id' => $authUser->id,
            'author_name_snapshot' => $authUser->name,
            'author_role_snapshot' => $roleLabel,
            'body' => $validated['text'],
        ]);
        $cache->forgetArticles();

        return response()->json([
            'data' => [
                'id' => $comment->id,
                'slug' => $slug,
                'author' => $comment->author_name_snapshot,
                'role' => $comment->author_role_snapshot,
                'text' => $comment->body,
                'time' => 'Baru saja',
            ],
        ], 201);
    }
}
