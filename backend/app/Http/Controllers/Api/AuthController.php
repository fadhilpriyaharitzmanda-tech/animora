<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    /**
     * Handle login or registration for User, Penjual, Penjual Obat, and Ahli Pakar.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'string', 'in:user,seller,medicine_seller,expert'],
            'email' => ['required', 'email', 'max:150'],
            'password' => ['required', 'string', 'min:4', 'max:150'],
            'name' => ['nullable', 'string', 'max:120'],
            'is_register' => ['nullable', 'boolean'],
        ]);

        $fallbackName = explode('@', $validated['email'])[0];

        return response()->json([
            'data' => [
                'name' => ($validated['name'] ?? null) ?: $fallbackName,
                'email' => $validated['email'],
                'role' => $validated['role'],
                'isRegister' => (bool) ($validated['is_register'] ?? false),
            ],
            'message' => 'Autentikasi portal berhasil (mode pratinjau REST API).',
        ]);
    }

    /**
     * Handle separate Administrator login endpoint (/api/admin/login).
     */
    public function adminLogin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:150'],
            'password' => ['required', 'string', 'min:4', 'max:150'],
            'admin_pin' => ['nullable', 'string', 'max:32'],
        ]);

        $fallbackName = explode('@', $validated['email'])[0];

        return response()->json([
            'data' => [
                'name' => $fallbackName,
                'email' => $validated['email'],
                'role' => 'admin',
            ],
            'message' => 'Autentikasi administrator berhasil (mode pratinjau REST API).',
        ]);
    }

    /**
     * Handle multi-step account registration for User, Penjual, Penjual Obat, and Ahli Pakar (excludes Admin).
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'string', 'in:user,seller,medicine_seller,expert'],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150'],
            'password' => ['required', 'string', 'min:4', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'city' => ['nullable', 'string', 'max:80'],
            'storeName' => ['nullable', 'string', 'max:120'],
            'licenseNumber' => ['nullable', 'string', 'max:80'],
            'specialty' => ['nullable', 'string', 'max:120'],
        ]);

        $needsVerification = in_array($validated['role'], ['medicine_seller', 'expert'], true);

        return response()->json([
            'data' => [
                'name' => $validated['name'],
                'email' => $validated['email'],
                'role' => $validated['role'],
                'verificationStatus' => $needsVerification ? 'pending' : 'active',
            ],
            'message' => 'Pendaftaran akun berhasil (mode pratinjau REST API).',
        ], 201);
    }
}
