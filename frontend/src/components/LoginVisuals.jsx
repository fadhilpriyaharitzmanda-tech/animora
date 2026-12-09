import React from 'react';

const ROLE_VISUAL_CONFIG = {
    admin: {
        src: '/images/login/login-admin.jpg',
        alt: 'Ilustrasi portal administrator dan kucing Animora',
        wrapperClass: 'overflow-hidden rounded-t-2xl',
        imgClass: 'h-full w-full object-cover object-top',
    },
    medicine_seller: {
        src: '/images/login/login-medicine.png',
        alt: 'Rangkaian obat hewan berlabel dokter Animora',
        wrapperClass: 'flex items-end justify-center',
        imgClass: 'h-full w-full object-contain object-bottom',
    },
    expert: {
        src: '/images/login/login-expert.png',
        alt: 'Dokter ahli pakar Animora',
        wrapperClass: 'flex items-end justify-center',
        imgClass: 'h-full w-full object-contain object-bottom',
    },
    seller: {
        src: '/images/login/login-seller.png',
        alt: 'Koleksi pakan, tas travel, dan kalung hewan toko Animora',
        wrapperClass: 'flex items-end justify-center',
        imgClass: 'h-full w-full object-contain object-bottom',
    },
    user: {
        src: '/images/login/login-user.png',
        alt: 'Anjing peliharaan sehat yang dirawat bersama Animora',
        wrapperClass: 'flex items-end justify-center',
        imgClass: 'h-full w-full object-contain object-bottom',
    },
};

export function LoginRoleVisual({ role = 'user', className = '' }) {
    const config = ROLE_VISUAL_CONFIG[role] || ROLE_VISUAL_CONFIG.user;

    return (
        <div className={`${config.wrapperClass} ${className}`}>
            <img src={config.src} alt={config.alt} className={config.imgClass} />
        </div>
    );
}
