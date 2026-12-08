import React from 'react';

export function HeroSceneVisual({ className = '' }) {
    return (
        <svg
            viewBox="0 0 560 460"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            role="img"
            aria-label="Ilustrasi sudut perawatan hewan peliharaan di ruang terang"
        >
            <rect width="560" height="460" fill="#EAECEF" />
            <rect x="0" y="340" width="560" height="120" fill="#E0E3E7" />
            <rect x="348" y="42" width="164" height="252" rx="8" fill="#F4F5F7" />
            <line x1="430" y1="42" x2="430" y2="294" stroke="#E2E5EA" strokeWidth="2" />
            <line x1="348" y1="168" x2="512" y2="168" stroke="#E2E5EA" strokeWidth="2" />
            <polygon points="348,42 512,42 365,340 175,340" fill="#FFFFFF" fillOpacity="0.34" />

            <ellipse cx="220" cy="348" rx="116" ry="26" fill="#D5D8DD" />
            <rect x="114" y="298" width="212" height="52" rx="26" fill="#F8F9FA" stroke="#D4D7DC" strokeWidth="2" />
            <ellipse cx="220" cy="306" rx="92" ry="18" fill="#EEF0F3" />

            <path
                d="M174 298C166 264 176 232 198 214C202 194 201 174 209 162C214 155 220 164 224 172C232 170 242 170 250 173C255 164 261 156 266 162C273 172 271 192 269 208C289 224 298 256 292 292C289 306 274 312 252 312H194C181 312 176 306 174 298Z"
                fill="#1F2227"
            />
            <path
                d="M286 294C314 294 334 281 334 264C334 252 322 248 312 254"
                stroke="#1F2227"
                strokeWidth="14"
                strokeLinecap="round"
            />
            <path d="M225 198C228 201 232 201 235 198" stroke="#F8F9FA" strokeWidth="2" strokeLinecap="round" />
            <path d="M245 198C248 201 252 201 255 198" stroke="#F8F9FA" strokeWidth="2" strokeLinecap="round" />

            <ellipse cx="412" cy="356" rx="42" ry="9" fill="#D2D5DA" />
            <rect x="380" y="328" width="64" height="24" rx="4" fill="#C9B9A6" />
            <path d="M376 312H448L442 332C441 336 437 338 433 338H391C387 338 383 336 382 332L376 312Z" fill="#FFFFFF" stroke="#D8DBE0" strokeWidth="2" />
            <ellipse cx="412" cy="312" rx="36" ry="7" fill="#F1F3F5" stroke="#D8DBE0" strokeWidth="1.5" />

            <rect x="52" y="138" width="94" height="10" rx="5" fill="#D3D6DC" />
            <rect x="70" y="92" width="24" height="46" rx="5" fill="#FFFFFF" stroke="#D4D7DC" strokeWidth="1.5" />
            <rect x="76" y="83" width="12" height="9" rx="2" fill="#111111" />
            <rect x="104" y="106" width="28" height="32" rx="4" fill="#C9B9A6" />
        </svg>
    );
}

export function CollectionBannerVisual({ className = '' }) {
    return (
        <svg
            viewBox="0 0 480 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            role="img"
            aria-label="Perlengkapan dan perawatan hewan Animora"
        >
            <rect width="480" height="220" fill="#EAECEF" />
            <rect x="34" y="136" width="134" height="46" rx="10" fill="#D4D8DF" />
            <rect x="44" y="122" width="114" height="34" rx="8" fill="#E1E4E8" stroke="#CFD3DA" strokeWidth="1.5" />
            <path d="M198 144H284L276 176C275 180 271 182 267 182H215C211 182 207 180 206 176L198 144Z" fill="#FFFFFF" stroke="#D4D7DC" strokeWidth="1.5" />
            <ellipse cx="241" cy="144" rx="43" ry="8" fill="#F4F5F7" stroke="#D4D7DC" strokeWidth="1.5" />
            <rect x="314" y="94" width="44" height="88" rx="8" fill="#FFFFFF" stroke="#D4D7DC" strokeWidth="1.5" />
            <rect x="326" y="76" width="20" height="18" rx="4" fill="#111111" />
            <rect x="320" y="118" width="32" height="42" rx="4" fill="#F2F3F5" />
            <line x1="336" y1="128" x2="336" y2="144" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="328" y1="136" x2="344" y2="136" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
            <defs>
                <linearGradient id="bannerFade" x1="340" y1="0" x2="480" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#EAECEF" stopOpacity="0" />
                    <stop offset="1" stopColor="#EAECEF" stopOpacity="1" />
                </linearGradient>
            </defs>
            <rect x="340" y="0" width="140" height="220" fill="url(#bannerFade)" />
        </svg>
    );
}

