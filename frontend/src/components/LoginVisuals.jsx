import React from 'react';

export function LoginRoleVisual({ role, className = '' }) {
    if (role === 'admin') {
        return (
            <svg
                viewBox="0 0 440 300"
                fill="none"
                preserveAspectRatio="xMidYMax meet"
                className={className}
                role="img"
                aria-label="Ilustrasi portal administrator dan kucing Animora"
            >
                {/* Admin verification console card */}
                <rect x="28" y="34" width="218" height="196" rx="18" fill="#1D1D21" stroke="#323238" strokeWidth="2" />
                <rect x="52" y="60" width="96" height="10" rx="5" fill="#FFFFFF" />
                <rect x="52" y="82" width="146" height="7" rx="3.5" fill="#737373" />
                <rect x="52" y="108" width="170" height="32" rx="8" fill="#27272C" />
                <circle cx="70" cy="124" r="7" fill="#22C55E" />
                <rect x="86" y="120" width="110" height="8" rx="4" fill="#E5E5E5" />
                <rect x="52" y="150" width="170" height="32" rx="8" fill="#27272C" />
                <circle cx="70" cy="166" r="7" fill="#FFFFFF" />
                <rect x="86" y="162" width="92" height="8" rx="4" fill="#A3A3A3" />
                <rect x="52" y="194" width="120" height="16" rx="8" fill="#323238" />

                {/* Large attentive cat beside the admin panel */}
                <ellipse cx="326" cy="292" rx="86" ry="12" fill="#09090B" />
                {/* Tail */}
                <path
                    d="M388 264C414 256 424 230 416 206C411 190 398 190 396 202"
                    stroke="#E4E4E7"
                    strokeWidth="16"
                    strokeLinecap="round"
                />
                {/* Body */}
                <path d="M262 296V208C262 168 288 142 324 142C360 142 386 168 386 208V296H262Z" fill="#F4F4F5" />
                <path d="M294 296V224C294 206 306 194 324 194C342 194 354 206 354 224V296H294Z" fill="#FFFFFF" />
                {/* Cat head & ears */}
                <path d="M276 110L286 58L318 88Z" fill="#E4E4E7" />
                <path d="M372 110L362 58L330 88Z" fill="#E4E4E7" />
                <path d="M284 102L290 72L310 90Z" fill="#D4D4D8" />
                <path d="M364 102L358 72L338 90Z" fill="#D4D4D8" />
                <ellipse cx="324" cy="118" rx="48" ry="42" fill="#F4F4F5" />
                {/* Glasses & eyes */}
                <circle cx="305" cy="116" r="11" stroke="#111111" strokeWidth="2.5" fill="#FFFFFF" />
                <circle cx="343" cy="116" r="11" stroke="#111111" strokeWidth="2.5" fill="#FFFFFF" />
                <line x1="316" y1="116" x2="332" y2="116" stroke="#111111" strokeWidth="2.5" />
                <circle cx="305" cy="116" r="4" fill="#111111" />
                <circle cx="343" cy="116" r="4" fill="#111111" />
                <polygon points="320,129 328,129 324,134" fill="#111111" />
                <path d="M316 138C319 142 323 142 324 138C325 142 329 142 332 138" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
            </svg>
        );
    }

    if (role === 'medicine_seller') {
        return (
            <svg
                viewBox="0 0 440 300"
                fill="none"
                preserveAspectRatio="xMidYMax meet"
                className={className}
                role="img"
                aria-label="Ilustrasi penjual obat hewan terverifikasi dan kucing"
            >
                {/* Ground shadow */}
                <ellipse cx="220" cy="292" rx="176" ry="12" fill="#D4D7DD" />

                {/* Large Veterinary Medicine Bottle */}
                <rect x="48" y="88" width="118" height="196" rx="18" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                <rect x="78" y="54" width="58" height="34" rx="8" fill="#111111" />
                <rect x="64" y="130" width="86" height="106" rx="10" fill="#F5F5F5" />
                <line x1="107" y1="152" x2="107" y2="188" stroke="#111111" strokeWidth="5.5" strokeLinecap="round" />
                <line x1="89" y1="170" x2="125" y2="170" stroke="#111111" strokeWidth="5.5" strokeLinecap="round" />
                <rect x="78" y="204" width="58" height="8" rx="4" fill="#737373" />
                <rect x="86" y="218" width="42" height="6" rx="3" fill="#A3A3A3" />

                {/* Large calm dog sitting beside medicine bottle */}
                <path d="M352 254C386 244 402 216 390 192" stroke="#23262B" strokeWidth="18" strokeLinecap="round" />
                <path d="M214 294V198C214 156 246 128 286 128C326 128 358 156 358 198V294H214Z" fill="#23262B" />
                <ellipse cx="286" cy="228" rx="36" ry="52" fill="#F4F5F7" />
                {/* Dog collar with doctor tag */}
                <rect x="242" y="140" width="88" height="14" rx="7" fill="#595959" />
                <circle cx="286" cy="160" r="9" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
                {/* Dog head & floppy ears */}
                <ellipse cx="236" cy="108" rx="18" ry="38" transform="rotate(14 236 108)" fill="#18181B" />
                <ellipse cx="336" cy="108" rx="18" ry="38" transform="rotate(-14 336 108)" fill="#18181B" />
                <ellipse cx="286" cy="98" rx="52" ry="46" fill="#2C3037" />
                <ellipse cx="286" cy="116" rx="28" ry="22" fill="#F4F5F7" />
                <circle cx="266" cy="92" r="6" fill="#FFFFFF" />
                <circle cx="306" cy="92" r="6" fill="#FFFFFF" />
                <circle cx="266" cy="92" r="3" fill="#111111" />
                <circle cx="306" cy="92" r="3" fill="#111111" />
                <ellipse cx="286" cy="110" rx="9" ry="6" fill="#111111" />
                <path d="M276 122C280 127 284 127 286 122C288 127 292 127 296 122" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
        );
    }

    if (role === 'expert') {
        return (
            <svg
                viewBox="0 0 440 300"
                fill="none"
                preserveAspectRatio="xMidYMax meet"
                className={className}
                role="img"
                aria-label="Ilustrasi ahli pakar hewan dan kucing peliharaan"
            >
                <ellipse cx="220" cy="292" rx="176" ry="12" fill="#D4D7DD" />

                {/* Large clinical stethoscope & expert card */}
                <rect x="40" y="40" width="170" height="106" rx="16" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
                <circle cx="72" cy="76" r="14" fill="#111111" />
                <path d="M66 76H78M72 70V82" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="96" y="66" width="94" height="10" rx="5" fill="#111111" />
                <rect x="96" y="84" width="68" height="7" rx="3.5" fill="#737373" />
                <rect x="58" y="108" width="134" height="18" rx="9" fill="#F3F4F6" />

                {/* Veterinarian / Expert character */}
                <circle cx="298" cy="74" r="30" fill="#E8BEA2" />
                <path d="M268 72C268 50 282 38 298 38C314 38 328 50 328 72C316 62 280 62 268 72Z" fill="#18181B" />
                <path d="M242 178C242 140 264 116 298 116C332 116 354 140 354 178V294H242V178Z" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
                {/* Stethoscope around neck */}
                <path d="M276 118C276 156 320 156 320 118" stroke="#111111" strokeWidth="4" strokeLinecap="round" />
                <circle cx="298" cy="160" r="8" fill="#111111" />

                {/* Large happy cat in front */}
                <path d="M126 294V212C126 176 150 152 184 152C218 152 242 176 242 212V294H126Z" fill="#1F2227" />
                <path d="M140 144L148 98L178 124Z" fill="#1F2227" />
                <path d="M228 144L220 98L190 124Z" fill="#1F2227" />
                <ellipse cx="184" cy="152" rx="46" ry="40" fill="#2A2E35" />
                <circle cx="166" cy="148" r="5" fill="#FFFFFF" />
                <circle cx="202" cy="148" r="5" fill="#FFFFFF" />
                <polygon points="180,160 188,160 184,165" fill="#FFFFFF" />
                <path d="M174 170C178 175 182 175 184 170C186 175 190 175 194 170" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                {/* Whiskers */}
                <line x1="126" y1="154" x2="152" y2="158" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
                <line x1="124" y1="166" x2="152" y2="166" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
                <line x1="216" y1="158" x2="242" y2="154" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
                <line x1="216" y1="166" x2="244" y2="166" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
            </svg>
        );
    }

    if (role === 'seller') {
        return (
            <svg
                viewBox="0 0 440 300"
                fill="none"
                preserveAspectRatio="xMidYMax meet"
                className={className}
                role="img"
                aria-label="Ilustrasi penjual perlengkapan dan makanan hewan"
            >
                <ellipse cx="220" cy="292" rx="176" ry="12" fill="#D4D7DD" />

                {/* Large pet food pouch + ceramic bowl */}
                <path d="M46 106C46 94 56 84 68 84H168C180 84 190 94 190 106L200 290H36L46 106Z" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                <rect x="52" y="98" width="132" height="16" rx="5" fill="#111111" />
                <rect x="64" y="138" width="108" height="84" rx="10" fill="#F4F5F7" />
                <circle cx="118" cy="176" r="22" fill="#111111" />
                <path d="M106 164L111 150L118 158L125 150L130 164" fill="#111111" />

                {/* Curious cat sitting beside food pack */}
                <path d="M350 264C384 258 400 232 390 206" stroke="#1F2227" strokeWidth="16" strokeLinecap="round" />
                <path d="M226 294V202C226 162 254 134 292 134C330 134 358 162 358 202V294H226Z" fill="#23262B" />
                <path d="M244 128L254 74L286 104Z" fill="#23262B" />
                <path d="M340 128L330 74L298 104Z" fill="#23262B" />
                <ellipse cx="292" cy="136" rx="50" ry="44" fill="#2C3037" />
                <circle cx="272" cy="132" r="5.5" fill="#FFFFFF" />
                <circle cx="312" cy="132" r="5.5" fill="#FFFFFF" />
                <polygon points="287,144 297,144 292,150" fill="#FFFFFF" />
                <path d="M282 156C286 161 290 161 292 156C294 161 298 161 302 156" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />

                {/* Ceramic pet bowl in front */}
                <path d="M168 256H268L258 292H178L168 256Z" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
                <ellipse cx="218" cy="256" rx="50" ry="9" fill="#E5E7EB" stroke="#CFD3DA" strokeWidth="1.5" />
            </svg>
        );
    }

    // Default: user (Large cozy cat & puppy portrait filling the panel)
    return (
        <svg
            viewBox="0 0 440 300"
            fill="none"
            preserveAspectRatio="xMidYMax meet"
            className={className}
            role="img"
            aria-label="Ilustrasi kucing dan anjing peliharaan Animora"
        >
            <ellipse cx="220" cy="292" rx="184" ry="12" fill="#D4D7DD" />

            {/* Cozy round pet bed base */}
            <rect x="44" y="226" width="352" height="68" rx="34" fill="#D5D9E0" />
            <ellipse cx="220" cy="236" rx="156" ry="26" fill="#FFFFFF" stroke="#C8CDD5" strokeWidth="2" />

            {/* Large Fluffy Cat (Left-Center) */}
            <path d="M74 236C52 222 44 196 56 176" stroke="#1F2227" strokeWidth="16" strokeLinecap="round" />
            <path d="M84 250V176C84 134 114 106 154 106C194 106 224 134 224 176V250H84Z" fill="#1F2227" />
            <ellipse cx="154" cy="204" rx="34" ry="42" fill="#F4F5F7" />
            {/* Cat ears & head */}
            <path d="M104 108L114 48L148 84Z" fill="#1F2227" />
            <path d="M204 108L194 48L160 84Z" fill="#1F2227" />
            <path d="M113 98L119 64L140 84Z" fill="#D4D7DD" />
            <path d="M195 98L189 64L168 84Z" fill="#D4D7DD" />
            <ellipse cx="154" cy="114" rx="54" ry="46" fill="#2A2E35" />
            <circle cx="134" cy="110" r="6" fill="#FFFFFF" />
            <circle cx="174" cy="110" r="6" fill="#FFFFFF" />
            <circle cx="135" cy="110" r="2.5" fill="#111111" />
            <circle cx="175" cy="110" r="2.5" fill="#111111" />
            <polygon points="149,122 159,122 154,128" fill="#FFFFFF" />
            <path d="M144 134C148 139 152 139 154 134C156 139 160 139 164 134" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
            {/* Cat whiskers */}
            <line x1="90" y1="116" x2="118" y2="120" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
            <line x1="88" y1="128" x2="118" y2="128" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
            <line x1="190" y1="120" x2="218" y2="116" stroke="#737373" strokeWidth="2" strokeLinecap="round" />
            <line x1="190" y1="128" x2="220" y2="128" stroke="#737373" strokeWidth="2" strokeLinecap="round" />

            {/* Friendly Cream Puppy (Right) */}
            <path d="M232 252V188C232 150 260 124 298 124C336 124 364 150 364 188V252H232Z" fill="#C9B9A6" />
            <ellipse cx="298" cy="212" rx="30" ry="36" fill="#F8F9FA" />
            {/* Collar */}
            <rect x="260" y="142" width="76" height="12" rx="6" fill="#111111" />
            {/* Floppy puppy ears */}
            <ellipse cx="246" cy="116" rx="18" ry="34" transform="rotate(14 246 116)" fill="#A8947C" />
            <ellipse cx="350" cy="116" rx="18" ry="34" transform="rotate(-14 350 116)" fill="#A8947C" />
            {/* Puppy head */}
            <ellipse cx="298" cy="108" rx="48" ry="42" fill="#D5C5B2" />
            <ellipse cx="298" cy="124" rx="24" ry="18" fill="#F8F9FA" />
            <circle cx="280" cy="102" r="5" fill="#111111" />
            <circle cx="316" cy="102" r="5" fill="#111111" />
            <ellipse cx="298" cy="118" rx="8" ry="5.5" fill="#111111" />
            <path d="M289 128C293 133 296 133 298 128C300 133 303 133 307 128" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />

            {/* Elevated Ceramic Bowl in foreground */}
            <path d="M180 250H264L256 286H188L180 250Z" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
            <ellipse cx="222" cy="250" rx="42" ry="8" fill="#EAECEF" stroke="#CFD3DA" strokeWidth="1.5" />
        </svg>
    );
}
