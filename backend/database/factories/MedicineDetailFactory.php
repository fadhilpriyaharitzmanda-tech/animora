<?php

namespace Database\Factories;

use App\Enums\ApprovalStatus;
use App\Models\MedicineDetail;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MedicineDetail>
 */
class MedicineDetailFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'product_id' => Product::factory()->medicine(),
            'doctor_label_number' => 'VET-RX-2026-'.fake()->unique()->numberBetween(1000, 9999),
            'doctor_label_image_path' => 'medicine-labels/sample-label.jpg',
            'verified_doctor_name' => 'drh. Nadia Larasati',
            'active_ingredients' => 'Sterile isotonic saline, chamomile extract',
            'dosage_instruction' => 'Gunakan 2 kali sehari sesuai petunjuk dokter hewan.',
            'warnings' => 'Simpan di tempat sejuk dan hentikan jika terjadi iritasi.',
            'approval_status' => ApprovalStatus::Approved,
            'approved_at' => now(),
        ];
    }

    /**
     * Mark the medicine label as awaiting Admin approval.
     */
    public function pending(): static
    {
        return $this->state([
            'approval_status' => ApprovalStatus::Pending,
            'approved_at' => null,
        ]);
    }
}
