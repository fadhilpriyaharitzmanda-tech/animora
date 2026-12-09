<?php

namespace App\Enums;

enum UserRole: string
{
    case User = 'user';
    case Admin = 'admin';
    case Seller = 'seller';
    case MedicineSeller = 'medicine_seller';
    case Expert = 'expert';

    /**
     * Get the human-readable Indonesian label for the role.
     */
    public function label(): string
    {
        return match ($this) {
            self::User => 'User',
            self::Admin => 'Admin',
            self::Seller => 'Penjual',
            self::MedicineSeller => 'Penjual Obat',
            self::Expert => 'Ahli Pakar',
        };
    }

    /**
     * Non-admin roles permitted on public login and registration portals.
     *
     * @return list<string>
     */
    public static function portalValues(): array
    {
        return [
            self::User->value,
            self::Seller->value,
            self::MedicineSeller->value,
            self::Expert->value,
        ];
    }
}
