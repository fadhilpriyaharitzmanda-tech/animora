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
        <div
            className={`relative flex h-full w-full items-center justify-end overflow-hidden bg-transparent ${className}`}
            role="img"
            aria-label="Koleksi perlengkapan, pakan, dan obat hewan Animora"
        >
            <img
                src="/images/collection-banner.png"
                alt=""
                aria-hidden="true"
                className="h-[88%] w-auto max-w-none object-contain object-right pr-2 opacity-30 sm:h-[92%] sm:pr-5 sm:opacity-95 md:h-[94%] md:pr-8 md:opacity-100"
            />
        </div>
    );
}

const PRODUCT_PHOTO_MAP = {
    'food-cat': '/images/products/food-cat.jpg',
    'food-dog': '/images/products/food-dog.jpg',
    'food-bird': '/images/products/food-bird.jpg',
    'medicine-dropper': '/images/products/medicine-dropper.jpg',
    'medicine-tube': '/images/products/medicine-tube.jpg',
    'medicine-ear': '/images/products/medicine-ear.jpg',
    'bed-linen': '/images/products/bed-linen.jpg',
    'bowl-ceramic': '/images/products/bowl-ceramic.jpg',
    'collar-sage': '/images/products/collar-sage.jpg',
    'carrier-travel': '/images/products/carrier-travel.jpg',
    'grooming-brush': '/images/products/grooming-brush.jpg',
    'care-aqua': '/images/products/care-aqua.jpg',
};

export function ProductVisual({ type, imageUrl = null, className = '' }) {
    const src = imageUrl || PRODUCT_PHOTO_MAP[type];
    if (src) {
        return (
            <img
                src={src}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className={`h-full w-full object-cover object-center ${className}`}
            />
        );
    }

    return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
            <rect width="320" height="320" fill="#EAECEF" />
            <rect x="96" y="96" width="128" height="128" rx="20" fill="#FFFFFF" stroke="#D2D5DB" strokeWidth="2" />
        </svg>
    );
}
