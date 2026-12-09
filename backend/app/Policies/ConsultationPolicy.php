<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Consultation;
use App\Models\User;

class ConsultationPolicy
{
    /**
     * Determine whether the user is a participant (customer or assigned expert) or Admin.
     */
    public function view(User $user, Consultation $consultation): bool
    {
        if ($user->hasRole(UserRole::Admin)) {
            return true;
        }

        if ($consultation->user_id === $user->id) {
            return true;
        }

        $consultation->loadMissing('expertProfile:id,user_id');

        return $consultation->expertProfile?->user_id === $user->id;
    }

    /**
     * Determine whether the user is the assigned expert for workflow actions.
     */
    public function manageAsExpert(User $user, Consultation $consultation): bool
    {
        $consultation->loadMissing('expertProfile:id,user_id');

        return $consultation->expertProfile?->user_id === $user->id;
    }

    /**
     * Determine whether the buyer owns this consultation for payment or archiving.
     */
    public function payAsBuyer(User $user, Consultation $consultation): bool
    {
        return $consultation->user_id === $user->id;
    }
}
