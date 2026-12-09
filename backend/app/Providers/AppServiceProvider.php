<?php

namespace App\Providers;

use App\Models\ApiToken;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Model::preventLazyLoading(! app()->isProduction());

        Auth::viaRequest('api-token', function (Request $request): ?User {
            $bearer = (string) $request->bearerToken();

            if ($bearer === '') {
                return null;
            }

            $token = ApiToken::findActiveToken($bearer);

            if (! $token || ! $token->user || ! $token->user->is_active) {
                return null;
            }

            if ($token->last_used_at === null || $token->last_used_at->lt(now()->subMinutes(5))) {
                $token->forceFill(['last_used_at' => now()])->saveQuietly();
            }

            return $token->user;
        });

        RateLimiter::for('login', function (Request $request) {
            return Limit::perMinute(15)->by(Str::transliterate(
                Str::lower((string) $request->input('email')).'|'.$request->ip()
            ));
        });

        RateLimiter::for('register', function (Request $request) {
            return Limit::perMinute(10)->by((string) $request->ip());
        });

        RateLimiter::for('ai-scan', function (Request $request) {
            $key = $request->user('api')?->id
                ? 'user:'.$request->user('api')->id
                : 'ip:'.$request->ip();

            return Limit::perMinute(20)->by($key);
        });
    }
}
