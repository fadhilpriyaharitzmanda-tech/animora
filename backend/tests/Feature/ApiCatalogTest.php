<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\EducationArticle;
use App\Models\ExpertProfile;
use App\Models\MedicineDetail;
use App\Models\PetType;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ApiCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok(): void
    {
        $response = $this->getJson('/api/health');

        $response->assertOk()
            ->assertJson([
                'status' => 'ok',
                'service' => 'Animora Backend REST API',
            ]);
    }

    public function test_products_endpoint_returns_published_items_and_filters_by_category(): void
    {
        $medicineCategory = Category::factory()->medicine()->create();
        $foodCategory = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $medicineStore = Store::factory()->verifiedMedicine()->create();
        $generalStore = Store::factory()->create();

        $medicineProduct = Product::factory()->create([
            'store_id' => $medicineStore->id,
            'category_id' => $medicineCategory->id,
            'pet_type_id' => $petType->id,
            'is_medicine' => true,
        ]);
        MedicineDetail::factory()->create(['product_id' => $medicineProduct->id]);

        Product::factory()->create([
            'store_id' => $generalStore->id,
            'category_id' => $foodCategory->id,
            'pet_type_id' => $petType->id,
            'is_medicine' => false,
        ]);

        $response = $this->getJson('/api/products?category=Obat%20Dokter');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'slug', 'name', 'price', 'category', 'isMedicine', 'doctorLabel'],
                ],
                'meta' => ['total'],
            ])
            ->assertJsonPath('data.0.id', $medicineProduct->id)
            ->assertJsonPath('meta.total', 1);
    }

    public function test_experts_endpoint_returns_only_verified_experts(): void
    {
        $verified = ExpertProfile::factory()->create();
        ExpertProfile::factory()->pending()->create();

        $response = $this->getJson('/api/experts');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $verified->id)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'name', 'specialty', 'chatRate', 'hireRate'],
                ],
            ]);
    }

    public function test_portal_login_issues_bearer_token_for_matching_role_and_rejects_admin(): void
    {
        $medicineUser = User::factory()->medicineSeller()->create([
            'email' => 'apotek@animora.id',
            'password' => 'secret123',
        ]);
        Store::factory()->verifiedMedicine()->create(['user_id' => $medicineUser->id]);

        $okResponse = $this->postJson('/api/login', [
            'role' => 'medicine_seller',
            'email' => 'apotek@animora.id',
            'password' => 'secret123',
        ]);

        $okResponse->assertOk()
            ->assertJsonPath('data.role', 'medicine_seller')
            ->assertJsonStructure(['token']);

        $token = (string) $okResponse->json('token');

        $meResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/me');

        $meResponse->assertOk()
            ->assertJsonPath('data.email', 'apotek@animora.id');

        $blockedAdmin = $this->postJson('/api/login', [
            'role' => 'admin',
            'email' => 'admin@animora.id',
            'password' => 'secret123',
        ]);

        $blockedAdmin->assertUnprocessable();
    }

    public function test_admin_login_endpoint_authenticates_admin_and_rejects_non_admin(): void
    {
        User::factory()->admin()->create([
            'email' => 'admin@animora.id',
            'password' => 'secret123',
        ]);
        User::factory()->create([
            'email' => 'user@animora.id',
            'password' => 'secret123',
        ]);

        $response = $this->postJson('/api/admin/login', [
            'email' => 'admin@animora.id',
            'password' => 'secret123',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.role', UserRole::Admin->value)
            ->assertJsonStructure(['token']);

        $nonAdminAttempt = $this->postJson('/api/admin/login', [
            'email' => 'user@animora.id',
            'password' => 'secret123',
        ]);

        $nonAdminAttempt->assertUnauthorized();
    }

    public function test_register_endpoint_persists_expert_profile_with_pending_status_and_rejects_admin(): void
    {
        Storage::fake('local');
        PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);

        $okResponse = $this->post('/api/register', [
            'role' => 'expert',
            'name' => 'drh. Nadia Larasati',
            'email' => 'nadia.register@animora.id',
            'password' => 'secret123',
            'specialty' => 'Dokter Hewan Umum',
            'licenseNumber' => 'STRV-3174-2022',
            'verification_document' => UploadedFile::fake()->create('strv.pdf', 120, 'application/pdf'),
        ], ['Accept' => 'application/json']);

        $okResponse->assertCreated()
            ->assertJsonPath('data.role', 'expert')
            ->assertJsonPath('data.verificationStatus', 'pending')
            ->assertJsonPath('token', null);

        $this->assertDatabaseMissing('api_tokens', [
            'name' => 'portal-register',
        ]);

        $this->assertDatabaseHas('users', [
            'email' => 'nadia.register@animora.id',
            'role' => 'expert',
        ]);
        $this->assertDatabaseHas('expert_profiles', [
            'license_number' => 'STRV-3174-2022',
            'verification_status' => 'pending',
        ]);

        $blockedAdmin = $this->postJson('/api/register', [
            'role' => 'admin',
            'name' => 'Admin Test',
            'email' => 'admin.blocked@animora.id',
            'password' => 'secret123',
        ]);

        $blockedAdmin->assertUnprocessable();
    }

    public function test_portal_login_forbids_pending_or_rejected_expert_and_medicine_seller(): void
    {
        $pendingMedicineUser = User::factory()->medicineSeller()->create([
            'email' => 'pending.apotek@animora.id',
            'password' => 'secret123',
        ]);
        Store::factory()->pendingMedicine()->create(['user_id' => $pendingMedicineUser->id]);

        $pendingExpertUser = User::factory()->expert()->create([
            'email' => 'pending.pakar@animora.id',
            'password' => 'secret123',
        ]);
        ExpertProfile::factory()->pending()->create(['user_id' => $pendingExpertUser->id]);

        $this->postJson('/api/login', [
            'role' => 'medicine_seller',
            'email' => 'pending.apotek@animora.id',
            'password' => 'secret123',
        ])->assertForbidden();

        $this->postJson('/api/login', [
            'role' => 'expert',
            'email' => 'pending.pakar@animora.id',
            'password' => 'secret123',
        ])->assertForbidden();
    }

    public function test_article_comment_endpoint_requires_authentication_and_uses_authenticated_author(): void
    {
        $article = EducationArticle::factory()->create([
            'slug' => 'mengenali-jamur-kulit-kucing-sejak-dini',
        ]);

        $this->postJson("/api/articles/{$article->slug}/comments", [
            'text' => 'Percobaan komentar tanpa login.',
        ])->assertUnauthorized();

        $user = User::factory()->create([
            'name' => 'Rina Kusuma',
            'role' => UserRole::User,
        ]);

        $response = $this->actingAs($user, 'api')->postJson("/api/articles/{$article->slug}/comments", [
            'author' => 'Admin Palsu',
            'role' => 'Admin',
            'text' => 'Tips yang sangat membantu untuk perawatan kucing rumahan.',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.author', 'Rina Kusuma')
            ->assertJsonPath('data.role', 'User');

        $this->assertDatabaseHas('article_comments', [
            'education_article_id' => $article->id,
            'user_id' => $user->id,
            'author_name_snapshot' => 'Rina Kusuma',
            'author_role_snapshot' => 'User',
            'body' => 'Tips yang sangat membantu untuk perawatan kucing rumahan.',
        ]);
    }

    public function test_google_oauth_redirect_rejects_admin_and_reports_unconfigured_state(): void
    {
        $adminBlocked = $this->getJson('/api/auth/google/redirect?role=admin');
        $adminBlocked->assertUnprocessable();

        config(['services.google.client_id' => null, 'services.google.client_secret' => null]);

        $unconfigured = $this->getJson('/api/auth/google/redirect?role=user');
        $unconfigured->assertStatus(503);
    }

    public function test_catalog_bootstrap_returns_landing_data_and_refreshes_on_article_publish(): void
    {
        $category = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $store = Store::factory()->create();
        $product = Product::factory()->create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
        ]);
        $expert = ExpertProfile::factory()->create();
        $article = EducationArticle::factory()->create(['pet_type_id' => $petType->id]);

        $response = $this->getJson('/api/catalog/bootstrap');

        $response->assertOk()
            ->assertJsonCount(1, 'data.products')
            ->assertJsonCount(1, 'data.experts')
            ->assertJsonCount(1, 'data.articles')
            ->assertJsonPath('data.products.0.id', $product->id)
            ->assertJsonPath('data.experts.0.id', $expert->id)
            ->assertJsonPath('data.articles.0.id', $article->id)
            ->assertJsonPath('data.filters.categories.0.name', 'Makanan')
            ->assertJsonPath('data.filters.petTypes.0.name', 'Kucing');

        $author = User::factory()->create(['role' => UserRole::User]);
        $this->actingAs($author, 'api')->postJson('/api/articles', [
            'title' => 'Tips Perawatan Bulu Kucing Anggora',
            'category' => 'Perawatan',
            'pet_type' => 'Kucing',
            'excerpt' => 'Panduan ringkas menjaga bulu tetap sehat.',
            'content' => ['Sisir bulu dua kali seminggu.'],
        ])->assertCreated();

        $this->getJson('/api/catalog/bootstrap')
            ->assertOk()
            ->assertJsonCount(2, 'data.articles');
    }

    public function test_workspace_endpoint_requires_auth_and_scopes_admin_bundle(): void
    {
        $this->getJson('/api/workspace')->assertUnauthorized();

        $customer = User::factory()->create(['role' => UserRole::User]);
        $admin = User::factory()->admin()->create();
        $category = Category::factory()->create(['name' => 'Aksesoris', 'slug' => 'aksesoris']);
        $petType = PetType::factory()->create(['name' => 'Anjing', 'slug' => 'anjing']);
        $store = Store::factory()->create();
        $product = Product::factory()->create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
        ]);

        $customer->wishlists()->create(['product_id' => $product->id]);

        $customerResponse = $this->actingAs($customer, 'api')->getJson('/api/workspace?include_admin=1');

        $customerResponse->assertOk()
            ->assertJsonPath('data.user.id', $customer->id)
            ->assertJsonPath('data.wishlistIds.0', $product->id)
            ->assertJsonPath('data.aiQuota.dailyLimit', 25)
            ->assertJsonMissingPath('data.admin');

        $adminResponse = $this->actingAs($admin, 'api')->getJson('/api/workspace?include_admin=1');

        $adminResponse->assertOk()
            ->assertJsonPath('data.user.id', $admin->id)
            ->assertJsonPath('data.admin.products.0.id', $product->id)
            ->assertJsonPath('data.admin.categories.0.name', 'Aksesoris')
            ->assertJsonPath('data.admin.petTypes.0.name', 'Anjing')
            ->assertJsonStructure([
                'data' => [
                    'admin' => [
                        'stores',
                        'medicines',
                        'experts',
                        'disputes',
                        'payouts',
                        'escrowOrders',
                        'escrowSummary',
                        'products',
                        'categories',
                        'petTypes',
                    ],
                ],
            ]);
    }

    public function test_authenticated_user_can_update_profile_and_password(): void
    {
        $this->putJson('/api/me', ['name' => 'Anonim'])->assertUnauthorized();

        $user = User::factory()->create([
            'role' => UserRole::User,
            'email' => 'profil.user@animora.id',
            'password' => 'oldsecret1',
        ]);

        $this->actingAs($user, 'api')
            ->putJson('/api/me', [
                'name' => 'Nadia Kusuma',
                'phone' => '08123456789',
                'city' => 'Surabaya',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Nadia Kusuma')
            ->assertJsonPath('data.phone', '08123456789')
            ->assertJsonPath('data.city', 'Surabaya')
            ->assertJsonPath('data.hasPassword', true);

        $this->actingAs($user, 'api')
            ->putJson('/api/password', [
                'current_password' => 'salah-nih',
                'password' => 'newsecret99',
                'password_confirmation' => 'newsecret99',
            ])
            ->assertUnprocessable();

        $this->actingAs($user, 'api')
            ->putJson('/api/password', [
                'current_password' => 'oldsecret1',
                'password' => 'newsecret99',
                'password_confirmation' => 'newsecret99',
            ])
            ->assertOk();

        $this->postJson('/api/login', [
            'role' => 'user',
            'email' => 'profil.user@animora.id',
            'password' => 'newsecret99',
        ])->assertOk();
    }
}
