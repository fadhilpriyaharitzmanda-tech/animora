import React, { useEffect, useRef, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import { submitArticleComment } from '../services/api';
import { EducationVisual } from './EducationVisuals';
import { CameraIcon, ChatIcon, CloseIcon } from './Icons';
import { ProductVisual } from './ProductVisuals';

export default function EducationPage({
    articles,
    onAddArticle,
    onAddComment,
    products,
    currentUser,
    onOpenProduct,
    onAddToCart,
    onOpenMoraAi,
}) {
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [showAllGrid, setShowAllGrid] = useState(false);
    const [activeArticleId, setActiveArticleId] = useState(null);
    const [newCommentText, setNewCommentText] = useState('');
    const [commentFeedback, setCommentFeedback] = useState('');

    // New discussion topic modal state
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [topicTitle, setTopicTitle] = useState('');
    const [topicCategory, setTopicCategory] = useState('Kesehatan');
    const [topicPetType, setTopicPetType] = useState('Kucing');
    const [topicBody, setTopicBody] = useState('');
    const [topicError, setTopicError] = useState('');

    const articleDialogRef = useRef(null);
    const createDialogRef = useRef(null);

    const activeArticle = articles.find((a) => a.id === activeArticleId) || null;

    useEffect(() => {
        const el = articleDialogRef.current;
        if (!el) return;
        if (activeArticle && !el.open) el.showModal();
        else if (!activeArticle && el.open) el.close();
    }, [activeArticle]);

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

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!activeArticle) return;
        const text = newCommentText.trim();
        if (!text) {
            setCommentFeedback('Tulis komentar atau pertanyaan terlebih dahulu.');
            return;
        }

        const authorName = currentUser?.name || 'Pengguna Animora';
        const authorRole = currentUser?.roleLabel || 'User';

        await submitArticleComment({
            slug: activeArticle.slug,
            author: authorName,
            role: authorRole,
            text,
        });

        onAddComment(activeArticle.id, {
            id: `c-${Date.now()}`,
            author: authorName,
            role: authorRole,
            time: 'Baru saja',
            text,
        });

        setNewCommentText('');
        setCommentFeedback('');
    };

    const handleCreateTopic = (e) => {
        e.preventDefault();
        if (!topicTitle.trim() || !topicBody.trim()) {
            setTopicError('Judul topik dan isi pertanyaan/edukasi wajib diisi.');
            return;
        }

        const created = {
            id: `art-${Date.now()}`,
            slug: `diskusi-${Date.now()}`,
            title: topicTitle.trim(),
            category: topicCategory,
            petType: topicPetType,
            date: '7 Desember 2026',
            readTime: 'Topik Diskusi',
            visual: topicCategory === 'Nutrisi' ? 'edu-nutrition' : 'edu-grooming',
            featured: false,
            featuredSide: false,
            excerpt: topicBody.trim(),
            content: [topicBody.trim()],
            relatedProductIds: [],
            comments: [],
        };

        onAddArticle(created);
        setTopicTitle('');
        setTopicBody('');
        setTopicError('');
        setCreateModalOpen(false);
        setActiveArticleId(created.id);
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-6 pb-20 sm:px-8 lg:px-12">
            {/* Top Centered Heading matching "Our Insightful Blog" reference */}
            <section className="pt-4 pb-12">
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

                {/* Featured Split Layout: 1 Big Left Overlay Card + 3 Right Horizontal Cards */}
                <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {featuredMain && (
                        <article className="group relative min-h-[340px] overflow-hidden rounded-2xl bg-[#1F2227] lg:col-span-7">
                            <button
                                type="button"
                                onClick={() => setActiveArticleId(featuredMain.id)}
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
                                    onClick={() => setActiveArticleId(item.id)}
                                    className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF] sm:w-32"
                                    aria-label={`Baca ${item.title}`}
                                >
                                    <EducationVisual type={item.visual} className="h-full w-full object-cover" />
                                </button>
                                <div className="min-w-0 flex-1 pr-1">
                                    <button
                                        type="button"
                                        onClick={() => setActiveArticleId(item.id)}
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
                                        onClick={() => setActiveArticleId(item.id)}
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

                    <div className="flex flex-wrap items-center gap-2">
                        {categories.map((cat) => {
                            const active = selectedCategory === cat;
                            return (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat)}
                                    aria-pressed={active}
                                    className={`min-h-[38px] rounded-full border px-4 text-[12px] font-medium transition-colors ${
                                        active
                                            ? 'border-[#111111] bg-[#111111] text-white'
                                            : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111] hover:text-[#111111]'
                                    }`}
                                >
                                    {cat}
                                </button>
                            );
                        })}

                        <button
                            type="button"
                            onClick={() => setCreateModalOpen(true)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            <ChatIcon className="h-3.5 w-3.5" />
                            <span>Buat Diskusi</span>
                        </button>
                    </div>
                </div>

                {/* 3-Column Cards Grid */}
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {gridArticles.map((article) => (
                        <article
                            key={article.id}
                            className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white transition-colors hover:border-[#111111]"
                        >
                            <button
                                type="button"
                                onClick={() => setActiveArticleId(article.id)}
                                aria-label={`Baca artikel ${article.title}`}
                                className="aspect-[16/10] w-full overflow-hidden bg-[#EAECEF]"
                            >
                                <EducationVisual type={article.visual} className="h-full w-full object-cover" />
                            </button>
                            <div className="flex flex-1 flex-col justify-between p-5">
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => setActiveArticleId(article.id)}
                                        className="text-left"
                                    >
                                        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#111111] hover:underline">
                                            {article.title}
                                        </h3>
                                    </button>
                                    <p className="mt-2 text-[12px] text-[#595959]">
                                        {article.date} · {article.comments.length} komentar
                                    </p>
                                </div>

                                <div className="mt-4">
                                    <button
                                        type="button"
                                        onClick={() => setActiveArticleId(article.id)}
                                        className="text-[12px] font-semibold text-[#111111] hover:underline underline-offset-4"
                                    >
                                        Baca &amp; Diskusikan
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

            {/* Article Reader & Community Discussion Dialog */}
            <dialog
                ref={articleDialogRef}
                aria-label={activeArticle?.title || 'Detail Artikel Edukasi'}
                onCancel={(e) => {
                    e.preventDefault();
                    setActiveArticleId(null);
                }}
                onClick={(e) => {
                    if (e.target === articleDialogRef.current) setActiveArticleId(null);
                }}
                className="animora-dialog m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl border-0 bg-transparent p-0 text-[#111111]"
            >
                {activeArticle && (
                    <div className="flex max-h-[90dvh] flex-col rounded-2xl border border-[#E5E5E5] bg-white">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4">
                            <span className="text-[12px] font-semibold text-[#595959]">
                                {activeArticle.category} · {activeArticle.petType} · {activeArticle.readTime}
                            </span>
                            <button
                                type="button"
                                onClick={() => setActiveArticleId(null)}
                                aria-label="Tutup artikel"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
                            <div>
                                <h2 className="text-[22px] font-bold leading-snug text-[#111111]">
                                    {activeArticle.title}
                                </h2>
                                <p className="mt-1.5 text-[12px] text-[#595959]">{activeArticle.date}</p>
                            </div>

                            <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#EAECEF]">
                                <EducationVisual
                                    type={activeArticle.visual}
                                    darkMood={activeArticle.featured}
                                    className="h-full w-full object-cover"
                                />
                            </div>

                            <div className="space-y-3 text-[14px] leading-[1.75] text-[#111111]">
                                {activeArticle.content.map((paragraph, index) => (
                                    <p key={index}>{paragraph}</p>
                                ))}
                            </div>

                            {/* Related Products */}
                            {activeArticle.relatedProductIds?.length > 0 && (
                                <div className="rounded-2xl bg-[#F5F5F5] p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-[13px] font-semibold text-[#111111]">
                                            Produk Terkait di Katalog Animora
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActiveArticleId(null);
                                                onOpenMoraAi();
                                            }}
                                            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111111] hover:underline"
                                        >
                                            <CameraIcon className="h-3.5 w-3.5" />
                                            <span>Cek lewat Mora AI</span>
                                        </button>
                                    </div>
                                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {activeArticle.relatedProductIds
                                            .map((id) => products.find((p) => p.id === id))
                                            .filter(Boolean)
                                            .map((prod) => (
                                                <div
                                                    key={prod.id}
                                                    className="flex items-center justify-between gap-3 rounded-xl bg-white p-2.5"
                                                >
                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#EAECEF]">
                                                            <ProductVisual type={prod.visual} className="h-full w-full" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setActiveArticleId(null);
                                                                    onOpenProduct(prod);
                                                                }}
                                                                className="block truncate text-left text-[12px] font-semibold text-[#111111] hover:underline"
                                                            >
                                                                {prod.name}
                                                            </button>
                                                            <p className="text-[11px] text-[#595959]">
                                                                {formatRupiah(prod.price)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => onAddToCart(prod)}
                                                        className="shrink-0 rounded-full bg-[#111111] px-3 py-1 text-[11px] font-medium text-white"
                                                    >
                                                        Tambah
                                                    </button>
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            )}

                            {/* Community Discussion Section */}
                            <div className="border-t border-[#E5E5E5] pt-5">
                                <h3 className="text-[15px] font-semibold text-[#111111]">
                                    Ruang Diskusi ({activeArticle.comments.length})
                                </h3>

                                <div className="mt-3 space-y-3">
                                    {activeArticle.comments.length === 0 ? (
                                        <p className="rounded-xl bg-[#F5F5F5] p-4 text-[12px] text-[#595959]">
                                            Belum ada komentar. Jadilah yang pertama membagikan pengalaman atau pertanyaan pada topik ini.
                                        </p>
                                    ) : (
                                        activeArticle.comments.map((comment) => (
                                            <div key={comment.id} className="rounded-xl border border-[#E5E5E5] p-3.5">
                                                <div className="flex items-center justify-between gap-2 text-[12px]">
                                                    <span className="font-semibold text-[#111111]">
                                                        {comment.author}{' '}
                                                        <span className="font-normal text-[#595959]">
                                                            ({comment.role})
                                                        </span>
                                                    </span>
                                                    <span className="text-[11px] text-[#737373]">{comment.time}</span>
                                                </div>
                                                <p className="mt-1.5 text-[13px] leading-relaxed text-[#595959]">
                                                    {comment.text}
                                                </p>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <form onSubmit={handlePostComment} className="mt-4 space-y-2.5">
                                    <label htmlFor="article-comment-input" className="sr-only">
                                        Tulis komentar diskusi
                                    </label>
                                    <textarea
                                        id="article-comment-input"
                                        rows={2}
                                        value={newCommentText}
                                        onChange={(e) => setNewCommentText(e.target.value)}
                                        placeholder="Tulis pertanyaan atau pengalaman perawatan hewan Anda..."
                                        className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    {commentFeedback && (
                                        <p className="text-[12px] text-[#991B1B]">{commentFeedback}</p>
                                    )}
                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            className="min-h-[40px] rounded-full bg-[#111111] px-5 text-[12px] font-medium text-white hover:bg-[#2B2B2B]"
                                        >
                                            Kirim Komentar
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                )}
            </dialog>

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
        </main>
    );
}
