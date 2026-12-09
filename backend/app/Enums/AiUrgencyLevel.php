<?php

namespace App\Enums;

enum AiUrgencyLevel: string
{
    case SelfCare = 'self_care';
    case MonitorAndConsult = 'monitor_and_consult';
    case UrgentVet = 'urgent_vet';

    /**
     * Get the UI urgency label matching the frontend indicator.
     */
    public function label(): string
    {
        return match ($this) {
            self::SelfCare => 'Perawatan Mandiri',
            self::MonitorAndConsult => 'Pantau & Konsultasi',
            self::UrgentVet => 'Segera ke Dokter Hewan',
        };
    }

    /**
     * Resolve an urgency enum case from a UI label or raw value.
     */
    public static function fromLabelOrValue(string $value): self
    {
        return match (trim($value)) {
            'Perawatan Mandiri', 'self_care' => self::SelfCare,
            'Segera ke Dokter Hewan', 'urgent_vet' => self::UrgentVet,
            default => self::MonitorAndConsult,
        };
    }
}
