import React from 'react';

export function ExpertsHeroVisual({ className = '' }) {
    return (
        <svg viewBox="0 0 920 340" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <rect width="920" height="340" fill="#232220" />
            <circle cx="770" cy="70" r="180" fill="#322F2C" />
            {/* Warm sunlit background window */}
            <rect x="640" y="34" width="210" height="240" rx="14" fill="#3D3935" />
            <line x1="745" y1="34" x2="745" y2="274" stroke="#232220" strokeWidth="3" />
            <line x1="640" y1="154" x2="850" y2="154" stroke="#232220" strokeWidth="3" />

            {/* Veterinarian consulting on right */}
            <circle cx="670" cy="112" r="38" fill="#E8BEA2" />
            <path d="M632 108C632 82 648 68 670 68C692 68 708 82 708 108C694 94 646 94 632 108Z" fill="#18181B" />
            <path d="M600 240C600 194 628 164 670 164C712 164 740 194 740 240V340H600V240Z" fill="#E5E0D8" />
            {/* Stethoscope */}
            <path d="M644 166C644 214 696 214 696 166" stroke="#111111" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="670" cy="218" r="9" fill="#111111" />
            {/* Tablet held */}
            <rect x="556" y="218" width="96" height="68" rx="10" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
            <rect x="570" y="234" width="56" height="8" rx="4" fill="#111111" />
            <rect x="570" y="250" width="42" height="6" rx="3" fill="#737373" />

            {/* Cozy cat resting on desk */}
            <path d="M472 340V272C472 246 490 228 514 228C538 228 556 246 556 272V340H472Z" fill="#18181B" />
            <path d="M482 224L488 188L510 208Z" fill="#18181B" />
            <path d="M546 224L540 188L518 208Z" fill="#18181B" />
            <ellipse cx="514" cy="230" rx="34" ry="30" fill="#27272A" />
            <circle cx="500" cy="226" r="4" fill="#FFFFFF" />
            <circle cx="528" cy="226" r="4" fill="#FFFFFF" />

            {/* Left gradient scrim so white text is always high contrast */}
            <defs>
                <linearGradient id="expertsHeroScrim" x1="0" y1="0" x2="640" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#18181B" stopOpacity="0.95" />
                    <stop offset="0.7" stopColor="#18181B" stopOpacity="0.78" />
                    <stop offset="1" stopColor="#18181B" stopOpacity="0" />
                </linearGradient>
            </defs>
            <rect x="0" y="0" width="640" height="340" fill="url(#expertsHeroScrim)" />
        </svg>
    );
}

export function ExpertPortraitVisual({ variant = 'expert-nadia', className = '' }) {
    const palettes = {
        'expert-nadia': { bg: '#EAECEF', coat: '#FFFFFF', hair: '#1F2227', skin: '#ECC1A4', pet: '#27272A' },
        'expert-bagus': { bg: '#DCE3E6', coat: '#FFFFFF', hair: '#18181B', skin: '#D9A787', pet: '#C9B9A6' },
        'expert-raka': { bg: '#E6E2DC', coat: '#27272A', hair: '#111111', skin: '#E2B294', pet: '#B59B7C' },
        'expert-clara': { bg: '#EAECEF', coat: '#FFFFFF', hair: '#3F2E26', skin: '#F2C9B0', pet: '#1F2227' },
        'expert-hendra': { bg: '#E4E7EB', coat: '#18181B', hair: '#27272A', skin: '#DCAC8C', pet: '#A8947C' },
        'expert-mira': { bg: '#E5EAE6', coat: '#FFFFFF', hair: '#1F2227', skin: '#EDC3A7', pet: '#5D6B58' },
    };

    const p = palettes[variant] || palettes['expert-nadia'];

    return (
        <svg viewBox="0 0 320 240" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <rect width="320" height="240" fill={p.bg} />
            <circle cx="160" cy="84" r="34" fill={p.skin} />
            <path d="M126 80C126 56 140 44 160 44C180 44 194 56 194 80C182 68 138 68 126 80Z" fill={p.hair} />
            <path d="M98 206C98 160 124 134 160 134C196 134 222 160 222 206V240H98V206Z" fill={p.coat} />
            {/* Stethoscope / Collar cue */}
            <path d="M138 136C138 172 182 172 182 136" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="160" cy="175" r="6" fill="#111111" />
            {/* Companion animal silhouette at bottom corner */}
            <path d="M214 240V196C214 176 228 164 246 164C264 164 278 176 278 196V240H214Z" fill={p.pet} />
            <path d="M222 166L228 142L242 158Z" fill={p.pet} />
            <path d="M270 166L264 142L250 158Z" fill={p.pet} />
        </svg>
    );
}
