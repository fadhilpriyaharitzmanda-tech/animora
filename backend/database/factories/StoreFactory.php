<?php

namespace Database\Factories;

use App\Enums\StoreType;
use App\Enums\VerificationStatus;
use App\Models\Store;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Store>
 */
class StoreFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->company().' Pet';

        return [
            'user_id' => User::factory()->seller(),
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(100, 9999),
            'type' => StoreType::General,
            'city' => 'Bandung',
            'main_category' => 'Makanan',
            'verification_status' => VerificationStatus::Verified,
            'verified_at' => now(),
            'is_active' => true,
        ];
    }

    /**
     * Configure a verified medicine pharmacy store.
     */
    public function verifiedMedicine(): static
    {
        return $this->state(fn (array $attributes) => [
            'user_id' => User::factory()->medicineSeller(),
            'type' => StoreType::Medicine,
            'license_number' => 'SIPA-VET-'.fake()->numberBetween(1000, 9999),
            'vet_supervisor_name' => 'drh. Nadia Larasati',
            'verification_document_path' => 'verifications/sipa-sample.pdf',
            'verification_status' => VerificationStatus::Verified,
            'verified_at' => now(),
        ]);
    }

    /**
     * Configure a pending medicine pharmacy store awaiting Admin review.
     */
    public function pendingMedicine(): static
    {
        return $this->verifiedMedicine()->state([
            'verification_status' => VerificationStatus::Pending,
            'verified_at' => null,
        ]);
    }
}
