<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Enums\StoreType;
use App\Enums\UserRole;
use App\Models\StoreOrder;
use App\Models\StorePayout;
use App\Models\User;
use App\Notifications\PlatformStatusNotification;

class EscrowPayoutService
{
    /**
     * Create an idempotent pending payout record once a paid store sub-order is confirmed received.
     */
    public function releaseForStoreOrder(StoreOrder $storeOrder): ?StorePayout
    {
        $storeOrder->loadMissing(['order', 'store.owner']);

        if ($storeOrder->order?->payment_status !== PaymentStatus::Paid) {
            return null;
        }

        $store = $storeOrder->store;
        if (! $store || ! $store->user_id) {
            return null;
        }

        $amount = (int) $storeOrder->subtotal + (int) $storeOrder->shipping_cost;
        $roleLabel = $store->type === StoreType::Medicine ? 'Penjual Obat' : 'Penjual';

        $payout = StorePayout::query()->firstOrCreate(
            ['store_order_id' => $storeOrder->id],
            [
                'recipient_user_id' => $store->user_id,
                'store_id' => $store->id,
                'recipient_name_snapshot' => $store->name,
                'role_label_snapshot' => $roleLabel,
                'amount' => $amount,
                'bank_name' => $store->payout_bank_name ?: 'BCA',
                'account_number' => $store->payout_account_number ?: 'Belum diatur toko',
                'account_holder' => $store->payout_account_holder ?: ($store->owner?->name ?: $store->name),
                'status' => 'pending',
            ],
        );

        if ($payout->wasRecentlyCreated) {
            $formattedAmount = 'Rp '.number_format($amount, 0, ',', '.');

            $store->owner?->notify(new PlatformStatusNotification(
                title: 'Dana Pesanan Siap Dicairkan',
                message: "Pembeli telah menerima {$storeOrder->invoice_code}. Dana {$formattedAmount} masuk antrean pencairan Admin ke rekening {$payout->bank_name}.",
                category: 'payout',
                meta: [
                    'store_order_id' => $storeOrder->id,
                    'store_payout_id' => $payout->id,
                    'order_number' => $storeOrder->order?->order_number,
                    'amount' => $amount,
                ],
            ));

            User::query()
                ->where('role', UserRole::Admin)
                ->get()
                ->each(function (User $admin) use ($storeOrder, $store, $payout, $formattedAmount): void {
                    $admin->notify(new PlatformStatusNotification(
                        title: 'Dana Escrow Siap Ditransfer',
                        message: "Pesanan {$storeOrder->invoice_code} diterima pembeli. Cairkan {$formattedAmount} ke {$store->name} ({$payout->bank_name}).",
                        category: 'payout',
                        meta: [
                            'store_order_id' => $storeOrder->id,
                            'store_payout_id' => $payout->id,
                            'order_number' => $storeOrder->order?->order_number,
                        ],
                    ));
                });
        }

        return $payout;
    }
}
