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
        Schema::create('orders', function (Blueprint $table): void {
            $table->id();
            $table->string('order_number', 40)->unique();
            $table->foreignId('user_id')->index()->constrained('users')->restrictOnDelete();
            $table->foreignId('promo_code_id')->nullable()->index()->constrained('promo_codes')->nullOnDelete();
            $table->unsignedBigInteger('subtotal');
            $table->unsignedBigInteger('shipping_total')->default(0);
            $table->unsignedBigInteger('discount_total')->default(0);
            $table->unsignedBigInteger('grand_total');
            $table->string('payment_method', 30);
            $table->string('payment_status', 20)->default('unpaid')->index();
            $table->string('payment_reference', 120)->nullable();
            $table->timestampTz('paid_at')->nullable();
            $table->string('shipping_recipient_name', 120);
            $table->string('shipping_phone', 30);
            $table->string('shipping_address_line_1');
            $table->string('shipping_address_line_2')->nullable();
            $table->string('shipping_city', 80);
            $table->string('shipping_province', 80);
            $table->string('shipping_postal_code', 15);
            $table->timestampsTz();
        });

        Schema::create('store_orders', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->index()->constrained('orders')->cascadeOnDelete();
            $table->foreignId('store_id')->constrained('stores')->restrictOnDelete();
            $table->string('invoice_code', 45)->unique();
            $table->string('shipping_method', 30)->default('reguler');
            $table->unsignedBigInteger('shipping_cost')->default(0);
            $table->unsignedBigInteger('subtotal');
            $table->string('status', 30)->default('menunggu_pembayaran')->index();
            $table->string('courier_name', 60)->nullable();
            $table->string('tracking_number', 80)->nullable();
            $table->timestampTz('shipped_at')->nullable();
            $table->timestampTz('completed_at')->nullable();
            $table->text('cancelled_reason')->nullable();
            $table->timestampsTz();

            $table->index(['store_id', 'status', 'created_at'], 'store_orders_store_status_created_idx');
        });

        Schema::create('order_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('store_order_id')->index()->constrained('store_orders')->cascadeOnDelete();
            $table->foreignId('product_id')->index()->constrained('products')->restrictOnDelete();
            $table->string('product_name_snapshot', 160);
            $table->unsignedBigInteger('unit_price_snapshot');
            $table->boolean('is_medicine_snapshot')->default(false);
            $table->unsignedInteger('qty');
            $table->unsignedBigInteger('line_total');
            $table->timestampsTz();
        });

        Schema::create('payment_transactions', function (Blueprint $table): void {
            $table->id();
            $table->morphs('payable');
            $table->foreignId('user_id')->index()->constrained('users')->restrictOnDelete();
            $table->string('gateway', 30);
            $table->string('external_id', 120)->nullable()->unique();
            $table->string('payment_method', 40);
            $table->unsignedBigInteger('amount');
            $table->string('status', 20)->default('pending')->index();
            $table->jsonb('raw_payload')->nullable();
            $table->timestampTz('paid_at')->nullable();
            $table->timestampsTz();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payment_transactions');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('store_orders');
        Schema::dropIfExists('orders');
    }
};
