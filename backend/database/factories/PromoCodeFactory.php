<?php

namespace Database\Factories;

use App\Models\PromoCode;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PromoCode>
 */
class PromoCodeFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'code' => 'ANIMORA'.fake()->unique()->numberBetween(10, 99),
            'discount_type' => 'percentage',
            'discount_value' => 10,
            'max_discount' => 50000,
            'min_subtotal' => 100000,
            'is_active' => true,
        ];
    }
}