export function ProductVisual({ type, className = '' }) {
    switch (type) {
        case 'food-cat':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="262" rx="74" ry="12" fill="#D5D8DE" />
                    <path d="M98 76C98 68 104 62 112 62H208C216 62 222 68 222 76L230 246C230 254 224 260 216 260H104C96 260 90 254 90 246L98 76Z" fill="#FFFFFF" stroke="#D4D7DD" strokeWidth="2" />
                    <rect x="102" y="74" width="116" height="12" rx="4" fill="#1F2227" />
                    <rect x="108" y="116" width="104" height="72" rx="8" fill="#F4F5F7" />
                    <circle cx="160" cy="148" r="18" fill="#1F2227" />
                    <path d="M150 138L154 128L160 134L166 128L170 138" fill="#1F2227" />
                    <rect x="128" y="208" width="64" height="6" rx="3" fill="#D5D8DE" />
                </svg>
            );
        case 'food-dog':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="264" rx="78" ry="12" fill="#D5D8DE" />
                    <rect x="92" y="62" width="136" height="198" rx="14" fill="#D8CBB8" stroke="#C5B6A0" strokeWidth="2" />
                    <rect x="92" y="62" width="136" height="24" rx="8" fill="#23262B" />
                    <rect x="108" y="114" width="104" height="92" rx="8" fill="#FFFFFF" />
                    <rect x="124" y="138" width="72" height="10" rx="5" fill="#23262B" />
                    <rect x="134" y="158" width="52" height="7" rx="3.5" fill="#A1A6AE" />
                    <rect x="138" y="174" width="44" height="7" rx="3.5" fill="#C9CDD4" />
                </svg>
            );
        case 'food-bird':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="262" rx="64" ry="11" fill="#D5D8DE" />
                    <rect x="108" y="84" width="104" height="174" rx="16" fill="#F8F9FA" stroke="#D2D5DB" strokeWidth="2" />
                    <rect x="122" y="116" width="76" height="68" rx="8" fill="#E8ECE7" />
                    <circle cx="160" cy="148" r="16" fill="#5D6B58" />
                    <path d="M174 146L185 150L174 154Z" fill="#23262B" />
                    <rect x="128" y="206" width="64" height="7" rx="3.5" fill="#C9CDD4" />
                </svg>
            );
        case 'medicine-dropper':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="260" rx="56" ry="10" fill="#D5D8DE" />
                    <rect x="120" y="122" width="80" height="134" rx="12" fill="#8D5B34" stroke="#704523" strokeWidth="2" />
                    <rect x="138" y="96" width="44" height="28" rx="4" fill="#9E6A41" />
                    <rect x="134" y="76" width="52" height="22" rx="4" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="1.5" />
                    <path d="M148 76V58C148 51 153 46 160 46C167 46 172 51 172 58V76H148Z" fill="#1F2227" />
                    <rect x="126" y="148" width="68" height="78" rx="4" fill="#FFFFFF" />
                    <line x1="160" y1="164" x2="160" y2="184" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="150" y1="174" x2="170" y2="174" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <rect x="138" y="198" width="44" height="5" rx="2.5" fill="#9CA3AF" />
                    <rect x="144" y="208" width="32" height="4" rx="2" fill="#D1D5DB" />
                </svg>
            );
        case 'medicine-tube':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="260" rx="54" ry="10" fill="#D5D8DE" />
                    <path d="M114 70H206L194 224H126L114 70Z" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
                    <rect x="114" y="64" width="92" height="12" rx="3" fill="#E2E5EA" stroke="#CBD0D8" strokeWidth="1.5" />
                    <rect x="142" y="224" width="36" height="30" rx="4" fill="#1F2227" />
                    <rect x="130" y="106" width="60" height="72" rx="4" fill="#F4F5F7" />
                    <line x1="160" y1="120" x2="160" y2="140" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="150" y1="130" x2="170" y2="130" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <rect x="140" y="154" width="40" height="5" rx="2.5" fill="#9CA3AF" />
                </svg>
            );
        case 'medicine-ear':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="262" rx="52" ry="9" fill="#D5D8DE" />
                    <rect x="122" y="114" width="76" height="144" rx="14" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
                    <path d="M148 114L154 62H166L172 114H148Z" fill="#1F2227" />
                    <rect x="130" y="146" width="60" height="74" rx="6" fill="#F2F4F7" />
                    <line x1="160" y1="160" x2="160" y2="180" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="150" y1="170" x2="170" y2="170" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <rect x="140" y="194" width="40" height="5" rx="2.5" fill="#A1A6AE" />
                </svg>
            );
        case 'bed-linen':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="238" rx="108" ry="22" fill="#D4D7DD" />
                    <rect x="58" y="138" width="204" height="96" rx="48" fill="#CBD0D6" stroke="#B6BCC4" strokeWidth="2" />
                    <ellipse cx="160" cy="158" rx="86" ry="34" fill="#F6F7F9" stroke="#D8DCE2" strokeWidth="1.5" />
                    <ellipse cx="160" cy="166" rx="62" ry="20" fill="#E3E6EB" />
                </svg>
            );
        case 'bowl-ceramic':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="236" rx="86" ry="15" fill="#D4D7DD" />
                    <rect x="94" y="166" width="16" height="64" rx="4" fill="#C7B299" />
                    <rect x="210" y="166" width="16" height="64" rx="4" fill="#C7B299" />
                    <rect x="84" y="156" width="152" height="18" rx="6" fill="#D5C2AA" />
                    <path d="M98 122H222L210 162C208 168 202 172 195 172H125C118 172 112 168 110 162L98 122Z" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
                    <ellipse cx="160" cy="122" rx="62" ry="12" fill="#F3F4F6" stroke="#D2D5DB" strokeWidth="2" />
                </svg>
            );
        case 'collar-sage':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="240" rx="82" ry="14" fill="#D4D7DD" />
                    <circle cx="160" cy="148" r="68" stroke="#6E7F70" strokeWidth="22" />
                    <rect x="142" y="70" width="36" height="28" rx="6" fill="#1F2227" />
                    <rect x="151" y="206" width="18" height="34" rx="9" fill="#B59B7C" />
                </svg>
            );
        case 'carrier-travel':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="256" rx="96" ry="14" fill="#D4D7DD" />
                    <path d="M126 100C126 82 141 68 160 68C179 68 194 82 194 100" stroke="#1F2227" strokeWidth="8" strokeLinecap="round" />
                    <rect x="74" y="102" width="172" height="148" rx="22" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="92" y="124" width="136" height="84" rx="14" fill="#2B2F36" />
                    <line x1="120" y1="124" x2="120" y2="208" stroke="#474D57" strokeWidth="2" />
                    <line x1="160" y1="124" x2="160" y2="208" stroke="#474D57" strokeWidth="2" />
                    <line x1="200" y1="124" x2="200" y2="208" stroke="#474D57" strokeWidth="2" />
                    <line x1="92" y1="166" x2="228" y2="166" stroke="#474D57" strokeWidth="2" />
                </svg>
            );
        case 'grooming-brush':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="252" rx="74" ry="12" fill="#D4D7DD" />
                    <rect x="106" y="74" width="108" height="82" rx="18" fill="#D5C2AA" stroke="#BEA98E" strokeWidth="2" />
                    <rect x="118" y="86" width="84" height="58" rx="12" fill="#23262B" />
                    <rect x="148" y="156" width="24" height="90" rx="12" fill="#D5C2AA" stroke="#BEA98E" strokeWidth="2" />
                </svg>
            );
        case 'care-aqua':
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <ellipse cx="160" cy="258" rx="56" ry="10" fill="#D4D7DD" />
                    <rect x="116" y="96" width="88" height="156" rx="16" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="136" y="70" width="48" height="26" rx="6" fill="#1F2227" />
                    <rect x="126" y="132" width="68" height="72" rx="8" fill="#E3ECEF" />
                    <path d="M138 170C146 162 154 162 160 168C166 174 174 174 182 166" stroke="#4A6B78" strokeWidth="3" strokeLinecap="round" />
                </svg>
            );
        default:
            return (
                <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
                    <rect width="320" height="320" fill="#EAECEF" />
                    <rect x="96" y="96" width="128" height="128" rx="20" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
                </svg>
            );
    }
}
