<?php

namespace Tests\Feature;

use App\Enums\ConsultationStatus;
use App\Enums\PaymentStatus;
use App\Models\AiDiagnosis;
use App\Models\Category;
use App\Models\Consultation;
use App\Models\ExpertProfile;
use App\Models\PetType;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ConsultationAndAiScanTest extends TestCase
{
    use RefreshDatabase;

    public function test_ai_scan_persists_diagnosis_and_recommends_only_published_products(): void
    {
        Storage::fake('local');

        $customer = User::factory()->create();
        $catPet = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $category = Category::factory()->create(['name' => 'Perlengkapan', 'slug' => 'perlengkapan']);
        $store = Store::factory()->create();

        $published = Product::factory()->create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'pet_type_id' => $catPet->id,
            'name' => 'Sisir Grooming Kayu Bulu Halus',
            'is_active' => true,
            'is_medicine' => false,
        ]);

        $inactive = Product::factory()->create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'pet_type_id' => $catPet->id,
            'is_active' => false,
        ]);

        $response = $this->actingAs($customer, 'api')->post('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Bercak kemerahan dan bulu rontok di sekitar leher.',
            'preset_id' => 'skin',
            'image' => UploadedFile::fake()->image('kulit-kucing.jpg'),
        ], ['Accept' => 'application/json']);

        $response->assertOk()
            ->assertJsonPath('data.petType', 'Kucing')
            ->assertJsonPath('data.recommendedProductIds.0', $published->id);

        $recommendedIds = $response->json('data.recommendedProductIds');
        $this->assertNotContains($inactive->id, $recommendedIds);
        $this->assertDatabaseHas('ai_diagnoses', [
            'user_id' => $customer->id,
            'pet_type_label' => 'Kucing',
            'status' => 'completed',
        ]);
    }

    public function test_pending_expert_is_forbidden_from_approving_hire_and_verified_expert_can_complete_lifecycle(): void
    {
        Notification::fake();

        $customer = User::factory()->create();
        $pendingExpertUser = User::factory()->expert()->create();
        $pendingProfile = ExpertProfile::factory()->pending()->create(['user_id' => $pendingExpertUser->id]);

        $verifiedExpertUser = User::factory()->expert()->create();
        $verifiedProfile = ExpertProfile::factory()->create([
            'user_id' => $verifiedExpertUser->id,
            'hire_rate' => 185000,
        ]);

        // Customer cannot open hire with unverified expert
        $this->actingAs($customer, 'api')->postJson('/api/consultations', [
            'expert_profile_id' => $pendingProfile->id,
            'type' => 'hire',
            'pet_name_type' => 'Milo (Kucing Persia)',
            'scheduled_at' => now()->addDay()->toIso8601String(),
        ])->assertUnprocessable();

        $hireResponse = $this->actingAs($customer, 'api')->postJson('/api/consultations', [
            'expert_profile_id' => $verifiedProfile->id,
            'type' => 'hire',
            'pet_name_type' => 'Milo (Kucing Persia)',
            'notes' => 'Butuh pendampingan perawatan jamur 7 hari.',
            'scheduled_at' => now()->addDays(2)->toIso8601String(),
        ]);

        $hireResponse->assertCreated()
            ->assertJsonPath('data.status', ConsultationStatus::Requested->value)
            ->assertJsonPath('data.fee', 185000);

        $consultationId = $hireResponse->json('data.id');

        // Unverified expert middleware rejects pending expert on dashboard & approval routes
        $this->actingAs($pendingExpertUser, 'api')
            ->getJson('/api/expert/dashboard')
            ->assertForbidden();

        $this->actingAs($pendingExpertUser, 'api')
            ->postJson("/api/expert/consultations/{$consultationId}/approve")
            ->assertForbidden();

        // Verified expert approves hire request
        $this->actingAs($verifiedExpertUser, 'api')
            ->postJson("/api/expert/consultations/{$consultationId}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', ConsultationStatus::ApprovedByExpert->value);

        // Customer pays and activates hire session
        $this->actingAs($customer, 'api')
            ->postJson("/api/consultations/{$consultationId}/pay", ['payment_method' => 'qris'])
            ->assertOk()
            ->assertJsonPath('data.paymentStatus', PaymentStatus::Paid->value)
            ->assertJsonPath('data.status', ConsultationStatus::Active->value);

        // Expert sends recommendation message and marks session complete
        $this->actingAs($verifiedExpertUser, 'api')
            ->postJson("/api/consultations/{$consultationId}/messages", [
                'message_type' => 'text',
                'message' => 'Silakan jaga kebersihan litter box dan oles tipis sesuai dosis.',
            ])
            ->assertCreated();

        $this->actingAs($verifiedExpertUser, 'api')
            ->postJson("/api/expert/consultations/{$consultationId}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', ConsultationStatus::Completed->value);
    }

    public function test_cross_tenant_user_cannot_read_foreign_ai_diagnosis_or_consultation_messages(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $expert = ExpertProfile::factory()->create();

        $diagnosis = AiDiagnosis::query()->create([
            'user_id' => $owner->id,
            'pet_type_label' => 'Kucing',
            'title' => 'Iritasi Kulit',
            'ai_summary' => 'Ringkasan scan privat.',
            'urgency_level' => 'monitor_and_consult',
            'recommended_solutions' => ['Bersihkan area kulit.'],
            'disclaimer' => 'Disclaimer',
            'status' => 'completed',
        ]);

        $consultation = Consultation::query()->create([
            'consultation_code' => 'CNS-PRIVAT-1',
            'user_id' => $owner->id,
            'expert_profile_id' => $expert->id,
            'type' => 'chat',
            'ai_diagnosis_id' => $diagnosis->id,
            'pet_name_type' => 'Milo',
            'status' => ConsultationStatus::Active,
            'fee' => 45000,
        ]);

        $this->actingAs($intruder, 'api')
            ->getJson("/api/ai-diagnoses/{$diagnosis->id}")
            ->assertForbidden();

        $this->actingAs($intruder, 'api')
            ->getJson("/api/consultations/{$consultation->id}/messages")
            ->assertForbidden();
    }

    public function test_ai_scan_uses_gemini_multimodal_api_when_configured(): void
    {
        Storage::fake('local');

        config([
            'services.gemini.api_key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-3.5-flash-lite',
        ]);

        $catPet = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $category = Category::factory()->create(['name' => 'Perlengkapan', 'slug' => 'perlengkapan']);
        $store = Store::factory()->create();

        $matchedProduct = Product::factory()->create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'pet_type_id' => $catPet->id,
            'name' => 'Spray Antiseptik Jamur Kulit Kucing',
            'is_active' => true,
            'is_medicine' => false,
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'title' => 'Indikasi Dermatitis Jamur Ringan',
                                        'urgency' => 'monitor_and_consult',
                                        'summary' => 'Terlihat area kemerahan melingkar yang mengarah pada dermatitis ringan.',
                                        'solutions' => [
                                            'Bersihkan area kulit secara lembut.',
                                            'Jaga area kulit tetap kering.',
                                        ],
                                        'keywords' => ['jamur', 'antiseptik'],
                                    ], JSON_THROW_ON_ERROR),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $customer = User::factory()->create();

        $response = $this->actingAs($customer, 'api')->post('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Bercak kemerahan di leher.',
            'image' => UploadedFile::fake()->image('leher.jpg'),
        ], ['Accept' => 'application/json']);

        $response->assertOk()
            ->assertJsonPath('data.title', 'Indikasi Dermatitis Jamur Ringan')
            ->assertJsonPath('data.urgencyCode', 'monitor_and_consult')
            ->assertJsonPath('data.recommendedProductIds.0', $matchedProduct->id);

        Http::assertSent(function ($request): bool {
            $body = $request->data();

            return $request->hasHeader('x-goog-api-key', 'test-gemini-api-key')
                && isset($body['contents'][0]['parts'][1]['inlineData']['data']);
        });

        $this->assertDatabaseHas('ai_diagnoses', [
            'user_id' => $customer->id,
            'title' => 'Indikasi Dermatitis Jamur Ringan',
            'ai_provider' => 'gemini:gemini-3.5-flash-lite',
        ]);
    }

    public function test_user_can_delete_own_ai_diagnosis_history_and_cannot_delete_foreign_records(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();

        $first = AiDiagnosis::query()->create([
            'user_id' => $owner->id,
            'pet_type_label' => 'Kucing',
            'title' => 'Riwayat Satu',
            'ai_summary' => 'Ringkasan satu.',
            'urgency_level' => 'self_care',
            'recommended_solutions' => ['Bersihkan lembut.'],
            'disclaimer' => 'Disclaimer',
            'status' => 'completed',
        ]);

        $second = AiDiagnosis::query()->create([
            'user_id' => $owner->id,
            'pet_type_label' => 'Anjing',
            'title' => 'Riwayat Dua',
            'ai_summary' => 'Ringkasan dua.',
            'urgency_level' => 'monitor_and_consult',
            'recommended_solutions' => ['Pantau kondisi.'],
            'disclaimer' => 'Disclaimer',
            'status' => 'completed',
        ]);

        $this->actingAs($intruder, 'api')
            ->deleteJson("/api/ai-diagnoses/{$first->id}")
            ->assertForbidden();

        $this->actingAs($owner, 'api')
            ->deleteJson("/api/ai-diagnoses/{$first->id}")
            ->assertOk();

        $this->assertDatabaseMissing('ai_diagnoses', ['id' => $first->id]);
        $this->assertDatabaseHas('ai_diagnoses', ['id' => $second->id]);

        $this->actingAs($owner, 'api')
            ->deleteJson('/api/ai-diagnoses')
            ->assertOk();

        $this->assertDatabaseMissing('ai_diagnoses', ['id' => $second->id]);
    }
}
