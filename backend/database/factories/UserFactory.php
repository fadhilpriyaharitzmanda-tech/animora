<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'auth_provider' => 'email',
            'role' => UserRole::User,
            'city' => 'Bandung',
            'pet_focus' => 'Kucing',
            'is_active' => true,
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the user is an Admin.
     */
    public function admin(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::Admin,
            'pet_focus' => null,
        ]);
    }

    /**
     * Indicate that the user is a general merchant Seller.
     */
    public function seller(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::Seller,
            'pet_focus' => null,
        ]);
    }

    /**
     * Indicate that the user is a verified Medicine Seller candidate.
     */
    public function medicineSeller(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::MedicineSeller,
            'pet_focus' => null,
        ]);
    }

    /**
     * Indicate that the user is an Expert candidate.
     */
    public function expert(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::Expert,
            'pet_focus' => null,
        ]);
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
}
