<?php

namespace Database\Factories;

use App\Models\EducationArticle;
use App\Models\PetType;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<EducationArticle>
 */
class EducationArticleFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = fake()->sentence(6);

        return [
            'author_id' => User::factory()->expert(),
            'pet_type_id' => PetType::factory(),
            'title' => $title,
            'slug' => Str::slug($title).'-'.fake()->unique()->numberBetween(10, 999),
            'category' => 'Kesehatan',
            'excerpt' => fake()->sentence(15),
            'content' => [fake()->paragraph(), fake()->paragraph()],
            'visual_key' => 'edu-skin',
            'read_time' => '3 menit baca',
            'is_featured' => false,
            'is_featured_side' => false,
            'is_discussion' => false,
            'published_at' => now(),
        ];
    }
}
