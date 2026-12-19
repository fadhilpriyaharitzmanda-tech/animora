import React, { useEffect, useRef, useState } from 'react';
import { BagIcon, BellIcon, ChevronDownIcon, MenuIcon, SearchIcon, UserIcon } from './Icons';

export default function Header({
    headerRef,
    activePage,
    currentUser,
    onNavigate,
    onOpenMenu,
    onOpenAiScan,
    onOpenCart,
    onOpenLogin,
    onLogout,
    onOpenNotifications,
    unreadNotificationsCount = 0,
    cartCount,
    cartBump,
    searchQuery,
    onSearchChange,
}) {
    const [accountMenuOpen, setAccountMenuOpen] = useState(false);
    const accountMenuRef = useRef(null);
    const catalogSearchRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
                setAccountMenuOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setAccountMenuOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const handleQuickSearchClick = () => {
        if (activePage !== 'catalog') {
            onNavigate('catalog');
        }
        window.setTimeout(() => {
            catalogSearchRef.current?.focus();
        }, 60);
    };

    const userInitials = (currentUser?.name || 'U')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

    const roleDashboardConfig =
        currentUser?.role === 'seller' || currentUser?.role === 'medicine_seller'
            ? {
                  page: 'seller-dashboard',
                  label: currentUser.role === 'medicine_seller' ? 'Dashboard Apotek' : 'Dashboard Toko',
              }
            : currentUser?.role === 'expert'
              ? { page: 'expert-dashboard', label: 'Dashboard Pakar' }
              : currentUser?.role === 'admin'
                ? { page: 'admin-dashboard', label: 'Panel Admin' }
                : null;

    return (
        <header
            ref={headerRef}
            className="fixed top-0 inset-x-0 z-40 w-full border-b border-[#E5E5E5] bg-white"
        >
            <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:px-12">
                {/* Row 1: Fixed utility & main navigation bar (clean 64px single row) */}
                <div className="relative z-30 flex h-16 items-center justify-between gap-3">
                    <div className="hidden items-center gap-3 md:flex">
                        <button
                            type="button"
                            onClick={onOpenMenu}
                            aria-label="Buka menu navigasi"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                        >
                            <MenuIcon className="h-5 w-5" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigate('home')}
                        aria-label="Beranda Animora"
                        className="inline-flex items-center py-1"
                    >
                        <img
                            src="/images/animora-logo.png"
                            alt="animora"
                            className="h-7 w-auto object-contain mix-blend-multiply sm:h-8"
                        />
                    </button>

                    <div className="flex items-center gap-1 sm:gap-1.5">
                        <nav aria-label="Navigasi utama" className="hidden items-center gap-5 lg:gap-6 md:mr-3 md:flex">
                            <button
                                type="button"
                                onClick={() => onNavigate('home')}
                                aria-current={activePage === 'home' ? 'page' : undefined}
                                className={`text-[13.5px] whitespace-nowrap transition-colors ${
                                    activePage === 'home'
                                        ? 'font-semibold text-[#111111] underline underline-offset-4'
                                        : 'font-medium text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                Home
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('catalog')}
                                aria-current={activePage === 'catalog' ? 'page' : undefined}
                                className={`text-[13.5px] whitespace-nowrap transition-colors ${
                                    activePage === 'catalog'
                                        ? 'font-semibold text-[#111111] underline underline-offset-4'
                                        : 'font-medium text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                Katalog
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('education')}
                                aria-current={activePage === 'education' ? 'page' : undefined}
                                className={`text-[13.5px] whitespace-nowrap transition-colors ${
                                    activePage === 'education'
                                        ? 'font-semibold text-[#111111] underline underline-offset-4'
                                        : 'font-medium text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                Edukasi
                            </button>
                            <button
                                type="button"
                                onClick={onOpenAiScan}
                                className="text-[13.5px] font-medium whitespace-nowrap text-[#595959] transition-colors hover:text-[#111111]"
                            >
                                Mora AI
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('experts')}
                                aria-current={activePage === 'experts' ? 'page' : undefined}
                                className={`text-[13.5px] whitespace-nowrap transition-colors ${
                                    activePage === 'experts'
                                        ? 'font-semibold text-[#111111] underline underline-offset-4'
                                        : 'font-medium text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                Pakar
                            </button>
                        </nav>

                        {activePage !== 'catalog' && (
                            <button
                                type="button"
                                onClick={handleQuickSearchClick}
                                aria-label="Cari produk di katalog"
                                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                            >
                                <SearchIcon className="h-[18px] w-[18px]" />
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={onOpenNotifications}
                            aria-label="Informasi dan status REST API Animora"
                            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                        >
                            <BellIcon className="h-[18px] w-[18px]" />
                            {unreadNotificationsCount > 0 && (
                                <span className="absolute top-1.5 right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-semibold text-white">
                                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                                </span>
                            )}
                        </button>

                        <button
                            id="animora-header-cart-btn"
                            type="button"
                            onClick={onOpenCart}
                            aria-label={`Buka keranjang belanja${cartCount > 0 ? `, ${cartCount} barang` : ''}`}
                            className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition-transform hover:bg-[#F5F5F5] ${
                                cartBump ? 'scale-115 bg-[#F5F5F5]' : ''
                            }`}
                        >
                            <BagIcon className="h-[18px] w-[18px]" />
                            {cartCount > 0 && (
                                <span className="absolute top-1.5 right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-semibold text-white">
                                    {cartCount}
                                </span>
                            )}
                        </button>

                        {currentUser ? (
                            <div ref={accountMenuRef} className="relative hidden pl-1 md:block">
                                <button
                                    type="button"
                                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                                    aria-expanded={accountMenuOpen}
                                    aria-haspopup="menu"
                                    className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white py-1 pr-3 pl-1.5 text-[12.5px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-[10px] font-semibold text-white">
                                        {userInitials}
                                    </span>
                                    <span className="max-w-[110px] truncate">{currentUser.roleLabel || currentUser.name}</span>
                                    <ChevronDownIcon className="h-3.5 w-3.5 text-[#595959]" />
                                </button>

                                {accountMenuOpen && (
                                    <div
                                        role="menu"
                                        className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[#E5E5E5] bg-white p-2 shadow-[0_12px_32px_rgba(17,17,17,0.10)]"
                                    >
                                        <div className="border-b border-[#F0F0F0] px-3 py-2.5">
                                            <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                {currentUser.name}
                                            </p>
                                            <p className="truncate text-[11.5px] text-[#595959]">
                                                {currentUser.roleLabel} · {currentUser.email}
                                            </p>
                                        </div>

                                        <div className="mt-1.5 space-y-0.5">
                                            {roleDashboardConfig && (
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    onClick={() => {
                                                        setAccountMenuOpen(false);
                                                        onNavigate(roleDashboardConfig.page);
                                                    }}
                                                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[12.5px] font-semibold text-[#111111] hover:bg-[#F5F5F5]"
                                                >
                                                    <span>{roleDashboardConfig.label}</span>
                                                    <span className="text-[11px] text-[#595959]">Panel</span>
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setAccountMenuOpen(false);
                                                    onNavigate('profile');
                                                }}
                                                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#111111] hover:bg-[#F5F5F5]"
                                            >
                                                <span>Profil &amp; Alamat</span>
                                            </button>

                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setAccountMenuOpen(false);
                                                    onNavigate('orders');
                                                }}
                                                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#111111] hover:bg-[#F5F5F5]"
                                            >
                                                <span>Pesanan, AI &amp; Wishlist</span>
                                            </button>

                                            <div className="my-1 border-t border-[#F0F0F0]" />

                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setAccountMenuOpen(false);
                                                    onLogout();
                                                }}
                                                className="flex w-full items-center rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]"
                                            >
                                                Keluar Akun
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={onOpenLogin}
                                className="ml-1 hidden min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 text-[12.5px] font-medium text-[#111111] transition-colors hover:border-[#111111] md:inline-flex"
                            >
                                <UserIcon className="h-3.5 w-3.5" />
                                <span>Masuk</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Row 2: Clean Search bar exclusively on Catalog page so Home hero fills 1 clean viewport */}
                {activePage === 'catalog' && (
                    <div className="relative z-10 pb-3 pt-0.5 md:pb-3.5">
                        <div className="relative w-full">
                            <label htmlFor="catalog-search" className="sr-only">
                                Cari produk hewan
                            </label>
                            <input
                                ref={catalogSearchRef}
                                id="catalog-search"
                                type="search"
                                value={searchQuery}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder="Cari pakan, perlengkapan, atau obat berlabel dokter..."
                                className="min-h-[40px] w-full rounded-full bg-[#F5F5F5] py-2 pr-10 pl-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                            />
                            <SearchIcon className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#595959]" />
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
}
