import React, { useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import {
    BagIcon,
    CameraIcon,
    ChatIcon,
    CheckIcon,
    CloseIcon,
    HeartIcon,
    HistoryIcon,
    MedicalCrossIcon,
} from './Icons';
import { ProductVisual } from './ProductVisuals';

const ORDER_STATUS_FILTERS = [
    { id: 'semua', label: 'Semua' },
    { id: 'menunggu_pembayaran', label: 'Menunggu Pembayaran' },
    { id: 'diproses', label: 'Diproses' },
    { id: 'dikirim', label: 'Dikirim' },
    { id: 'selesai', label: 'Selesai' },
];

const STATUS_LABEL = {
    menunggu_pembayaran: 'Menunggu Pembayaran',
    diproses: 'Diproses Toko',
    dikirim: 'Dalam Pengiriman',
    selesai: 'Selesai',
    dibatalkan: 'Dibatalkan',
};

function formatDisplayDate(value) {
    if (!value) return '';
    if (typeof value === 'string' && !value.includes('T')) return value;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export default function UserOrdersPage({
    orders,
    aiHistory,
    allProducts,
    wishlistIds,
    onPayOrder,
    onCompleteStoreOrder,
    onSubmitDispute,
    onToggleWishlist,
    onAddToCart,
    onOpenProduct,
    onOpenAiScan,
    onConsultScanWithExpert,
    onNavigatePath,
}) {
    const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'ai-history' | 'wishlist'
    const [statusFilter, setStatusFilter] = useState('semua');
    const [disputeTarget, setDisputeTarget] = useState(null);
    const [disputeReason, setDisputeReason] = useState('');
    const [actionNotice, setActionNotice] = useState('');

    const wishlistProducts = useMemo(() => {
        return allProducts.filter((p) => wishlistIds.includes(p.id));
    }, [allProducts, wishlistIds]);

    const filteredOrders = useMemo(() => {
        if (statusFilter === 'semua') return orders;
        return orders
            .map((order) => ({
                ...order,
                storeOrders: order.storeOrders.filter((so) => so.status === statusFilter),
            }))
            .filter((order) => order.storeOrders.length > 0);
    }, [orders, statusFilter]);

    const handleSendDispute = (e) => {
        e.preventDefault();
        if (!disputeTarget || !disputeReason.trim()) return;
        if (onSubmitDispute) {
            onSubmitDispute({
                storeOrderId: disputeTarget.storeOrder.id,
                orderNumber: disputeTarget.orderNumber,
                invoiceCode: disputeTarget.storeOrder.invoiceCode,
                storeName: disputeTarget.storeOrder.storeName,
                reason: disputeReason.trim(),
                amount: disputeTarget.storeOrder.items.reduce((s, it) => s + it.price * it.qty, 0),
            });
        }
        setActionNotice(
            `Laporan kendala untuk paket ${disputeTarget.storeOrder.invoiceCode} telah dikirim ke tim Admin.`
        );
        setDisputeReason('');
        setDisputeTarget(null);
    };

    return (
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-8 lg:px-12 md:pb-20">
            {/* Clean Summary Header */}
            <section className="flex flex-col justify-between gap-6 border-b border-[#E5E5E5] pt-2 pb-6 lg:flex-row lg:items-end">
                <div>
                    <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                        Aktivitas &amp; Riwayat
                    </p>
                    <h1 className="mt-1 text-[26px] font-bold tracking-tight text-[#111111] sm:text-[32px]">
                        Pesanan, Mora AI &amp; Wishlist
                    </h1>
                    <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-[#595959]">
                        Lacak paket dari tiap toko, tinjau hasil skrining Mora AI, dan kelola produk favorit Anda.
                    </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:w-auto sm:gap-3">
                    {[
                        { label: 'Pesanan', value: orders.length, tab: 'orders' },
                        { label: 'Hasil AI', value: aiHistory.length, tab: 'ai-history' },
                        { label: 'Wishlist', value: wishlistProducts.length, tab: 'wishlist' },
                    ].map((box) => (
                        <button
                            key={box.tab}
                            type="button"
                            onClick={() => setActiveTab(box.tab)}
                            className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
                                activeTab === box.tab
                                    ? 'border-[#111111] bg-[#111111] text-white'
                                    : 'border-[#E5E5E5] bg-[#FAFAFA] text-[#111111] hover:border-[#111111]'
                            }`}
                        >
                            <p
                                className={`text-[11px] font-medium ${
                                    activeTab === box.tab ? 'text-white/75' : 'text-[#595959]'
                                }`}
                            >
                                {box.label}
                            </p>
                            <p className="mt-0.5 text-[20px] font-bold tabular-nums">{box.value}</p>
                        </button>
                    ))}
                </div>
            </section>

            {/* Primary Navigation Tabs */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div role="tablist" aria-label="Kategori aktivitas akun" className="flex flex-wrap gap-2">
                    {[
                        { id: 'orders', label: 'Riwayat Pesanan', icon: BagIcon },
                        { id: 'ai-history', label: 'Riwayat Mora AI', icon: HistoryIcon },
                        { id: 'wishlist', label: 'Wishlist Saya', icon: HeartIcon },
                    ].map((tab) => {
                        const IconComp = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setActiveTab(tab.id)}
                                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-4 text-[12.5px] font-medium transition-colors ${
                                    active
                                        ? 'border-[#111111] bg-[#111111] text-white'
                                        : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111] hover:text-[#111111]'
                                }`}
                            >
                                <IconComp className="h-3.5 w-3.5" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {activeTab === 'ai-history' && (
                    <button
                        type="button"
                        onClick={() => onOpenAiScan(null)}
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#111111] px-4 text-[12.5px] font-semibold text-white hover:bg-[#2B2B2B]"
                    >
                        <CameraIcon className="h-3.5 w-3.5" />
                        <span>Scan Foto Baru</span>
                    </button>
                )}
            </div>

            {actionNotice && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-3 text-[13px] text-[#111111]">
                    <span>{actionNotice}</span>
                    <button
                        type="button"
                        onClick={() => setActionNotice('')}
                        aria-label="Tutup pemberitahuan"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595959] hover:bg-white hover:text-[#111111]"
                    >
                        <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}

            {/* Tab 1: Multi-Store Orders */}
            {activeTab === 'orders' && (
                <section className="mt-5 space-y-5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {ORDER_STATUS_FILTERS.map((st) => (
                            <button
                                key={st.id}
                                type="button"
                                onClick={() => setStatusFilter(st.id)}
                                className={`min-h-[34px] rounded-full border px-3.5 text-[12px] font-medium transition-colors ${
                                    statusFilter === st.id
                                        ? 'border-[#111111] bg-[#F5F5F5] font-semibold text-[#111111]'
                                        : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                }`}
                            >
                                {st.label}
                            </button>
                        ))}
                    </div>

                    {filteredOrders.length === 0 ? (
                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-12 text-center">
                            <p className="text-[15px] font-semibold text-[#111111]">
                                Belum ada pesanan pada status ini
                            </p>
                            <p className="mt-1.5 text-[13px] text-[#595959]">
                                Jelajahi katalog untuk membeli pakan, perlengkapan, atau obat berlabel dokter.
                            </p>
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/katalog')}
                                className="mt-5 min-h-[42px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                            >
                                Buka Katalog
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {filteredOrders.map((order) => (
                                <article
                                    key={order.orderNumber}
                                    className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-4 sm:px-6">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="font-mono text-[14.5px] font-bold text-[#111111]">
                                                    {order.orderNumber}
                                                </h2>
                                                <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                                                    {order.paymentStatus === 'paid' ? 'Lunas' : 'Menunggu Bayar'}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-[12px] text-[#595959]">
                                                {formatDisplayDate(order.createdAt)} · {order.paymentMethod}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <div className="text-right">
                                                <p className="text-[11px] text-[#595959]">Total Checkout</p>
                                                <p className="text-[16px] font-bold text-[#111111] tabular-nums">
                                                    {formatRupiah(order.grandTotal)}
                                                </p>
                                            </div>
                                            {order.paymentStatus !== 'paid' && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onPayOrder(order.orderNumber);
                                                        setActionNotice(
                                                            `Pembayaran untuk ${order.orderNumber} berhasil dikonfirmasi.`
                                                        );
                                                    }}
                                                    className="min-h-[38px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                >
                                                    Bayar Sekarang
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="divide-y divide-[#EAEAEA] px-5 sm:px-6">
                                        {order.storeOrders.map((so) => (
                                            <div key={so.id} className="py-4 sm:py-5">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                                                        <span className="font-semibold text-[#111111]">
                                                            {so.storeName}
                                                        </span>
                                                        <span className="text-[#737373]">·</span>
                                                        <span className="text-[12px] text-[#595959]">
                                                            {so.isMedicineStore ? 'Apotek Obat Terverifikasi' : 'Toko Resmi'}
                                                        </span>
                                                        <span className="rounded-md bg-[#F5F5F5] px-2 py-0.5 font-mono text-[11px] text-[#595959]">
                                                            {so.invoiceCode}
                                                        </span>
                                                    </div>
                                                    <span className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                                                        {STATUS_LABEL[so.status] || so.status}
                                                    </span>
                                                </div>

                                                <div className="mt-3.5 space-y-2.5">
                                                    {so.items.map((item) => (
                                                        <div
                                                            key={`${so.id}-${item.productId}`}
                                                            className="flex items-center justify-between gap-3 rounded-xl bg-[#FAFAFA] p-3"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-3">
                                                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EAECEF]">
                                                                    <ProductVisual type={item.visual} className="h-full w-full" />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-[13.5px] font-semibold text-[#111111]">
                                                                        {item.name}
                                                                    </p>
                                                                    <p className="mt-0.5 text-[12px] text-[#595959]">
                                                                        {item.qty} x {formatRupiah(item.price)}
                                                                        {item.isMedicine && item.labelNumber
                                                                            ? ` · Label ${item.labelNumber}`
                                                                            : ''}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <span className="shrink-0 text-[13.5px] font-semibold text-[#111111] tabular-nums">
                                                                {formatRupiah(item.price * item.qty)}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#595959]">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span>
                                                            {so.courierName} (
                                                            {so.shippingCost === 0
                                                                ? 'Gratis'
                                                                : formatRupiah(so.shippingCost)}
                                                            )
                                                        </span>
                                                        {so.trackingNumber && (
                                                            <span className="rounded-md border border-[#E5E5E5] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111]">
                                                                Resi: {so.trackingNumber}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        {so.status === 'dikirim' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    onCompleteStoreOrder(order.orderNumber, so.id);
                                                                    setActionNotice(
                                                                        `Pesanan ${so.invoiceCode} dari ${so.storeName} ditandai selesai.`
                                                                    );
                                                                }}
                                                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#111111] px-3.5 text-[11.5px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                            >
                                                                <CheckIcon className="h-3.5 w-3.5" />
                                                                <span>Konfirmasi Selesai</span>
                                                            </button>
                                                        )}
                                                        {so.status !== 'menunggu_pembayaran' && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setDisputeTarget({
                                                                        orderNumber: order.orderNumber,
                                                                        storeOrder: so,
                                                                    })
                                                                }
                                                                className="min-h-[34px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[11.5px] font-medium text-[#111111] hover:border-[#111111]"
                                                            >
                                                                Ajukan Komplain
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* Tab 2: AI Scan History in Clean 2-Column Grid */}
            {activeTab === 'ai-history' && (
                <section className="mt-6">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        {aiHistory.map((scan) => {
                            const recommended = allProducts.filter((p) =>
                                (scan.recommendedProductIds || []).includes(p.id)
                            );
                            return (
                                <article
                                    key={scan.id}
                                    className="flex flex-col justify-between rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6"
                                >
                                    <div>
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div>
                                                <p className="text-[11.5px] font-medium text-[#595959]">
                                                    {formatDisplayDate(scan.createdAt)} · {scan.petType}
                                                </p>
                                                <h2 className="mt-0.5 text-[17px] font-bold text-[#111111]">
                                                    {scan.title}
                                                </h2>
                                            </div>
                                            <span className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                                                {scan.urgency}
                                            </span>
                                        </div>

                                        {scan.notes && (
                                            <p className="mt-3 rounded-xl bg-[#F5F5F5] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#595959]">
                                                Keluhan: &ldquo;{scan.notes}&rdquo;
                                            </p>
                                        )}

                                        <p className="mt-3 text-[13.5px] leading-relaxed text-[#111111]">
                                            {scan.summary}
                                        </p>

                                        {recommended.length > 0 && (
                                            <div className="mt-4 border-t border-[#F0F0F0] pt-3.5">
                                                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                                    Rekomendasi Produk Terkait
                                                </p>
                                                <div className="mt-2 flex flex-wrap gap-2">
                                                    {recommended.map((prod) => (
                                                        <button
                                                            key={prod.id}
                                                            type="button"
                                                            onClick={() => onOpenProduct(prod)}
                                                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1.5 text-left text-[12px] transition-colors hover:border-[#111111]"
                                                        >
                                                            {prod.isMedicine && (
                                                                <MedicalCrossIcon className="h-3.5 w-3.5 shrink-0 text-[#111111]" />
                                                            )}
                                                            <span className="font-medium text-[#111111]">
                                                                {prod.name}
                                                            </span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F0F0] pt-4">
                                        <span className="text-[11px] text-[#737373]">
                                            Skrining awal non-medis
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => onConsultScanWithExpert(scan.title)}
                                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                        >
                                            <ChatIcon className="h-3.5 w-3.5" />
                                            <span>Konsultasi Pakar</span>
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Tab 3: Clean Monochrome Wishlist Grid matching CatalogPage */}
            {activeTab === 'wishlist' && (
                <section className="mt-6">
                    {wishlistProducts.length === 0 ? (
                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-12 text-center">
                            <p className="text-[15px] font-semibold text-[#111111]">Wishlist masih kosong</p>
                            <p className="mt-1.5 text-[13px] text-[#595959]">
                                Klik ikon hati pada produk di katalog untuk menyimpannya di sini.
                            </p>
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/katalog')}
                                className="mt-5 min-h-[42px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white"
                            >
                                Jelajahi Katalog
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                            {wishlistProducts.map((product) => (
                                <article key={product.id} className="group flex flex-col bg-white">
                                    <button
                                        type="button"
                                        onClick={() => onOpenProduct(product)}
                                        className="aspect-square w-full overflow-hidden rounded-xl bg-[#EAECEF] sm:rounded-2xl"
                                    >
                                        <ProductVisual
                                            type={product.visual}
                                            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onOpenProduct(product)}
                                        className="mt-2.5 text-left sm:mt-3.5"
                                    >
                                        <h2 className="truncate text-[13.5px] font-semibold text-[#111111] sm:text-[16px]">
                                            {product.name}
                                        </h2>
                                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#595959] sm:mt-1.5 sm:text-[13.5px]">
                                            {product.description}
                                        </p>
                                    </button>
                                    <div className="mt-2.5 flex items-center justify-between gap-2 pt-0.5 sm:mt-3.5">
                                        <button
                                            type="button"
                                            onClick={() => onOpenProduct(product)}
                                            className="truncate rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] transition-colors group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-white sm:px-3.5 sm:py-1.5 sm:text-[13px]"
                                        >
                                            {formatRupiah(product.price)}
                                        </button>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => onToggleWishlist(product.id)}
                                                aria-label={`Hapus ${product.name} dari wishlist`}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#DC2626] hover:bg-[#F5F5F5]"
                                            >
                                                <HeartIcon filled className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => onAddToCart(product, e)}
                                                aria-label={`Masukkan ${product.name} ke keranjang`}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-white hover:bg-[#2B2B2B]"
                                            >
                                                <BagIcon className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {disputeTarget && (
                <div
                    role="dialog"
                    aria-label="Ajukan Komplain Pesanan"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
                >
                    <form
                        onSubmit={handleSendDispute}
                        className="w-full max-w-md space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-6"
                    >
                        <h2 className="text-[16px] font-bold text-[#111111]">
                            Ajukan Komplain ({disputeTarget.storeOrder.invoiceCode})
                        </h2>
                        <p className="text-[12.5px] text-[#595959]">
                            Toko: {disputeTarget.storeOrder.storeName}. Tim Admin akan meninjau kendala sebelum dana diteruskan ke penjual.
                        </p>
                        <textarea
                            rows={3}
                            required
                            value={disputeReason}
                            onChange={(e) => setDisputeReason(e.target.value)}
                            placeholder="Jelaskan kendala barang rusak, kurang, atau tidak sesuai..."
                            className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDisputeTarget(null)}
                                className="min-h-[40px] rounded-xl border border-[#E5E5E5] px-4 text-[12.5px] font-medium text-[#111111]"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                className="min-h-[40px] rounded-xl bg-[#111111] px-5 text-[12.5px] font-semibold text-white hover:bg-[#2B2B2B]"
                            >
                                Kirim Laporan
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </main>
    );
}
