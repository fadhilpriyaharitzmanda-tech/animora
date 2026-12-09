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
        Schema::create('products', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('store_id')->constrained('stores')->cascadeOnDelete();
            $table->foreignId('category_id')->index()->constrained('categories')->restrictOnDelete();
            $table->foreignId('pet_type_id')->index()->constrained('pet_types')->restrictOnDelete();
            $table->string('name', 160);
            $table->string('slug', 180)->unique();
            $table->string('short_description');
            $table->text('description');
            $table->jsonb('specs')->nullable();
            $table->unsignedBigInteger('price')->index();
            $table->unsignedInteger('stock')->default(0);
            $table->string('image_path')->nullable();
            $table->string('visual_key', 60)->nullable();
            $table->boolean('is_medicine')->default(false);
            $table->boolean('is_new')->default(true);
            $table->boolean('is_active')->default(true);
            $table->decimal('rating_avg', 3, 2)->default(0);
            $table->unsignedInteger('review_count')->default(0);
            $table->timestampsTz();
            $table->softDeletesTz();

            $table->index(['is_active', 'is_medicine', 'category_id', 'pet_type_id'], 'products_catalog_filter_idx');
            $table->index(['store_id', 'is_active'], 'products_store_active_idx');
        });

        Schema::create('medicine_details', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->unique()->constrained('products')->cascadeOnDelete();
            $table->string('doctor_label_number', 100);
            $table->string('doctor_label_image_path');
            $table->string('verified_doctor_name', 120)->nullable();
            $table->text('active_ingredients');
            $table->text('dosage_instruction');
            $table->text('warnings');
            $table->string('approval_status', 20)->default('pending')->index();
            $table->text('rejection_reason')->nullable();
            $table->foreignId('approved_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampTz('approved_at')->nullable();
            $table->timestampsTz();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('medicine_details');
        Schema::dropIfExists('products');
    }
};
