<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\ExpertProfile;
use App\Models\PetType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GoogleOAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.google.client_id' => 'test-google-client-id.apps.googleusercontent.com',
            'services.google.client_secret' => 'test-google-client-secret',
            'services.google.redirect' => 'http://localhost:8000/api/auth/google/callback',
            'services.frontend.url' => 'http://localhost:5173',
        ]);
    }

    public function test_google_redirect_generates_oauth_url_with_encrypted_state_for_portal_roles(): void
    {
        $response = $this->getJson('/api/auth/google/redirect?role=user&mode=login');

        $response->assertOk()->assertJsonStructure(['url']);

        $url = (string) $response->json('url');
        $this->assertStringStartsWith('https://accounts.google.com/o/oauth2/v2/auth?', $url);
        $this->assertStringContainsString('test-google-client-id.apps.googleusercontent.com', $url);

        $this->getJson('/api/auth/google/redirect?role=admin')
            ->assertUnprocessable();
    }

    public function test_google_callback_auto_creates_new_user_and_redirects_with_bearer_token(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'google-access-token-123',
            ], 200),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-sub-user-01',
                'email' => 'baru.google@animora.id',
                'email_verified' => true,
                'name' => 'Rafi Google',
                'picture' => 'https://example.com/avatar.jpg',
            ], 200),
        ]);

        $redirectRes = $this->getJson('/api/auth/google/redirect?role=user&mode=login');
        parse_str((string) parse_url((string) $redirectRes->json('url'), PHP_URL_QUERY), $authParams);

        $callbackResponse = $this->get('/api/auth/google/callback?code=auth-code-123&state='.urlencode((string) $authParams['state']));

        $callbackResponse->assertRedirect();
        $location = (string) $callbackResponse->headers->get('Location');
        $this->assertStringStartsWith('http://localhost:5173/login?', $location);

        parse_str((string) parse_url($location, PHP_URL_QUERY), $redirectParams);
        $this->assertNotEmpty($redirectParams['google_token'] ?? null);
        $this->assertSame('baru.google@animora.id', $redirectParams['google_email'] ?? null);
        $this->assertSame('user', $redirectParams['google_role'] ?? null);

        $this->assertDatabaseHas('users', [
            'email' => 'baru.google@animora.id',
            'google_id' => 'google-sub-user-01',
            'auth_provider' => 'google',
            'role' => UserRole::User->value,
        ]);

        $this->withHeader('Authorization', 'Bearer '.$redirectParams['google_token'])
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'baru.google@animora.id');
    }

    public function test_google_callback_redirects_new_expert_to_onboarding_and_completes_passwordless_registration(): void
    {
        Storage::fake('local');
        PetType::factory()->create(['name' => 'Kucing', 'slug' => 'kucing']);

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'google-access-token-expert',
            ], 200),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => 'google-sub-expert-99',
                'email' => 'dokter.google@animora.id',
                'email_verified' => true,
                'name' => 'drh. Maya Putri',
            ], 200),
        ]);

        $redirectRes = $this->getJson('/api/auth/google/redirect?role=expert&mode=register');
        parse_str((string) parse_url((string) $redirectRes->json('url'), PHP_URL_QUERY), $authParams);

        $callbackResponse = $this->get('/api/auth/google/callback?code=expert-code&state='.urlencode((string) $authParams['state']));
        $location = (string) $callbackResponse->headers->get('Location');
        $this->assertStringStartsWith('http://localhost:5173/register?', $location);

        parse_str((string) parse_url($location, PHP_URL_QUERY), $redirectParams);
        $this->assertSame('1', $redirectParams['google_onboarding'] ?? null);
        $this->assertNotEmpty($redirectParams['google_proof'] ?? null);

        $regResponse = $this->post('/api/register', [
            'role' => 'expert',
            'name' => 'drh. Maya Putri',
            'email' => 'dokter.google@animora.id',
            'googleProof' => $redirectParams['google_proof'],
            'specialty' => 'Dokter Hewan Kulit',
            'licenseNumber' => 'STRV-9911-2026',
            'verification_document' => UploadedFile::fake()->create('strv.pdf', 120, 'application/pdf'),
        ], ['Accept' => 'application/json']);

        $regResponse->assertCreated()
            ->assertJsonPath('data.authProvider', 'google')
            ->assertJsonPath('data.verificationStatus', 'pending')
            ->assertJsonPath('token', null);

        $this->assertDatabaseHas('users', [
            'email' => 'dokter.google@animora.id',
            'google_id' => 'google-sub-expert-99',
            'auth_provider' => 'google',
            'role' => 'expert',
        ]);
        $this->assertDatabaseHas('expert_profiles', [
            'license_number' => 'STRV-9911-2026',
            'verification_status' => 'pending',
        ]);
    }

    public function test_google_callback_blocks_pending_expert_admin_and_role_mismatch(): void
    {
        $pendingExpert = User::factory()->expert()->create(['email' => 'pending.google@animora.id']);
        ExpertProfile::factory()->pending()->create(['user_id' => $pendingExpert->id]);

        User::factory()->admin()->create(['email' => 'admin.google@animora.id']);

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::sequence()
                ->push(['access_token' => 'tok-1'], 200)
                ->push(['access_token' => 'tok-2'], 200)
                ->push(['access_token' => 'tok-3'], 200),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::sequence()
                ->push([
                    'sub' => 'sub-pending',
                    'email' => 'pending.google@animora.id',
                    'email_verified' => true,
                    'name' => 'Pending Expert',
                ], 200)
                ->push([
                    'sub' => 'sub-admin',
                    'email' => 'admin.google@animora.id',
                    'email_verified' => true,
                    'name' => 'Admin',
                ], 200)
                ->push([
                    'sub' => 'sub-mismatch',
                    'email' => 'pending.google@animora.id',
                    'email_verified' => true,
                    'name' => 'Pending Expert',
                ], 200),
        ]);

        // Pending expert rejected
        $redirectExp = $this->getJson('/api/auth/google/redirect?role=expert&mode=login');
        parse_str((string) parse_url((string) $redirectExp->json('url'), PHP_URL_QUERY), $p1);
        $cb1 = $this->get('/api/auth/google/callback?code=c1&state='.urlencode((string) $p1['state']));
        $this->assertStringContainsString('oauth_error=', (string) $cb1->headers->get('Location'));

        // Admin user attempting portal login rejected
        $redirectUser = $this->getJson('/api/auth/google/redirect?role=user&mode=login');
        parse_str((string) parse_url((string) $redirectUser->json('url'), PHP_URL_QUERY), $p2);
        $cb2 = $this->get('/api/auth/google/callback?code=c2&state='.urlencode((string) $p2['state']));
        $this->assertStringContainsString('oauth_error=', (string) $cb2->headers->get('Location'));

        // Role mismatch rejected
        $cb3 = $this->get('/api/auth/google/callback?code=c3&state='.urlencode((string) $p2['state']));
        $this->assertStringContainsString('oauth_error=', (string) $cb3->headers->get('Location'));
    }

    public function test_google_id_token_authenticates_user_and_rejects_wrong_audience(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::sequence()
                ->push([
                    'aud' => 'test-google-client-id.apps.googleusercontent.com',
                    'sub' => 'idtoken-sub-1',
                    'email' => 'idtoken.user@animora.id',
                    'email_verified' => 'true',
                    'name' => 'ID Token User',
                ], 200)
                ->push([
                    'aud' => 'wrong-client-id',
                    'sub' => 'idtoken-sub-2',
                    'email' => 'hacker@animora.id',
                    'email_verified' => 'true',
                ], 200),
        ]);

        $ok = $this->postJson('/api/auth/google/token', [
            'role' => 'user',
            'credential' => 'valid-id-token',
        ]);

        $ok->assertCreated()
            ->assertJsonPath('data.email', 'idtoken.user@animora.id')
            ->assertJsonStructure(['token']);

        $badAud = $this->postJson('/api/auth/google/token', [
            'role' => 'user',
            'credential' => 'wrong-aud-token',
        ]);

        $badAud->assertUnauthorized();
    }
}
