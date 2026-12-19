<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case Midtrans = 'midtrans';
    case VirtualAccount = 'va';
    case Qris = 'qris';
    case Ewallet = 'ewallet';
    case Cod = 'cod';

    /**
     * Get the Indonesian display label for the payment method.
     */
    public function label(): string
    {
        return match ($this) {
            self::Midtrans => 'Midtrans Snap (VA, QRIS, E-Wallet, Kartu)',
            self::VirtualAccount => 'Transfer Bank Virtual Account',
            self::Qris => 'QRIS Animora',
            self::Ewallet => 'E-Wallet',
            self::Cod => 'Bayar di Tempat (COD)',
        };
    }
}
