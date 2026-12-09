<?php

namespace Database\Factories;

use App\Models\Category;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Category>
 */
class CategoryFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->randomElement(['Makanan', 'Perlengkapan', 'Aksesoris']);

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(1, 999),
            'is_medicine_category' => false,
            'sort_order' => 1,
        ];
    }

    /**
     * Indicate that this category is exclusively for veterinary medicine.
     */
    public function medicine(): static
    {
        return $this->state(fn (array $attributes) => [
            'name' => 'Obat Dokter',
            'slug' => 'obat-dokter-'.fake()->unique()->numberBetween(1, 999),
            'is_medicine_category' => true,
            'sort_order' => 4,
        ]);
    }
}
