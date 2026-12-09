<?php

namespace Database\Factories;

use App\Enums\VerificationStatus;
use App\Models\ExpertProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ExpertProfile>
 */
class ExpertProfileFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->expert(),
            'specialty' => 'Dokter Hewan Umum & Penyakit Kulit',
            'specialty_category' => 'Kesehatan Umum & Kulit',
            'pet_focus' => 'Kucing & Anjing',
            'bio' => 'Menangani pemeriksaan kulit, pencernaan, serta konsultasi hasil scan AI.',
            'license_number' => 'STRV-'.fake()->numberBetween(1000, 9999),
            'certificate_path' => 'verifications/strv-sample.pdf',
            'certifications' => ['STRV Dokter Hewan Aktif'],
            'experience_years' => 5,
            'schedule_summary' => 'Senin - Sabtu, 09.00 - 18.00 WIB',
            'chat_rate' => 45000,
            'hire_rate' => 185000,
            'is_available' => true,
            'visual_key' => 'expert-nadia',
            'verification_status' => VerificationStatus::Verified,
            'verified_at' => now(),
            'rating_avg' => 4.9,
            'review_count' => 10,
        ];
    }

    /**
     * Indicate that the expert profile is still awaiting Admin verification.
     */
    public function pending(): static
    {
        return $this->state([
            'verification_status' => VerificationStatus::Pending,
            'verified_at' => null,
        ]);
    }
}
