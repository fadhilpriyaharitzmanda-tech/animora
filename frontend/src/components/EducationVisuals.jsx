import React from 'react';

export function EducationVisual({ type, darkMood = false, className = '' }) {
    if (darkMood || type === 'edu-skin') {
        return (
            <svg viewBox="0 0 640 420" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                <rect width="640" height="420" fill="#2A2D32" />
                <circle cx="510" cy="95" r="140" fill="#363A42" />
                {/* Architectural sunlit window on dark scene */}
                <rect x="380" y="34" width="180" height="240" rx="12" fill="#3B4048" />
                <line x1="470" y1="34" x2="470" y2="274" stroke="#2A2D32" strokeWidth="3" />
                <line x1="380" y1="154" x2="560" y2="154" stroke="#2A2D32" strokeWidth="3" />

                {/* Pet care cushion & attentive cat */}
                <ellipse cx="320" cy="340" rx="185" ry="30" fill="#1F2227" />
                <rect x="160" y="276" width="320" height="68" rx="34" fill="#464B54" />

                {/* Cat */}
                <path d="M242 294V208C242 164 274 134 318 134C362 134 394 164 394 208V294H242Z" fill="#15171A" />
                <path d="M262 126L274 72L310 104Z" fill="#15171A" />
                <path d="M374 126L362 72L326 104Z" fill="#15171A" />
                <ellipse cx="318" cy="138" rx="54" ry="46" fill="#1E2025" />
                <circle cx="298" cy="134" r="6" fill="#FFFFFF" />
                <circle cx="338" cy="134" r="6" fill="#FFFFFF" />
                <polygon points="313,146 323,146 318,152" fill="#FFFFFF" />

                {/* Grooming brush beside cat */}
                <rect x="444" y="294" width="76" height="36" rx="10" fill="#D5C2AA" />
                <rect x="420" y="306" width="28" height="12" rx="6" fill="#D5C2AA" />
            </svg>
        );
    }

    switch (type) {
        case 'edu-medicine':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="222" rx="124" ry="14" fill="#D5D8DE" />
                    <rect x="114" y="88" width="74" height="130" rx="12" fill="#8D5B34" />
                    <rect x="128" y="54" width="46" height="34" rx="6" fill="#111111" />
                    <rect x="122" y="120" width="58" height="68" rx="6" fill="#FFFFFF" />
                    <line x1="151" y1="138" x2="151" y2="162" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="139" y1="150" x2="163" y2="150" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />

                    {/* Veterinary card */}
                    <rect x="210" y="74" width="96" height="144" rx="12" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="226" y="98" width="64" height="10" rx="5" fill="#111111" />
                    <rect x="226" y="122" width="52" height="7" rx="3.5" fill="#737373" />
                    <rect x="226" y="138" width="60" height="7" rx="3.5" fill="#A3A3A3" />
                    <rect x="226" y="164" width="64" height="32" rx="8" fill="#F5F5F5" />
                </svg>
            );
        case 'edu-nutrition':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="224" rx="134" ry="14" fill="#D5D8DE" />
                    <path d="M98 68C98 58 106 50 116 50H198C208 50 216 58 216 68L224 218H90L98 68Z" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="104" y="64" width="106" height="12" rx="4" fill="#111111" />
                    <circle cx="157" cy="128" r="22" fill="#111111" />
                    <path d="M236 168H320L310 216H246L236 168Z" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <ellipse cx="278" cy="168" rx="42" ry="8" fill="#E5E7EB" stroke="#CFD3DA" strokeWidth="1.5" />
                </svg>
            );
        case 'edu-ear':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="224" rx="124" ry="14" fill="#D5D8DE" />
                    <ellipse cx="144" cy="144" rx="16" ry="38" transform="rotate(14 144 144)" fill="#23262B" />
                    <ellipse cx="236" cy="144" rx="16" ry="38" transform="rotate(-14 236 144)" fill="#23262B" />
                    <ellipse cx="190" cy="134" rx="46" ry="42" fill="#32363E" />
                    <ellipse cx="190" cy="150" rx="24" ry="18" fill="#F4F5F7" />
                    <circle cx="174" cy="128" r="4.5" fill="#FFFFFF" />
                    <circle cx="206" cy="128" r="4.5" fill="#FFFFFF" />
                    <rect x="266" y="106" width="54" height="110" rx="10" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <path d="M284 106L290 68H296L302 106H284Z" fill="#111111" />
                </svg>
            );
        case 'edu-eye':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="222" rx="120" ry="13" fill="#D5D8DE" />
                    <path d="M126 112L134 62L168 92Z" fill="#1F2227" />
                    <path d="M234 112L226 62L192 92Z" fill="#1F2227" />
                    <ellipse cx="180" cy="134" rx="54" ry="46" fill="#2A2E35" />
                    <circle cx="160" cy="128" r="9" fill="#FFFFFF" />
                    <circle cx="200" cy="128" r="9" fill="#FFFFFF" />
                    <circle cx="160" cy="128" r="4" fill="#111111" />
                    <circle cx="200" cy="128" r="4" fill="#111111" />
                    <rect x="262" y="114" width="56" height="100" rx="10" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <line x1="290" y1="146" x2="290" y2="174" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="276" y1="160" x2="304" y2="160" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
            );
        case 'edu-dogfood':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="222" rx="130" ry="14" fill="#D5D8DE" />
                    <rect x="116" y="48" width="118" height="170" rx="14" fill="#D8CBB8" />
                    <rect x="116" y="48" width="118" height="22" rx="8" fill="#111111" />
                    <rect x="134" y="96" width="82" height="72" rx="8" fill="#FFFFFF" />
                    <rect x="252" y="150" width="68" height="68" rx="16" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                </svg>
            );
        case 'edu-grooming':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="220" rx="124" ry="13" fill="#D5D8DE" />
                    <rect x="128" y="64" width="94" height="72" rx="16" fill="#D5C2AA" />
                    <rect x="138" y="74" width="74" height="52" rx="10" fill="#1F2227" />
                    <rect x="164" y="136" width="22" height="78" rx="11" fill="#D5C2AA" />
                    <rect x="248" y="114" width="54" height="100" rx="12" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="264" y="94" width="22" height="20" rx="4" fill="#111111" />
                </svg>
            );
        case 'edu-carrier':
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="222" rx="132" ry="14" fill="#D5D8DE" />
                    <path d="M168 88C168 72 182 60 200 60C218 60 232 72 232 88" stroke="#111111" strokeWidth="7" strokeLinecap="round" />
                    <rect x="108" y="90" width="184" height="128" rx="20" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="126" y="110" width="148" height="76" rx="12" fill="#23262B" />
                </svg>
            );
        default:
            return (
                <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                    <rect width="400" height="260" fill="#EAECEF" />
                    <ellipse cx="200" cy="222" rx="120" ry="13" fill="#D5D8DE" />
                    <rect x="108" y="84" width="84" height="134" rx="14" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <circle cx="150" cy="138" r="18" fill="#5D6B58" />
                    <rect x="218" y="98" width="76" height="120" rx="14" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                    <rect x="234" y="76" width="44" height="22" rx="5" fill="#111111" />
                </svg>
            );
    }
}
