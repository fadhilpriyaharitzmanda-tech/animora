import React, { useMemo, useState } from 'react';
import { EXPERT_SPECIALTIES, formatRupiah } from '../data/animoraData';
import { ExpertPortraitVisual, ExpertsHeroVisual } from './ExpertVisuals';
import { ChatIcon, SearchIcon } from './Icons';

const PET_FILTER_OPTIONS = ['Semua', 'Kucing', 'Anjing', 'Burung', 'Hewan Kecil'];

export default function ExpertsPage({ experts, onOpenExpertDetail, onOpenExpertAction, onOpenMoraAi }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPet, setSelectedPet] = useState('Semua');
    const [selectedSpecialty, setSelectedSpecialty] = useState('Semua');
    const [onlyAvailable, setOnlyAvailable] = useState(false);
    const [quickSort, setQuickSort] = useState('default'); // 'default' | 'rating' | 'lowest_price' | 'available'

    const filteredExperts = useMemo(() => {
        const list = experts.filter((expert) => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const match =
                    expert.name.toLowerCase().includes(q) ||
                    expert.specialty.toLowerCase().includes(q) ||
                    expert.petFocus.toLowerCase().includes(q) ||
                    expert.bio.toLowerCase().includes(q);
                if (!match) return false;
            }

            if (selectedPet !== 'Semua') {
                const petTypes = expert.petTypes || [];
                if (!petTypes.includes(selectedPet) && !expert.petFocus.includes(selectedPet)) {
                    return false;
                }
            }

            if (selectedSpecialty !== 'Semua' && expert.specialtyCategory !== selectedSpecialty) {
                return false;
            }

            if ((onlyAvailable || quickSort === 'available') && !expert.available) {
                return false;
            }

            return true;
        });

        if (quickSort === 'rating') {
            return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        }
        if (quickSort === 'lowest_price') {
            return [...list].sort((a, b) => a.chatRate - b.chatRate);
        }
        return list;
    }, [experts, searchQuery, selectedPet, selectedSpecialty, onlyAvailable, quickSort]);

    // Highlighted 3 review snippets below Hero (matching reference photo's 3 avatar+quote blocks)
    const featuredReviews = useMemo(() => {
        const collected = [];
        experts.forEach((exp) => {
            (exp.reviews || []).forEach((rev) => {
                collected.push({ ...rev, expertName: exp.name, expertId: exp.id });
            });
        });
        return collected.slice(0, 3);
    }, [experts]);

    const showcaseFour = experts.slice(0, 4);

    const handleSubmitReview = (e) => {
        e.preventDefault();
        if (!profileExpert) return;
        const text = newReviewText.trim();
        if (!text) {
            setReviewNotice('Mohon tulis ulasan singkat terlebih dahulu.');
            return;
        }
        const entry = {
            id: `rev-local-${Date.now()}`,
            author: currentUser?.name || 'Pemilik Hewan',
            pet: profileExpert.petFocus,
            rating: Number(newReviewRating),
            comment: text,
        };
        setExtraReviewsByExpert((prev) => ({
            ...prev,
            [profileExpert.id]: [entry, ...(prev[profileExpert.id] || [])],
        }));
        setNewReviewText('');
        setReviewNotice('Ulasan Anda berhasil ditambahkan ke profil pakar.');
    };

    const scrollToDirectory = () => {
        document.getElementById('daftar-pakar')?.scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Section 1: Full-bleed Dark Atmospheric Hero Banner on mobile */}
            <section className="relative -mx-4 overflow-hidden rounded-none bg-[#18181B] sm:mx-0 sm:rounded-2xl">
                <ExpertsHeroVisual className="h-[290px] w-full object-cover sm:h-[340px]" />
                <div className="absolute inset-0 flex flex-col justify-center px-5 py-6 sm:px-12 sm:py-8">
                    <div className="max-w-lg">
                        <h1 className="text-[28px] font-bold leading-[1.12] tracking-tight text-white sm:text-[38px]">
                            Konsultasi langsung dengan ahli hewan pilihan Anda.
                        </h1>
                        <p className="mt-3 text-[14px] leading-relaxed text-[#E5E5E5] sm:text-[15px]">
                            Pilih dokter hewan atau konsultan khusus kucing, anjing, burung, dan hewan kecil sesuai kebutuhan melalui Chat atau Hire terjadwal.
                        </p>
                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={scrollToDirectory}
                                className="min-h-[42px] rounded-full bg-white px-6 py-2 text-[13px] font-semibold text-[#111111] transition-colors hover:bg-[#EAECEF]"
                            >
                                Pilih Ahli Pakar
                            </button>
                            <button
                                type="button"
                                onClick={onOpenMoraAi}
                                className="min-h-[42px] rounded-full border border-white/35 px-5 py-2 text-[13px] font-medium text-white transition-colors hover:border-white"
                            >
                                Skrining via Mora AI
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: 3-Column Consultation Reviews Strip (matching reference 3-column review blocks) */}
            <section aria-label="Ulasan pengguna konsultasi pakar" className="grid grid-cols-1 gap-6 py-10 md:grid-cols-3">
                {featuredReviews.map((rev) => (
                    <article key={rev.id} className="space-y-3">
                        <div className="flex items-center gap-3">
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAECEF] text-[13px] font-semibold text-[#111111]">
                                {rev.author
                                    .split(' ')
                                    .slice(0, 2)
                                    .map((w) => w[0])
                                    .join('')}
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-[13px] font-semibold text-[#111111]">{rev.author}</p>
                                <p className="truncate text-[11px] text-[#595959]">
                                    Rating {rev.rating}.0/5 · {rev.pet} ({rev.expertName})
                                </p>
                            </div>
                        </div>
                        <p className="text-[13px] leading-relaxed text-[#595959]">{rev.comment}</p>
                    </article>
                ))}
            </section>

            {/* Section 3: Warm Surface Showcase Band (matching "Cenietices" 4 portrait cards in photo) */}
            <section className="rounded-2xl bg-[#F3F3F3] p-4 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-[18px] font-semibold tracking-tight text-[#111111] sm:text-[22px]">
                        Ahli Pakar Berdasarkan Spesialisasi
                    </h2>

                    <div className="flex items-center gap-2">
                        <label htmlFor="expert-quick-sort" className="text-[12px] text-[#595959]">
                            Urutkan:
                        </label>
                        <select
                            id="expert-quick-sort"
                            value={quickSort}
                            onChange={(e) => setQuickSort(e.target.value)}
                            className="min-h-[34px] cursor-pointer rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111] sm:min-h-[36px]"
                        >
                            <option value="default">Semua Pakar</option>
                            <option value="available">Tersedia Sekarang</option>
                            <option value="rating">Rating Tertinggi</option>
                            <option value="lowest_price">Tarif Terjangkau</option>
                        </select>
                    </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3.5 sm:mt-6 sm:gap-5 lg:grid-cols-4">
                    {showcaseFour.map((expert) => (
                        <article key={expert.id} className="group">
                            <button
                                type="button"
                                onClick={() => onOpenExpertDetail(expert)}
                                className="block aspect-[4/3.6] w-full overflow-hidden rounded-xl bg-[#EAECEF] text-left sm:rounded-2xl"
                            >
                                <ExpertPortraitVisual
                                    variant={expert.visual}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                            </button>
                            <div className="mt-2.5 sm:mt-3">
                                <button
                                    type="button"
                                    onClick={() => onOpenExpertDetail(expert)}
                                    className="block w-full text-left text-[13px] font-semibold leading-snug text-[#111111] hover:underline sm:text-[14px]"
                                >
                                    {expert.name}
                                </button>
                                <p className="mt-1 text-[11px] font-medium text-[#111111]">
                                    Rating {expert.rating} · {expert.petFocus}
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:text-[12px]">
                                    {expert.specialty}
                                </p>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            {/* Section 4: Filter Controls + Detailed Horizontal Expert Cards (matching bottom rows in photo) */}
            <section id="daftar-pakar" className="pt-12">
                <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5E5] pb-5 lg:flex-row lg:items-end">
                    <div>
                        <h2 className="text-[22px] font-semibold tracking-tight text-[#111111]">
                            Direktori Ahli Pakar ({filteredExperts.length})
                        </h2>
                        <p className="mt-1 text-[13.5px] text-[#595959]">
                            Saring pakar berdasarkan jenis hewan, keahlian, ketersediaan, serta bandingkan tarif konsultasi.
                        </p>
                    </div>

                    {/* Search & Availability filter */}
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                        <div className="relative w-full sm:w-64">
                            <label htmlFor="expert-search" className="sr-only">
                                Cari ahli pakar
                            </label>
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                            <input
                                id="expert-search"
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari nama, keahlian, hewan..."
                                className="min-h-[40px] w-full rounded-full bg-[#F5F5F5] pr-4 pl-10 text-[13px] text-[#111111] placeholder:text-[#737373]"
                            />
                        </div>

                        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]">
                            <input
                                type="checkbox"
                                checked={onlyAvailable}
                                onChange={(e) => setOnlyAvailable(e.target.checked)}
                                className="h-3.5 w-3.5 accent-[#111111]"
                            />
                            <span>Hanya yang Tersedia</span>
                        </label>
                    </div>
                </div>

                {/* Pet Type & Specialty Filter Controls (2 dropdowns on mobile, pills + dropdown on tablet/desktop) */}
                <div className="mt-4">
                    {/* Mobile clean 2-column selects (avoids horizontal scroll) */}
                    <div className="grid grid-cols-2 gap-2.5 sm:hidden">
                        <div>
                            <label htmlFor="pet-select-mobile" className="sr-only">
                                Pilih jenis hewan
                            </label>
                            <select
                                id="pet-select-mobile"
                                value={selectedPet}
                                onChange={(e) => setSelectedPet(e.target.value)}
                                className="min-h-[38px] w-full cursor-pointer rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111]"
                            >
                                {PET_FILTER_OPTIONS.map((pet) => (
                                    <option key={pet} value={pet}>
                                        {pet === 'Semua' ? 'Semua Hewan' : pet}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="specialty-select-mobile" className="sr-only">
                                Pilih keahlian pakar
                            </label>
                            <select
                                id="specialty-select-mobile"
                                value={selectedSpecialty}
                                onChange={(e) => setSelectedSpecialty(e.target.value)}
                                className="min-h-[38px] w-full cursor-pointer rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111]"
                            >
                                <option value="Semua">Semua Keahlian</option>
                                {EXPERT_SPECIALTIES.map((spec) => (
                                    <option key={spec} value={spec}>
                                        {spec}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Tablet/Desktop pills + dropdown */}
                    <div className="hidden sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="shrink-0 text-[12px] font-semibold text-[#111111]">Hewan:</span>
                            {PET_FILTER_OPTIONS.map((pet) => {
                                const active = selectedPet === pet;
                                return (
                                    <button
                                        key={pet}
                                        type="button"
                                        onClick={() => setSelectedPet(pet)}
                                        aria-pressed={active}
                                        className={`min-h-[34px] rounded-full border px-3.5 text-[12px] font-medium transition-colors ${
                                            active
                                                ? 'border-[#111111] bg-[#111111] text-white'
                                                : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                        }`}
                                    >
                                        {pet}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-2">
                            <label htmlFor="specialty-select" className="shrink-0 text-[12px] font-semibold text-[#111111]">
                                Keahlian:
                            </label>
                            <select
                                id="specialty-select"
                                value={selectedSpecialty}
                                onChange={(e) => setSelectedSpecialty(e.target.value)}
                                className="min-h-[36px] cursor-pointer rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111]"
                            >
                                <option value="Semua">Semua Keahlian</option>
                                {EXPERT_SPECIALTIES.map((spec) => (
                                    <option key={spec} value={spec}>
                                        {spec}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* 2-Column Mobile / 3-Column Desktop Minimal Expert Cards: Name, Description, Price, Chat + Hire */}
                {filteredExperts.length === 0 ? (
                    <div className="mt-8 rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
                        <p className="text-[15px] font-semibold text-[#111111]">
                            Tidak ada ahli pakar yang sesuai filter saat ini
                        </p>
                        <p className="mt-1.5 text-[13px] text-[#595959]">
                            Coba ubah filter jenis hewan, keahlian, atau nonaktifkan filter ketersediaan.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setSelectedPet('Semua');
                                setSelectedSpecialty('Semua');
                                setOnlyAvailable(false);
                                setQuickSort('default');
                            }}
                            className="mt-4 min-h-[40px] rounded-full bg-[#111111] px-5 text-[12px] font-medium text-white"
                        >
                            Reset Filter Pakar
                        </button>
                    </div>
                ) : (
                    <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                        {filteredExperts.map((expert) => (
                            <article
                                key={expert.id}
                                className="group flex flex-col justify-between rounded-2xl border border-[#E5E5E5] bg-white p-3 transition-colors hover:border-[#BDBDBD] sm:p-5"
                            >
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => onOpenExpertDetail(expert)}
                                        aria-label={`Lihat profil lengkap ${expert.name}`}
                                        className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#EAECEF]"
                                    >
                                        <ExpertPortraitVisual
                                            variant={expert.visual}
                                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                        />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => onOpenExpertDetail(expert)}
                                        className="mt-2.5 block w-full text-left sm:mt-3.5"
                                    >
                                        <h3 className="truncate text-[13.5px] font-semibold text-[#111111] hover:underline sm:text-[16px]">
                                            {expert.name}
                                        </h3>
                                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:mt-1.5 sm:text-[13px]">
                                            {expert.bio}
                                        </p>
                                    </button>
                                </div>

                                <div className="mt-3 border-t border-[#F0F0F0] pt-2.5 sm:mt-4 sm:pt-3">
                                    <button
                                        type="button"
                                        onClick={() => onOpenExpertDetail(expert)}
                                        className="block w-full text-left"
                                    >
                                        <p className="text-[12.5px] font-semibold text-[#111111] sm:text-[14px]">
                                            {formatRupiah(expert.chatRate)}
                                            <span className="text-[11px] font-normal text-[#595959] sm:text-[12px]">
                                                /sesi · Hire {formatRupiah(expert.hireRate)}
                                            </span>
                                        </p>
                                    </button>

                                    <div className="mt-2.5 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpertAction(expert, 'chat')}
                                            aria-label={`Chat dengan ${expert.name}`}
                                            title={`Chat dengan ${expert.name}`}
                                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white transition-colors hover:bg-[#2B2B2B] sm:min-h-[40px] sm:w-auto sm:gap-1.5 sm:px-4 sm:text-[12.5px] sm:font-medium"
                                        >
                                            <ChatIcon className="h-4 w-4" />
                                            <span className="hidden sm:inline">Chat</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpertAction(expert, 'hire')}
                                            className="min-h-[36px] flex-1 rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111] sm:min-h-[40px] sm:text-[12.5px]"
                                        >
                                            Hire
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}
