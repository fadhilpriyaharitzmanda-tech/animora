import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EXPERT_SPECIALTIES, formatRupiah } from '../data/animoraData';
import { ExpertPortraitVisual, ExpertsHeroVisual } from './ExpertVisuals';
import { ChatIcon, CloseIcon, SearchIcon } from './Icons';

const PET_FILTER_OPTIONS = ['Semua', 'Kucing', 'Anjing', 'Burung', 'Hewan Kecil'];

export default function ExpertsPage({ experts, currentUser, onOpenExpertAction, onOpenMoraAi }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPet, setSelectedPet] = useState('Semua');
    const [selectedSpecialty, setSelectedSpecialty] = useState('Semua');
    const [onlyAvailable, setOnlyAvailable] = useState(false);
    const [quickSort, setQuickSort] = useState('default'); // 'default' | 'rating' | 'lowest_price' | 'available'

    // Profile & reviews modal
    const [profileExpertId, setProfileExpertId] = useState(null);
    const [extraReviewsByExpert, setExtraReviewsByExpert] = useState({});
    const [newReviewRating, setNewReviewRating] = useState(5);
    const [newReviewText, setNewReviewText] = useState('');
    const [reviewNotice, setReviewNotice] = useState('');

    const profileDialogRef = useRef(null);
    const profileExpert = experts.find((e) => e.id === profileExpertId) || null;

    useEffect(() => {
        const el = profileDialogRef.current;
        if (!el) return;
        if (profileExpert && !el.open) el.showModal();
        else if (!profileExpert && el.open) el.close();
    }, [profileExpert]);

    const getExpertReviews = (expert) => {
        const base = expert?.reviews || [];
        const added = extraReviewsByExpert[expert?.id] || [];
        return [...added, ...base];
    };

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
        <main className="mx-auto w-full max-w-[1280px] px-6 pb-20 sm:px-8 lg:px-12">
            {/* Section 1: Dark Atmospheric Hero Card matching reference photo */}
            <section className="relative overflow-hidden rounded-2xl bg-[#18181B]">
                <ExpertsHeroVisual className="h-[310px] w-full object-cover sm:h-[340px]" />
                <div className="absolute inset-0 flex flex-col justify-center px-6 py-8 sm:px-12">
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
            <section className="rounded-2xl bg-[#F3F3F3] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 className="text-[20px] font-semibold tracking-tight text-[#111111] sm:text-[22px]">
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
                            className="min-h-[36px] cursor-pointer rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111]"
                        >
                            <option value="default">Semua Pakar</option>
                            <option value="available">Tersedia Sekarang</option>
                            <option value="rating">Rating Tertinggi</option>
                            <option value="lowest_price">Tarif Terjangkau</option>
                        </select>
                    </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {showcaseFour.map((expert) => (
                        <article key={expert.id} className="group">
                            <button
                                type="button"
                                onClick={() => setProfileExpertId(expert.id)}
                                className="block aspect-[4/3.6] w-full overflow-hidden rounded-2xl bg-[#EAECEF] text-left"
                            >
                                <ExpertPortraitVisual
                                    variant={expert.visual}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                            </button>
                            <div className="mt-3">
                                <div className="flex items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setProfileExpertId(expert.id)}
                                        className="truncate text-left text-[14px] font-semibold text-[#111111] hover:underline"
                                    >
                                        {expert.name}
                                    </button>
                                    <span className="shrink-0 text-[11px] font-medium text-[#111111]">
                                        {expert.rating}
                                    </span>
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-[#595959]">
                                    {expert.specialty} · Khusus {expert.petFocus}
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
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:w-64">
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

                {/* Pet Type & Specialty Filter Pills */}
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-1 text-[12px] font-semibold text-[#111111]">Jenis Hewan:</span>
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

                    <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="specialty-select" className="text-[12px] font-semibold text-[#111111]">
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

                {/* Horizontal Expert Rows */}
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
                    <div className="mt-6 space-y-5">
                        {filteredExperts.map((expert) => {
                            const reviews = getExpertReviews(expert);
                            return (
                                <article
                                    key={expert.id}
                                    className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E5E5E5] bg-white p-5 md:grid-cols-[240px_1fr_170px] md:p-6"
                                >
                                    <button
                                        type="button"
                                        onClick={() => setProfileExpertId(expert.id)}
                                        aria-label={`Lihat profil ${expert.name}`}
                                        className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#EAECEF]"
                                    >
                                        <ExpertPortraitVisual variant={expert.visual} className="h-full w-full object-cover" />
                                    </button>

                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <button
                                                    type="button"
                                                    onClick={() => setProfileExpertId(expert.id)}
                                                    className="text-left text-[18px] font-semibold text-[#111111] hover:underline"
                                                >
                                                    {expert.name}
                                                </button>
                                                <p className="text-[12.5px] font-medium text-[#595959]">
                                                    {expert.specialty} · Khusus {expert.petFocus}
                                                </p>
                                            </div>

                                            {/* Real Availability Status Indicator (no glow/pulse) */}
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 py-1 text-[12px] font-medium text-[#111111]">
                                                <span
                                                    className={`h-2 w-2 rounded-full ${
                                                        expert.available ? 'bg-[#16A34A]' : 'bg-[#737373]'
                                                    }`}
                                                />
                                                <span>{expert.available ? 'Tersedia' : 'Sedang Sibuk'}</span>
                                            </span>
                                        </div>

                                        <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-[#595959]">
                                            {expert.bio}
                                        </p>

                                        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-[#595959]">
                                            <span>
                                                Rating <strong className="text-[#111111]">{expert.rating}</strong> ({reviews.length + (expert.reviewCount || 0) - (expert.reviews?.length || 0)} ulasan)
                                            </span>
                                            <span>Pengalaman {expert.experienceYears} tahun</span>
                                            <span>Sertifikasi {expert.license}</span>
                                        </div>

                                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F0F0] pt-3">
                                            <p className="text-[13px] font-semibold text-[#111111]">
                                                Chat {formatRupiah(expert.chatRate)}/sesi · Hire {formatRupiah(expert.hireRate)}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setProfileExpertId(expert.id)}
                                                className="text-[12px] font-semibold text-[#111111] hover:underline underline-offset-4"
                                            >
                                                Profil, Sertifikasi &amp; Ulasan
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex flex-row gap-2.5 md:flex-col">
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpertAction(expert, 'chat')}
                                            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                        >
                                            <ChatIcon className="h-4 w-4" />
                                            <span>{expert.available ? 'Chat' : 'Chat (Antrean)'}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpertAction(expert, 'hire')}
                                            className="min-h-[42px] flex-1 rounded-full border border-[#E5E5E5] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                        >
                                            Hire Pakar
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Expert Profile, Certifications & Reviews Modal */}
            <dialog
                ref={profileDialogRef}
                aria-label={profileExpert ? `Profil ${profileExpert.name}` : 'Profil Pakar'}
                onCancel={(e) => {
                    e.preventDefault();
                    setProfileExpertId(null);
                    setReviewNotice('');
                }}
                onClick={(e) => {
                    if (e.target === profileDialogRef.current) {
                        setProfileExpertId(null);
                        setReviewNotice('');
                    }
                }}
                className="animora-dialog m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl border-0 bg-transparent p-0 text-[#111111]"
            >
                {profileExpert && (
                    <div className="flex max-h-[90dvh] flex-col rounded-2xl border border-[#E5E5E5] bg-white">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4">
                            <span className="text-[13px] font-semibold text-[#111111]">
                                Profil &amp; Sertifikasi Ahli Pakar
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setProfileExpertId(null);
                                    setReviewNotice('');
                                }}
                                aria-label="Tutup profil pakar"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[200px_1fr]">
                                <div className="aspect-[4/3.2] overflow-hidden rounded-2xl bg-[#EAECEF]">
                                    <ExpertPortraitVisual variant={profileExpert.visual} className="h-full w-full object-cover" />
                                </div>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-[20px] font-bold text-[#111111]">{profileExpert.name}</h2>
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 py-1 text-[11px] font-medium text-[#111111]">
                                            <span
                                                className={`h-2 w-2 rounded-full ${
                                                    profileExpert.available ? 'bg-[#16A34A]' : 'bg-[#737373]'
                                                }`}
                                            />
                                            <span>{profileExpert.available ? 'Tersedia' : 'Sedang Sibuk'}</span>
                                        </span>
                                    </div>
                                    <p className="mt-1 text-[13px] font-medium text-[#595959]">
                                        {profileExpert.specialty} · Khusus {profileExpert.petFocus}
                                    </p>
                                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#595959]">
                                        {profileExpert.bio}
                                    </p>
                                    <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-[#111111]">
                                        <span>Pengalaman: <strong>{profileExpert.experienceYears} tahun</strong></span>
                                        <span>Rating: <strong>{profileExpert.rating}/5</strong></span>
                                        <span>Jadwal: <strong>{profileExpert.schedule}</strong></span>
                                    </div>
                                </div>
                            </div>

                            {/* Certifications & Rates */}
                            <div className="grid grid-cols-1 gap-4 rounded-2xl bg-[#F5F5F5] p-4 sm:grid-cols-2">
                                <div>
                                    <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#595959]">
                                        Sertifikasi &amp; Izin Praktik
                                    </h3>
                                    <p className="mt-1.5 text-[13px] font-semibold text-[#111111]">
                                        {profileExpert.license}
                                    </p>
                                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[12px] text-[#595959]">
                                        {(profileExpert.certifications || []).map((cert, i) => (
                                            <li key={i}>{cert}</li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="flex flex-col justify-between gap-3">
                                    <div>
                                        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#595959]">
                                            Tarif Layanan
                                        </h3>
                                        <p className="mt-1.5 text-[13px] text-[#111111]">
                                            Konsultasi Chat: <strong>{formatRupiah(profileExpert.chatRate)}/sesi</strong>
                                        </p>
                                        <p className="mt-0.5 text-[13px] text-[#111111]">
                                            Hire Pendampingan: <strong>{formatRupiah(profileExpert.hireRate)}</strong>
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const chosen = profileExpert;
                                                setProfileExpertId(null);
                                                onOpenExpertAction(chosen, 'chat');
                                            }}
                                            className="min-h-[40px] flex-1 rounded-full bg-[#111111] px-4 text-[12px] font-medium text-white"
                                        >
                                            Mulai Chat
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const chosen = profileExpert;
                                                setProfileExpertId(null);
                                                onOpenExpertAction(chosen, 'hire');
                                            }}
                                            className="min-h-[40px] flex-1 rounded-full border border-[#111111] bg-white px-4 text-[12px] font-medium text-[#111111]"
                                        >
                                            Hire Pakar
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Reviews & Add Review */}
                            <div className="border-t border-[#E5E5E5] pt-5">
                                <h3 className="text-[15px] font-semibold text-[#111111]">
                                    Ulasan Pemilik Hewan
                                </h3>
                                <div className="mt-3 space-y-2.5">
                                    {getExpertReviews(profileExpert).map((rev) => (
                                        <div key={rev.id} className="rounded-xl border border-[#E5E5E5] p-3.5">
                                            <div className="flex items-center justify-between gap-2 text-[12px]">
                                                <span className="font-semibold text-[#111111]">
                                                    {rev.author} ({rev.pet})
                                                </span>
                                                <span className="font-semibold text-[#111111]">Rating {rev.rating}/5</span>
                                            </div>
                                            <p className="mt-1 text-[13px] text-[#595959]">{rev.comment}</p>
                                        </div>
                                    ))}
                                </div>

                                <form onSubmit={handleSubmitReview} className="mt-4 space-y-2.5 rounded-xl bg-[#F5F5F5] p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label htmlFor="review-text" className="text-[12px] font-semibold text-[#111111]">
                                            Tulis Ulasan Anda
                                        </label>
                                        <select
                                            aria-label="Pilih rating"
                                            value={newReviewRating}
                                            onChange={(e) => setNewReviewRating(e.target.value)}
                                            className="rounded-lg bg-white px-2.5 py-1 text-[12px] font-medium text-[#111111]"
                                        >
                                            <option value={5}>Rating 5/5</option>
                                            <option value={4}>Rating 4/5</option>
                                            <option value={3}>Rating 3/5</option>
                                        </select>
                                    </div>
                                    <textarea
                                        id="review-text"
                                        rows={2}
                                        value={newReviewText}
                                        onChange={(e) => setNewReviewText(e.target.value)}
                                        placeholder="Bagikan pengalaman konsultasi atau hire bersama pakar ini..."
                                        className="w-full rounded-xl bg-white p-3 text-[13px] text-[#111111]"
                                    />
                                    {reviewNotice && <p className="text-[12px] text-[#111111]">{reviewNotice}</p>}
                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            className="min-h-[38px] rounded-full bg-[#111111] px-4 text-[12px] font-medium text-white"
                                        >
                                            Kirim Ulasan
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                )}
            </dialog>
        </main>
    );
}
