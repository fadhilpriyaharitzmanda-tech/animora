<?php

namespace App\Services;

use App\Enums\StoreType;
use App\Http\Resources\EducationArticleResource;
use App\Http\Resources\ExpertResource;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\EducationArticle;
use App\Models\ExpertProfile;
use App\Models\PetType;
use App\Models\Product;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Facades\Cache;

class CatalogCacheService
{
    private const CACHE_CATEGORIES = 'animora.master.categories.v1';

    private const CACHE_PET_TYPES = 'animora.master.pet_types.v1';

    private const CACHE_FILTERS = 'animora.catalog.filters.v1';

    private const CACHE_PRODUCTS = 'animora.catalog.products.v1';

    private const CACHE_EXPERTS = 'animora.catalog.experts.v1';

    private const CACHE_ARTICLES = 'animora.catalog.articles.v1';

    /**
     * Return all catalog categories ordered by sort_order, cached as plain arrays.
     *
     * @return EloquentCollection<int, Category>
     */
    public function getCategories(): EloquentCollection
    {
        /** @var array<int, array<string, mixed>> $rows */
        $rows = Cache::remember(
            self::CACHE_CATEGORIES,
            now()->addMinutes(10),
            fn (): array => Category::query()
                ->orderBy('sort_order')
                ->get()
                ->map(fn (Category $category): array => $category->getAttributes())
                ->all(),
        );

        return Category::hydrate($rows);
    }

    /**
     * Return all pet types ordered by sort_order, cached as plain arrays.
     *
     * @return EloquentCollection<int, PetType>
     */
    public function getPetTypes(): EloquentCollection
    {
        /** @var array<int, array<string, mixed>> $rows */
        $rows = Cache::remember(
            self::CACHE_PET_TYPES,
            now()->addMinutes(10),
            fn (): array => PetType::query()
                ->orderBy('sort_order')
                ->get()
                ->map(fn (PetType $petType): array => $petType->getAttributes())
                ->all(),
        );

        return PetType::hydrate($rows);
    }

    /**
     * Return public catalog filter metadata.
     *
     * @return array{
     *     categories: array<int, array<string, mixed>>,
     *     petTypes: array<int, array<string, mixed>>,
     *     sellerTypes: array<int, string>
     * }
     */
    public function getFilters(): array
    {
        return Cache::remember(self::CACHE_FILTERS, now()->addMinutes(10), function (): array {
            $categories = $this->getCategories()
                ->map(fn (Category $category): array => $category->only(['id', 'name', 'slug', 'is_medicine_category']))
                ->values()
                ->all();

            $petTypes = $this->getPetTypes()
                ->map(fn (PetType $petType): array => $petType->only(['id', 'name', 'slug']))
                ->values()
                ->all();

            return [
                'categories' => $categories,
                'petTypes' => $petTypes,
                'sellerTypes' => [
                    StoreType::General->label(),
                    StoreType::Medicine->label(),
                ],
            ];
        });
    }

    /**
     * Return the cached unfiltered public catalog product list.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getPublishedProducts(): array
    {
        return Cache::remember(self::CACHE_PRODUCTS, now()->addSeconds(90), function (): array {
            $products = Product::query()
                ->publishedForCatalog()
                ->with(['store:id,name,type,verification_status,is_active', 'medicineDetail'])
                ->orderBy('id')
                ->get();

            $this->attachCategoryAndPetType($products);

            return ProductResource::collection($products)->resolve();
        });
    }

    /**
     * Return the cached unfiltered verified expert directory list.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getVerifiedExperts(): array
    {
        return Cache::remember(self::CACHE_EXPERTS, now()->addSeconds(90), function (): array {
            $experts = ExpertProfile::query()
                ->verified()
                ->with(['user:id,name', 'petTypes:id,name', 'reviews.user:id,name'])
                ->orderBy('id')
                ->get();

            return ExpertResource::collection($experts)->resolve();
        });
    }

    /**
     * Return the cached unfiltered published education articles list.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getPublishedArticles(): array
    {
        return Cache::remember(self::CACHE_ARTICLES, now()->addSeconds(90), function (): array {
            $articles = EducationArticle::query()
                ->with([
                    'author:id,name',
                    'relatedProducts:id',
                    'comments' => fn ($q) => $q->orderBy('created_at')->orderBy('id'),
                ])
                ->whereNotNull('published_at')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->get();

            $petTypesById = $this->getPetTypes()->keyBy('id');
            $missingPetIds = $articles->pluck('pet_type_id')->filter()->reject(fn ($id) => $petTypesById->has($id));

            if ($missingPetIds->isNotEmpty()) {
                Cache::forget(self::CACHE_PET_TYPES);
                $petTypesById = $this->getPetTypes()->keyBy('id');
            }

            $articles->each(function (EducationArticle $article) use ($petTypesById): void {
                $article->setRelation(
                    'petType',
                    $article->pet_type_id ? $petTypesById->get($article->pet_type_id) : null,
                );
            });

            return EducationArticleResource::collection($articles)->resolve();
        });
    }

    /**
     * Return all public landing data in a single bootstrap payload.
     *
     * @return array{
     *     products: array<int, array<string, mixed>>,
     *     experts: array<int, array<string, mixed>>,
     *     articles: array<int, array<string, mixed>>,
     *     filters: array<string, mixed>
     * }
     */
    public function getBootstrapPayload(): array
    {
        return [
            'products' => $this->getPublishedProducts(),
            'experts' => $this->getVerifiedExperts(),
            'articles' => $this->getPublishedArticles(),
            'filters' => $this->getFilters(),
        ];
    }

    /**
     * Attach cached category and petType relations onto a product collection without duplicate queries.
     *
     * @param  EloquentCollection<int, Product>  $products
     */
    public function attachCategoryAndPetType(EloquentCollection $products): void
    {
        $categoriesById = $this->getCategories()->keyBy('id');
        $petTypesById = $this->getPetTypes()->keyBy('id');

        if ($products->pluck('category_id')->filter()->contains(fn ($id) => ! $categoriesById->has($id))) {
            Cache::forget(self::CACHE_CATEGORIES);
            $categoriesById = $this->getCategories()->keyBy('id');
        }

        if ($products->pluck('pet_type_id')->filter()->contains(fn ($id) => ! $petTypesById->has($id))) {
            Cache::forget(self::CACHE_PET_TYPES);
            $petTypesById = $this->getPetTypes()->keyBy('id');
        }

        $products->each(function (Product $product) use ($categoriesById, $petTypesById): void {
            $product->setRelation(
                'category',
                $product->category_id ? $categoriesById->get($product->category_id) : null,
            );
            $product->setRelation(
                'petType',
                $product->pet_type_id ? $petTypesById->get($product->pet_type_id) : null,
            );
        });
    }

    /**
     * Clear cached public catalog products.
     */
    public function forgetProducts(): void
    {
        Cache::forget(self::CACHE_PRODUCTS);
    }

    /**
     * Clear cached verified experts directory.
     */
    public function forgetExperts(): void
    {
        Cache::forget(self::CACHE_EXPERTS);
    }

    /**
     * Clear cached education articles list.
     */
    public function forgetArticles(): void
    {
        Cache::forget(self::CACHE_ARTICLES);
    }

    /**
     * Clear master categories/pet types caches along with dependent catalog caches.
     */
    public function forgetMasters(): void
    {
        Cache::forget(self::CACHE_CATEGORIES);
        Cache::forget(self::CACHE_PET_TYPES);
        Cache::forget(self::CACHE_FILTERS);
        $this->forgetProducts();
        $this->forgetExperts();
        $this->forgetArticles();
    }
}
