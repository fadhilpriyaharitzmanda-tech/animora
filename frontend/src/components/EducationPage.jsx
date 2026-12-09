import React, { useEffect, useRef, useState } from 'react';
import { EducationVisual } from './EducationVisuals';
import { ChatIcon, CloseIcon, PlusIcon } from './Icons';

export default function EducationPage({ articles, onAddArticle, onOpenArticleDetail }) {
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [showAllGrid, setShowAllGrid] = useState(false);

    // New discussion topic modal state
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [topicTitle, setTopicTitle] = useState('');
    const [topicCategory, setTopicCategory] = useState('Kesehatan');
    const [topicPetType, setTopicPetType] = useState('Kucing');
    const [topicBody, setTopicBody] = useState('');
    const [topicError, setTopicError] = useState('');

    const createDialogRef = useRef(null);

    useEffect(() => {
        const el = createDialogRef.current;
        if (!el) return;
        if (createModalOpen && !el.open) el.showModal();
        else if (!createModalOpen && el.open) el.close();
    }, [createModalOpen]);

    const featuredMain = articles.find((a) => a.featured) || articles[0];
    const featuredSide = articles.filter((a) => a.featuredSide && a.id !== featuredMain?.id).slice(0, 3);

    const categories = ['Semua', 'Kesehatan', 'Nutrisi', 'Perawatan'];
    const filteredLatest = articles.filter((art) => {
        if (selectedCategory === 'Semua') return true;
        return art.category === selectedCategory;
    });

    const gridArticles = showAllGrid ? filteredLatest : filteredLatest.slice(0, 6);

    const handleCreateTopic = async (e) => {
        e.preventDefault();
        if (!topicTitle.trim() || !topicBody.trim()) {
            setTopicError('Judul topik dan isi pertanyaan/edukasi wajib diisi.');
            return;
        }

        const draft = {
            id: `art-${Date.now()}`,
            slug: `diskusi-${Date.now()}`,
            title: topicTitle.trim(),
            category: topicCategory,
            petType: topicPetType,
            date: 'Baru saja',
            readTime: 'Topik Diskusi',
            visual: topicCategory === 'Nutrisi' ? 'edu-nutrition' : 'edu-grooming',
            featured: false,
            featuredSide: false,
            excerpt: topicBody.trim(),
            content: [topicBody.trim()],
            relatedProductIds: [],
            comments: [],
        };

        const persisted = onAddArticle ? await onAddArticle(draft) : draft;
        const targetArticle = persisted || draft;
        setTopicTitle('');
        setTopicBody('');
        setTopicError('');
        setCreateModalOpen(false);
        onOpenArticleDetail(targetArticle);
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Top Centered Heading matching "Our Insightful Blog" reference */}
            <section className="pt-2 pb-10 sm:pt-4 sm:pb-12">
                <div className="mx-auto max-w-2xl text-center">
                    <h1 className="text-[30px] font-bold tracking-tight text-[#111111] md:text-[36px]">
                        Edukasi &amp;{' '}
                        <span className="underline decoration-[#111111] decoration-2 underline-offset-8">
                            Diskusi
                        </span>{' '}
                        Hewan
                    </h1>
                    <p className="mt-4 text-[14px] leading-relaxed text-[#595959] md:text-[15px]">
                        Pelajari panduan perawatan harian, cara membaca label obat dokter, dan diskusikan pertanyaan seputar hewan peliharaan bersama sesama pemilik.
                    </p>
                </div>

                {/* Featured Split Layout: full-bleed main banner at top on mobile + 3 Right Horizontal Cards */}
                <div className="mt-7 grid grid-cols-1 gap-5 sm:mt-9 lg:grid-cols-12 lg:gap-6">
                    {featuredMain && (
                        <article className="group relative -mx-4 min-h-[260px] overflow-hidden rounded-none bg-[#1F2227] sm:mx-0 sm:min-h-[340px] sm:rounded-2xl lg:col-span-7">
                            <button
                                type="button"
                                onClick={() => onOpenArticleDetail(featuredMain)}
                                className="block h-full w-full text-left"
                            >
                                <EducationVisual
                                    type={featuredMain.visual}
                                    darkMood
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/95 via-[#111111]/45 to-transparent" />
                                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                                    <h2 className="text-[20px] font-semibold leading-snug text-white sm:text-[24px]">
                                        {featuredMain.title}
                                    </h2>
                                    <p className="mt-2 text-[12px] text-[#D4D4D4]">
                                        {featuredMain.date} · {featuredMain.comments.length} diskusi
                                    </p>
                                    <p className="mt-2.5 line-clamp-2 max-w-xl text-[13.5px] leading-relaxed text-[#E5E5E5]">
                                        {featuredMain.excerpt}
                                    </p>
                                </div>
                            </button>
                        </article>
                    )}

                    <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                        {featuredSide.map((item) => (
                            <article
                                key={item.id}
                                className="flex items-center gap-4 rounded-2xl border border-[#E5E5E5] bg-white p-3 transition-colors hover:border-[#111111]"
                            >
                                <button
                                    type="button"
                                    onClick={() => onOpenArticleDetail(item)}
                                    className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF] sm:w-32"
                                    aria-label={`Baca ${item.title}`}
                                >
                                    <EducationVisual type={item.visual} className="h-full w-full object-cover" />
                                </button>
                                <div className="min-w-0 flex-1 pr-1">
                                    <button
                                        type="button"
                                        onClick={() => onOpenArticleDetail(item)}
                                        className="text-left"
                                    >
                                        <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug text-[#111111] hover:underline">
                                            {item.title}
                                        </h3>
                                    </button>
                                    <p className="mt-1.5 text-[11px] text-[#595959]">
                                        {item.date} · {item.comments.length} diskusi
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => onOpenArticleDetail(item)}
                                        className="mt-2 text-[12px] font-semibold text-[#111111] hover:underline underline-offset-4"
                                    >
                                        Baca &amp; Diskusi
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* Bottom Section matching "Explore Our Latest Articles" 3-column grid */}
            <section className="border-t border-[#F0F0F0] pt-12">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-[24px] font-bold tracking-tight text-[#111111] md:text-[28px]">
                            Artikel &amp; Topik{' '}
                            <span className="underline decoration-[#111111] decoration-2 underline-offset-8">
                                Terbaru
                            </span>
                        </h2>
                        <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-[#595959]">
                            Temukan panduan praktis atau mulai topik diskusi baru bersama pemilik hewan dan ahli pakar Animora.
                        </p>
                    </div>

                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
                        <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                            {categories.map((cat) => {
                                const active = selectedCategory === cat;
                                return (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setSelectedCategory(cat)}
                                        aria-pressed={active}
                                        className={`min-h-[36px] rounded-full border px-2 text-center text-[11.5px] font-medium transition-colors sm:min-h-[38px] sm:px-4 sm:text-[12px] ${
                                            active
                                                ? 'border-[#111111] bg-[#111111] text-white'
                                                : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111] hover:text-[#111111]'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => setCreateModalOpen(true)}
                            className="hidden min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-medium text-white transition-colors hover:bg-[#2B2B2B] md:inline-flex"
                        >
                            <ChatIcon className="h-3.5 w-3.5" />
                            <span>Buat Diskusi</span>
                        </button>
                    </div>
                </div>

                {/* 2-Column Mobile / 3-Column Desktop Cards Grid */}
                <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                    {gridArticles.map((article) => (
                        <article
                            key={article.id}
                            className="flex flex-col overflow-hidden rounded-xl border border-[#E5E5E5] bg-white transition-colors hover:border-[#111111] sm:rounded-2xl"
                        >
                            <button
                                type="button"
                                onClick={() => onOpenArticleDetail(article)}
                                aria-label={`Baca artikel ${article.title}`}
                                className="aspect-[16/10] w-full overflow-hidden bg-[#EAECEF]"
                            >
                                <EducationVisual type={article.visual} className="h-full w-full object-cover" />
                            </button>
                            <div className="flex flex-1 flex-col justify-between p-3 sm:p-5">
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => onOpenArticleDetail(article)}
                                        className="text-left"
                                    >
                                        <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#111111] hover:underline sm:text-[15px]">
                                            {article.title}
                                        </h3>
                                    </button>
                                    <p className="mt-1.5 text-[11px] text-[#595959] sm:mt-2 sm:text-[12px]">
                                        {article.date} · {article.comments.length} komentar
                                    </p>
                                </div>

                                <div className="mt-3 sm:mt-4">
                                    <button
                                        type="button"
                                        onClick={() => onOpenArticleDetail(article)}
                                        className="text-[11.5px] font-semibold text-[#111111] hover:underline underline-offset-4 sm:text-[12px]"
                                    >
                                        Baca &amp; Diskusi
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>

                {filteredLatest.length > 6 && (
                    <div className="mt-9 flex justify-center">
                        <button
                            type="button"
                            onClick={() => setShowAllGrid((prev) => !prev)}
                            className="min-h-[44px] rounded-full bg-[#111111] px-7 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            {showAllGrid ? 'Tampilkan Lebih Sedikit' : 'Lihat Semua Artikel'}
                        </button>
                    </div>
                )}
            </section>

            {/* Create New Discussion Topic Dialog */}
            <dialog
                ref={createDialogRef}
                aria-label="Buat Topik Diskusi Baru"
                onCancel={(e) => {
                    e.preventDefault();
                    setCreateModalOpen(false);
                }}
                onClick={(e) => {
                    if (e.target === createDialogRef.current) setCreateModalOpen(false);
                }}
                className="animora-dialog m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg border-0 bg-transparent p-0 text-[#111111]"
            >
                {createModalOpen && (
                    <div className="rounded-2xl border border-[#E5E5E5] bg-white">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4">
                            <h2 className="text-[16px] font-semibold text-[#111111]">Buat Topik Diskusi Baru</h2>
                            <button
                                type="button"
                                onClick={() => setCreateModalOpen(false)}
                                aria-label="Tutup form topik baru"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5]"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateTopic} className="space-y-3.5 p-6">
                            <div>
                                <label htmlFor="topic-title" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Judul Topik
                                </label>
                                <input
                                    id="topic-title"
                                    type="text"
                                    value={topicTitle}
                                    onChange={(e) => setTopicTitle(e.target.value)}
                                    placeholder="Contoh: Jadwal makan ideal untuk anak kucing usia 3 bulan"
                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="topic-category" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Kategori
                                    </label>
                                    <select
                                        id="topic-category"
                                        value={topicCategory}
                                        onChange={(e) => setTopicCategory(e.target.value)}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                    >
                                        <option value="Kesehatan">Kesehatan</option>
                                        <option value="Nutrisi">Nutrisi</option>
                                        <option value="Perawatan">Perawatan</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="topic-pet" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Jenis Hewan
                                    </label>
                                    <select
                                        id="topic-pet"
                                        value={topicPetType}
                                        onChange={(e) => setTopicPetType(e.target.value)}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                    >
                                        <option value="Kucing">Kucing</option>
                                        <option value="Anjing">Anjing</option>
                                        <option value="Burung">Burung</option>
                                        <option value="Ikan">Ikan</option>
                                        <option value="Hewan Kecil">Hewan Kecil</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="topic-body" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Isi Diskusi / Pertanyaan
                                </label>
                                <textarea
                                    id="topic-body"
                                    rows={4}
                                    value={topicBody}
                                    onChange={(e) => setTopicBody(e.target.value)}
                                    placeholder="Ceritakan pengalaman atau pertanyaan seputar perawatan hewan Anda..."
                                    className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                                />
                            </div>

                            {topicError && <p className="text-[12px] text-[#991B1B]">{topicError}</p>}

                            <button
                                type="submit"
                                className="min-h-[44px] w-full rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                            >
                                Terbitkan ke Ruang Edukasi
                            </button>
                        </form>
                    </div>
                )}
            </dialog>
            {/* Fixed Floating + Button on mobile bottom-right above bottom navbar */}
            <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                aria-label="Buat topik diskusi baru"
                title="Buat Diskusi"
                className="fixed right-4 bottom-20 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#18181B] text-white shadow-[0_8px_24px_rgba(17,17,17,0.22)] transition-transform hover:scale-105 md:hidden"
            >
                <PlusIcon className="h-5 w-5" />
            </button>
        </main>
    );
}
