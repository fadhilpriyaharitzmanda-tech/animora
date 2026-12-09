<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Public tables that must have PostgreSQL Row Level Security enabled in Supabase.
     *
     * @var list<string>
     */
    private array $tables = [
        'migrations',
        'users',
        'password_reset_tokens',
        'sessions',
        'cache',
        'cache_locks',
        'jobs',
        'job_batches',
        'failed_jobs',
        'api_tokens',
        'user_addresses',
        'categories',
        'pet_types',
        'stores',
        'expert_profiles',
        'expert_pet_types',
        'verification_logs',
        'products',
        'medicine_details',
        'product_reviews',
        'wishlists',
        'carts',
        'cart_items',
        'promo_codes',
        'orders',
        'store_orders',
        'order_items',
        'payment_transactions',
        'ai_diagnoses',
        'ai_diagnosis_products',
        'consultations',
        'consultation_messages',
        'expert_reviews',
        'education_articles',
        'article_products',
        'article_comments',
        'notifications',
        'order_disputes',
        'store_payouts',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach ($this->tables as $table) {
            if (Schema::hasTable($table)) {
                DB::statement("ALTER TABLE public.\"{$table}\" ENABLE ROW LEVEL SECURITY");
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach ($this->tables as $table) {
            if (Schema::hasTable($table)) {
                DB::statement("ALTER TABLE public.\"{$table}\" DISABLE ROW LEVEL SECURITY");
            }
        }
    }
};
