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
        Schema::create('consultations', function (Blueprint $table): void {
            $table->id();
            $table->string('consultation_code', 40)->unique();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('expert_profile_id')->constrained('expert_profiles')->restrictOnDelete();
            $table->string('type', 20)->default('chat');
            $table->foreignId('ai_diagnosis_id')->nullable()->index()->constrained('ai_diagnoses')->nullOnDelete();
            $table->string('pet_name_type', 120)->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 30)->default('pengajuan')->index();
            $table->unsignedBigInteger('fee')->default(0);
            $table->string('payment_status', 20)->default('unpaid');
            $table->timestampTz('scheduled_at')->nullable();
            $table->timestampTz('started_at')->nullable();
            $table->timestampTz('ended_at')->nullable();
            $table->boolean('is_follow_up')->default(false);
            $table->boolean('is_archived_by_user')->default(false);
            $table->timestampsTz();

            $table->index(['user_id', 'status', 'updated_at'], 'consultations_user_status_updated_idx');
            $table->index(['expert_profile_id', 'status', 'scheduled_at'], 'consultations_expert_status_sched_idx');
        });

        Schema::create('consultation_messages', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('consultation_id')->constrained('consultations')->cascadeOnDelete();
            $table->foreignId('sender_id')->index()->constrained('users')->restrictOnDelete();
            $table->string('sender_role', 20);
            $table->string('message_type', 30)->default('text');
            $table->text('message')->nullable();
            $table->string('attachment_path')->nullable();
            $table->foreignId('ai_diagnosis_id')->nullable()->index()->constrained('ai_diagnoses')->nullOnDelete();
            $table->foreignId('recommended_product_id')->nullable()->index()->constrained('products')->nullOnDelete();
            $table->timestampTz('read_at')->nullable();
            $table->timestampsTz();

            $table->index(['consultation_id', 'created_at'], 'consult_msgs_consult_created_idx');
            $table->index(['consultation_id', 'read_at'], 'consult_msgs_consult_read_idx');
        });

        Schema::create('expert_reviews', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('expert_profile_id')->index()->constrained('expert_profiles')->cascadeOnDelete();
            $table->foreignId('user_id')->index()->constrained('users')->cascadeOnDelete();
            $table->foreignId('consultation_id')->nullable()->index()->constrained('consultations')->nullOnDelete();
            $table->string('pet_context', 80)->nullable();
            $table->unsignedTinyInteger('rating');
            $table->text('comment');
            $table->timestampsTz();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('expert_reviews');
        Schema::dropIfExists('consultation_messages');
        Schema::dropIfExists('consultations');
    }
};
