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
        Schema::create('education_articles', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('author_id')->index()->constrained('users')->restrictOnDelete();
            $table->foreignId('pet_type_id')->nullable()->index()->constrained('pet_types')->nullOnDelete();
            $table->string('title', 180);
            $table->string('slug', 200)->unique();
            $table->string('category', 60)->index();
            $table->string('excerpt', 400);
            $table->jsonb('content');
            $table->string('visual_key', 60)->nullable();
            $table->string('visual_path')->nullable();
            $table->string('read_time', 40)->nullable();
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_featured_side')->default(false);
            $table->boolean('is_discussion')->default(false);
            $table->timestampTz('published_at')->nullable();
            $table->timestampsTz();
            $table->softDeletesTz();
        });

        Schema::create('article_products', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('education_article_id')->constrained('education_articles')->cascadeOnDelete();
            $table->foreignId('product_id')->index()->constrained('products')->cascadeOnDelete();

            $table->unique(['education_article_id', 'product_id'], 'article_products_unique');
        });

        Schema::create('article_comments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('education_article_id')->index()->constrained('education_articles')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->string('author_name_snapshot', 100);
            $table->string('author_role_snapshot', 40)->default('User');
            $table->text('body');
            $table->timestampsTz();
            $table->softDeletesTz();
        });

        Schema::create('notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestampTz('read_at')->nullable();
            $table->timestampsTz();
        });

        Schema::create('order_disputes', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('store_order_id')->index()->constrained('store_orders')->cascadeOnDelete();
            $table->foreignId('opened_by')->index()->constrained('users')->restrictOnDelete();
            $table->string('reason', 160);
            $table->text('description')->nullable();
            $table->string('evidence_path')->nullable();
            $table->string('status', 30)->default('open')->index();
            $table->foreignId('resolved_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->text('resolution_notes')->nullable();
            $table->timestampTz('resolved_at')->nullable();
            $table->timestampsTz();
        });

        Schema::create('store_payouts', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('recipient_user_id')->index()->constrained('users')->restrictOnDelete();
            $table->foreignId('store_id')->nullable()->index()->constrained('stores')->nullOnDelete();
            $table->string('recipient_name_snapshot', 120)->nullable();
            $table->string('role_label_snapshot', 60)->nullable();
            $table->unsignedBigInteger('amount');
            $table->string('bank_name', 60);
            $table->string('account_number', 60);
            $table->string('account_holder', 120);
            $table->string('status', 20)->default('pending')->index();
            $table->foreignId('processed_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampTz('processed_at')->nullable();
            $table->timestampsTz();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('store_payouts');
        Schema::dropIfExists('order_disputes');
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('article_comments');
        Schema::dropIfExists('article_products');
        Schema::dropIfExists('education_articles');
    }
};
