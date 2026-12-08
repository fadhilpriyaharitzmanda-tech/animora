import React from 'react';

export function SellerBannerVisual({ className = '' }) {
    return (
        <svg
            viewBox="0 0 320 210"
            fill="none"
            className={className}
            role="img"
            aria-label="Ilustrasi pemilik toko perlengkapan hewan Animora"
        >
            {/* Soft minimalist botanical leaves */}
            <path d="M52 192C44 166 56 142 74 134C78 158 70 180 52 192Z" fill="#D4D8DF" />
            <path d="M62 192C72 172 90 162 106 162C100 180 82 192 62 192Z" fill="#E0E4EA" />

            {/* Clean cubic stool / product parcel */}
            <rect x="190" y="132" width="66" height="58" rx="12" fill="#EAECEF" stroke="#D5D9E0" strokeWidth="1.5" />

            {/* Seller character seated calmly */}
            <path d="M168 124L134 156L114 190" stroke="#475569" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M196 126L182 162L218 190" stroke="#334155" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M166 70C166 54 179 44 194 44C209 44 220 56 220 74L214 130H164L166 70Z" fill="#111111" />
            {/* Collar & accent */}
            <path d="M180 46L194 64L208 46" fill="#FFFFFF" />
            <circle cx="192" cy="28" r="15" fill="#E6B89C" />
            <path d="M177 26C177 14 186 8 194 8C204 8 210 15 208 26C200 20 184 20 177 26Z" fill="#18181B" />
            <path d="M172 68L142 96" stroke="#111111" strokeWidth="13" strokeLinecap="round" />
            <path d="M214 68L232 108" stroke="#111111" strokeWidth="13" strokeLinecap="round" />

            {/* Cozy cat resting beside seller */}
            <path d="M98 190V164C98 150 108 140 121 140C134 140 144 150 144 164V190H98Z" fill="#27272A" />
            <path d="M104 142L108 124L118 136Z" fill="#27272A" />
            <path d="M138 142L134 124L124 136Z" fill="#27272A" />
            <circle cx="114" cy="148" r="2.2" fill="#FFFFFF" />
            <circle cx="128" cy="148" r="2.2" fill="#FFFFFF" />
        </svg>
    );
}

export function BuyerAvatarTile({ initials, tone = 'dark', className = '' }) {
    const bg =
        tone === 'dark'
            ? 'bg-[#18181B] text-white'
            : tone === 'slate'
              ? 'bg-[#3F3F46] text-white'
              : 'bg-[#D4D4D8] text-[#111111]';

    return (
        <div className={`flex items-center justify-center font-semibold tracking-tight ${bg} ${className}`}>
            {initials}
        </div>
    );
}
