import React from 'react';

const EXPERT_PHOTO_MAP = {
    'expert-nadia': '/images/experts/expert-nadia.jpg',
    'expert-bagus': '/images/experts/expert-bagus.jpg',
    'expert-raka': '/images/experts/expert-raka.jpg',
    'expert-clara': '/images/experts/expert-clara.jpg',
    'expert-hendra': '/images/experts/expert-hendra.jpg',
    'expert-mira': '/images/experts/expert-mira.jpg',
};

export function ExpertsHeroVisual({ className = '' }) {
    return (
        <div className={`relative overflow-hidden bg-[#18181B] ${className}`}>
            <img
                src="/images/experts/experts-hero.jpg"
                alt="Dokter hewan sedang memeriksa anjing peliharaan di klinik Animora"
                className="h-full w-full object-cover object-right sm:object-[68%_center]"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#18181B] via-[#18181B]/85 via-50% to-[#18181B]/20"
            />
        </div>
    );
}

export function ExpertPortraitVisual({ variant = 'expert-nadia', className = '' }) {
    const src = EXPERT_PHOTO_MAP[variant] || EXPERT_PHOTO_MAP['expert-nadia'];
    return (
        <img
            src={src}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className={`h-full w-full object-cover object-top ${className}`}
        />
    );
}
