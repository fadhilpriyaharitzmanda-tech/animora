<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'name', 'token', 'abilities', 'last_used_at', 'expires_at'])]
class ApiToken extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'abilities' => 'array',
            'last_used_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    /**
     * Find an active token instance by raw Bearer string.
     */
    public static function findActiveToken(string $bearer): ?self
    {
        if ($bearer === '') {
            return null;
        }

        if (str_contains($bearer, '|')) {
            [$id, $plain] = explode('|', $bearer, 2);

            if (! ctype_digit($id) || $plain === '') {
                return null;
            }

            $record = static::with('user')->find((int) $id);

            if (! $record || ! hash_equals($record->token, hash('sha256', $plain))) {
                return null;
            }
        } else {
            $record = static::with('user')
                ->where('token', hash('sha256', $bearer))
                ->first();

            if (! $record) {
                return null;
            }
        }

        if ($record->expires_at !== null && $record->expires_at->isPast()) {
            return null;
        }

        return $record;
    }

    /**
     * Get the user that owns this API token.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
