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
        Schema::create('expert_profiles', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('specialty', 150);
            $table->string('specialty_category', 80)->index();
            $table->string('pet_focus', 80);
            $table->text('bio')->nullable();
            $table->string('license_number', 80);
            $table->string('certificate_path')->nullable();
            $table->jsonb('certifications')->nullable();
            $table->unsignedSmallInteger('experience_years')->default(0);
            $table->string('schedule_summary', 150)->nullable();
            $table->unsignedBigInteger('chat_rate')->default(0);
            $table->unsignedBigInteger('hire_rate')->default(0);
            $table->boolean('is_available')->default(true);
            $table->string('visual_key', 60)->nullable();
            $table->string('verification_status', 20)->default('pending')->index();
            $table->text('rejection_reason')->nullable();
            $table->foreignId('verified_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampTz('verified_at')->nullable();
            $table->decimal('rating_avg', 3, 2)->default(0);
            $table->unsignedInteger('review_count')->default(0);
            $table->timestampsTz();
            $table->softDeletesTz();
        });

        Schema::create('expert_pet_types', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('expert_profile_id')->constrained('expert_profiles')->cascadeOnDelete();
            $table->foreignId('pet_type_id')->index()->constrained('pet_types')->cascadeOnDelete();

            $table->unique(['expert_profile_id', 'pet_type_id'], 'expert_pet_types_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('expert_pet_types');
        Schema::dropIfExists('expert_profiles');
    }
};
