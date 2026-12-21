import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import { submitArticleComment } from '../services/api';
import { EducationVisual } from './EducationVisuals';
import { ArrowLeftIcon, CameraIcon } from './Icons';
import { ProductVisual } from './ProductVisuals';

export default function ArticleDetailPage({
    article,
    allArticles,
    products,
    currentUser,
    onAddComment,
    onOpenArticleDetail,
    onOpenProduct,
    onAddToCart,
    onOpenMoraAi,
    onBackToEducation,
    onGoToLogin,
}) {
    const [newCommentText, setNewCommentText] = useState('');
    const [commentFeedback, setCommentFeedback] = useState('');

    useEffect(() => {
        setNewCommentText('');
        setCommentFeedback('');
    }, [article?.id]);

    const otherArticles = useMemo(() => {
        if (!article) return [];
        const others = allArticles.filter((a) => a.id !== article.id);
        const sameCategory = others.filter((a) => a.category === article.category);
        const rest = others.filter((a) => a.category !== article.category);
        return [...sameCategory, ...rest].slice(0, 6);
    }, [allArticles, article]);

    if (!article) {
        return (
            <main className="mx-auto w-full max-w-[1280px] px-4 py-12 pb-24 sm:px-8 lg:px-12 md:pb-20">
                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
                    <h1 className="text-[18px] font-semibold text-[#111111]">Artikel tidak ditemukan</h1>
                    <p className="mt-2 text-[14px] text-[#595959]">
                        Topik edukasi yang Anda cari belum tersedia atau telah dihapus.
                    </p>
                    <button
                        type="button"
                        onClick={onBackToEducation}
                        className="mt-5 min-h-[44px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                    >
                        Kembali ke Edukasi
                    </button>
                </div>
            </main>
        );
    }

    const relatedProducts = (article.relatedProductIds || [])
        .map((id) => products.find((p) => p.id === id))
        .filter(Boolean);

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!currentUser) {
            setCommentFeedback('Silakan masuk ke akun Animora terlebih dahulu untuk mengirim komentar.');
            return;
        }
        const text = newCommentText.trim();
        if (!text) {
            setCommentFeedback('Tulis komentar atau pertanyaan terlebih dahulu.');
            return;
        }

        const res = await submitArticleComment({
            slug: article.slug,
            text,
        });

        if (!res.ok) {
            setCommentFeedback(res.message || 'Gagal mengirim komentar. Pastikan Anda sudah login.');
            return;
        }

        onAddComment(article.id, {
            id: res.data?.id || `c-${Date.now()}`,
            author: res.data?.author || currentUser.name,
            role: res.data?.role || currentUser.roleLabel || 'User',
            time: res.data?.time || 'Baru saja',
            text: res.data?.text || text,
        });

        setNewCommentText('');
        setCommentFeedback('');
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Top Back Action */}
            <div className="mb-6 flex items-center justify-between gap-3 pt-2">
                <button
                    type="button"
                    onClick={onBackToEducation}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                >
                    <ArrowLeftIcon className="h-4 w-4" />
                    <span>Kembali ke Edukasi</span>
                </button>
            </div>

            {/* Article Header & Hero Visual */}
            <article className="mx-auto max-w-4xl">
                <header>
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-[#595959]">
                        {article.category} · {article.petType} · {article.readTime}
                    </p>
                    <h1 className="mt-2 text-[24px] font-bold leading-snug tracking-tight text-[#111111] sm:text-[32px]">
                        {article.title}
                    </h1>
                    <p className="mt-2 text-[13px] text-[#595959]">
                        {article.date} · {article.comments.length} komentar diskusi
                    </p>
                </header>

                <div className="-mx-4 mt-6 aspect-[16/9] overflow-hidden rounded-none bg-[#EAECEF] sm:mx-0 sm:rounded-2xl">
                    <EducationVisual
                        type={article.visual}
                        darkMood={article.featured}
                        className="h-full w-full object-cover"
                    />
                </div>

                {/* Article Content */}
                <div className="mt-7 space-y-4 text-[14.5px] leading-[1.8] text-[#111111] sm:text-[15.5px]">
                    {article.content.map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                    ))}
                </div>

                {/* Related Products & Mora AI CTA */}
                {relatedProducts.length > 0 && (
                    <section className="mt-8 rounded-2xl bg-[#F5F5F5] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-[14px] font-semibold text-[#111111]">
                                Produk Terkait di Katalog Animora
                            </h2>
                            <button
                                type="button"
                                onClick={onOpenMoraAi}
                                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#111111] hover:underline"
                            >
                                <CameraIcon className="h-3.5 w-3.5" />
                                <span>Cek lewat Mora AI</span>
                            </button>
                        </div>

                        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {relatedProducts.map((prod) => (
                                <div
                                    key={prod.id}
                                    className="flex items-center justify-between gap-3 rounded-xl bg-white p-3"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => onOpenProduct(prod)}
                                            className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EAECEF]"
                                            aria-label={`Lihat ${prod.name}`}
                                        >
                                            <ProductVisual type={prod.visual} imageUrl={prod.imageUrl} className="h-full w-full" />
                                        </button>
                                        <div className="min-w-0">
                                            <button
                                                type="button"
                                                onClick={() => onOpenProduct(prod)}
                                                className="block truncate text-left text-[13px] font-semibold text-[#111111] hover:underline"
                                            >
                                                {prod.name}
                                            </button>
                                            <p className="text-[12px] text-[#595959]">{formatRupiah(prod.price)}</p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => onAddToCart(prod, e)}
                                        className="shrink-0 rounded-full bg-[#111111] px-3.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#2B2B2B]"
                                    >
                                        Tambah
                                    </button>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Community Discussion Section */}
                <section aria-label="Ruang diskusi artikel" className="mt-10 border-t border-[#E5E5E5] pt-8">
                    <h2 className="text-[18px] font-semibold text-[#111111]">
                        Ruang Diskusi ({article.comments.length})
                    </h2>

                    <div className="mt-4 space-y-3">
                        {article.comments.length === 0 ? (
                            <p className="rounded-xl bg-[#F5F5F5] p-4 text-[13px] text-[#595959]">
                                Belum ada komentar. Jadilah yang pertama membagikan pengalaman atau pertanyaan pada topik ini.
                            </p>
                        ) : (
                            article.comments.map((comment) => (
                                <div key={comment.id} className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
                                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                                        <span className="font-semibold text-[#111111]">
                                            {comment.author}{' '}
                                            <span className="font-normal text-[#595959]">({comment.role})</span>
                                        </span>
                                        <span className="text-[11px] text-[#737373]">{comment.time}</span>
                                    </div>
                                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#595959]">
                                        {comment.text}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>

                    {currentUser ? (
                        <form onSubmit={handlePostComment} className="mt-5 space-y-3 rounded-2xl bg-[#F5F5F5] p-4 sm:p-5">
                            <label htmlFor="article-comment-input" className="block text-[13px] font-semibold text-[#111111]">
                                Tulis Pertanyaan atau Komentar ({currentUser.name})
                            </label>
                            <textarea
                                id="article-comment-input"
                                rows={3}
                                value={newCommentText}
                                onChange={(e) => setNewCommentText(e.target.value)}
                                placeholder="Bagikan pengalaman perawatan hewan atau ajukan pertanyaan..."
                                className="w-full rounded-xl bg-white p-3.5 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                            />
                            {commentFeedback && <p className="text-[12px] text-[#991B1B]">{commentFeedback}</p>}
                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    className="min-h-[42px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                                >
                                    Kirim Komentar
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-4 sm:flex-row sm:items-center sm:p-5">
                            <div>
                                <p className="text-[13px] font-semibold text-[#111111]">
                                    Masuk untuk Berkomentar
                                </p>
                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                    Komentar diskusi hanya dapat dikirim oleh pengguna yang telah login.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={onGoToLogin}
                                className="min-h-[40px] shrink-0 rounded-full bg-[#111111] px-5 text-[12.5px] font-medium text-white hover:bg-[#2B2B2B]"
                            >
                                Masuk Akun
                            </button>
                        </div>
                    )}
                </section>
            </article>

            {/* Other Articles Horizontal Swipeable Strip */}
            {otherArticles.length > 0 && (
                <section aria-label="Artikel dan topik lainnya" className="mt-14 border-t border-[#E5E5E5] pt-10">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <h2 className="text-[20px] font-semibold tracking-tight text-[#111111] sm:text-[22px]">
                                Artikel &amp; Topik Lainnya
                            </h2>
                            <p className="mt-1 text-[13px] text-[#595959]">
                                Geser ke samping untuk membaca topik edukasi lainnya.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onBackToEducation}
                            className="shrink-0 text-[13px] font-semibold text-[#111111] hover:underline underline-offset-4"
                        >
                            Semua Artikel
                        </button>
                    </div>

                    <div className="no-scrollbar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
                        {otherArticles.map((item) => (
                            <article
                                key={item.id}
                                className="flex w-[210px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white transition-colors hover:border-[#111111] sm:w-[255px]"
                            >
                                <button
                                    type="button"
                                    onClick={() => onOpenArticleDetail(item)}
                                    aria-label={`Baca artikel ${item.title}`}
                                    className="aspect-[16/10] w-full overflow-hidden bg-[#EAECEF]"
                                >
                                    <EducationVisual type={item.visual} className="h-full w-full object-cover" />
                                </button>
                                <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                                    <button
                                        type="button"
                                        onClick={() => onOpenArticleDetail(item)}
                                        className="text-left"
                                    >
                                        <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#595959]">
                                            {item.category}
                                        </p>
                                        <h3 className="mt-1 line-clamp-2 text-[13.5px] font-semibold leading-snug text-[#111111] hover:underline sm:text-[14.5px]">
                                            {item.title}
                                        </h3>
                                    </button>
                                    <p className="mt-2 text-[11px] text-[#595959]">
                                        {item.date} · {item.comments.length} komentar
                                    </p>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            )}
        </main>
    );
}
