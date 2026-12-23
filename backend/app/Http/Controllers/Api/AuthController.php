<?php

namespace App\Http\Controllers\Api;

use App\Enums\StoreType;
use App\Enums\UserRole;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AiDiagnosisResource;
use App\Models\AiDiagnosis;
use App\Models\ApiToken;
use App\Models\PetType;
use App\Models\User;
use App\Models\UserAddress;
use App\Models\Wishlist;
use App\Notifications\PlatformStatusNotification;
use App\Services\AiVisionService;
use App\Services\CatalogCacheService;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    /**
     * Handle database-backed login for User, Seller, Medicine Seller, and Expert portals.
     */
    public function login(
        Request $request,
        AiVisionService $aiVision,
        NotificationController $notificationController,
        ShoppingController $shoppingController,
        AdminController $adminController,
        SellerController $sellerController,
        ExpertController $expertController,
        CatalogCacheService $catalogCache,
    ): JsonResponse {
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

        if ($user && ! $user->password && $user->auth_provider === 'google') {
            return response()->json([
                'message' => 'Akun ini terdaftar menggunakan Google. Silakan klik Masuk dengan Google.',
            ], 422);
        }

        if (! $user || ! $user->password || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Email atau kata sandi tidak valid.',
            ], 401);
        }

        if (Hash::needsRehash($user->password)) {
            $user->forceFill(['password' => $validated['password']])->save();
        }

        if ($accessError = $this->validatePortalAccess($user, $validated['role'])) {
            return response()->json(['message' => $accessError['message']], $accessError['status']);
        }

        $token = $user->createApiToken('portal-login');
        $this->notifyPlatformLogin($user, 'portal Animora');

        $workspace = $this->buildWorkspaceData(
            user: $user,
            includeAdmin: false,
            aiVision: $aiVision,
            notificationController: $notificationController,
            shoppingController: $shoppingController,
            adminController: $adminController,
            sellerController: $sellerController,
            expertController: $expertController,
            catalogCache: $catalogCache,
        );

        return response()->json([
            'data' => $this->formatUserPayload($user),
            'token' => $token,
            'workspace' => $workspace,
            'message' => 'Autentikasi portal berhasil.',
        ]);
    }

    /**
     * Handle separate Administrator login endpoint (/api/admin/login).
     */
    public function adminLogin(
        Request $request,
        AiVisionService $aiVision,
        NotificationController $notificationController,
        ShoppingController $shoppingController,
        AdminController $adminController,
        SellerController $sellerController,
        ExpertController $expertController,
        CatalogCacheService $catalogCache,
    ): JsonResponse {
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

        if (Hash::needsRehash($user->password)) {
            $user->forceFill(['password' => $validated['password']])->save();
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
        $this->notifyPlatformLogin($user, 'panel Administrator');

        $workspace = $this->buildWorkspaceData(
            user: $user,
            includeAdmin: true,
            aiVision: $aiVision,
            notificationController: $notificationController,
            shoppingController: $shoppingController,
            adminController: $adminController,
            sellerController: $sellerController,
            expertController: $expertController,
            catalogCache: $catalogCache,
        );

        return response()->json([
            'data' => $this->formatUserPayload($user),
            'token' => $token,
            'workspace' => $workspace,
            'message' => 'Autentikasi administrator berhasil.',
        ]);
    }

    /**
     * Handle multi-step account registration for User, Seller, Medicine Seller, and Expert (excludes Admin).
     */
    public function register(Request $request): JsonResponse
    {
        $rawEmail = mb_strtolower(trim((string) $request->input('email', '')));
        $verifiedGoogleProof = $this->parseGoogleOnboardingProof(
            (string) $request->input('googleProof', ''),
            $rawEmail,
        );

        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(UserRole::portalValues())],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')],
            'password' => $verifiedGoogleProof !== null
                ? ['nullable', 'string', 'min:4', 'max:150']
                : ['required', 'string', 'min:4', 'max:150'],
            'googleProof' => ['nullable', 'string'],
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
        $passwordValue = ! empty($validated['password']) ? $validated['password'] : null;

        $user = DB::transaction(function () use ($validated, $role, $documentPath, $verifiedGoogleProof, $passwordValue): User {
            $user = User::query()->create([
                'name' => $validated['name'],
                'email' => mb_strtolower(trim($validated['email'])),
                'password' => $passwordValue,
                'google_id' => $verifiedGoogleProof['sub'] ?? null,
                'google_avatar_url' => $verifiedGoogleProof['avatar'] ?? null,
                'auth_provider' => $verifiedGoogleProof !== null ? 'google' : 'email',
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

        $requiresAdminVerification = $role === UserRole::MedicineSeller || $role === UserRole::Expert;
        $token = $requiresAdminVerification ? null : $user->createApiToken('portal-register');
        if (! $requiresAdminVerification) {
            $this->notifyPlatformLogin($user, 'pendaftaran Animora');
        }

        return response()->json([
            'data' => $this->formatUserPayload($user),
            'token' => $token,
            'message' => $requiresAdminVerification
                ? 'Pendaftaran diterima dan menunggu verifikasi Admin sebelum dapat masuk ke portal mitra.'
                : 'Pendaftaran akun berhasil disimpan ke database.',
        ], 201);
    }

    /**
     * Return authenticated user profile with store/expert verification state and unread alerts count.
     */
    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $this->loadRoleProfile($user);

        return response()->json([
            'data' => array_merge($this->formatUserPayload($user), [
                'unreadNotificationsCount' => $user->unreadNotifications()->count(),
            ]),
        ]);
    }

    /**
     * Update basic account profile details for the authenticated user.
     */
    public function updateProfile(Request $request, CatalogCacheService $catalogCache): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30'],
            'city' => ['nullable', 'string', 'max:80'],
        ]);

        $user->update([
            'name' => trim($validated['name']),
            'phone' => isset($validated['phone']) ? trim((string) $validated['phone']) ?: null : $user->phone,
            'city' => isset($validated['city']) ? trim((string) $validated['city']) ?: null : $user->city,
        ]);

        if ($user->role === UserRole::Expert) {
            $catalogCache->forgetExperts();
        }

        $fresh = $user->fresh();
        $this->loadRoleProfile($fresh);

        return response()->json([
            'data' => $this->formatUserPayload($fresh),
            'message' => 'Profil akun berhasil diperbarui.',
        ]);
    }

    /**
     * Change or set account password for the authenticated user.
     */
    public function updatePassword(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $rules = [
            'password' => ['required', 'string', 'min:6', 'max:150', 'confirmed'],
        ];

        if ($user->password !== null) {
            $rules['current_password'] = ['required', 'string'];
        }

        $validated = $request->validate($rules);

        if ($user->password !== null && ! Hash::check((string) $validated['current_password'], $user->password)) {
            return response()->json([
                'message' => 'Kata sandi saat ini tidak sesuai.',
            ], 422);
        }

        $user->update([
            'password' => $validated['password'],
        ]);

        return response()->json([
            'message' => 'Kata sandi akun berhasil diperbarui.',
        ]);
    }

    /**
     * Return user profile, workspace lists, and optional Admin/Seller/Expert dashboard bundle in one request.
     */
    public function workspace(
        Request $request,
        AiVisionService $aiVision,
        NotificationController $notificationController,
        ShoppingController $shoppingController,
        AdminController $adminController,
        SellerController $sellerController,
        ExpertController $expertController,
        CatalogCacheService $catalogCache,
    ): JsonResponse {
        /** @var User $user */
        $user = $request->user();
        $this->loadRoleProfile($user);

        return response()->json([
            'data' => $this->buildWorkspaceData(
                user: $user,
                includeAdmin: $request->boolean('include_admin', true),
                aiVision: $aiVision,
                notificationController: $notificationController,
                shoppingController: $shoppingController,
                adminController: $adminController,
                sellerController: $sellerController,
                expertController: $expertController,
                catalogCache: $catalogCache,
            ),
        ]);
    }

    /**
     * Build a role-scoped workspace payload to avoid extra post-login HTTP round-trips.
     *
     * @return array<string, mixed>
     */
    private function buildWorkspaceData(
        User $user,
        bool $includeAdmin,
        AiVisionService $aiVision,
        NotificationController $notificationController,
        ShoppingController $shoppingController,
        AdminController $adminController,
        SellerController $sellerController,
        ExpertController $expertController,
        CatalogCacheService $catalogCache,
    ): array {
        $notificationsPayload = $notificationController->buildPayload($user);
        $userPayload = array_merge($this->formatUserPayload($user), [
            'unreadNotificationsCount' => $notificationsPayload['unreadCount'],
        ]);

        $isDashboardRole = in_array(
            $user->role,
            [UserRole::Admin, UserRole::Seller, UserRole::MedicineSeller, UserRole::Expert],
            true,
        );

        if ($isDashboardRole) {
            $payload = [
                'user' => $userPayload,
                'orders' => [],
                'addresses' => [],
                'aiHistory' => [],
                'aiQuota' => null,
                'wishlistIds' => [],
                'cart' => [],
                'notifications' => $notificationsPayload['items'],
                'unreadNotificationsCount' => $notificationsPayload['unreadCount'],
            ];

            if ($user->role === UserRole::Admin && $includeAdmin) {
                $payload['admin'] = $adminController->buildDashboardData($catalogCache);
            } elseif (in_array($user->role, [UserRole::Seller, UserRole::MedicineSeller], true)) {
                $payload['seller'] = $sellerController->buildDashboardData($user, $catalogCache);
            } elseif ($user->role === UserRole::Expert) {
                $payload['expert'] = $expertController->buildDashboardData($user);
            }

            return $payload;
        }

        $diagnoses = AiDiagnosis::query()
            ->where('user_id', $user->id)
            ->with('recommendedProducts')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $addresses = UserAddress::query()
            ->where('user_id', $user->id)
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get()
            ->values()
            ->all();

        $wishlistIds = Wishlist::query()
            ->where('user_id', $user->id)
            ->pluck('product_id')
            ->map(fn ($id): int => (int) $id)
            ->values()
            ->all();

        return [
            'user' => $userPayload,
            'orders' => $shoppingController->buildOrdersPayload($user),
            'addresses' => $addresses,
            'aiHistory' => AiDiagnosisResource::collection($diagnoses)->resolve(),
            'aiQuota' => $aiVision->computeQuotaFromDiagnoses($diagnoses),
            'wishlistIds' => $wishlistIds,
            'cart' => $shoppingController->buildCartPayload($user, createIfMissing: false),
            'notifications' => $notificationsPayload['items'],
            'unreadNotificationsCount' => $notificationsPayload['unreadCount'],
        ];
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
     * Build the Google Cloud Console OAuth 2.0 authorization redirect URL.
     */
    public function googleRedirect(Request $request): JsonResponse
    {
        $role = (string) $request->query('role', UserRole::User->value);
        $mode = (string) $request->query('mode', 'login');

        if ($role === UserRole::Admin->value) {
            return response()->json([
                'message' => 'Login Google dinonaktifkan untuk akun Admin demi keamanan akses internal.',
            ], 422);
        }

        if (
            empty(config('services.google.client_id')) ||
            empty(config('services.google.client_secret')) ||
            empty(config('services.google.redirect'))
        ) {
            return response()->json([
                'message' => 'Integrasi Google Cloud Console belum dikonfigurasi pada server (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET kosong).',
            ], 503);
        }

        $safeRole = in_array($role, UserRole::portalValues(), true) ? $role : UserRole::User->value;
        $safeMode = in_array($mode, ['login', 'register'], true) ? $mode : 'login';

        $state = encrypt([
            'role' => $safeRole,
            'mode' => $safeMode,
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
     * Handle Google OAuth 2.0 callback, exchange authorization code, and redirect back to frontend SPA.
     */
    public function googleCallback(Request $request): RedirectResponse
    {
        $fallbackPath = '/login';

        if ($request->filled('error')) {
            return $this->frontendRedirectError(
                $fallbackPath,
                'Otorisasi Google dibatalkan atau ditolak oleh pengguna.',
            );
        }

        if (
            empty(config('services.google.client_id')) ||
            empty(config('services.google.client_secret')) ||
            empty(config('services.google.redirect'))
        ) {
            return $this->frontendRedirectError(
                $fallbackPath,
                'Konfigurasi Google Cloud Console pada server belum lengkap.',
            );
        }

        $code = (string) $request->query('code', '');
        $rawState = (string) $request->query('state', '');

        if ($code === '' || $rawState === '') {
            return $this->frontendRedirectError(
                $fallbackPath,
                'Parameter callback OAuth Google tidak valid.',
            );
        }

        try {
            $state = decrypt($rawState);
        } catch (DecryptException) {
            return $this->frontendRedirectError(
                $fallbackPath,
                'State sesi Google OAuth tidak valid atau telah diubah.',
            );
        }

        if (
            ! is_array($state) ||
            empty($state['issued_at']) ||
            (now()->timestamp - (int) $state['issued_at']) > 900
        ) {
            return $this->frontendRedirectError(
                $fallbackPath,
                'Sesi otorisasi Google telah kedaluwarsa. Silakan ulangi kembali.',
            );
        }

        $requestedRole = in_array($state['role'] ?? '', UserRole::portalValues(), true)
            ? (string) $state['role']
            : UserRole::User->value;
        $mode = ($state['mode'] ?? 'login') === 'register' ? 'register' : 'login';
        $targetPath = $mode === 'register' ? '/register' : '/login';

        $tokenResponse = Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => config('services.google.redirect'),
            'grant_type' => 'authorization_code',
        ]);

        if (! $tokenResponse->successful() || empty($tokenResponse->json('access_token'))) {
            return $this->frontendRedirectError(
                $targetPath,
                'Gagal menukar authorization code dengan token Google.',
            );
        }

        $profileResponse = Http::withToken((string) $tokenResponse->json('access_token'))
            ->timeout(10)
            ->get('https://openidconnect.googleapis.com/v1/userinfo');

        if (! $profileResponse->successful()) {
            return $this->frontendRedirectError(
                $targetPath,
                'Gagal membaca profil akun dari Google.',
            );
        }

        $profile = $profileResponse->json();
        $googleSub = trim((string) ($profile['sub'] ?? ''));
        $email = mb_strtolower(trim((string) ($profile['email'] ?? '')));
        $emailVerified = filter_var($profile['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $name = trim((string) ($profile['name'] ?? '')) ?: Str::before($email, '@');
        $avatarUrl = $profile['picture'] ?? null;

        if ($googleSub === '' || $email === '' || ! $emailVerified) {
            return $this->frontendRedirectError(
                $targetPath,
                'Akun Google harus memiliki email yang telah terverifikasi.',
            );
        }

        /** @var User|null $user */
        $user = User::query()
            ->with(['store', 'expertProfile'])
            ->where(function ($query) use ($googleSub, $email): void {
                $query->where('google_id', $googleSub)
                    ->orWhereRaw('LOWER(email) = ?', [$email]);
            })
            ->first();

        if ($user !== null) {
            if ($accessError = $this->validatePortalAccess($user, $requestedRole)) {
                return $this->frontendRedirectError($targetPath, $accessError['message']);
            }

            $user->forceFill([
                'google_id' => $user->google_id ?: $googleSub,
                'google_avatar_url' => $avatarUrl ?: $user->google_avatar_url,
                'email_verified_at' => $user->email_verified_at ?: now(),
            ])->saveQuietly();

            $apiToken = $user->createApiToken('google-oauth');
            $this->notifyPlatformLogin($user, 'Google OAuth');

            return $this->frontendRedirectSuccess('/login', $user, $apiToken);
        }

        if ($mode === 'login' && $requestedRole === UserRole::User->value) {
            $newUser = User::query()->create([
                'name' => $name,
                'email' => $email,
                'password' => null,
                'google_id' => $googleSub,
                'google_avatar_url' => $avatarUrl,
                'auth_provider' => 'google',
                'role' => UserRole::User,
                'city' => 'Indonesia',
                'email_verified_at' => now(),
                'is_active' => true,
            ]);

            $apiToken = $newUser->createApiToken('google-oauth');
            $this->notifyPlatformLogin($newUser, 'Google OAuth');

            return $this->frontendRedirectSuccess('/login', $newUser, $apiToken);
        }

        $googleProof = encrypt([
            'sub' => $googleSub,
            'email' => $email,
            'name' => $name,
            'avatar' => $avatarUrl,
            'role' => $requestedRole,
            'issued_at' => now()->timestamp,
        ]);

        $frontendBase = rtrim((string) config('services.frontend.url', 'http://localhost:5173'), '/');
        $params = http_build_query([
            'google_onboarding' => '1',
            'google_email' => $email,
            'google_name' => $name,
            'google_role' => $requestedRole,
            'google_proof' => $googleProof,
        ]);

        return redirect()->away("{$frontendBase}/register?{$params}");
    }

    /**
     * Verify a Google ID Token directly from Google Identity Services and issue an Animora Bearer token.
     */
    public function googleToken(Request $request): JsonResponse
    {
        $role = (string) $request->input('role', UserRole::User->value);

        if ($role === UserRole::Admin->value) {
            return response()->json([
                'message' => 'Login Google dinonaktifkan untuk akun Admin.',
            ], 422);
        }

        if (empty(config('services.google.client_id'))) {
            return response()->json([
                'message' => 'GOOGLE_CLIENT_ID belum dikonfigurasi pada server.',
            ], 503);
        }

        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(UserRole::portalValues())],
            'credential' => ['required', 'string'],
        ]);

        $verifyResponse = Http::timeout(10)->get('https://oauth2.googleapis.com/tokeninfo', [
            'id_token' => $validated['credential'],
        ]);

        if (! $verifyResponse->successful()) {
            return response()->json([
                'message' => 'Token Google Sign-In tidak valid atau telah kedaluwarsa.',
            ], 401);
        }

        $claims = $verifyResponse->json();
        $audience = (string) ($claims['aud'] ?? '');
        $googleSub = trim((string) ($claims['sub'] ?? ''));
        $email = mb_strtolower(trim((string) ($claims['email'] ?? '')));
        $emailVerified = filter_var($claims['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $name = trim((string) ($claims['name'] ?? '')) ?: Str::before($email, '@');
        $avatarUrl = $claims['picture'] ?? null;

        if (
            $audience !== (string) config('services.google.client_id') ||
            $googleSub === '' ||
            $email === '' ||
            ! $emailVerified
        ) {
            return response()->json([
                'message' => 'Identitas Google tidak cocok dengan aplikasi Animora atau email belum terverifikasi.',
            ], 401);
        }

        /** @var User|null $user */
        $user = User::query()
            ->with(['store', 'expertProfile'])
            ->where(function ($query) use ($googleSub, $email): void {
                $query->where('google_id', $googleSub)
                    ->orWhereRaw('LOWER(email) = ?', [$email]);
            })
            ->first();

        if ($user !== null) {
            if ($accessError = $this->validatePortalAccess($user, $validated['role'])) {
                return response()->json(['message' => $accessError['message']], $accessError['status']);
            }

            $user->forceFill([
                'google_id' => $user->google_id ?: $googleSub,
                'google_avatar_url' => $avatarUrl ?: $user->google_avatar_url,
                'email_verified_at' => $user->email_verified_at ?: now(),
            ])->saveQuietly();

            $token = $user->createApiToken('google-id-token');
            $this->notifyPlatformLogin($user, 'Google OAuth');

            return response()->json([
                'data' => $this->formatUserPayload($user),
                'token' => $token,
                'message' => 'Login Google berhasil.',
            ]);
        }

        if ($validated['role'] !== UserRole::User->value) {
            return response()->json([
                'message' => 'Akun mitra/pakar baru wajib melengkapi formulir registrasi dan berkas verifikasi Admin terlebih dahulu.',
                'needsOnboarding' => true,
                'googleProof' => encrypt([
                    'sub' => $googleSub,
                    'email' => $email,
                    'name' => $name,
                    'avatar' => $avatarUrl,
                    'role' => $validated['role'],
                    'issued_at' => now()->timestamp,
                ]),
            ], 422);
        }

        $newUser = User::query()->create([
            'name' => $name,
            'email' => $email,
            'password' => null,
            'google_id' => $googleSub,
            'google_avatar_url' => $avatarUrl,
            'auth_provider' => 'google',
            'role' => UserRole::User,
            'city' => 'Indonesia',
            'email_verified_at' => now(),
            'is_active' => true,
        ]);

        $token = $newUser->createApiToken('google-id-token');
        $this->notifyPlatformLogin($newUser, 'Google OAuth');

        return response()->json([
            'data' => $this->formatUserPayload($newUser),
            'token' => $token,
            'message' => 'Akun Google berhasil didaftarkan dan masuk.',
        ], 201);
    }

    /**
     * Store a database notification recording a successful portal authentication event.
     */
    private function notifyPlatformLogin(User $user, string $methodLabel = 'portal Animora'): void
    {
        $roleLabel = $user->role?->label() ?? 'Pengguna';
        $user->notify(new PlatformStatusNotification(
            title: 'Berhasil Masuk Akun',
            message: "Anda berhasil masuk ke {$methodLabel} sebagai {$roleLabel} ({$user->email}).",
            category: 'auth',
            meta: [
                'role' => $user->role?->value,
            ],
        ));
    }

    /**
     * Validate active state, portal role match, and Admin verification requirements for login.
     *
     * @return array{status: int, message: string}|null
     */
    private function validatePortalAccess(User $user, string $requestedRole): ?array
    {
        if (! $user->is_active) {
            return [
                'status' => 403,
                'message' => 'Akun Anda sedang dinonaktifkan. Hubungi Administrator Animora.',
            ];
        }

        if ($user->role === UserRole::Admin) {
            return [
                'status' => 403,
                'message' => 'Akun Admin wajib masuk melalui portal /admin/login.',
            ];
        }

        if ($user->role->value !== $requestedRole) {
            return [
                'status' => 422,
                'message' => "Akun ini terdaftar sebagai {$user->role->label()}, silakan pilih jenis akun yang sesuai.",
            ];
        }

        if ($user->role === UserRole::MedicineSeller) {
            $store = $user->store;
            if (! $store || $store->verification_status === VerificationStatus::Rejected) {
                $reason = $store?->rejection_reason ? " ({$store->rejection_reason})" : '';

                return [
                    'status' => 403,
                    'message' => "Pengajuan akun Penjual Obat Anda ditolak Admin{$reason}. Hubungi Administrator Animora untuk peninjauan ulang.",
                ];
            }

            if ($store->verification_status !== VerificationStatus::Verified) {
                return [
                    'status' => 403,
                    'message' => 'Akun Penjual Obat Anda masih menunggu verifikasi Admin. Anda dapat login setelah izin apotek disetujui.',
                ];
            }

            if (! $store->is_active) {
                return [
                    'status' => 403,
                    'message' => 'Toko apotek Anda sedang dinonaktifkan oleh Administrator Animora.',
                ];
            }
        }

        if ($user->role === UserRole::Seller && $user->store) {
            if (! $user->store->is_active || $user->store->verification_status === VerificationStatus::Rejected) {
                return [
                    'status' => 403,
                    'message' => 'Toko Anda sedang dinonaktifkan atau ditolak oleh Administrator Animora.',
                ];
            }
        }

        if ($user->role === UserRole::Expert) {
            $profile = $user->expertProfile;
            if (! $profile || $profile->verification_status === VerificationStatus::Rejected) {
                $reason = $profile?->rejection_reason ? " ({$profile->rejection_reason})" : '';

                return [
                    'status' => 403,
                    'message' => "Pengajuan Ahli Pakar Anda ditolak Admin{$reason}. Hubungi Administrator Animora untuk peninjauan ulang.",
                ];
            }

            if ($profile->verification_status !== VerificationStatus::Verified) {
                return [
                    'status' => 403,
                    'message' => 'Profil Ahli Pakar Anda masih menunggu verifikasi sertifikat STRV oleh Admin. Anda dapat login setelah disetujui.',
                ];
            }
        }

        return null;
    }

    /**
     * Decrypt and verify a short-lived Google onboarding proof matching the registration email.
     *
     * @return array{sub: string, email: string, name: string, avatar: ?string}|null
     */
    private function parseGoogleOnboardingProof(string $rawProof, string $email): ?array
    {
        if ($rawProof === '' || $email === '') {
            return null;
        }

        try {
            $payload = decrypt($rawProof);
        } catch (DecryptException) {
            return null;
        }

        if (
            ! is_array($payload) ||
            empty($payload['sub']) ||
            empty($payload['email']) ||
            empty($payload['issued_at']) ||
            (now()->timestamp - (int) $payload['issued_at']) > 1800
        ) {
            return null;
        }

        if (mb_strtolower(trim((string) $payload['email'])) !== $email) {
            return null;
        }

        return [
            'sub' => (string) $payload['sub'],
            'email' => mb_strtolower(trim((string) $payload['email'])),
            'name' => (string) ($payload['name'] ?? ''),
            'avatar' => isset($payload['avatar']) ? (string) $payload['avatar'] : null,
        ];
    }

    /**
     * Redirect back to the React frontend with an OAuth error message.
     */
    private function frontendRedirectError(string $path, string $message): RedirectResponse
    {
        $frontendBase = rtrim((string) config('services.frontend.url', 'http://localhost:5173'), '/');
        $query = http_build_query(['oauth_error' => $message]);

        return redirect()->away("{$frontendBase}{$path}?{$query}");
    }

    /**
     * Redirect back to the React frontend with the authenticated Google session parameters.
     */
    private function frontendRedirectSuccess(string $path, User $user, string $token): RedirectResponse
    {
        $payload = $this->formatUserPayload($user);
        $frontendBase = rtrim((string) config('services.frontend.url', 'http://localhost:5173'), '/');
        $query = http_build_query([
            'google_token' => $token,
            'google_email' => $payload['email'],
            'google_name' => $payload['name'],
            'google_role' => $payload['role'],
            'google_verification_status' => $payload['verificationStatus'],
        ]);

        return redirect()->away("{$frontendBase}{$path}?{$query}");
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
            'hasPassword' => $user->password !== null,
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

    /**
     * Load only the role-applicable profile relation while marking inapplicable ones as loaded null.
     */
    private function loadRoleProfile(User $user): void
    {
        if ($user->role === UserRole::Seller || $user->role === UserRole::MedicineSeller) {
            $user->loadMissing('store');
            $user->setRelation('expertProfile', null);

            return;
        }

        if ($user->role === UserRole::Expert) {
            $user->loadMissing('expertProfile');
            $user->setRelation('store', null);

            return;
        }

        $user->setRelation('store', null);
        $user->setRelation('expertProfile', null);
    }
}
