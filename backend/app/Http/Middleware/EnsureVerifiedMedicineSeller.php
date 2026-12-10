<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureVerifiedMedicineSeller
{
    /**
     * Block unverified medicine sellers or inactive stores from merchant workflow endpoints.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'message' => 'Silakan login terlebih dahulu.',
            ], 401);
        }

        $store = $user->store()->first();

        if ($user->hasRole(UserRole::MedicineSeller) && (! $store || ! $store->isVerifiedMedicineStore())) {
            return response()->json([
                'message' => 'Akun Penjual Obat Anda belum berstatus terverifikasi oleh Admin atau sedang dinonaktifkan.',
            ], 403);
        }

        if ($user->hasRole(UserRole::Seller) && (! $store || ! $store->is_active)) {
            return response()->json([
                'message' => 'Toko Anda sedang dinonaktifkan.',
            ], 403);
        }

        return $next($request);
    }
}
