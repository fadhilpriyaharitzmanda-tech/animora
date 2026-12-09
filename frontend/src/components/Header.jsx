import React from 'react';
import { BagIcon, BellIcon, ChevronDownIcon, MenuIcon, SearchIcon, UserIcon } from './Icons';
import { CATEGORIES } from '../data/animoraData';

export default function Header({
    headerRef,
    activePage,
    currentUser,
    onNavigate,
    onOpenMenu,
    onOpenAiScan,
    onOpenExperts,
    onOpenCart,
    onOpenLogin,
    onLogout,
    onOpenNotifications,
    cartCount,
    cartBump,
    searchQuery,
    onSearchChange,
    selectedCategoryDropdown,
    onCategoryDropdownChange,
    onlyNewFilter,
    onToggleNewFilter,
    onlyMedicineFilter,
    onToggleMedicineFilter,
    quickPetFilter,
    onQuickPetChange,
}) {
    const quickPets = ['Kucing', 'Anjing', 'Burung', 'Lainnya'];

    return (
        <header
            ref={headerRef}
            className="fixed top-0 inset-x-0 z-40 w-full border-b border-[#E5E5E5] bg-white"
        >
            <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:px-12">
                {/* Row 1: Fixed utility & main navigation bar */}
                <div className="flex h-16 items-center justify-between gap-3">
                    {/* Hamburger menu kept on desktop; removed on mobile where Bottom Nav is used */}
                    <div className="hidden items-center gap-3 md:flex">
                        <button
                            type="button"
                            onClick={onOpenMenu}
                            aria-label="Buka menu navigasi"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F5F5F5]"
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
                            className="h-7 w-auto object-contain mix-blend-multiply sm:h-9"
                        />
                    </button>

                    <div className="flex items-center gap-1 sm:gap-2">
                        <nav aria-label="Navigasi utama" className="hidden items-center gap-5 md:mr-3 md:flex">
                            <button
                                type="button"
                                onClick={() => onNavigate('home')}
                                aria-current={activePage === 'home' ? 'page' : undefined}
                                className={`text-[14px] transition-colors ${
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
                                className={`text-[14px] transition-colors ${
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
                                className={`text-[14px] transition-colors ${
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
                                className="text-[14px] font-medium text-[#595959] transition-colors hover:text-[#111111]"
                            >
                                Mora AI
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('experts')}
                                aria-current={activePage === 'experts' ? 'page' : undefined}
                                className={`text-[14px] transition-colors ${
                                    activePage === 'experts'
                                        ? 'font-semibold text-[#111111] underline underline-offset-4'
                                        : 'font-medium text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                Pakar
                            </button>
                        </nav>

                        <button
                            type="button"
                            onClick={onOpenNotifications}
                            aria-label="Informasi dan status REST API Animora"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                        >
                            <BellIcon className="h-[18px] w-[18px]" />
                        </button>

                        <button
                            id="animora-header-cart-btn"
                            type="button"
                            onClick={onOpenCart}
                            aria-label={`Buka keranjang belanja${cartCount > 0 ? `, ${cartCount} barang` : ''}`}
                            className={`relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#111111] transition-transform hover:bg-[#F5F5F5] ${
                                cartBump ? 'scale-115 bg-[#F5F5F5]' : ''
                            }`}
                        >
                            <BagIcon className="h-[18px] w-[18px]" />
                            {cartCount > 0 && (
                                <span className="absolute top-2 right-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-semibold text-white">
                                    {cartCount}
                                </span>
                            )}
                        </button>

                        {currentUser ? (
                            <div className="hidden items-center gap-2 pl-1 md:flex">
                                {currentUser.role === 'seller' && (
                                    <button
                                        type="button"
                                        onClick={() => onNavigate('seller-dashboard')}
                                        className="min-h-[38px] rounded-full bg-[#111111] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                    >
                                        Dashboard Toko
                                    </button>
                                )}
                                <span className="hidden text-[13px] font-medium text-[#111111] sm:inline">
                                    {currentUser.roleLabel}
                                </span>
                                <button
                                    type="button"
                                    onClick={onLogout}
                                    className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    Keluar
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={onOpenLogin}
                                className="ml-1 hidden min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111] md:inline-flex"
                            >
                                <UserIcon className="h-4 w-4" />
                                <span>Masuk</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Row 2: Clean Search bar on Catalog page (filter pills removed; use Catalog filter controls) */}
                {activePage === 'catalog' && (
                    <div className="pb-3 pt-0.5 md:pb-3.5">
                        <div className="relative w-full">
                            <label htmlFor="catalog-search" className="sr-only">
                                Cari produk hewan
                            </label>
                            <input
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
