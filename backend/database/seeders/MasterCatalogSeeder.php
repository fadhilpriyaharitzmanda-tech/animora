<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\PetType;
use App\Models\PromoCode;
use Illuminate\Database\Seeder;

class MasterCatalogSeeder extends Seeder
{
    /**
     * Seed master categories, pet types, and initial platform promo codes.
     */
    public function run(): void
    {
        $categories = [
            ['name' => 'Makanan', 'slug' => 'makanan', 'is_medicine_category' => false, 'sort_order' => 1],
            ['name' => 'Perlengkapan', 'slug' => 'perlengkapan', 'is_medicine_category' => false, 'sort_order' => 2],
            ['name' => 'Aksesoris', 'slug' => 'aksesoris', 'is_medicine_category' => false, 'sort_order' => 3],
            ['name' => 'Obat Dokter', 'slug' => 'obat-dokter', 'is_medicine_category' => true, 'sort_order' => 4],
        ];

        foreach ($categories as $category) {
            Category::query()->updateOrCreate(['slug' => $category['slug']], $category);
        }

        $petTypes = [
            ['name' => 'Kucing', 'slug' => 'kucing', 'sort_order' => 1],
            ['name' => 'Anjing', 'slug' => 'anjing', 'sort_order' => 2],
            ['name' => 'Burung', 'slug' => 'burung', 'sort_order' => 3],
            ['name' => 'Ikan', 'slug' => 'ikan', 'sort_order' => 4],
            ['name' => 'Reptil', 'slug' => 'reptil', 'sort_order' => 5],
            ['name' => 'Hewan Kecil', 'slug' => 'hewan-kecil', 'sort_order' => 6],
        ];

        foreach ($petTypes as $petType) {
            PetType::query()->updateOrCreate(['slug' => $petType['slug']], $petType);
        }

        PromoCode::query()->updateOrCreate(
            ['code' => 'ANIMORA10'],
            [
                'discount_type' => 'percentage',
                'discount_value' => 10,
                'max_discount' => 50000,
                'min_subtotal' => 100000,
                'is_active' => true,
            ],
        );
    }
}
