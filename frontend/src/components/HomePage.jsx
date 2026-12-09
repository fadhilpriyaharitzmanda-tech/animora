import React, { useState } from 'react';
import { AI_SCAN_PRESETS, HOME_FAQS, formatRupiah } from '../data/animoraData';
import {
    CameraIcon,
    ChatIcon,
    CloseIcon,
    HeartIcon,
    MedicalCrossIcon,
    PlusIcon,
} from './Icons';
import { ExpertPortraitVisual } from './ExpertVisuals';
import { ProductVisual } from './ProductVisuals';

export default function HomePage({
    products,
    experts,
    onNavigateCatalog,
    onNavigateExperts,
    onSelectCategoryAndGo,
    onOpenAiScan,
    onOpenProduct,
    onAddToCart,
    onOpenExpert,
    wishlistIds,
    onToggleWishlist,
}) {
    const [activeTab, setActiveTab] = useState('featured');
    const [openFaqId, setOpenFaqId] = useState(HOME_FAQS[0]?.id || '');

    const tabs = [
        { id: 'featured', label: 'Produk Pilihan' },
        { id: 'medicine', label: 'Obat Dokter' },
        { id: 'aiscan', label: 'AI Scan Solusi' },
        { id: 'experts', label: 'Ahli Pakar' },
    ];

    const featuredProducts = products.slice(0, 3);
    const medicineProducts = products.filter((p) => p.isMedicine);

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Hero Section: full-bleed top visual banner on mobile; 2-column 1-viewport layout on desktop */}
            <section className="grid grid-cols-1 items-center gap-6 pt-0 pb-10 lg:min-h-[calc(100dvh-105px)] lg:grid-cols-12 lg:gap-12 lg:py-6">
                <div className="order-2 lg:order-1 lg:col-span-5">
                    <h1 className="text-[clamp(2.25rem,1.6rem+2.3vw,3.5rem)] font-semibold leading-[1.08] tracking-tight text-[#111111]">
                        Temukan Kebutuhan Terbaik Peliharaan.
                    </h1>
                    <p className="mt-5 max-w-lg text-[15px] leading-[1.7] text-[#595959] md:text-[16px]">
                        Belanja makanan, perlengkapan harian, dan obat berlabel dokter, atau unggah foto kondisi hewanmu untuk mendapatkan analisis awal dan solusi produk dari AI Agent Animora.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => onOpenAiScan(null)}
                            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-6 py-2.5 text-[14px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <CameraIcon className="h-4 w-4" />
                            <span>Mora AI Scan</span>
                        </button>
                        <button
                            type="button"
                            onClick={onNavigateCatalog}
                            className="inline-flex min-h-[46px] items-center rounded-full bg-[#111111] px-7 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            Jelajahi Katalog
                        </button>
                    </div>

                    <div className="mt-10 border-t border-[#E5E5E5] pt-6">
                        <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                            Layanan Terpadu Animora
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 text-[14px] font-semibold text-[#111111] sm:flex sm:flex-wrap sm:items-center sm:gap-x-5">
                            <button
                                type="button"
                                onClick={() => onSelectCategoryAndGo('Makanan')}
                                className="text-left whitespace-nowrap hover:underline underline-offset-4"
                            >
                                Makanan Hewan
                            </button>
                            <button
                                type="button"
                                onClick={() => onSelectCategoryAndGo('Perlengkapan')}
                                className="text-left whitespace-nowrap hover:underline underline-offset-4"
                            >
                                Perlengkapan
                            </button>
                            <button
                                type="button"
                                onClick={() => onSelectCategoryAndGo('Obat Dokter')}
                                className="text-left whitespace-nowrap hover:underline underline-offset-4"
                            >
                                Obat Dokter
                            </button>
                            <button
                                type="button"
                                onClick={onNavigateExperts}
                                className="text-left whitespace-nowrap hover:underline underline-offset-4"
                            >
                                Konsultasi Pakar
                            </button>
                        </div>
                    </div>
                </div>

                <div className="order-1 -mx-4 sm:mx-0 lg:order-2 lg:col-span-7">
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-none bg-[#EAECEF] sm:aspect-[4/3] sm:rounded-2xl lg:aspect-auto lg:h-[min(calc(100dvh-165px),680px)] lg:min-h-[500px]">
                        <img
                            src="/images/hero-cat.jpg"
                            alt="Kucing sehat yang mengintip ceria di beranda Animora"
                            className="h-full w-full object-cover object-[50%_68%]"
                        />
                    </div>
                </div>
            </section>

            {/* 3-Card Showcase Strip (2 cards per row on mobile) */}
            <section aria-label="Sorotan kategori dan AI Scan" className="grid grid-cols-2 gap-3 pt-4 pb-2 sm:gap-6 md:grid-cols-12 lg:pt-10">
                <article className="col-span-1 md:col-span-3">
                    <div className="group relative aspect-square w-full overflow-hidden rounded-2xl bg-[#EAECEF]">
                        <button
                            type="button"
                            onClick={() => onSelectCategoryAndGo('Makanan')}
                            aria-label="Lihat produk kategori Makanan"
                            className="block h-full w-full"
                        >
                            <ProductVisual type="food-cat" className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]" />
                        </button>
                        <button
                            type="button"
                            onClick={() => onToggleWishlist('prod-1')}
                            aria-label="Simpan NutriCare Indoor ke wishlist"
                            className={`absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white transition-colors ${
                                wishlistIds.includes('prod-1') ? 'text-[#DC2626]' : 'text-[#595959] hover:text-[#111111]'
                            }`}
                        >
                            <HeartIcon filled={wishlistIds.includes('prod-1')} className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="mt-2.5 flex flex-col gap-0.5 sm:mt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                        <h2 className="text-[13.5px] font-semibold text-[#111111] sm:text-[14px]">Makanan &amp; Nutrisi</h2>
                        <span className="text-[11.5px] text-[#595959] sm:text-[12px]">Kucing, Anjing</span>
                    </div>
                </article>

                <article className="col-span-1 md:col-span-3">
                    <div className="group relative aspect-square w-full overflow-hidden rounded-2xl bg-[#EAECEF]">
                        <button
                            type="button"
                            onClick={() => onSelectCategoryAndGo('Perlengkapan')}
                            aria-label="Lihat produk kategori Perlengkapan"
                            className="block h-full w-full"
                        >
                            <ProductVisual type="bed-linen" className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]" />
                        </button>
                        <button
                            type="button"
                            onClick={() => onToggleWishlist('prod-3')}
                            aria-label="Simpan Kasur Linen ke wishlist"
                            className={`absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white transition-colors ${
                                wishlistIds.includes('prod-3') ? 'text-[#DC2626]' : 'text-[#595959] hover:text-[#111111]'
                            }`}
                        >
                            <HeartIcon filled={wishlistIds.includes('prod-3')} className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="mt-2.5 flex flex-col gap-0.5 sm:mt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                        <h2 className="text-[13.5px] font-semibold text-[#111111] sm:text-[14px]">Perlengkapan Harian</h2>
                        <span className="text-[11.5px] text-[#595959] sm:text-[12px]">Kasur, Mangkuk</span>
                    </div>
                </article>

                <article className="col-span-2 flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E5E5] bg-white p-4 sm:flex-row sm:items-center sm:p-6 md:col-span-6">
                    <div className="flex flex-1 flex-col justify-between gap-4">
                        <div>
                            <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                                AI Agent Skrining Awal
                            </p>
                            <h2 className="mt-2 text-[18px] font-semibold leading-snug text-[#111111]">
                                Foto gejala penyakit hewan untuk solusi awal dan rekomendasi produk.
                            </h2>
                            <p className="mt-2 text-[14px] leading-relaxed text-[#595959]">
                                Deteksi indikasi awal masalah kulit, mata, atau telinga sebelum membeli obat berlabel dokter.
                            </p>
                        </div>
                        <div>
                            <button
                                type="button"
                                onClick={() => onOpenAiScan(null)}
                                className="inline-flex min-h-[40px] items-center gap-2 text-[14px] font-semibold text-[#111111] hover:underline underline-offset-4"
                            >
                                <span>Mulai Analisis Foto</span>
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#111111] text-[11px] text-white">
                                    +
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-[#EAECEF] sm:w-48">
                        <ProductVisual type="medicine-dropper" className="h-full w-full" />
                    </div>
                </article>
            </section>

            {/* Tabbed Showcase */}
            <section className="pt-16">
                <div className="text-center">
                    <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#595959]">
                        EKOSISTEM PERAWATAN HEWAN
                    </p>
                    <h2 className="mt-1.5 text-[30px] font-semibold tracking-tight text-[#111111] md:text-[36px]">
                        animora care
                    </h2>
                </div>

                <div
                    role="tablist"
                    aria-label="Pilihan layanan dan produk Animora"
                    className="mt-8 grid grid-cols-2 overflow-hidden rounded-xl border border-[#E5E5E5] bg-white sm:grid-cols-4"
                >
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveTab(tab.id)}
                                className={`min-h-[48px] border-b border-r border-[#E5E5E5] px-4 py-3 text-[13px] transition-colors last:border-r-0 sm:border-b-0 ${
                                    isActive
                                        ? 'bg-[#F5F5F5] font-semibold text-[#111111]'
                                        : 'bg-white font-medium text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-1">
                    {(activeTab === 'featured' ? featuredProducts : activeTab === 'medicine' ? medicineProducts : []).map(
                        (item) => (
                            <article
                                key={item.id}
                                className="grid grid-cols-1 items-center gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-3 sm:p-5 md:grid-cols-[210px_1fr_210px_220px] md:gap-6 md:p-6"
                            >
                                <button
                                    type="button"
                                    onClick={() => onOpenProduct(item)}
                                    className="aspect-square w-full overflow-hidden rounded-xl bg-[#EAECEF] md:aspect-[4/3]"
                                    aria-label={`Lihat detail ${item.name}`}
                                >
                                    <ProductVisual type={item.visual} className="h-full w-full" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onOpenProduct(item)}
                                    className="min-w-0 text-left"
                                >
                                    <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#595959] sm:text-[12px]">
                                        {item.category}
                                    </p>
                                    <h3 className="mt-0.5 truncate text-[13.5px] font-semibold text-[#111111] sm:mt-1 sm:text-[17px]">{item.name}</h3>
                                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:mt-2 sm:text-[14px]">
                                        {item.description}
                                    </p>
                                    <span className="mt-2 hidden text-[13px] font-semibold text-[#111111] hover:underline underline-offset-4 md:inline-block">
                                        Lihat Spesifikasi
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onOpenProduct(item)}
                                    className="border-t border-[#F0F0F0] pt-2 text-left md:cursor-default md:border-t-0 md:border-l md:pt-0 md:pl-6"
                                >
                                    <p className="text-[14px] font-semibold text-[#111111] sm:text-[19px]">
                                        {formatRupiah(item.price)}
                                    </p>
                                    <p className="mt-0.5 hidden text-[12px] text-[#595959] md:block">
                                        {item.sellerName}
                                    </p>
                                    <dl className="mt-3 hidden space-y-1.5 text-[12px] md:block">
                                        <div className="flex justify-between gap-2">
                                            <dt className="text-[#595959]">Hewan</dt>
                                            <dd className="font-medium text-[#111111]">{item.petType}</dd>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                            <dt className="text-[#595959]">Kategori</dt>
                                            <dd className="font-medium text-[#111111]">
                                                {item.isMedicine ? 'Obat Dokter' : item.category}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                            <dt className="text-[#595959]">Stok</dt>
                                            <dd className="font-medium text-[#111111]">{item.stock} unit</dd>
                                        </div>
                                    </dl>
                                </button>

                                <div className="hidden flex-col justify-between gap-3 md:flex md:border-l md:border-[#F0F0F0] md:pl-6">
                                    <div className="space-y-2 text-[13px] text-[#595959]">
                                        <div className="flex items-start gap-2">
                                            <MedicalCrossIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                                            <span>
                                                {item.isMedicine && item.doctorLabel
                                                    ? `Label ${item.doctorLabel.labelNumber}`
                                                    : 'Kualitas bahan aman untuk hewan'}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => onAddToCart(item, e)}
                                        className="min-h-[44px] w-full rounded-full bg-[#111111] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                    >
                                        Tambah ke Keranjang
                                    </button>
                                </div>
                            </article>
                        )
                    )}

                    {activeTab === 'aiscan' &&
                        AI_SCAN_PRESETS.map((preset) => {
                            const firstProd =
                                products.find((p) => p.id === preset.recommendedProductIds[0]) || products[0];
                            return (
                                <article
                                    key={preset.id}
                                    className="grid grid-cols-1 items-center gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-3 sm:p-5 md:grid-cols-[210px_1fr_210px_220px] md:gap-6 md:p-6"
                                >
                                    <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#EAECEF] md:aspect-[4/3]">
                                        <ProductVisual type={firstProd.visual} className="h-full w-full" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#595959] sm:text-[12px]">
                                            AI SCAN
                                        </p>
                                        <h3 className="mt-0.5 line-clamp-1 text-[13.5px] font-semibold text-[#111111] sm:mt-1 sm:text-[17px]">{preset.label}</h3>
                                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:mt-2 sm:text-[14px]">
                                            {preset.summary}
                                        </p>
                                    </div>
                                    <div className="border-t border-[#F0F0F0] pt-2 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                                        <p className="text-[12px] font-semibold text-[#111111] sm:text-[15px]">{preset.urgency}</p>
                                        <p className="mt-0.5 text-[11px] text-[#595959] sm:text-[12px]">Target: {preset.petType}</p>
                                        <p className="mt-1 hidden text-[12px] text-[#595959] md:block">
                                            Rekomendasi: {preset.recommendedProductIds.length} produk terkait
                                        </p>
                                    </div>
                                    <div className="md:border-l md:border-[#F0F0F0] md:pl-6">
                                        <button
                                            type="button"
                                            onClick={() => onOpenAiScan(preset)}
                                            className="min-h-[38px] w-full rounded-full bg-[#111111] px-3 py-1.5 text-[11.5px] font-medium text-white transition-colors hover:bg-[#2B2B2B] sm:min-h-[44px] sm:px-4 sm:py-2 sm:text-[13px]"
                                        >
                                            Coba Scan
                                        </button>
                                    </div>
                                </article>
                            );
                        })}

                    {activeTab === 'experts' && (
                        <>
                            {experts.slice(0, 4).map((expert) => (
                                <article
                                    key={expert.id}
                                    className="grid grid-cols-1 items-center gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-3 sm:p-5 md:grid-cols-[210px_1fr_210px_220px] md:gap-6 md:p-6"
                                >
                                    <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#EAECEF] md:aspect-[4/3]">
                                        <ExpertPortraitVisual
                                            variant={expert.visual}
                                            className="h-full w-full object-cover object-top"
                                        />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-[10.5px] font-medium uppercase tracking-wider text-[#595959] sm:text-[12px]">
                                            {expert.petFocus}
                                        </p>
                                        <h3 className="mt-0.5 truncate text-[13.5px] font-semibold text-[#111111] sm:mt-1 sm:text-[17px]">{expert.name}</h3>
                                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:mt-2 sm:text-[14px]">
                                            {expert.bio}
                                        </p>
                                    </div>
                                    <div className="border-t border-[#F0F0F0] pt-2 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                                        <p className="text-[13.5px] font-semibold text-[#111111] sm:text-[19px]">
                                            {formatRupiah(expert.chatRate)}
                                            <span className="text-[11px] font-normal text-[#595959] sm:text-[13px]">/sesi</span>
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-[#595959] sm:text-[12px]">Hire: {formatRupiah(expert.hireRate)}</p>
                                        <p className="mt-2 hidden text-[12px] text-[#595959] md:block">{expert.schedule}</p>
                                    </div>
                                    <div className="flex flex-col gap-2 md:border-l md:border-[#F0F0F0] md:pl-6">
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpert(expert, 'chat')}
                                            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3 py-1.5 text-[11.5px] font-medium text-white transition-colors hover:bg-[#2B2B2B] sm:min-h-[42px] sm:px-4 sm:text-[13px]"
                                        >
                                            <ChatIcon className="h-3.5 w-3.5" />
                                            <span>Chat</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpert(expert, 'hire')}
                                            className="min-h-[36px] w-full rounded-full border border-[#E5E5E5] bg-white px-3 py-1 text-[11.5px] font-medium text-[#111111] transition-colors hover:border-[#111111] sm:min-h-[40px] sm:px-4 sm:text-[13px]"
                                        >
                                            Hire Pakar
                                        </button>
                                    </div>
                                </article>
                            ))}
                            <div className="col-span-2 flex justify-center pt-2 md:col-span-1">
                                <button
                                    type="button"
                                    onClick={onNavigateExperts}
                                    className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#E5E5E5] bg-white px-6 py-2 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    Lihat Semua {experts.length} Ahli Pakar &amp; Filter Keahlian
                                </button>
                            </div>
                        </>
                    )}
                </div>

                <div className="mt-9 flex justify-center">
                    <button
                        type="button"
                        onClick={onNavigateCatalog}
                        className="min-h-[46px] rounded-full border border-[#E5E5E5] bg-white px-7 py-2.5 text-[14px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                    >
                        Buka Semua Katalog Produk
                    </button>
                </div>
            </section>

            {/* FAQ Section matching numbered pill accordion card reference */}
            <section id="faq" aria-label="Pertanyaan yang sering diajukan" className="pt-20">
                <h2 className="text-center text-[28px] font-bold tracking-tight text-[#111111] sm:text-[36px]">
                    Pertanyaan Umum
                </h2>

                <div className="mt-8 w-full space-y-3.5">
                    {HOME_FAQS.map((item, idx) => {
                        const isOpen = openFaqId === item.id;
                        return (
                            <article
                                key={item.id}
                                className={`rounded-2xl transition-all ${
                                    isOpen
                                        ? 'border border-[#D4D4D8] bg-white p-5 shadow-[0_8px_28px_rgba(17,17,17,0.06)]'
                                        : 'border border-transparent bg-[#F5F5F5] px-5 py-4 hover:border-[#E5E5E5]'
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                                    aria-expanded={isOpen}
                                    className="flex w-full items-center justify-between gap-3.5 text-left"
                                >
                                    <span className="flex min-w-0 items-center gap-3.5">
                                        <span
                                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[12px] font-semibold ${
                                                isOpen
                                                    ? 'bg-[#F5F5F5] text-[#111111]'
                                                    : 'bg-white text-[#111111] shadow-2xs'
                                            }`}
                                        >
                                            {idx + 1}
                                        </span>
                                        <span className="text-[14px] font-semibold text-[#111111] sm:text-[15.5px]">
                                            {item.question}
                                        </span>
                                    </span>

                                    <span
                                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                                            isOpen
                                                ? 'border border-[#D4D4D8] bg-white text-[#111111]'
                                                : 'bg-[#111111] text-white'
                                        }`}
                                    >
                                        {isOpen ? (
                                            <CloseIcon className="h-3.5 w-3.5" />
                                        ) : (
                                            <PlusIcon className="h-3.5 w-3.5" />
                                        )}
                                    </span>
                                </button>

                                {isOpen && (
                                    <p className="mt-3 pl-[42px] pr-4 text-[13.5px] leading-relaxed text-[#595959] sm:text-[14px]">
                                        {item.answer}
                                    </p>
                                )}
                            </article>
                        );
                    })}
                </div>
            </section>
        </main>
    );
}
