import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import { ExpertPortraitVisual } from './ExpertVisuals';
import { ArrowLeftIcon, ChatIcon } from './Icons';

export default function ExpertDetailPage({
    expert,
    allExperts,
    currentUser,
    extraReviewsByExpert,
    onAddReview,
    onOpenExpertDetail,
    onOpenExpertAction,
    onBackToExperts,
}) {
    const [newReviewRating, setNewReviewRating] = useState(5);
    const [newReviewText, setNewReviewText] = useState('');
    const [reviewNotice, setReviewNotice] = useState('');

    useEffect(() => {
        setReviewNotice('');
        setNewReviewText('');
    }, [expert?.id]);

    const otherExperts = useMemo(() => {
        if (!expert) return [];
        const others = allExperts.filter((e) => e.id !== expert.id);
        const sameFocus = others.filter((e) =>
            (e.petTypes || []).some((pt) => (expert.petTypes || []).includes(pt))
        );
        const rest = others.filter((e) => !sameFocus.includes(e));
        return [...sameFocus, ...rest];
    }, [allExperts, expert]);

    if (!expert) {
        return (
            <main className="mx-auto w-full max-w-[1280px] px-4 py-12 pb-24 sm:px-8 lg:px-12 md:pb-20">
                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
                    <h1 className="text-[18px] font-semibold text-[#111111]">Ahli pakar tidak ditemukan</h1>
                    <p className="mt-2 text-[14px] text-[#595959]">
                        Profil ahli pakar yang Anda cari tidak tersedia saat ini.
                    </p>
                    <button
                        type="button"
                        onClick={onBackToExperts}
                        className="mt-5 min-h-[44px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                    >
                        Kembali ke Daftar Pakar
                    </button>
                </div>
            </main>
        );
    }

    const reviews = [...(extraReviewsByExpert[expert.id] || []), ...(expert.reviews || [])];
    const totalReviewsCount = reviews.length + (expert.reviewCount || 0) - (expert.reviews?.length || 0);

    const handleSubmitReview = (e) => {
        e.preventDefault();
        const text = newReviewText.trim();
        if (!text) {
            setReviewNotice('Mohon tulis ulasan singkat terlebih dahulu.');
            return;
        }
        onAddReview(expert.id, {
            id: `rev-local-${Date.now()}`,
            author: currentUser?.name || 'Pemilik Hewan',
            pet: expert.petFocus,
            rating: Number(newReviewRating),
            comment: text,
        });
        setNewReviewText('');
        setReviewNotice('Ulasan Anda berhasil ditambahkan ke profil pakar.');
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Top Back Action */}
            <div className="mb-6 flex items-center justify-between gap-3 pt-2">
                <button
                    type="button"
                    onClick={onBackToExperts}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                >
                    <ArrowLeftIcon className="h-4 w-4" />
                    <span>Kembali ke Daftar Pakar</span>
                </button>
            </div>

            {/* Expert Full Detail 2-Column Layout */}
            <section className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:gap-10">
                <div className="aspect-[4/3.4] w-full overflow-hidden rounded-2xl bg-[#EAECEF]">
                    <ExpertPortraitVisual variant={expert.visual} className="h-full w-full object-cover" />
                </div>

                <div className="flex flex-col justify-between">
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 py-1 text-[11.5px] font-medium text-[#111111]">
                                <span
                                    className={`h-2 w-2 rounded-full ${
                                        expert.available ? 'bg-[#16A34A]' : 'bg-[#737373]'
                                    }`}
                                />
                                <span>{expert.available ? 'Tersedia' : 'Sedang Sibuk'}</span>
                            </span>
                            <span className="text-[12px] font-medium text-[#595959]">
                                {expert.specialtyCategory} · Khusus {expert.petFocus}
                            </span>
                        </div>

                        <h1 className="mt-2.5 text-[24px] font-bold tracking-tight text-[#111111] sm:text-[28px]">
                            {expert.name}
                        </h1>
                        <p className="mt-1 text-[14px] font-medium text-[#595959]">{expert.specialty}</p>
                        <p className="mt-3.5 text-[14px] leading-relaxed text-[#595959]">{expert.bio}</p>

                        {/* Experience, Rating & Schedule Summary */}
                        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-[#F5F5F5] p-4 text-[12px] sm:text-[13px]">
                            <div>
                                <p className="text-[#595959]">Pengalaman</p>
                                <p className="mt-0.5 font-semibold text-[#111111]">{expert.experienceYears} tahun</p>
                            </div>
                            <div>
                                <p className="text-[#595959]">Rating</p>
                                <p className="mt-0.5 font-semibold text-[#111111]">
                                    {expert.rating}/5 ({totalReviewsCount})
                                </p>
                            </div>
                            <div>
                                <p className="text-[#595959]">Jadwal</p>
                                <p className="mt-0.5 font-semibold text-[#111111]">{expert.schedule}</p>
                            </div>
                        </div>

                        {/* Certifications & Practice License */}
                        <div className="mt-5 rounded-xl border border-[#E5E5E5] bg-white p-4">
                            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                Sertifikasi &amp; Izin Praktik
                            </p>
                            <p className="mt-1.5 text-[13.5px] font-semibold text-[#111111]">{expert.license}</p>
                            <ul className="mt-2 list-disc space-y-1 pl-4 text-[12.5px] text-[#595959]">
                                {(expert.certifications || []).map((cert, i) => (
                                    <li key={i}>{cert}</li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Consultation Rates & Chat/Hire Actions */}
                    <div className="mt-6 space-y-3 border-t border-[#E5E5E5] pt-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                            <p className="text-[#595959]">
                                Konsultasi Chat:{' '}
                                <strong className="text-[#111111]">{formatRupiah(expert.chatRate)}/sesi</strong>
                            </p>
                            <p className="text-[#595959]">
                                Hire Pendampingan:{' '}
                                <strong className="text-[#111111]">{formatRupiah(expert.hireRate)}</strong>
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => onOpenExpertAction(expert, 'chat')}
                                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                            >
                                <ChatIcon className="h-4 w-4" />
                                <span>{expert.available ? 'Mulai Chat' : 'Chat (Antrean)'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => onOpenExpertAction(expert, 'hire')}
                                className="min-h-[46px] flex-1 rounded-full border border-[#111111] bg-white px-5 text-[13.5px] font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                            >
                                Hire Pakar
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Reviews & Add Review Section */}
            <section aria-label="Ulasan pemilik hewan" className="mt-12 border-t border-[#E5E5E5] pt-10">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                        <h2 className="text-[20px] font-semibold tracking-tight text-[#111111]">
                            Ulasan Pemilik Hewan ({reviews.length})
                        </h2>
                        <div className="mt-4 space-y-3">
                            {reviews.map((rev) => (
                                <article key={rev.id} className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
                                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                                        <span className="font-semibold text-[#111111]">
                                            {rev.author} ({rev.pet})
                                        </span>
                                        <span className="font-semibold text-[#111111]">Rating {rev.rating}/5</span>
                                    </div>
                                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#595959]">{rev.comment}</p>
                                </article>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <form onSubmit={handleSubmitReview} className="space-y-3 rounded-2xl bg-[#F5F5F5] p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label htmlFor="detail-review-text" className="text-[14px] font-semibold text-[#111111]">
                                    Tulis Ulasan Anda
                                </label>
                                <select
                                    aria-label="Pilih rating"
                                    value={newReviewRating}
                                    onChange={(e) => setNewReviewRating(e.target.value)}
                                    className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#111111]"
                                >
                                    <option value={5}>Rating 5/5</option>
                                    <option value={4}>Rating 4/5</option>
                                    <option value={3}>Rating 3/5</option>
                                </select>
                            </div>
                            <textarea
                                id="detail-review-text"
                                rows={3}
                                value={newReviewText}
                                onChange={(e) => setNewReviewText(e.target.value)}
                                placeholder="Bagikan pengalaman konsultasi atau hire bersama pakar ini..."
                                className="w-full rounded-xl bg-white p-3.5 text-[13px] text-[#111111] placeholder:text-[#737373]"
                            />
                            {reviewNotice && <p className="text-[12px] font-medium text-[#111111]">{reviewNotice}</p>}
                            <button
                                type="submit"
                                className="min-h-[42px] w-full rounded-full bg-[#111111] px-5 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                            >
                                Kirim Ulasan
                            </button>
                        </form>
                    </div>
                </div>
            </section>

            {/* Other Experts Horizontal Scrollable Strip */}
            {otherExperts.length > 0 && (
                <section aria-label="Ahli pakar lainnya" className="mt-14 border-t border-[#E5E5E5] pt-10">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <h2 className="text-[20px] font-semibold tracking-tight text-[#111111] sm:text-[22px]">
                                Ahli Pakar Lainnya
                            </h2>
                            <p className="mt-1 text-[13px] text-[#595959]">
                                Geser ke samping untuk melihat ahli pakar lain di Animora.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onBackToExperts}
                            className="shrink-0 text-[13px] font-semibold text-[#111111] hover:underline underline-offset-4"
                        >
                            Semua Pakar
                        </button>
                    </div>

                    <div className="no-scrollbar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
                        {otherExperts.map((item) => (
                            <article
                                key={item.id}
                                className="group flex w-[184px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-[#E5E5E5] bg-white p-3 sm:w-[240px] sm:p-4"
                            >
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => onOpenExpertDetail(item)}
                                        aria-label={`Lihat profil ${item.name}`}
                                        className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#EAECEF]"
                                    >
                                        <ExpertPortraitVisual
                                            variant={item.visual}
                                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onOpenExpertDetail(item)}
                                        className="mt-2.5 block w-full text-left"
                                    >
                                        <h3 className="truncate text-[13.5px] font-semibold text-[#111111] hover:underline sm:text-[15px]">
                                            {item.name}
                                        </h3>
                                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:text-[12.5px]">
                                            {item.bio}
                                        </p>
                                    </button>
                                </div>

                                <div className="mt-3 pt-2 border-t border-[#F0F0F0]">
                                    <p className="text-[12px] font-semibold text-[#111111] sm:text-[13px]">
                                        {formatRupiah(item.chatRate)}
                                        <span className="font-normal text-[#595959]">/sesi</span>
                                    </p>
                                    <div className="mt-2 flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpertAction(item, 'chat')}
                                            aria-label={`Chat dengan ${item.name}`}
                                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white hover:bg-[#2B2B2B]"
                                        >
                                            <ChatIcon className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onOpenExpertAction(item, 'hire')}
                                            className="min-h-[32px] flex-1 rounded-full border border-[#E5E5E5] bg-white px-3 text-[11.5px] font-medium text-[#111111] hover:border-[#111111]"
                                        >
                                            Hire
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            )}
        </main>
    );
}
