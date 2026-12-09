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
        Schema::create('ai_diagnoses', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->foreignId('pet_type_id')->nullable()->index()->constrained('pet_types')->nullOnDelete();
            $table->string('pet_type_label', 50);
            $table->string('title', 160)->nullable();
            $table->string('image_path')->nullable();
            $table->text('user_notes')->nullable();
            $table->string('preset_key', 60)->nullable();
            $table->text('ai_summary');
            $table->string('urgency_level', 30);
            $table->jsonb('recommended_solutions');
            $table->text('disclaimer');
            $table->string('ai_provider', 60)->nullable();
            $table->jsonb('raw_ai_response')->nullable();
            $table->unsignedInteger('latency_ms')->nullable();
            $table->string('status', 20)->default('completed');
            $table->timestampsTz();
        });

        Schema::create('ai_diagnosis_products', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('ai_diagnosis_id')->constrained('ai_diagnoses')->cascadeOnDelete();
            $table->foreignId('product_id')->index()->constrained('products')->cascadeOnDelete();
            $table->string('relevance_reason')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);

            $table->unique(['ai_diagnosis_id', 'product_id'], 'ai_diag_products_unique');
        });

        Schema::create('product_reviews', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->index()->constrained('products')->cascadeOnDelete();
            $table->foreignId('user_id')->index()->constrained('users')->cascadeOnDelete();
            $table->foreignId('order_item_id')->nullable()->index()->constrained('order_items')->nullOnDelete();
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
        Schema::dropIfExists('product_reviews');
        Schema::dropIfExists('ai_diagnosis_products');
        Schema::dropIfExists('ai_diagnoses');
    }
};
