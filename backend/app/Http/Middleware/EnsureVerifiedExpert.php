<?php

namespace App\Http\Middleware;

use App\Enums\VerificationStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureVerifiedExpert
{
    /**
     * Block expert workflow actions until the expert profile is verified by Admin.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $profile = $request->user()?->expertProfile;

        if (! $profile || $profile->verification_status !== VerificationStatus::Verified) {
            return response()->json([
                'message' => 'Profil Ahli Pakar Anda belum berstatus terverifikasi oleh Admin.',
            ], 403);
        }

        return $next($request);
    }
}
