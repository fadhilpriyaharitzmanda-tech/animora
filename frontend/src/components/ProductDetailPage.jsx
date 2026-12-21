import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import { ArrowLeftIcon, BagIcon, HeartIcon, MedicalCrossIcon, StarIcon } from './Icons';
import { ProductVisual } from './ProductVisuals';

function buildSeedProductReviews(product) {
    if (!product) return [];
    if (product.isMedicine) {
        return [
            {
                id: `${product.id}-rev-1`,
                author: 'Rina Kusuma',
                pet: product.petType,
                rating: 5,
                date: '2 hari lalu',
                comment: `Label dokter dan aturan pakai di kemasan ${product.name} sangat jelas, aman digunakan setelah konsultasi ringan.`,
            },
            {
                id: `${product.id}-rev-2`,
                author: 'Taufik Hidayat',
                pet: product.petType,
                rating: 5,
                date: '5 hari lalu',
                comment: 'Pengemasan dari apotek mitra sangat rapi dan tersegel dengan baik.',
            },
        ];
    }
    return [
        {
            id: `${product.id}-rev-1`,
            author: 'Salsa Wijaya',
            pet: product.petType,
            rating: 5,
            date: '3 hari lalu',
            comment: `${product.name} kualitasnya bagus dan langsung disukai peliharaan saya di rumah.`,
        },
        {
            id: `${product.id}-rev-2`,
            author: 'Bima Saputra',
            pet: product.petType,
            rating: 4,
            date: '1 minggu lalu',
            comment: 'Pengiriman cepat, kemasan aman, dan sesuai deskripsi toko.',
        },
    ];
}

