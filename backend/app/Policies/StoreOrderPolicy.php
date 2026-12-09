<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\StoreOrder;
use App\Models\User;

class StoreOrderPolicy
{
    /**
     * Determine whether the user can view this store sub-order.
     */
    public function view(User $user, StoreOrder $storeOrder): bool
    {
        if ($user->hasRole(UserRole::Admin)) {
            return true;
        }

        $storeOrder->loadMissing(['store:id,user_id', 'order:id,user_id']);

        return $storeOrder->store?->user_id === $user->id
            || $storeOrder->order?->user_id === $user->id;
    }

    /**
     * Determine whether the merchant owns this sub-order to process or ship it.
     */
    public function manageAsSeller(User $user, StoreOrder $storeOrder): bool
    {
        $storeOrder->loadMissing('store:id,user_id');

        return $storeOrder->store?->user_id === $user->id;
    }

    /**
     * Determine whether the customer owns the parent order to mark it completed or open a dispute.
     */
    public function completeAsBuyer(User $user, StoreOrder $storeOrder): bool
    {
        $storeOrder->loadMissing('order:id,user_id');

        return $storeOrder->order?->user_id === $user->id;
    }
}
