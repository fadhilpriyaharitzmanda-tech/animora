<?php

namespace App\Enums;

enum StoreType: string
{
    case General = 'general';
    case Medicine = 'medicine';

    /**
     * Get the Indonesian display label for the store type.
     */
    public function label(): string
    {
        return match ($this) {
            self::General => 'Penjual Perlengkapan',
            self::Medicine => 'Penjual Obat Terverifikasi',
        };
    }
}
