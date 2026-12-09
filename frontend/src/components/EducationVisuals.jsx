import React from 'react';

const EDUCATION_PHOTO_MAP = {
    'edu-skin': '/images/education/edu-skin.jpg',
    'edu-medicine': '/images/education/edu-medicine.jpg',
    'edu-nutrition': '/images/education/edu-nutrition.jpg',
    'edu-ear': '/images/education/edu-ear.jpg',
    'edu-eye': '/images/education/edu-eye.jpg',
    'edu-dogfood': '/images/education/edu-dogfood.jpg',
    'edu-grooming': '/images/education/edu-grooming.jpg',
    'edu-carrier': '/images/education/edu-carrier.jpg',
    'edu-birdaqua': '/images/education/edu-birdaqua.jpg',
};

export function EducationVisual({ type, className = '' }) {
    const src = EDUCATION_PHOTO_MAP[type];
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
        <svg viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <rect width="400" height="260" fill="#EAECEF" />
            <rect x="136" y="74" width="128" height="112" rx="16" fill="#FFFFFF" stroke="#CFD3DA" strokeWidth="2" />
        </svg>
    );
}
