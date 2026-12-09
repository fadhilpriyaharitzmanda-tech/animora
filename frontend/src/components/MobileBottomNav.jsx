import React from 'react';
import {
    CameraIcon,
    ChatIcon,
    FileTextIcon,
    GridIcon,
    HomeIcon,
    UserIcon,
} from './Icons';

export default function MobileBottomNav({
    activePage,
    currentUser,
    onNavigate,
    onOpenAiScan,
    onOpenLogin,
    onOpenAccountSheet,
}) {
    const isProfile = activePage === 'login' || activePage === 'register' || activePage === 'orders';

    const tabs = [
        {
            id: 'home',
            label: 'Home',
            icon: HomeIcon,
            active: activePage === 'home',
            onClick: () => onNavigate('home'),
        },
        {
            id: 'catalog',
            label: 'Katalog',
            icon: GridIcon,
            active: activePage === 'catalog' || activePage === 'product-detail',
            onClick: () => onNavigate('catalog'),
        },
        {
            id: 'education',
            label: 'Edukasi',
            icon: FileTextIcon,
            active: activePage === 'education' || activePage === 'article-detail',
            onClick: () => onNavigate('education'),
        },
        {
            id: 'aiscan',
            label: 'Mora AI',
            icon: CameraIcon,
            active: activePage === 'ai-scan',
            onClick: onOpenAiScan,
        },
        {
            id: 'experts',
            label: 'Pakar',
            icon: ChatIcon,
            active: activePage === 'experts' || activePage === 'expert-detail',
            onClick: () => onNavigate('experts'),
        },
        {
            id: 'profile',
            label: currentUser ? 'Akun' : 'Masuk',
            icon: UserIcon,
            active: isProfile,
            onClick: currentUser ? onOpenAccountSheet : onOpenLogin,
        },
    ];

    return (
        <nav
            aria-label="Navigasi bawah mobile"
            className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-full border border-[#E5E5E5] bg-white px-2 py-1.5 shadow-[0_8px_28px_rgba(17,17,17,0.10)] md:hidden"
        >
            <div className="flex items-center justify-between gap-0.5">
                {tabs.map((tab) => {
                    const IconComp = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={tab.onClick}
                            aria-label={tab.label}
                            aria-current={tab.active ? 'page' : undefined}
                            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full transition-all ${
                                tab.active
                                    ? 'bg-[#18181B] px-3.5 text-white'
                                    : 'min-w-[38px] px-2 text-[#18181B] hover:bg-[#F5F5F5]'
                            }`}
                        >
                            <IconComp className="h-[18px] w-[18px] shrink-0" />
                            {tab.active && (
                                <span className="whitespace-nowrap text-[11.5px] font-semibold tracking-tight">
                                    {tab.label}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
