import React, { useState } from 'react';
import { CATEGORIES, PET_TYPES, SELLER_TYPES, formatRupiah } from '../data/animoraData';
import { BagIcon, CheckIcon, HeartIcon } from './Icons';
import { CollectionBannerVisual, ProductVisual } from './ProductVisuals';

function FilterCheckboxGroup({ title, options, selected, counts, onToggle, onReset, expandable = false }) {
    const [expanded, setExpanded] = useState(false);
    const visibleOptions = expandable && !expanded ? options.slice(0, 3) : options;

    return (
        <section className="space-y-3">
            <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#111111]">{title}</h2>
                <button
                    type="button"
                    onClick={onReset}
                    className="text-[12px] text-[#595959] transition-colors hover:text-[#111111]"
                >
                    Reset
                </button>
            </div>

            <ul className="space-y-2">
                {visibleOptions.map((option) => {
                    const checked = selected.includes(option);
                    return (
                        <li key={option}>
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                onClick={() => onToggle(option)}
                                className="flex w-full items-center justify-between py-0.5 text-left"
                            >
                                <span className="flex items-center gap-2.5">
                                    <span
                                        className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors ${
                                            checked
                                                ? 'border-[#111111] bg-[#111111] text-white'
                                                : 'border-[#CCCCCC] bg-white text-transparent'
                                        }`}
                                    >
                                        <CheckIcon className="h-2.5 w-2.5" />
                                    </span>
                                    <span
                                        className={`text-[13px] ${
                                            checked ? 'font-medium text-[#111111]' : 'text-[#595959]'
                                        }`}
                                    >
                                        {option}
                                    </span>
                                </span>
                                <span className="text-[12px] text-[#737373]">{counts[option] ?? 0}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            {expandable && options.length > 3 && (
                <button
                    type="button"
                    onClick={() => setExpanded((prev) => !prev)}
                    className={`w-full rounded-full py-2 text-[12px] font-medium transition-colors ${
                        expanded
                            ? 'border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                            : 'bg-[#111111] text-white hover:bg-[#2B2B2B]'
                    }`}
                >
                    {expanded ? 'Show less' : 'Show more'}
                </button>
            )}
        </section>
    );
}

export default function CatalogPage({
    allProducts,
    filteredProducts,
    catalogFilters = null,
    isLoading,
    selectedCategories,
    onToggleCategory,
    onResetCategories,
    selectedPets,
    onTogglePet,
    onResetPets,
    selectedSellerTypes,
    onToggleSellerType,
    onResetSellerTypes,
    maxPrice,
    sliderMaxPrice = 500000,
    onMaxPriceChange,
    onResetPrice,
    onResetAll,
    wishlistIds,
    onToggleWishlist,
    cartIds,
    onAddToCart,
    onOpenProduct,
    onNavigateHome,
}) {
    const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

    const categoryOptions =
        Array.isArray(catalogFilters?.categories) && catalogFilters.categories.length > 0
            ? catalogFilters.categories.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean)
            : CATEGORIES;

    const petOptions =
        Array.isArray(catalogFilters?.petTypes) && catalogFilters.petTypes.length > 0
            ? catalogFilters.petTypes.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean)
            : PET_TYPES;

    const sellerOptions =
        Array.isArray(catalogFilters?.sellerTypes) && catalogFilters.sellerTypes.length > 0
            ? catalogFilters.sellerTypes
            : SELLER_TYPES;

    const categoryCounts = categoryOptions.reduce((acc, cat) => {
        acc[cat] = allProducts.filter((p) => p.category === cat).length;
        return acc;
    }, {});

    const petCounts = petOptions.reduce((acc, pet) => {
        acc[pet] = allProducts.filter((p) => p.petType === pet).length;
        return acc;
    }, {});

    const sellerCounts = sellerOptions.reduce((acc, seller) => {
        acc[seller] = allProducts.filter((p) => p.sellerType === seller).length;
        return acc;
    }, {});

    const safeSliderMax = Math.max(500000, Number(sliderMaxPrice) || 500000);
    const clampedMaxPrice = Math.min(Math.max(50000, maxPrice), safeSliderMax);
    const pricePercent = Math.round(((clampedMaxPrice - 50000) / (safeSliderMax - 50000)) * 100);
    const maxPriceLabel =
        safeSliderMax >= 1000000
            ? `${(safeSliderMax / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}Jt`
            : `${Math.round(safeSliderMax / 1000)}K`;

    const sidebarContent = (
        <div className="space-y-6">
            <FilterCheckboxGroup
                title="Kategori"
                options={categoryOptions}
                selected={selectedCategories}
                counts={categoryCounts}
                onToggle={onToggleCategory}
                onReset={onResetCategories}
                expandable
            />

            <FilterCheckboxGroup
                title="Jenis Hewan"
                options={petOptions}
                selected={selectedPets}
                counts={petCounts}
                onToggle={onTogglePet}
                onReset={onResetPets}
                expandable
            />

            <FilterCheckboxGroup
                title="Tipe Penjual"
                options={sellerOptions}
                selected={selectedSellerTypes}
                counts={sellerCounts}
                onToggle={onToggleSellerType}
                onReset={onResetSellerTypes}
            />

            <section className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-[13px] font-semibold text-[#111111]">Harga Maksimal</h2>
                    <button
                        type="button"
                        onClick={onResetPrice}
                        className="text-[12px] text-[#595959] transition-colors hover:text-[#111111]"
                    >
                        Reset
                    </button>
                </div>

                <div>
                    <div className="relative flex h-5 items-center">
                        <div className="h-[2px] w-full rounded-full bg-[#E5E5E5]" />
                        <div
                            className="absolute left-0 h-[2px] rounded-full bg-[#111111]"
                            style={{ width: `${pricePercent}%` }}
                        />
                        <label htmlFor="price-range-slider" className="sr-only">
                            Batas harga maksimal
                        </label>
                        <input
                            id="price-range-slider"
                            type="range"
                            min={50000}
                            max={safeSliderMax}
                            step={10000}
                            value={clampedMaxPrice}
                            onChange={(e) => onMaxPriceChange(Number(e.target.value))}
                            className="animora-range absolute inset-0"
                        />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[12px] text-[#595959]">
                        <span>50K</span>
                        <span className="font-medium text-[#111111]">{formatRupiah(clampedMaxPrice)}</span>
                        <span>{maxPriceLabel}</span>
                    </div>
                </div>
            </section>
        </div>
    );

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Full-bleed Collection Banner on mobile; text left + 1 seamless composite image on right */}
            <section className="relative -mx-4 flex min-h-[176px] items-center overflow-hidden rounded-none bg-[#EAECEF] sm:mx-0 sm:rounded-2xl md:min-h-[220px]">
                <div className="relative z-10 w-full p-5 sm:max-w-[54%] sm:p-8 md:max-w-[48%] md:p-10">
                    <p className="text-[12px] font-medium text-[#595959]">- Animora Collection</p>
                    <h1 className="mt-1 text-[20px] font-semibold leading-tight tracking-tight text-[#111111] sm:mt-1.5 sm:text-[24px] md:text-[28px]">
                        Perlengkapan, Pakan, dan Obat Berlabel Dokter
                    </h1>
                    <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-[#595959] sm:text-[14px] md:text-[15px]">
                        Pilih kebutuhan harian hewan peliharaan dalam satu katalog yang ringkas dan mudah disaring.
                    </p>
                </div>
                <div className="pointer-events-none absolute inset-y-0 right-0 w-full sm:w-[54%] md:w-[56%]">
                    <CollectionBannerVisual />
                </div>
            </section>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-[20px] font-semibold text-[#111111]">Animora Collection</h2>
                </div>

                <button
                    type="button"
                    onClick={() => setMobileFilterOpen((prev) => !prev)}
                    aria-expanded={mobileFilterOpen}
                    className="inline-flex min-h-[42px] items-center rounded-full border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] lg:hidden"
                >
                    {mobileFilterOpen ? 'Tutup Filter' : 'Filter Produk'}
                </button>
            </div>

            {mobileFilterOpen && (
                <div className="mt-4 rounded-2xl border border-[#E5E5E5] bg-white p-5 lg:hidden">
                    {sidebarContent}
                </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[225px_1fr]">
                <aside aria-label="Filter katalog produk" className="hidden lg:block">
                    <div className="sticky top-[132px] max-h-[calc(100dvh-152px)] overflow-y-auto pr-1 no-scrollbar">
                        {sidebarContent}
                    </div>
                </aside>

                <section aria-label="Daftar produk Animora">
                    {isLoading ? (
                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
                            <p className="text-[14px] font-medium text-[#111111]">Memuat daftar produk Animora...</p>
                            <p className="mt-1 text-[13px] text-[#595959]">Menyesuaikan filter pilihan Anda.</p>
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
                            <h3 className="text-[16px] font-semibold text-[#111111]">
                                Tidak ada produk yang cocok dengan filter saat ini
                            </h3>
                            <p className="mt-2 text-[14px] text-[#595959]">
                                Coba ubah kata kunci pencarian, naikkan batas harga, atau reset filter kategori.
                            </p>
                            <button
                                type="button"
                                onClick={onResetAll}
                                className="mt-5 min-h-[44px] rounded-full bg-[#111111] px-6 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                            >
                                Reset Semua Filter
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                            {filteredProducts.map((product) => {
                                const isWishlisted = wishlistIds.includes(product.id);
                                const isInCart = cartIds.includes(product.id);

                                return (
                                    <article key={product.id} className="group flex flex-col bg-white">
                                        <button
                                            type="button"
                                            onClick={() => onOpenProduct(product)}
                                            aria-label={`Lihat detail ${product.name}`}
                                            className="aspect-square w-full overflow-hidden rounded-xl bg-[#EAECEF] text-left sm:rounded-2xl"
                                        >
                                            <ProductVisual
                                                type={product.visual}
                                                imageUrl={product.imageUrl}
                                                className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                                            />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => onOpenProduct(product)}
                                            className="mt-2.5 text-left sm:mt-3.5"
                                        >
                                            <h3 className="truncate text-[13.5px] font-semibold text-[#111111] sm:text-[16px]">
                                                {product.name}
                                            </h3>
                                            <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:mt-1.5 sm:text-[13.5px]">
                                                {product.description}
                                            </p>
                                        </button>

                                        <div className="mt-2.5 flex items-center justify-between gap-1 pt-0.5 sm:mt-3.5 sm:gap-2">
                                            <button
                                                type="button"
                                                onClick={() => onOpenProduct(product)}
                                                className={`truncate rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors sm:px-3.5 sm:py-1.5 sm:text-[13px] ${
                                                    isInCart
                                                        ? 'border-[#111111] bg-[#111111] text-white'
                                                        : 'border-[#E5E5E5] bg-white text-[#111111] group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-white'
                                                }`}
                                            >
                                                {formatRupiah(product.price)}
                                            </button>

                                            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => onToggleWishlist(product.id)}
                                                    aria-label={`${isWishlisted ? 'Hapus dari' : 'Simpan ke'} wishlist: ${product.name}`}
                                                    aria-pressed={isWishlisted}
                                                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors sm:h-9 sm:w-9 ${
                                                        isWishlisted
                                                            ? 'text-[#DC2626]'
                                                            : 'text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]'
                                                    }`}
                                                >
                                                    <HeartIcon filled={isWishlisted} className="h-[15px] w-[15px] sm:h-[18px] sm:w-[18px]" />
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={(e) => onAddToCart(product, e)}
                                                    aria-label={`Tambah ${product.name} ke keranjang`}
                                                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors sm:h-9 sm:w-9 ${
                                                        isInCart
                                                            ? 'bg-[#111111] text-white'
                                                            : 'text-[#595959] hover:bg-[#111111] hover:text-white'
                                                    }`}
                                                >
                                                    <BagIcon className="h-[15px] w-[15px] sm:h-[17px] sm:w-[17px]" />
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
