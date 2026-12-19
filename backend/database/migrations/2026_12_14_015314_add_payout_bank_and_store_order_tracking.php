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
        Schema::table('stores', function (Blueprint $table): void {
            $table->string('payout_bank_name', 60)->nullable()->after('is_active');
            $table->string('payout_account_number', 60)->nullable()->after('payout_bank_name');
            $table->string('payout_account_holder', 120)->nullable()->after('payout_account_number');
        });

        Schema::table('store_payouts', function (Blueprint $table): void {
            $table->foreignId('store_order_id')
                ->nullable()
                ->unique()
                ->after('store_id')
                ->constrained('store_orders')
                ->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('store_payouts', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('store_order_id');
        });

        Schema::table('stores', function (Blueprint $table): void {
            $table->dropColumn([
                'payout_bank_name',
                'payout_account_number',
                'payout_account_holder',
            ]);
        });
    }
};
