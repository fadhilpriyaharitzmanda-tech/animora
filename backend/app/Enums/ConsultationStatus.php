<?php

namespace App\Enums;

enum ConsultationStatus: string
{
    case Requested = 'pengajuan';
    case ApprovedByExpert = 'disetujui_pakar';
    case AwaitingPayment = 'pembayaran';
    case Active = 'berjalan';
    case Completed = 'selesai';
    case Rejected = 'ditolak';
    case Cancelled = 'dibatalkan';
}
