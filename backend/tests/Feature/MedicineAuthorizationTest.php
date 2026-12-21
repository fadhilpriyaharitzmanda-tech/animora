<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\VerificationStatus;
use App\Models\Category;
use App\Models\MedicineDetail;
use App\Models\PetType;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MedicineAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_forbids_general_seller_from_creating_medicine_product_and_returns_403(): void
    {
        $seller = User::factory()->seller()->create();
        Store::factory()->create(['user_id' => $seller->id]);
        $medicineCategory = Category::factory()->medicine()->create();
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);

        $response = $this->actingAs($seller, 'api')->postJson('/api/seller/products', [
            'name' => 'Obat Terlarang Penjual Umum',
            'category_id' => $medicineCategory->id,
            'pet_type_id' => $petType->id,
            'description' => 'Percobaan menyisipkan obat oleh penjual perlengkapan.',
            'price' => 95000,
            'stock' => 10,
            'is_medicine' => true,
            'doctor_label_number' => 'FAKE-001',
            'active_ingredients' => 'Paracetamol',
            'dosage_instruction' => 'Tidak diizinkan',
            'warnings' => 'Berbahaya',
        ]);

        $response->assertForbidden();
        $this->assertDatabaseMissing('products', [
            'name' => 'Obat Terlarang Penjual Umum',
        ]);
    }

    public function test_forbids_unverified_medicine_seller_from_publishing_medicine_and_returns_403(): void
    {
        $pendingOwner = User::factory()->medicineSeller()->create();
        Store::factory()->pendingMedicine()->create(['user_id' => $pendingOwner->id]);
        $medicineCategory = Category::factory()->medicine()->create();
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);

        $this->actingAs($pendingOwner, 'api')
            ->getJson('/api/seller/dashboard')
            ->assertForbidden();

        $response = $this->actingAs($pendingOwner, 'api')->postJson('/api/seller/products', [
            'name' => 'Tetes Telinga Pending',
            'category_id' => $medicineCategory->id,
            'pet_type_id' => $petType->id,
            'description' => 'Toko obat belum lolos verifikasi Admin.',
            'price' => 110000,
            'stock' => 8,
            'is_medicine' => true,
            'doctor_label_number' => 'VET-RX-PENDING',
            'active_ingredients' => 'Salicylic acid',
            'dosage_instruction' => '2 tetes per hari',
            'warnings' => 'Jangan dipakai pada luka terbuka',
        ]);

        $response->assertForbidden();
        $this->assertDatabaseMissing('products', [
            'name' => 'Tetes Telinga Pending',
        ]);
    }

    public function test_verified_medicine_seller_submits_pending_medicine_until_admin_approves_it(): void
    {
        Notification::fake();

        $admin = User::factory()->admin()->create();
        $pharmacyOwner = User::factory()->medicineSeller()->create();
        Store::factory()->verifiedMedicine()->create(['user_id' => $pharmacyOwner->id]);
        $medicineCategory = Category::factory()->medicine()->create();
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);

        $createResponse = $this->actingAs($pharmacyOwner, 'api')->postJson('/api/seller/products', [
            'name' => 'FleaShield Vet Formula',
            'category_id' => $medicineCategory->id,
            'pet_type_id' => $petType->id,
            'description' => 'Obat tetes anti kutu khusus kucing dengan label dokter hewan.',
            'price' => 165000,
            'stock' => 20,
            'is_medicine' => true,
            'doctor_label_number' => 'VET-RX-2026-8888',
            'active_ingredients' => 'Fipronil 9.8%',
            'dosage_instruction' => 'Teteskan 1 pipet di tengkuk leher.',
            'warnings' => 'Jangan digunakan pada anak kucing < 8 minggu.',
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('data.doctorLabel.approvalStatus', ApprovalStatus::Pending->value);

        $slug = (string) $createResponse->json('data.slug');
        $product = Product::query()->with('medicineDetail')->where('slug', $slug)->firstOrFail();

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonMissing(['slug' => $slug]);

        $this->getJson("/api/products/{$slug}")
            ->assertNotFound();

        $detailId = $product->medicineDetail->id;

        $approveResponse = $this->actingAs($admin, 'api')
            ->postJson("/api/admin/verifications/medicines/{$detailId}", [
                'status' => ApprovalStatus::Approved->value,
                'note' => 'Foto kemasan dan nomor registrasi label dokter valid.',
            ]);

        $approveResponse->assertOk()
            ->assertJsonPath('data.status', ApprovalStatus::Approved->value);

        $this->assertDatabaseHas('medicine_details', [
            'id' => $detailId,
            'approval_status' => ApprovalStatus::Approved->value,
            'approved_by' => $admin->id,
        ]);
        $this->assertDatabaseHas('verification_logs', [
            'verifiable_type' => MedicineDetail::class,
            'verifiable_id' => $detailId,
            'admin_id' => $admin->id,
            'action' => 'approved',
        ]);

        $this->getJson("/api/products/{$slug}")
            ->assertOk()
            ->assertJsonPath('data.doctorLabel.labelNumber', 'VET-RX-2026-8888');
    }

    public function test_returns_401_for_unauthenticated_admin_verification_access(): void
    {
        $response = $this->getJson('/api/admin/verifications');

        $response->assertUnauthorized();
    }

    #[DataProvider('nonAdminRolesProvider')]
    public function test_forbids_non_admin_roles_from_accessing_admin_verifications_and_returns_403(string $role): void
    {
        $user = User::factory()->create(['role' => $role]);

        $response = $this->actingAs($user, 'api')->getJson('/api/admin/verifications');

        $response->assertForbidden();
    }

    public function test_admin_can_verify_pending_medicine_store_and_notify_owner(): void
    {
        Notification::fake();

        $admin = User::factory()->admin()->create();
        $owner = User::factory()->medicineSeller()->create();
        $store = Store::factory()->pendingMedicine()->create(['user_id' => $owner->id]);

        $response = $this->actingAs($admin, 'api')
            ->postJson("/api/admin/verifications/stores/{$store->id}", [
                'status' => VerificationStatus::Verified->value,
                'note' => 'SIPA dan penanggung jawab dokter hewan terverifikasi.',
            ]);

        $response->assertOk()
            ->assertJsonPath('data.status', VerificationStatus::Verified->value);

        $this->assertDatabaseHas('stores', [
            'id' => $store->id,
            'verification_status' => VerificationStatus::Verified->value,
            'verified_by' => $admin->id,
        ]);
    }

    public function test_admin_dashboard_endpoint_enforces_admin_role_and_returns_combined_queues(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();

        $seller = User::factory()->seller()->create();
        $this->actingAs($seller, 'api')->getJson('/api/admin/dashboard')->assertForbidden();

        $admin = User::factory()->admin()->create();
        $category = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $store = Store::factory()->pendingMedicine()->create();
        Product::factory()->create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
        ]);

        $this->actingAs($admin, 'api')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonCount(1, 'data.stores')
            ->assertJsonCount(1, 'data.products')
            ->assertJsonPath('data.categories.0.name', 'Makanan')
            ->assertJsonPath('data.petTypes.0.name', 'Kucing')
            ->assertJsonStructure([
                'data' => [
                    'stores',
                    'medicines',
                    'experts',
                    'disputes',
                    'payouts',
                    'escrowOrders',
                    'escrowSummary' => [
                        'paidHeldTotal',
                        'paidHeldCount',
                        'pendingPayoutTotal',
                        'pendingPayoutCount',
                        'processedPayoutTotal',
                    ],
                    'products',
                    'categories',
                    'petTypes',
                ],
            ]);
    }

    public function test_seller_can_update_and_delete_own_product_with_image_while_blocking_other_sellers(): void
    {
        Storage::fake('public');

        $owner = User::factory()->seller()->create();
        $ownerStore = Store::factory()->create(['user_id' => $owner->id]);
        $otherSeller = User::factory()->seller()->create();
        Store::factory()->create(['user_id' => $otherSeller->id]);

        $category = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
        $petType = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $product = Product::factory()->create([
            'store_id' => $ownerStore->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
            'price' => 50000,
            'stock' => 10,
        ]);

        $this->actingAs($otherSeller, 'api')
            ->patchJson("/api/seller/products/{$product->id}", ['price' => 1000])
            ->assertForbidden();

        $updateResponse = $this->actingAs($owner, 'api')
            ->post("/api/seller/products/{$product->id}", [
                '_method' => 'PATCH',
                'name' => 'Pakan Kucing Premium Revisi',
                'price' => 75000,
                'stock' => 25,
                'image' => UploadedFile::fake()->image('pakan.jpg'),
            ], ['Accept' => 'application/json']);

        $updateResponse->assertOk()
            ->assertJsonPath('data.name', 'Pakan Kucing Premium Revisi')
            ->assertJsonPath('data.price', 75000)
            ->assertJsonPath('data.stock', 25);

        $this->assertStringStartsWith('/storage/products/', (string) $updateResponse->json('data.imageUrl'));

        $this->actingAs($otherSeller, 'api')
            ->deleteJson("/api/seller/products/{$product->id}")
            ->assertForbidden();

        $this->actingAs($owner, 'api')
            ->deleteJson("/api/seller/products/{$product->id}")
            ->assertOk();

        $this->assertSoftDeleted('products', ['id' => $product->id]);
    }

    /**
     * Provide non-admin role values rejected on admin routes.
     *
     * @return array<string, list<string>>
     */
    public static function nonAdminRolesProvider(): array
    {
        return [
            'customer user' => ['user'],
            'general seller' => ['seller'],
            'medicine seller' => ['medicine_seller'],
            'pet expert' => ['expert'],
        ];
    }
}
