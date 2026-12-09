<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    /**
     * Determine whether the user can view this checkout order.
     */
    public function view(User $user, Order $order): bool
    {
        return $user->hasRole(UserRole::Admin) || $order->user_id === $user->id;
    }

    /**
     * Determine whether the owning buyer can pay for this order.
     */
    public function pay(User $user, Order $order): bool
    {
        return $order->user_id === $user->id;
    }
}
