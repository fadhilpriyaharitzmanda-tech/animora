import React, { useState } from 'react';
import { AI_SCAN_PRESETS, HOME_FAQS, formatRupiah } from '../data/animoraData';
import { CameraIcon, ChatIcon, ChevronDownIcon, HeartIcon, MedicalCrossIcon } from './Icons';
import { HeroSceneVisual, ProductVisual } from './ProductVisuals';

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
        <main className="mx-auto w-full max-w-[1280px] px-6 pb-20 sm:px-8 lg:px-12">
            {/* Hero Section filling the initial desktop viewport cleanly so the next section stays below the fold */}
            <section className="grid grid-cols-1 items-center gap-8 pt-2 pb-12 lg:min-h-[calc(100dvh-105px)] lg:grid-cols-12 lg:gap-12 lg:py-6">
                <div className="lg:col-span-5">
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

                <div className="lg:col-span-7">
                    <div className="aspect-[4/3.2] w-full overflow-hidden rounded-2xl bg-[#EAECEF] lg:aspect-auto lg:h-[min(calc(100dvh-165px),680px)] lg:min-h-[500px]">
                        <HeroSceneVisual className="h-full w-full object-cover" />
                    </div>
                </div>
            </section>

            {/* 3-Card Showcase Strip (cleanly below the fold on initial desktop load) */}
            <section aria-label="Sorotan kategori dan AI Scan" className="grid grid-cols-1 gap-6 pt-6 pb-2 md:grid-cols-12 lg:pt-10">
                <article className="md:col-span-3">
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
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                        <h2 className="text-[14px] font-semibold text-[#111111]">Makanan &amp; Nutrisi</h2>
                        <span className="text-[12px] text-[#595959]">Kucing, Anjing</span>
                    </div>
                </article>

                <article className="md:col-span-3">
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
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                        <h2 className="text-[14px] font-semibold text-[#111111]">Perlengkapan Harian</h2>
                        <span className="text-[12px] text-[#595959]">Kasur, Mangkuk</span>
                    </div>
                </article>

                <article className="flex flex-col justify-between gap-6 rounded-2xl border border-[#E5E5E5] bg-white p-6 sm:flex-row sm:items-center md:col-span-6">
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

                <div className="mt-6 space-y-4">
                    {(activeTab === 'featured' ? featuredProducts : activeTab === 'medicine' ? medicineProducts : []).map(
                        (item) => (
                            <article
                                key={item.id}
                                className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E5E5E5] bg-white p-5 md:grid-cols-[210px_1fr_210px_220px] md:p-6"
                            >
                                <button
                                    type="button"
                                    onClick={() => onOpenProduct(item)}
                                    className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#EAECEF]"
                                    aria-label={`Lihat detail ${item.name}`}
                                >
                                    <ProductVisual type={item.visual} className="h-full w-full" />
                                </button>

                                <div>
                                    <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                                        {item.category}
                                    </p>
                                    <h3 className="mt-1 text-[17px] font-semibold text-[#111111]">{item.name}</h3>
                                    <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-[#595959]">
                                        {item.description}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => onOpenProduct(item)}
                                        className="mt-3 text-[13px] font-semibold text-[#111111] hover:underline underline-offset-4"
                                    >
                                        Lihat Spesifikasi
                                    </button>
                                </div>

                                <div className="border-t border-[#F0F0F0] pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                                    <p className="text-[19px] font-semibold text-[#111111]">
                                        {formatRupiah(item.price)}
                                    </p>
                                    <p className="text-[12px] text-[#595959]">{item.sellerName}</p>
                                    <dl className="mt-3 space-y-1.5 text-[12px]">
                                        <div className="flex justify-between gap-2">
                                            <dt className="text-[#595959]">Hewan</dt>
                                            <dd className="font-medium text-[#111111]">{item.petType}</dd>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                            <dt className="text-[#595959]">Tipe Toko</dt>
                                            <dd className="font-medium text-[#111111]">
                                                {item.isMedicine ? 'Apotek Terverifikasi' : 'Penjual Resmi'}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                            <dt className="text-[#595959]">Stok</dt>
                                            <dd className="font-medium text-[#111111]">{item.stock} unit</dd>
                                        </div>
                                    </dl>
                                </div>

                                <div className="flex flex-col justify-between gap-3 md:border-l md:border-[#F0F0F0] md:pl-6">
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
                                        onClick={() => onAddToCart(item)}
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
                                    className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E5E5E5] bg-white p-5 md:grid-cols-[210px_1fr_210px_220px] md:p-6"
                                >
                                    <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#EAECEF]">
                                        <ProductVisual type={firstProd.visual} className="h-full w-full" />
                                    </div>
                                    <div>
                                        <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                                            CONTOH KASUS AI SCAN
                                        </p>
                                        <h3 className="mt-1 text-[17px] font-semibold text-[#111111]">{preset.label}</h3>
                                        <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-[#595959]">
                                            {preset.summary}
                                        </p>
                                    </div>
                                    <div className="border-t border-[#F0F0F0] pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                                        <p className="text-[15px] font-semibold text-[#111111]">{preset.urgency}</p>
                                        <p className="mt-1 text-[12px] text-[#595959]">Target: {preset.petType}</p>
                                        <p className="mt-2 text-[12px] text-[#595959]">
                                            Rekomendasi: {preset.recommendedProductIds.length} produk terkait
                                        </p>
                                    </div>
                                    <div className="md:border-l md:border-[#F0F0F0] md:pl-6">
                                        <button
                                            type="button"
                                            onClick={() => onOpenAiScan(preset)}
                                            className="min-h-[44px] w-full rounded-full bg-[#111111] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                        >
                                            Simulasikan Scan Ini
                                        </button>
                                    </div>
                                </article>
                            );
                        })}

                    {activeTab === 'experts' && (
                        <>
                            {experts.slice(0, 3).map((expert) => (
                                <article
                                    key={expert.id}
                                    className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E5E5E5] bg-white p-5 md:grid-cols-[210px_1fr_210px_220px] md:p-6"
                                >
                                    <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-[#EAECEF] text-[24px] font-semibold text-[#111111]">
                                        {expert.name
                                            .split(' ')
                                            .slice(0, 2)
                                            .map((w) => w[0])
                                            .join('')}
                                    </div>
                                    <div>
                                        <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                                            {expert.specialty}
                                        </p>
                                        <h3 className="mt-1 text-[17px] font-semibold text-[#111111]">{expert.name}</h3>
                                        <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-[#595959]">
                                            {expert.bio}
                                        </p>
                                    </div>
                                    <div className="border-t border-[#F0F0F0] pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                                        <p className="text-[19px] font-semibold text-[#111111]">
                                            {formatRupiah(expert.chatRate)}
                                            <span className="text-[13px] font-normal text-[#595959]">/sesi</span>
                                        </p>
                                        <p className="mt-1 text-[12px] text-[#595959]">Hire: {formatRupiah(expert.hireRate)}</p>
                                        <p className="mt-2 text-[12px] text-[#595959]">{expert.schedule}</p>
                                    </div>
                                    <div className="flex flex-col gap-2.5 md:border-l md:border-[#F0F0F0] md:pl-6">
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpert(expert, 'chat')}
                                            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                        >
                                            <ChatIcon className="h-3.5 w-3.5" />
                                            <span>Konsultasi Chat</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpert(expert, 'hire')}
                                            className="min-h-[40px] w-full rounded-full border border-[#E5E5E5] bg-white px-4 py-1.5 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                        >
                                            Hire Pakar
                                        </button>
                                    </div>
                                </article>
                            ))}
                            <div className="flex justify-center pt-2">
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

            {/* Simple & Clean FAQ Section above Footer */}
            <section id="faq" aria-label="Pertanyaan yang sering diajukan" className="pt-20">
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                    <div className="lg:col-span-4">
                        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#595959]">
                            TANYA JAWAB
                        </p>
                        <h2 className="mt-1.5 text-[26px] font-semibold tracking-tight text-[#111111] md:text-[30px]">
                            Pertanyaan Umum
                        </h2>
                        <p className="mt-3 text-[14px] leading-relaxed text-[#595959]">
                            Informasi ringkas seputar penggunaan Mora AI, pembelian obat berlabel dokter, dan konsultasi ahli pakar di Animora.
                        </p>
                    </div>

                    <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5] lg:col-span-8">
                        {HOME_FAQS.map((item) => {
                            const isOpen = openFaqId === item.id;
                            return (
                                <div key={item.id} className="py-4">
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                                        aria-expanded={isOpen}
                                        className="flex w-full items-center justify-between gap-4 py-1 text-left"
                                    >
                                        <span className="text-[15px] font-semibold text-[#111111]">
                                            {item.question}
                                        </span>
                                        <ChevronDownIcon
                                            className={`h-4 w-4 shrink-0 text-[#595959] transition-transform ${
                                                isOpen ? 'rotate-180 text-[#111111]' : ''
                                            }`}
                                        />
                                    </button>
                                    {isOpen && (
                                        <p className="mt-2.5 pr-6 text-[14px] leading-relaxed text-[#595959]">
                                            {item.answer}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>
        </main>
    );
}
