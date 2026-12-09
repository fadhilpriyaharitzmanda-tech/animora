<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;

class ProductPolicy
{
    /**
     * Determine whether the merchant can create general products.
     */
    public function create(User $user): bool
    {
        if (! $user->hasRole(UserRole::Seller, UserRole::MedicineSeller)) {
            return false;
        }

        $store = $user->store()->first();

        return $store !== null && $store->is_active;
    }

    /**
     * Determine whether the merchant is authorized to create veterinary medicine products.
     */
    public function createMedicine(User $user): bool
    {
        if (! $user->hasRole(UserRole::MedicineSeller)) {
            return false;
        }

        $store = $user->store()->first();

        return $store !== null && $store->isVerifiedMedicineStore();
    }

    /**
     * Determine whether the user can update the product.
     */
    public function update(User $user, Product $product): bool
    {
        if ($user->hasRole(UserRole::Admin)) {
            return true;
        }

        $storeId = $user->store()->value('id');

        return $storeId !== null && $storeId === $product->store_id;
    }

    /**
     * Determine whether the user can delete the product.
     */
    public function delete(User $user, Product $product): bool
    {
        return $this->update($user, $product);
    }
}
