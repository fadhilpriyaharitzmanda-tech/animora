<?php

namespace App\Enums;

enum OrderStatus: string
{
    case AwaitingPayment = 'menunggu_pembayaran';
    case Processing = 'diproses';
    case Shipped = 'dikirim';
    case Completed = 'selesai';
    case Cancelled = 'dibatalkan';
}
