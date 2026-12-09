<?php

namespace App\Http\Controllers\Api;

use App\Enums\StoreType;
use App\Enums\UserRole;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Models\ApiToken;
use App\Models\PetType;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    /**
     * Handle database-backed login for User, Seller, Medicine Seller, and Expert portals.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(UserRole::portalValues())],
            'email' => ['required', 'email', 'max:150'],
            'password' => ['required', 'string', 'min:4', 'max:150'],
        ]);

        $email = mb_strtolower(trim($validated['email']));

        /** @var User|null $user */
        $user = User::query()
            ->with(['store', 'expertProfile'])
            ->whereRaw('LOWER(email) = ?', [$email])
            ->first();

        if (! $user || ! $user->password || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Email atau kata sandi tidak valid.',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun Anda sedang dinonaktifkan. Hubungi Administrator Animora.',
            ], 403);
        }

        if ($user->role === UserRole::Admin) {
            return response()->json([
                'message' => 'Akun Admin wajib masuk melalui portal /admin/login.',
            ], 403);
        }

        if ($user->role->value !== $validated['role']) {
            return response()->json([
                'message' => "Akun ini terdaftar sebagai {$user->role->label()}, silakan pilih jenis akun yang sesuai.",
            ], 422);
        }

        $token = $user->createApiToken('portal-login');

        return response()->json([
            'data' => $this->formatUserPayload($user),
            'token' => $token,
            'message' => 'Autentikasi portal berhasil.',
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

        $email = mb_strtolower(trim($validated['email']));

        /** @var User|null $user */
        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->where('role', UserRole::Admin)
            ->first();

        if (! $user || ! $user->password || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Kredensial administrator tidak valid.',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun administrator dinonaktifkan.',
            ], 403);
        }

        $configuredPin = (string) env('ADMIN_PORTAL_PIN', '');
        if ($configuredPin !== '' && ($validated['admin_pin'] ?? '') !== $configuredPin) {
            return response()->json([
                'message' => 'Kode keamanan Admin tidak sesuai.',
            ], 422);
        }

        $token = $user->createApiToken('admin-login');

        return response()->json([
            'data' => $this->formatUserPayload($user),
            'token' => $token,
            'message' => 'Autentikasi administrator berhasil.',
        ]);
    }

    /**
     * Handle multi-step account registration for User, Seller, Medicine Seller, and Expert (excludes Admin).
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(UserRole::portalValues())],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'min:4', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'city' => ['nullable', 'string', 'max:80'],
            'petFocus' => ['nullable', 'string', 'max:50'],
            'storeName' => ['nullable', 'string', 'max:120'],
            'mainCategory' => ['nullable', 'string', 'max:60'],
            'licenseNumber' => ['nullable', 'string', 'max:80'],
            'vetSupervisor' => ['nullable', 'string', 'max:120'],
            'specialty' => ['nullable', 'string', 'max:150'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'chatRate' => ['nullable', 'integer', 'min:0'],
            'hireRate' => ['nullable', 'integer', 'min:0'],
            'schedule' => ['nullable', 'string', 'max:150'],
            'documentName' => ['nullable', 'string', 'max:255'],
            'verification_document' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $documentPath = null;
        if ($request->hasFile('verification_document')) {
            $documentPath = $request->file('verification_document')?->store('verifications', 'local');
        } elseif (! empty($validated['documentName'])) {
            $documentPath = 'verifications/'.basename((string) $validated['documentName']);
        }

        $role = UserRole::from($validated['role']);

        $user = DB::transaction(function () use ($validated, $role, $documentPath): User {
            $user = User::query()->create([
                'name' => $validated['name'],
                'email' => mb_strtolower(trim($validated['email'])),
                'password' => $validated['password'],
                'auth_provider' => 'email',
                'role' => $role,
                'phone' => $validated['phone'] ?? null,
                'city' => $validated['city'] ?? 'Indonesia',
                'pet_focus' => $validated['petFocus'] ?? null,
                'is_active' => true,
                'email_verified_at' => now(),
            ]);

            if ($role === UserRole::Seller || $role === UserRole::MedicineSeller) {
                $isMedicineStore = $role === UserRole::MedicineSeller;
                $storeName = trim((string) ($validated['storeName'] ?? '')) ?: "{$user->name} Store";
                $user->store()->create([
                    'name' => $storeName,
                    'slug' => Str::slug($storeName).'-'.Str::lower(Str::random(4)),
                    'type' => $isMedicineStore ? StoreType::Medicine : StoreType::General,
                    'city' => $validated['city'] ?? 'Indonesia',
                    'main_category' => $validated['mainCategory'] ?? ($isMedicineStore ? 'Obat Dokter' : 'Makanan'),
                    'license_number' => $validated['licenseNumber'] ?? null,
                    'vet_supervisor_name' => $validated['vetSupervisor'] ?? null,
                    'verification_document_path' => $documentPath,
                    'verification_status' => $isMedicineStore ? VerificationStatus::Pending : VerificationStatus::Verified,
                    'verified_at' => $isMedicineStore ? null : now(),
                    'is_active' => true,
                ]);
            }

            if ($role === UserRole::Expert) {
                $profile = $user->expertProfile()->create([
                    'specialty' => $validated['specialty'] ?? 'Dokter Hewan Umum',
                    'specialty_category' => 'Kesehatan Umum & Kulit',
                    'pet_focus' => $validated['petFocus'] ?? 'Kucing & Anjing',
                    'bio' => $validated['bio'] ?? 'Ahli pakar kesehatan hewan peliharaan di platform Animora.',
                    'license_number' => $validated['licenseNumber'] ?? 'STRV-PENDING',
                    'certificate_path' => $documentPath,
                    'certifications' => array_filter([
                        ! empty($validated['licenseNumber']) ? "STRV Terdaftar ({$validated['licenseNumber']})" : null,
                    ]),
                    'experience_years' => 1,
                    'schedule_summary' => $validated['schedule'] ?? 'Senin - Sabtu, 09.00 - 18.00 WIB',
                    'chat_rate' => (int) ($validated['chatRate'] ?? 45000),
                    'hire_rate' => (int) ($validated['hireRate'] ?? 180000),
                    'is_available' => true,
                    'visual_key' => 'expert-nadia',
                    'verification_status' => VerificationStatus::Pending,
                ]);

                $defaultPets = PetType::query()->whereIn('name', ['Kucing', 'Anjing'])->pluck('id');
                if ($defaultPets->isNotEmpty()) {
                    $profile->petTypes()->sync($defaultPets->all());
                }
            }

            return $user->load(['store', 'expertProfile']);
        });

        $token = $user->createApiToken('portal-register');

        return response()->json([
            'data' => $this->formatUserPayload($user),
            'token' => $token,
            'message' => 'Pendaftaran akun berhasil disimpan ke database.',
        ], 201);
    }

    /**
     * Return authenticated user profile with store/expert verification state and unread alerts count.
     */
    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->load(['store', 'expertProfile']);

        return response()->json([
            'data' => array_merge($this->formatUserPayload($user), [
                'unreadNotificationsCount' => $user->unreadNotifications()->count(),
            ]),
        ]);
    }

    /**
     * Revoke the active Bearer API token on logout.
     */
    public function logout(Request $request): JsonResponse
    {
        $bearer = (string) $request->bearerToken();
        $token = ApiToken::findActiveToken($bearer);

        if ($token !== null) {
            $token->delete();
        }

        return response()->json([
            'message' => 'Sesi logout berhasil.',
        ]);
    }

    /**
     * Placeholder endpoint for Google OAuth redirect until Google Cloud Console credentials are supplied.
     */
    public function googleRedirect(Request $request): JsonResponse
    {
        $role = (string) $request->query('role', UserRole::User->value);

        if ($role === UserRole::Admin->value) {
            return response()->json([
                'message' => 'Login Google dinonaktifkan untuk akun Admin demi keamanan akses internal.',
            ], 422);
        }

        if (empty(config('services.google.client_id')) || empty(config('services.google.client_secret'))) {
            return response()->json([
                'message' => 'Integrasi Google Cloud Console belum dikonfigurasi pada server.',
            ], 503);
        }

        $state = encrypt([
            'role' => in_array($role, UserRole::portalValues(), true) ? $role : UserRole::User->value,
            'mode' => (string) $request->query('mode', 'login'),
            'issued_at' => now()->timestamp,
        ]);

        $query = http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => config('services.google.redirect'),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'access_type' => 'offline',
            'prompt' => 'select_account',
            'state' => $state,
        ]);

        return response()->json([
            'url' => "https://accounts.google.com/o/oauth2/v2/auth?{$query}",
        ]);
    }

    /**
     * Placeholder callback route for future Google Cloud Console OAuth integration.
     */
    public function googleCallback(): JsonResponse
    {
        return response()->json([
            'message' => 'Integrasi Google Cloud Console belum dikonfigurasi pada server.',
        ], 503);
    }

    /**
     * Placeholder endpoint for Google ID token sign-in.
     */
    public function googleToken(Request $request): JsonResponse
    {
        if ($request->input('role') === UserRole::Admin->value) {
            return response()->json([
                'message' => 'Login Google dinonaktifkan untuk akun Admin.',
            ], 422);
        }

        return response()->json([
            'message' => 'Integrasi Google Cloud Console belum dikonfigurasi pada server.',
        ], 503);
    }

    /**
     * Format a standardized frontend-compatible user payload.
     *
     * @return array<string, mixed>
     */
    private function formatUserPayload(User $user): array
    {
        $verificationStatus = 'active';
        if ($user->role === UserRole::MedicineSeller || $user->role === UserRole::Seller) {
            $verificationStatus = $user->store?->verification_status?->value ?? 'pending';
        } elseif ($user->role === UserRole::Expert) {
            $verificationStatus = $user->expertProfile?->verification_status?->value ?? 'pending';
        }

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'roleLabel' => $user->role->label(),
            'authProvider' => $user->auth_provider ?? 'email',
            'city' => $user->city,
            'phone' => $user->phone,
            'storeId' => $user->store?->id,
            'storeName' => $user->store?->name,
            'licenseNumber' => $user->store?->license_number ?? $user->expertProfile?->license_number,
            'vetSupervisor' => $user->store?->vet_supervisor_name,
            'specialty' => $user->expertProfile?->specialty,
            'verificationStatus' => $verificationStatus,
        ];
    }
}