export default function ProductDetailPage({
    product,
    allProducts,
    currentUser,
    wishlistIds,
    cartIds,
    extraReviewsByProduct,
    onAddProductReview,
    onToggleWishlist,
    onAddToCart,
    onBuyNow,
    onOpenCart,
    onOpenProduct,
    onBackToCatalog,
}) {
    const [addedNotice, setAddedNotice] = useState(false);
    const [newReviewRating, setNewReviewRating] = useState(5);
    const [newReviewText, setNewReviewText] = useState('');
    const [reviewNotice, setReviewNotice] = useState('');

    useEffect(() => {
        setAddedNotice(false);
        setReviewNotice('');
        setNewReviewText('');
    }, [product?.id]);

    const recommendations = useMemo(() => {
        if (!product) return [];
        const others = allProducts.filter((p) => p.id !== product.id);
        const sameFocus = others.filter(
            (p) => p.petType === product.petType || p.category === product.category
        );
        const rest = others.filter(
            (p) => p.petType !== product.petType && p.category !== product.category
        );
        return [...sameFocus, ...rest].slice(0, 8);
    }, [allProducts, product]);

    if (!product) {
        return (
            <main className="mx-auto w-full max-w-[1280px] px-4 py-12 pb-24 sm:px-8 lg:px-12 md:pb-20">
                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
                    <h1 className="text-[18px] font-semibold text-[#111111]">Produk tidak ditemukan</h1>
                    <p className="mt-2 text-[14px] text-[#595959]">
                        Produk yang Anda cari belum tersedia atau telah dihapus dari katalog.
                    </p>
                    <button
                        type="button"
                        onClick={onBackToCatalog}
                        className="mt-5 min-h-[44px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                    >
                        Kembali ke Katalog
                    </button>
                </div>
            </main>
        );
    }

    const isWishlisted = wishlistIds.includes(product.id);
    const seedReviews = buildSeedProductReviews(product);
    const addedReviews = extraReviewsByProduct[product.id] || [];
    const allReviews = [...addedReviews, ...seedReviews];

    const baseCounts = product.isMedicine
        ? { 5: 34, 4: 8, 3: 3, 2: 1, 1: 0 }
        : { 5: 29, 4: 11, 3: 4, 2: 2, 1: 0 };
    const ratingCounts = { ...baseCounts };
    addedReviews.forEach((r) => {
        const key = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
        ratingCounts[key] = (ratingCounts[key] || 0) + 1;
    });
    const totalRatingCount = Object.values(ratingCounts).reduce((sum, n) => sum + n, 0);
    const weightedSum = [5, 4, 3, 2, 1].reduce((sum, star) => sum + star * ratingCounts[star], 0);
    const avgRating = (weightedSum / Math.max(totalRatingCount, 1)).toFixed(1);
    const filledStarCount = Math.round(Number(avgRating));

    const ratingRows = [5, 4, 3, 2, 1].map((star) => ({
        star,
        count: ratingCounts[star],
        pct: Math.round((ratingCounts[star] / Math.max(totalRatingCount, 1)) * 100),
    }));

    const handleAdd = (e) => {
        onAddToCart(product, e);
        setAddedNotice(true);
    };

    const handleSubmitReview = (e) => {
        e.preventDefault();
        const text = newReviewText.trim();
        if (!text) {
            setReviewNotice('Mohon tulis ulasan singkat terlebih dahulu.');
            return;
        }
        onAddProductReview(product.id, {
            id: `prod-rev-${Date.now()}`,
            author: currentUser?.name || 'Pembeli Animora',
            pet: product.petType,
            rating: Number(newReviewRating),
            date: 'Baru saja',
            comment: text,
        });
        setNewReviewText('');
        setReviewNotice('Ulasan Anda berhasil ditambahkan.');
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Top Back Action */}
            <div className="mb-6 flex items-center justify-between gap-3 pt-2">
                <button
                    type="button"
                    onClick={onBackToCatalog}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                >
                    <ArrowLeftIcon className="h-4 w-4" />
                    <span>Kembali ke Katalog</span>
                </button>
            </div>

            {/* Product Detail 2-Column Content */}
            <section className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:gap-10">
                <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[#EAECEF]">
                    <ProductVisual type={product.visual} imageUrl={product.imageUrl} className="h-full w-full" />
                </div>

                <div className="flex flex-col justify-between">
                    <div>
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#595959] sm:text-[12px]">
                            {product.category} · {product.petType}
                        </p>
                        <h1 className="mt-1.5 text-[22px] font-semibold tracking-tight text-[#111111] sm:text-[26px]">
                            {product.name}
                        </h1>

                        <div className="mt-2 flex flex-wrap items-center gap-3">
                            <p className="text-[22px] font-semibold text-[#111111]">
                                {formatRupiah(product.price)}
                            </p>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF9C3] px-3 py-1 text-[12px] font-semibold text-[#854D0E]">
                                <StarIcon filled className="h-3.5 w-3.5 text-[#EAB308]" />
                                <span>
                                    {avgRating} ({totalRatingCount} ulasan)
                                </span>
                            </span>
                        </div>

                        <p className="mt-3.5 text-[14px] leading-relaxed text-[#595959]">
                            {product.description}
                        </p>

                        <div className="mt-5 rounded-xl bg-[#F5F5F5] p-4 text-[13px]">
                            <p className="font-semibold text-[#111111]">{product.sellerName}</p>
                            <p className="mt-0.5 text-[#595959]">
                                Status penjual: {product.sellerType} · Stok tersedia: {product.stock} unit
                            </p>
                        </div>

                        {product.isMedicine && product.doctorLabel ? (
                            <div className="mt-5 rounded-2xl border border-[#E5E5E5] bg-white p-5">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0F0] pb-3.5">
                                    <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#111111]">
                                        <MedicalCrossIcon className="h-4 w-4 shrink-0" />
                                        <span>Informasi Obat Berlabel Dokter</span>
                                    </div>
                                    <span className="rounded-full bg-[#F5F5F5] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                                        {product.doctorLabel.labelNumber}
                                    </span>
                                </div>

                                <dl className="divide-y divide-[#F5F5F5] text-[13px]">
                                    <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[120px_1fr] sm:gap-3">
                                        <dt className="font-medium text-[#595959]">Verifikasi</dt>
                                        <dd className="font-semibold text-[#111111]">
                                            {product.doctorLabel.verifiedBy}
                                        </dd>
                                    </div>
                                    <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[120px_1fr] sm:gap-3">
                                        <dt className="font-medium text-[#595959]">Kandungan</dt>
                                        <dd className="leading-relaxed text-[#111111]">
                                            {product.doctorLabel.activeIngredients}
                                        </dd>
                                    </div>
                                    <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[120px_1fr] sm:gap-3">
                                        <dt className="font-medium text-[#595959]">Aturan Pakai</dt>
                                        <dd className="leading-relaxed text-[#111111]">
                                            {product.doctorLabel.dosage}
                                        </dd>
                                    </div>
                                </dl>

                                <div className="mt-2 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5 text-[12.5px] leading-relaxed">
                                    <p className="font-semibold text-[#111111]">Peringatan Penggunaan</p>
                                    <p className="mt-0.5 text-[#595959]">{product.doctorLabel.warning}</p>
                                </div>
                            </div>
                        ) : (
                            product.specs && (
                                <dl className="mt-5 space-y-2 border-t border-[#E5E5E5] pt-4 text-[13px]">
                                    {Object.entries(product.specs).map(([key, value]) => (
                                        <div key={key} className="flex justify-between gap-4">
                                            <dt className="capitalize text-[#595959]">{key}</dt>
                                            <dd className="text-right font-medium text-[#111111]">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )
                        )}
                    </div>

                    <div className="mt-7 space-y-3">
                        <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                            <button
                                type="button"
                                onClick={() => onToggleWishlist(product.id)}
                                aria-label={isWishlisted ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
                                aria-pressed={isWishlisted}
                                className={`inline-flex min-h-[46px] shrink-0 items-center justify-center rounded-full border px-4 transition-colors ${
                                    isWishlisted
                                        ? 'border-[#DC2626] text-[#DC2626]'
                                        : 'border-[#E5E5E5] text-[#595959] hover:border-[#111111] hover:text-[#111111]'
                                }`}
                            >
                                <HeartIcon filled={isWishlisted} className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={handleAdd}
                                className="min-h-[46px] flex-1 rounded-full border border-[#111111] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F5]"
                            >
                                Tambah Keranjang
                            </button>
                            <button
                                type="button"
                                onClick={() => onBuyNow(product)}
                                className="min-h-[46px] flex-1 rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#2B2B2B]"
                            >
                                Beli Sekarang
                            </button>
                        </div>

                        {addedNotice && (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-2.5 text-[12.5px]">
                                <span className="font-medium text-[#111111]">
                                    Produk masuk ke keranjang belanja.
                                </span>
                                <button
                                    type="button"
                                    onClick={onOpenCart}
                                    className="font-semibold text-[#111111] underline underline-offset-4"
                                >
                                    Lihat Keranjang
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* Buyer Ratings & Reviews Section matching reference yellow rating bars + overall star display */}
            <section aria-label="Rating dan ulasan pembeli" className="mt-14 border-t border-[#E5E5E5] pt-10">
                <h2 className="text-[20px] font-semibold tracking-tight text-[#111111]">
                    Rating &amp; Ulasan Pembeli
                </h2>

                {/* Yellow Star Rating Breakdown Summary Card matching reference photo */}
                <div className="mt-5 grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:grid-cols-[1fr_200px] sm:p-6">
                    <div className="space-y-2.5">
                        {ratingRows.map((row) => (
                            <div key={row.star} className="flex items-center gap-3 text-[13px]">
                                <div className="flex w-8 shrink-0 items-center justify-end gap-1 font-semibold text-[#111111] tabular-nums">
                                    <span>{row.star}</span>
                                    <StarIcon filled className="h-3.5 w-3.5 text-[#FACC15]" />
                                </div>
                                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F3F4F6]">
                                    <div
                                        className="h-full rounded-full bg-[#FACC15] transition-all duration-300"
                                        style={{ width: `${row.pct}%` }}
                                    />
                                </div>
                                <span className="w-10 shrink-0 text-right text-[12px] font-medium text-[#595959] tabular-nums">
                                    {row.pct}%
                                </span>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-col items-center justify-center border-t border-[#F0F0F0] pt-4 text-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                        <p className="text-[40px] font-bold leading-none tracking-tight text-[#111111] tabular-nums">
                            {avgRating}
                        </p>
                        <div className="mt-2.5 flex items-center justify-center gap-1" aria-label={`Skor ${avgRating} dari 5`}>
                            {[1, 2, 3, 4, 5].map((starIdx) => (
                                <StarIcon
                                    key={starIdx}
                                    filled={starIdx <= filledStarCount}
                                    className="h-5 w-5 text-[#FACC15]"
                                />
                            ))}
                        </div>
                        <p className="mt-2 text-[12.5px] font-medium text-[#737373]">
                            {totalRatingCount} Penilaian
                        </p>
                    </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                        <div className="space-y-3">
                            {allReviews.map((rev) => (
                                <article key={rev.id} className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                                        <span className="font-semibold text-[#111111]">
                                            {rev.author} ·{' '}
                                            <span className="font-normal text-[#595959]">Pemilik {rev.pet}</span>
                                        </span>
                                        <span className="inline-flex items-center gap-0.5 text-[#FACC15]" aria-label={`Rating ${rev.rating} dari 5`}>
                                            {[1, 2, 3, 4, 5].map((idx) => (
                                                <StarIcon
                                                    key={idx}
                                                    filled={idx <= Number(rev.rating)}
                                                    className="h-3.5 w-3.5"
                                                />
                                            ))}
                                        </span>
                                    </div>
                                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#595959]">{rev.comment}</p>
                                    {rev.date && <p className="mt-1.5 text-[11px] text-[#737373]">{rev.date}</p>}
                                </article>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <form onSubmit={handleSubmitReview} className="space-y-3 rounded-2xl bg-[#F5F5F5] p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label htmlFor="product-review-text" className="text-[14px] font-semibold text-[#111111]">
                                    Tulis Ulasan Pembeli
                                </label>
                                <select
                                    aria-label="Pilih rating produk"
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
                                id="product-review-text"
                                rows={3}
                                value={newReviewText}
                                onChange={(e) => setNewReviewText(e.target.value)}
                                placeholder="Bagikan pengalaman Anda menggunakan produk ini untuk hewan peliharaan..."
                                className="w-full rounded-xl bg-white p-3.5 text-[13px] text-[#111111] placeholder:text-[#737373]"
                            />
                            {reviewNotice && <p className="text-[12px] font-medium text-[#111111]">{reviewNotice}</p>}
                            <button
                                type="submit"
                                className="min-h-[42px] w-full rounded-full bg-[#111111] px-5 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                            >
                                Kirim Ulasan Pembeli
                            </button>
                        </form>
                    </div>
                </div>
            </section>

            {/* Horizontal Scrollable Recommendations Below */}
            {recommendations.length > 0 && (
                <section aria-label="Rekomendasi produk lain" className="mt-14 border-t border-[#E5E5E5] pt-10">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <h2 className="text-[20px] font-semibold tracking-tight text-[#111111] sm:text-[22px]">
                                Rekomendasi Produk Lain
                            </h2>
                            <p className="mt-1 text-[13px] text-[#595959]">
                                Geser ke samping untuk melihat pilihan produk lainnya.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onBackToCatalog}
                            className="shrink-0 text-[13px] font-semibold text-[#111111] hover:underline underline-offset-4"
                        >
                            Semua Produk
                        </button>
                    </div>

                    <div className="no-scrollbar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
                        {recommendations.map((rec) => {
                            const recWishlisted = wishlistIds.includes(rec.id);
                            const recInCart = cartIds.includes(rec.id);
                            return (
                                <article
                                    key={rec.id}
                                    className="group flex w-[172px] shrink-0 snap-start flex-col bg-white sm:w-[228px]"
                                >
                                    <button
                                        type="button"
                                        onClick={() => onOpenProduct(rec)}
                                        aria-label={`Lihat detail ${rec.name}`}
                                        className="aspect-square w-full overflow-hidden rounded-xl bg-[#EAECEF] text-left sm:rounded-2xl"
                                    >
                                        <ProductVisual
                                            type={rec.visual}
                                            imageUrl={rec.imageUrl}
                                            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                                        />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => onOpenProduct(rec)}
                                        className="mt-2.5 text-left sm:mt-3"
                                    >
                                        <h3 className="truncate text-[13.5px] font-semibold text-[#111111] sm:text-[15px]">
                                            {rec.name}
                                        </h3>
                                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:text-[12.5px]">
                                            {rec.description}
                                        </p>
                                    </button>

                                    <div className="mt-2.5 flex items-center justify-between gap-1 pt-0.5 sm:mt-3">
                                        <button
                                            type="button"
                                            onClick={() => onOpenProduct(rec)}
                                            className={`truncate rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors sm:px-3 sm:py-1.5 sm:text-[12.5px] ${
                                                recInCart
                                                    ? 'border-[#111111] bg-[#111111] text-white'
                                                    : 'border-[#E5E5E5] bg-white text-[#111111] group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-white'
                                            }`}
                                        >
                                            {formatRupiah(rec.price)}
                                        </button>

                                        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                                            <button
                                                type="button"
                                                onClick={() => onToggleWishlist(rec.id)}
                                                aria-label={`${recWishlisted ? 'Hapus dari' : 'Simpan ke'} wishlist: ${rec.name}`}
                                                aria-pressed={recWishlisted}
                                                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8 ${
                                                    recWishlisted
                                                        ? 'text-[#DC2626]'
                                                        : 'text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]'
                                                }`}
                                            >
                                                <HeartIcon filled={recWishlisted} className="h-[15px] w-[15px] sm:h-4 sm:w-4" />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={(e) => onAddToCart(rec, e)}
                                                aria-label={`Tambah ${rec.name} ke keranjang`}
                                                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8 ${
                                                    recInCart
                                                        ? 'bg-[#111111] text-white'
                                                        : 'text-[#595959] hover:bg-[#111111] hover:text-white'
                                                }`}
                                            >
                                                <BagIcon className="h-[15px] w-[15px] sm:h-4 sm:w-4" />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </section>
            )}
        </main>
    );
}
