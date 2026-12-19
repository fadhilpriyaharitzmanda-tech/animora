<?php

namespace Tests\Feature;

use App\Enums\ConsultationStatus;
use App\Enums\PaymentStatus;
use App\Models\AiDiagnosis;
use App\Models\Category;
use App\Models\Consultation;
use App\Models\ExpertProfile;
use App\Models\MedicineDetail;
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

    private function createVerifiedMedicine(
        Store $medicineStore,
        Category $category,
        PetType $petType,
        array $attributes = [],
    ): Product {
        $product = Product::factory()->medicine()->create(array_merge([
            'store_id' => $medicineStore->id,
            'category_id' => $category->id,
            'pet_type_id' => $petType->id,
            'is_active' => true,
        ], $attributes));

        MedicineDetail::factory()->create([
            'product_id' => $product->id,
        ]);

        return $product;
    }

    public function test_ai_scan_requires_authentication_and_allows_any_role(): void
    {
        $this->postJson('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Bercak kemerahan pada kulit.',
        ])->assertUnauthorized();

        $this->getJson('/api/ai-quota')->assertUnauthorized();

        $seller = User::factory()->seller()->create();

        $this->actingAs($seller, 'api')
            ->getJson('/api/ai-quota')
            ->assertOk()
            ->assertJsonPath('data.usedToday', 0)
            ->assertJsonPath('data.dailyLimit', 25)
            ->assertJsonPath('data.remainingToday', 25);
    }

    public function test_ai_scan_greeting_skips_gemini_and_preserves_quota(): void
    {
        config([
            'services.gemini.api_key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-3.5-flash-lite',
        ]);

        Http::fake();

        $customer = User::factory()->create();

        $response = $this->actingAs($customer, 'api')->postJson('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Halo Mora!',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.isGreeting', true)
            ->assertJsonPath('data.isPetRelated', false)
            ->assertJsonPath('data.solutions', [])
            ->assertJsonPath('data.recommendedProductIds', [])
            ->assertJsonPath('quota.usedToday', 0)
            ->assertJsonPath('quota.remainingToday', 25);

        Http::assertNothingSent();
        $this->assertDatabaseCount('ai_diagnoses', 0);
    }

    public function test_ai_scan_persists_diagnosis_and_recommends_only_verified_medicines(): void
    {
        Storage::fake('local');

        $customer = User::factory()->create();
        $catPet = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $toolsCategory = Category::factory()->create(['name' => 'Perlengkapan', 'slug' => 'perlengkapan']);
        $medCategory = Category::factory()->create(['name' => 'Obat & Perawatan', 'slug' => 'obat-perawatan']);
        $generalStore = Store::factory()->create();
        $medicineStore = Store::factory()->verifiedMedicine()->create();

        $verifiedMedicine = $this->createVerifiedMedicine($medicineStore, $medCategory, $catPet, [
            'name' => 'DermCare Salep Kulit & Jamur 15g',
            'short_description' => 'Salep kulit antijamur hewan berlabel dokter.',
        ]);

        $groomingTool = Product::factory()->create([
            'store_id' => $generalStore->id,
            'category_id' => $toolsCategory->id,
            'pet_type_id' => $catPet->id,
            'name' => 'Sisir Grooming Kayu Bulu Halus',
            'is_active' => true,
            'is_medicine' => false,
        ]);

        $inactiveMedicine = Product::factory()->medicine()->create([
            'store_id' => $medicineStore->id,
            'category_id' => $medCategory->id,
            'pet_type_id' => $catPet->id,
            'name' => 'Salep Kulit Nonaktif',
            'is_active' => false,
        ]);

        $response = $this->actingAs($customer, 'api')->post('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Bercak kemerahan kulit dan bulu rontok di sekitar leher.',
            'preset_id' => 'skin',
            'image' => UploadedFile::fake()->image('kulit-kucing.jpg'),
        ], ['Accept' => 'application/json']);

        $response->assertOk()
            ->assertJsonPath('data.petType', 'Kucing')
            ->assertJsonPath('data.recommendedProductIds.0', $verifiedMedicine->id)
            ->assertJsonPath('quota.usedToday', 1)
            ->assertJsonPath('quota.remainingToday', 24);

        $recommendedIds = $response->json('data.recommendedProductIds');
        $this->assertCount(1, $recommendedIds);
        $this->assertNotContains($groomingTool->id, $recommendedIds);
        $this->assertNotContains($inactiveMedicine->id, $recommendedIds);
        $this->assertDatabaseHas('ai_diagnoses', [
            'user_id' => $customer->id,
            'pet_type_label' => 'Kucing',
            'status' => 'completed',
        ]);
    }

    public function test_ai_scan_enforces_daily_account_quota_and_provides_honest_alternative_when_no_medicine_matches(): void
    {
        $customer = User::factory()->create();
        $catPet = PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);
        $medCategory = Category::factory()->create(['name' => 'Obat & Perawatan', 'slug' => 'obat-perawatan']);
        $medicineStore = Store::factory()->verifiedMedicine()->create();

        // Only skin medicine exists, unrelated to cat respiratory/flu symptoms
        $this->createVerifiedMedicine($medicineStore, $medCategory, $catPet, [
            'name' => 'DermCare Salep Kulit & Jamur 15g',
            'short_description' => 'Salep kulit antijamur.',
        ]);

        $noMatchResponse = $this->actingAs($customer, 'api')->postJson('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Kucing saya bersin flu berat dan batuk sejak dua hari lalu.',
        ]);

        $noMatchResponse->assertOk()
            ->assertJsonPath('data.recommendedProductIds', [])
            ->assertJsonPath('quota.usedToday', 1);

        $this->assertNotEmpty($noMatchResponse->json('data.alternativeAdvice.honestNote'));
        $this->assertNotEmpty($noMatchResponse->json('data.alternativeAdvice.whereToBuy'));
        $this->assertNotEmpty($noMatchResponse->json('data.alternativeAdvice.brandRecommendations'));

        // Fill remaining 24 scans today to reach daily limit of 25
        for ($i = 0; $i < 24; $i++) {
            AiDiagnosis::query()->create([
                'user_id' => $customer->id,
                'pet_type_label' => 'Kucing',
                'title' => "Scan {$i}",
                'ai_summary' => 'Ringkasan',
                'urgency_level' => 'self_care',
                'recommended_solutions' => ['Pantau kondisi.'],
                'disclaimer' => 'Disclaimer',
                'ai_provider' => 'animora-clinical-screening-v1',
                'status' => 'completed',
            ]);
        }

        $this->actingAs($customer, 'api')->postJson('/api/ai-scan', [
            'pet_type' => 'Kucing',
            'notes' => 'Kulit gatal dan kemerahan lagi.',
        ])->assertStatus(429)
            ->assertJsonPath('quota.usedToday', 25)
            ->assertJsonPath('quota.remainingToday', 0);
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
        $category = Category::factory()->create(['name' => 'Obat & Perawatan', 'slug' => 'obat-perawatan']);
        $medicineStore = Store::factory()->verifiedMedicine()->create();

        $matchedMedicine = $this->createVerifiedMedicine($medicineStore, $category, $catPet, [
            'name' => 'Spray Antiseptik Jamur Kulit Kucing',
            'short_description' => 'Antijamur topikal berlabel dokter untuk kulit kucing.',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'is_pet_related' => true,
                                        'title' => 'Indikasi Dermatitis Jamur Ringan',
                                        'urgency' => 'monitor_and_consult',
                                        'summary' => 'Terlihat area kemerahan melingkar yang mengarah pada dermatitis ringan.',
                                        'solutions' => [
                                            'Bersihkan area kulit secara lembut.',
                                            'Jaga area kulit tetap kering.',
                                        ],
                                        'red_flags' => ['Bercak melebar cepat ke area mata.'],
                                        'recommended_product_ids' => [$matchedMedicine->id],
                                        'expert_specialty_hint' => 'Kulit & Jamur',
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
            ->assertJsonPath('data.aiProvider', 'gemini:gemini-3.5-flash-lite')
            ->assertJsonPath('data.recommendedProductIds.0', $matchedMedicine->id)
            ->assertJsonPath('data.redFlags.0', 'Bercak melebar cepat ke area mata.')
            ->assertJsonPath('data.expertSpecialtyHint', 'Kulit & Jamur');

        Http::assertSent(function ($request) use ($matchedMedicine): bool {
            $body = $request->data();
            $promptText = (string) ($body['contents'][0]['parts'][0]['text'] ?? '');

            return $request->hasHeader('x-goog-api-key', 'test-gemini-api-key')
                && str_contains($promptText, "ID={$matchedMedicine->id}")
                && str_contains($promptText, 'KATALOG OBAT TERVERIFIKASI ANIMORA')
                && isset($body['contents'][0]['parts'][1]['inlineData']['data']);
        });

        $this->assertDatabaseHas('ai_diagnoses', [
            'user_id' => $customer->id,
            'title' => 'Indikasi Dermatitis Jamur Ringan',
            'ai_provider' => 'gemini:gemini-3.5-flash-lite',
        ]);
    }

    public function test_ai_scan_prioritizes_valid_verified_medicine_ids_selected_by_gemini(): void
    {
        Storage::fake('local');

        config([
            'services.gemini.api_key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-3.5-flash-lite',
        ]);

        $dogPet = PetType::factory()->create(['name' => 'Anjing', 'slug' => 'anjing']);
        $category = Category::factory()->create(['name' => 'Obat & Perawatan', 'slug' => 'obat-perawatan']);
        $toolsCategory = Category::factory()->create(['name' => 'Perlengkapan', 'slug' => 'perlengkapan']);
        $generalStore = Store::factory()->create();
        $medicineStore = Store::factory()->verifiedMedicine()->create();

        $earMedicine = $this->createVerifiedMedicine($medicineStore, $category, $dogPet, [
            'name' => 'AuriClean Pembersih Telinga 60ml',
            'short_description' => 'Cairan antiseptik telinga anjing.',
        ]);

        $nonMedicineTool = Product::factory()->create([
            'store_id' => $generalStore->id,
            'category_id' => $toolsCategory->id,
            'pet_type_id' => $dogPet->id,
            'name' => 'Kasur Linen Bulat Minimalis',
            'is_active' => true,
            'is_medicine' => false,
        ]);

        $inactiveProduct = Product::factory()->medicine()->create([
            'store_id' => $medicineStore->id,
            'category_id' => $category->id,
            'pet_type_id' => $dogPet->id,
            'name' => 'Obat Nonaktif',
            'is_active' => false,
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'is_pet_related' => true,
                                        'title' => 'Otitis Telinga Ringan',
                                        'urgency' => 'monitor_and_consult',
                                        'summary' => 'Telinga tampak kemerahan dengan penumpukan kotoran ringan.',
                                        'solutions' => [
                                            'Bersihkan daun telinga secara perlahan.',
                                            'Pantau intensitas menggeleng selama 48 jam.',
                                        ],
                                        'recommended_product_ids' => [999999, $nonMedicineTool->id, $inactiveProduct->id, $earMedicine->id],
                                        'keywords' => ['telinga', 'otitis'],
                                    ], JSON_THROW_ON_ERROR),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $customer = User::factory()->create();

        $response = $this->actingAs($customer, 'api')->postJson('/api/ai-scan', [
            'pet_type' => 'Anjing',
            'notes' => 'Anjing saya sering menggelengkan kepala dan menggaruk telinga.',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.title', 'Otitis Telinga Ringan')
            ->assertJsonPath('data.solutions.0', 'Bersihkan daun telinga secara perlahan.')
            ->assertJsonPath('data.recommendedProductIds.0', $earMedicine->id);

        $recommendedIds = $response->json('data.recommendedProductIds');
        $this->assertCount(1, $recommendedIds);
        $this->assertNotContains($nonMedicineTool->id, $recommendedIds);
        $this->assertNotContains($inactiveProduct->id, $recommendedIds);
        $this->assertNotContains(999999, $recommendedIds);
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
