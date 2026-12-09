<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\PetType;
use App\Models\Product;
use App\Models\Store;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = 'Produk Hewan '.fake()->words(2, true);

        return [
            'store_id' => Store::factory(),
            'category_id' => Category::factory(),
            'pet_type_id' => PetType::factory(),
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(100, 9999),
            'short_description' => fake()->sentence(10),
            'description' => fake()->paragraph(),
            'specs' => ['berat' => '1 kg'],
            'price' => 125000,
            'stock' => 20,
            'visual_key' => 'food-cat',
            'is_medicine' => false,
            'is_new' => true,
            'is_active' => true,
        ];
    }

    /**
     * Configure the product as veterinary medicine.
     */
    public function medicine(): static
    {
        return $this->state([
            'store_id' => Store::factory()->verifiedMedicine(),
            'category_id' => Category::factory()->medicine(),
            'visual_key' => 'medicine-dropper',
            'is_medicine' => true,
        ]);
    }
}
