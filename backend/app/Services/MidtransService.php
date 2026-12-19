<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class MidtransService
{
    /**
     * Return public-safe Midtrans Snap configuration for frontend initialization.
     *
     * @return array{isConfigured: bool, isProduction: bool, clientKey: string, snapJsUrl: string}
     */
    public function getPublicConfig(): array
    {
        $serverKey = trim((string) config('services.midtrans.server_key', ''));
        $clientKey = trim((string) config('services.midtrans.client_key', ''));
        $isProduction = (bool) config('services.midtrans.is_production', false);

        return [
            'isConfigured' => $serverKey !== '' && $clientKey !== '',
            'isProduction' => $isProduction,
            'clientKey' => $clientKey,
            'snapJsUrl' => $isProduction
                ? 'https://app.midtrans.com/snap/snap.js'
                : 'https://app.sandbox.midtrans.com/snap/snap.js',
        ];
    }

    /**
     * Create a Midtrans Snap transaction token for a customer order.
     *
     * @return array{
     *     configured: bool,
     *     ok: bool,
     *     snapToken?: string,
     *     midtransOrderId?: string,
     *     redirectUrl?: string|null,
     *     clientKey?: string,
     *     snapJsUrl?: string,
     *     isProduction?: bool,
     *     message?: string,
     * }
     */
    public function createSnapTransaction(Order $order): array
    {
        $config = $this->getPublicConfig();
        $serverKey = trim((string) config('services.midtrans.server_key', ''));

        if (! $config['isConfigured']) {
            return [
                'configured' => false,
                'ok' => false,
                'isProduction' => $config['isProduction'],
                'snapJsUrl' => $config['snapJsUrl'],
                'message' => 'Kunci API Midtrans Sandbox (MIDTRANS_SERVER_KEY & MIDTRANS_CLIENT_KEY) belum diisi pada backend/.env.',
            ];
        }

        $order->loadMissing(['user:id,name,email,phone', 'storeOrders.items']);

        $apiUrl = $config['isProduction']
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

        $itemDetails = [];
        $itemsSum = 0;
        foreach ($order->storeOrders as $storeOrder) {
            foreach ($storeOrder->items as $item) {
                $unitPrice = (int) $item->unit_price_snapshot;
                $qty = (int) $item->qty;
                $itemDetails[] = [
                    'id' => 'PROD-'.$item->product_id,
                    'price' => $unitPrice,
                    'quantity' => $qty,
                    'name' => mb_substr((string) $item->product_name_snapshot, 0, 50),
                ];
                $itemsSum += ($unitPrice * $qty);
            }

            if ((int) $storeOrder->shipping_cost > 0) {
                $shipCost = (int) $storeOrder->shipping_cost;
                $itemDetails[] = [
                    'id' => 'SHIP-'.$storeOrder->id,
                    'price' => $shipCost,
                    'quantity' => 1,
                    'name' => mb_substr('Ongkir '.$storeOrder->shipping_method, 0, 50),
                ];
                $itemsSum += $shipCost;
            }
        }

        if ((int) $order->discount_total > 0) {
            $discount = (int) $order->discount_total;
            $itemDetails[] = [
                'id' => 'DISCOUNT-PROMO',
                'price' => -$discount,
                'quantity' => 1,
                'name' => 'Diskon Promo Animora',
            ];
            $itemsSum -= $discount;
        }

        $grossAmount = max(1, (int) $order->grand_total);
        $midtransOrderId = $order->order_number.'-'.strtoupper(Str::random(4));

        $payload = [
            'transaction_details' => [
                'order_id' => $midtransOrderId,
                'gross_amount' => $grossAmount,
            ],
            'customer_details' => [
                'first_name' => $order->shipping_recipient_name ?: ($order->user?->name ?? 'Pelanggan Animora'),
                'email' => $order->user?->email ?? 'pelanggan@animora.id',
                'phone' => $order->shipping_phone ?: ($order->user?->phone ?? '081234567890'),
                'shipping_address' => [
                    'first_name' => $order->shipping_recipient_name,
                    'phone' => $order->shipping_phone,
                    'address' => trim($order->shipping_address_line_1.' '.($order->shipping_address_line_2 ?? '')),
                    'city' => $order->shipping_city,
                    'postal_code' => $order->shipping_postal_code,
                    'country_code' => 'IDN',
                ],
            ],
        ];

        if ($itemsSum === $grossAmount && $itemDetails !== []) {
            $payload['item_details'] = $itemDetails;
        }

        try {
            $response = Http::withBasicAuth($serverKey, '')
                ->acceptJson()
                ->asJson()
                ->connectTimeout(6)
                ->timeout(20)
                ->post($apiUrl, $payload);

            if (! $response->successful()) {
                $errorMessages = $response->json('error_messages');
                $reason = is_array($errorMessages) ? implode(', ', $errorMessages) : $response->body();
                Log::warning('Midtrans Snap API error', [
                    'order_number' => $order->order_number,
                    'status' => $response->status(),
                    'reason' => $reason,
                ]);

                return [
                    'configured' => true,
                    'ok' => false,
                    'message' => 'Midtrans menolak permintaan transaksi: '.mb_substr((string) $reason, 0, 180),
                ];
            }

            $token = (string) ($response->json('token') ?? '');
            if ($token === '') {
                return [
                    'configured' => true,
                    'ok' => false,
                    'message' => 'Token Snap Midtrans tidak dikembalikan oleh server.',
                ];
            }

            return [
                'configured' => true,
                'ok' => true,
                'snapToken' => $token,
                'midtransOrderId' => $midtransOrderId,
                'redirectUrl' => $response->json('redirect_url'),
                'clientKey' => $config['clientKey'],
                'snapJsUrl' => $config['snapJsUrl'],
                'isProduction' => $config['isProduction'],
            ];
        } catch (Throwable $e) {
            Log::warning('Midtrans Snap request exception', [
                'order_number' => $order->order_number,
                'error' => $e->getMessage(),
            ]);

            return [
                'configured' => true,
                'ok' => false,
                'message' => 'Gagal terhubung ke server Midtrans: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Query Midtrans Core Status API for a transaction attempt order ID.
     *
     * @return array{
     *     configured: bool,
     *     ok: bool,
     *     transactionStatus?: string,
     *     fraudStatus?: string,
     *     paymentType?: string,
     *     transactionId?: string,
     *     payload?: array<string, mixed>,
     *     message?: string,
     * }
     */
    public function checkTransactionStatus(string $midtransOrderId): array
    {
        $config = $this->getPublicConfig();
        $serverKey = trim((string) config('services.midtrans.server_key', ''));

        if (! $config['isConfigured']) {
            return [
                'configured' => false,
                'ok' => false,
                'message' => 'MIDTRANS_SERVER_KEY & MIDTRANS_CLIENT_KEY belum diisi di backend/.env.',
            ];
        }

        $statusBaseUrl = $config['isProduction']
            ? 'https://api.midtrans.com/v2/'
            : 'https://api.sandbox.midtrans.com/v2/';

        try {
            $response = Http::withBasicAuth($serverKey, '')
                ->acceptJson()
                ->connectTimeout(6)
                ->timeout(15)
                ->get($statusBaseUrl.urlencode($midtransOrderId).'/status');

            if (! $response->successful()) {
                return [
                    'configured' => true,
                    'ok' => false,
                    'transactionStatus' => 'not_found',
                    'message' => (string) ($response->json('status_message') ?? 'Transaksi belum ditemukan di Midtrans.'),
                ];
            }

            $data = $response->json();

            return [
                'configured' => true,
                'ok' => true,
                'transactionStatus' => strtolower((string) ($data['transaction_status'] ?? 'pending')),
                'fraudStatus' => strtolower((string) ($data['fraud_status'] ?? 'accept')),
                'paymentType' => (string) ($data['payment_type'] ?? 'midtrans'),
                'transactionId' => (string) ($data['transaction_id'] ?? $midtransOrderId),
                'payload' => is_array($data) ? $data : [],
            ];
        } catch (Throwable $e) {
            Log::warning('Midtrans status check failed', [
                'midtrans_order_id' => $midtransOrderId,
                'error' => $e->getMessage(),
            ]);

            return [
                'configured' => true,
                'ok' => false,
                'message' => 'Gagal memeriksa status ke server Midtrans: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Verify Midtrans HTTP webhook notification SHA-512 signature.
     *
     * @param  array<string, mixed>  $payload
     */
    public function isValidNotificationSignature(array $payload): bool
    {
        $serverKey = trim((string) config('services.midtrans.server_key', ''));
        if ($serverKey === '') {
            return false;
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');

        if ($orderId === '' || $statusCode === '' || $grossAmount === '' || $signatureKey === '') {
            return false;
        }

        $expectedSignature = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        return hash_equals($expectedSignature, $signatureKey);
    }
}
