<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('password')->nullable()->change();
            $table->string('google_id', 120)->nullable()->unique()->after('password');
            $table->string('auth_provider', 20)->default('email')->after('google_id');
            $table->text('google_avatar_url')->nullable()->after('auth_provider');
            $table->string('role', 30)->default('user')->index()->after('google_avatar_url');
            $table->string('avatar_path')->nullable()->after('role');
            $table->string('phone', 30)->nullable()->after('avatar_path');
            $table->string('city', 80)->nullable()->after('phone');
            $table->string('pet_focus', 50)->nullable()->after('city');
            $table->boolean('is_active')->default(true)->after('pet_focus');
            $table->softDeletesTz();
        });

        Schema::create('api_tokens', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->index()->constrained('users')->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('token', 64)->unique();
            $table->jsonb('abilities')->nullable();
            $table->timestampTz('last_used_at')->nullable();
            $table->timestampTz('expires_at')->nullable();
            $table->timestampsTz();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('api_tokens');

        Schema::table('users', function (Blueprint $table): void {
            $table->dropSoftDeletesTz();
            $table->dropUnique(['google_id']);
            $table->dropIndex(['role']);
            $table->dropColumn([
                'google_id',
                'auth_provider',
                'google_avatar_url',
                'role',
                'avatar_path',
                'phone',
                'city',
                'pet_focus',
                'is_active',
            ]);
        });
    }
};
