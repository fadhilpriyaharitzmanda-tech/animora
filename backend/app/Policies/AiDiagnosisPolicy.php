<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\AiDiagnosis;
use App\Models\Consultation;
use App\Models\User;

class AiDiagnosisPolicy
{
    /**
     * Determine whether the user can inspect this AI scan record or attached expert share.
     */
    public function view(User $user, AiDiagnosis $aiDiagnosis): bool
    {
        if ($user->hasRole(UserRole::Admin) || $aiDiagnosis->user_id === $user->id) {
            return true;
        }

        if ($user->hasRole(UserRole::Expert)) {
            return Consultation::query()
                ->where('ai_diagnosis_id', $aiDiagnosis->id)
                ->whereHas('expertProfile', fn ($q) => $q->where('user_id', $user->id))
                ->exists();
        }

        return false;
    }

    /**
     * Determine whether the user can delete this AI diagnosis history entry.
     */
    public function delete(User $user, AiDiagnosis $aiDiagnosis): bool
    {
        return $user->hasRole(UserRole::Admin) || $aiDiagnosis->user_id === $user->id;
    }
}
