import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import {
    checkMidtransStatusApi,
    createMidtransTokenApi,
    fetchConsultationsApi,
    hasAuthToken,
    loadMidtransSnapScript,
    payConsultationApi,
    payOrderApi,
    updatePasswordApi,
    updateProfileApi,
} from '../services/api';
import {
    BagIcon,
    CameraIcon,
    ChatIcon,
    CheckIcon,
    CloseIcon,
    HeartIcon,
    HistoryIcon,
    MedicalCrossIcon,
    UserIcon,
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

const CONSULTATION_STATUS_LABEL = {
    pengajuan: 'Menunggu Persetujuan Pakar',
    disetujui_pakar: 'Disetujui Pakar · Siap Dibayar',
    pembayaran: 'Menunggu Pembayaran',
    menunggu_pembayaran: 'Menunggu Pembayaran',
    berjalan: 'Sesi Aktif',
    aktif: 'Sesi Aktif',
    selesai: 'Selesai',
    ditolak: 'Ditolak',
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
    currentUser = null,
    orders,
    aiHistory,
    allProducts,
    wishlistIds,
    savedAddresses = [],
    preferredShipping = 'reguler',
    initialTab = 'orders',
    onSaveAddress,
    onDeleteAddress,
    onSetDefaultAddress,
    onChangePreferredShipping,
    onPayOrder,
    onCompleteStoreOrder,
    onSubmitDispute,
    onToggleWishlist,
    onAddToCart,
    onOpenProduct,
    onOpenAiScan,
    onConsultScanWithExpert,
    onOrderUpdated,
    onUserUpdated,
    onOpenExpertChat,
    onNotifyToast,
    onNavigatePath,
}) {
    const [activeTab, setActiveTab] = useState(initialTab); // 'orders' | 'consultations' | 'ai-history' | 'wishlist' | 'profile'
    const [statusFilter, setStatusFilter] = useState('semua');
    const [disputeTarget, setDisputeTarget] = useState(null);
    const [disputeReason, setDisputeReason] = useState('');
    const [actionNotice, setActionNotice] = useState('');

    // Consultations & Hire Bookings states
    const [consultations, setConsultations] = useState([]);
    const [loadingConsultations, setLoadingConsultations] = useState(false);
    const [payingConsultationId, setPayingConsultationId] = useState(null);

    // Account Profile & Password states
    const [profileForm, setProfileForm] = useState({
        name: currentUser?.name || '',
        phone: currentUser?.phone || '',
        city: currentUser?.city || '',
    });
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [passwordForm, setPasswordForm] = useState({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const [isSavingPassword, setIsSavingPassword] = useState(false);

    // Profile Address Editor states
    const [editingAddressId, setEditingAddressId] = useState(null);
    const [addressFormOpen, setAddressFormOpen] = useState(savedAddresses.length === 0);
    const [addressForm, setAddressForm] = useState({
        recipient_name: currentUser?.name || '',
        phone: currentUser?.phone || '',
        address_line_1: '',
        address_line_2: '',
        city: currentUser?.city || 'Bandung',
        province: 'Jawa Barat',
        postal_code: '40115',
        is_default: true,
    });
    const [isSavingAddress, setIsSavingAddress] = useState(false);

    useEffect(() => {
        setActiveTab(initialTab);
    }, [initialTab]);

    useEffect(() => {
        setProfileForm({
            name: currentUser?.name || '',
            phone: currentUser?.phone || '',
            city: currentUser?.city || '',
        });
    }, [currentUser?.id, currentUser?.name, currentUser?.phone, currentUser?.city]);

    const loadConsultations = async () => {
        if (!hasAuthToken()) return;
        setLoadingConsultations(true);
        const res = await fetchConsultationsApi();
        setLoadingConsultations(false);
        if (res.ok && Array.isArray(res.data)) {
            setConsultations(res.data);
        }
    };

    useEffect(() => {
        if (currentUser?.id && hasAuthToken()) {
            loadConsultations();
        }
    }, [currentUser?.id]);

    useEffect(() => {
        if (activeTab === 'consultations' && hasAuthToken()) {
            loadConsultations();
        }
    }, [activeTab]);

    const handlePayConsultation = async (consultationId) => {
        setPayingConsultationId(consultationId);
        const res = await payConsultationApi(consultationId, 'qris');
        setPayingConsultationId(null);

        if (!res.ok || !res.data) {
            setActionNotice(res.message || 'Gagal memproses pembayaran konsultasi.');
            return;
        }

        setConsultations((prev) =>
            prev.map((item) => (item.id === consultationId ? { ...item, ...res.data } : item))
        );
        if (onNotifyToast) {
            onNotifyToast({
                title: 'Pembayaran layanan pakar berhasil',
                subtitle: `${res.data.code} sekarang aktif.`,
                icon: 'check',
            });
        } else {
            setActionNotice(`Pembayaran ${res.data.code} berhasil dan sesi pendampingan kini aktif.`);
        }
    };

    const handleSaveAccountProfile = async (e) => {
        e.preventDefault();
        if (!profileForm.name.trim()) {
            setActionNotice('Nama lengkap tidak boleh kosong.');
            return;
        }
        setIsSavingProfile(true);
        const res = await updateProfileApi({
            name: profileForm.name.trim(),
            phone: profileForm.phone.trim(),
            city: profileForm.city.trim(),
        });
        setIsSavingProfile(false);

        if (!res.ok || !res.data) {
            setActionNotice(res.message || 'Gagal memperbarui profil akun.');
            return;
        }
        onUserUpdated?.(res.data);
        if (onNotifyToast) {
            onNotifyToast({
                title: 'Profil berhasil diperbarui',
                subtitle: res.data.name,
                icon: 'check',
            });
        } else {
            setActionNotice('Profil akun Anda berhasil disimpan.');
        }
    };

    const handleSavePassword = async (e) => {
        e.preventDefault();
        if (!passwordForm.password || passwordForm.password !== passwordForm.password_confirmation) {
            setActionNotice('Konfirmasi kata sandi baru tidak cocok.');
            return;
        }
        setIsSavingPassword(true);
        const res = await updatePasswordApi(passwordForm);
        setIsSavingPassword(false);

        if (!res.ok) {
            setActionNotice(res.message || 'Gagal memperbarui kata sandi.');
            return;
        }
        setPasswordForm({ current_password: '', password: '', password_confirmation: '' });
        if (onNotifyToast) {
            onNotifyToast({
                title: 'Kata sandi diperbarui',
                subtitle: res.message,
                icon: 'check',
            });
        } else {
            setActionNotice(res.message || 'Kata sandi akun berhasil diperbarui.');
        }
    };

    React.useEffect(() => {
        if (savedAddresses.length === 0 && !editingAddressId) {
            setAddressFormOpen(true);
        }
    }, [savedAddresses.length, editingAddressId]);

    const openNewAddressForm = () => {
        setEditingAddressId(null);
        setAddressForm({
            recipient_name: currentUser?.name || '',
            phone: currentUser?.phone || '081234567890',
            address_line_1: '',
            address_line_2: '',
            city: currentUser?.city || 'Bandung',
            province: 'Jawa Barat',
            postal_code: '40115',
            is_default: savedAddresses.length === 0,
        });
        setAddressFormOpen(true);
    };

    const openEditAddressForm = (addr) => {
        setEditingAddressId(addr.id);
        setAddressForm({
            recipient_name: addr.recipient_name || '',
            phone: addr.phone || '',
            address_line_1: addr.address_line_1 || '',
            address_line_2: addr.address_line_2 || '',
            city: addr.city || '',
            province: addr.province || '',
            postal_code: addr.postal_code || '',
            is_default: Boolean(addr.is_default),
        });
        setAddressFormOpen(true);
    };

    const handleSubmitAddress = async (e) => {
        e.preventDefault();
        if (
            !addressForm.recipient_name.trim() ||
            !addressForm.phone.trim() ||
            !addressForm.address_line_1.trim() ||
            !addressForm.city.trim() ||
            !addressForm.province.trim() ||
            !addressForm.postal_code.trim()
        ) {
            setActionNotice('Mohon lengkapi nama penerima, nomor HP, alamat, kota, provinsi, dan kode pos.');
            return;
        }
        setIsSavingAddress(true);
        const res = await onSaveAddress?.(editingAddressId, {
            ...addressForm,
            recipient_name: addressForm.recipient_name.trim(),
            phone: addressForm.phone.trim(),
            address_line_1: addressForm.address_line_1.trim(),
            address_line_2: addressForm.address_line_2.trim() || null,
            city: addressForm.city.trim(),
            province: addressForm.province.trim(),
            postal_code: addressForm.postal_code.trim(),
        });
        setIsSavingAddress(false);
        if (res && res.ok === false && res.message) {
            setActionNotice(res.message);
            return;
        }
        setAddressFormOpen(false);
        setEditingAddressId(null);
        setActionNotice('');
        if (onNotifyToast) {
            onNotifyToast({
                title: 'Alamat pengiriman tersimpan',
                subtitle: 'Checkout berikutnya otomatis memakai alamat ini.',
                icon: 'check',
            });
        } else {
            setActionNotice('Alamat pengiriman tersimpan di profil. Checkout berikutnya akan terisi otomatis.');
        }
    };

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
        const msg = `Laporan kendala untuk paket ${disputeTarget.storeOrder.invoiceCode} telah dikirim ke tim Admin.`;
        if (onNotifyToast) {
            onNotifyToast({ title: 'Laporan komplain terkirim', subtitle: msg, icon: 'check' });
        } else {
            setActionNotice(msg);
        }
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

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
                    {[
                        { label: 'Pesanan', value: orders.length, tab: 'orders' },
                        { label: 'Hire & Chat', value: consultations.length, tab: 'consultations' },
                        { label: 'Hasil AI', value: aiHistory.length, tab: 'ai-history' },
                        { label: 'Wishlist', value: wishlistProducts.length, tab: 'wishlist' },
                        { label: 'Alamat', value: savedAddresses.length, tab: 'profile' },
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
                        { id: 'consultations', label: 'Konsultasi & Hire', icon: ChatIcon },
                        { id: 'profile', label: 'Profil & Alamat', icon: UserIcon },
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

                                        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                                            <div className="text-right">
                                                <p className="text-[11px] text-[#595959]">Total Checkout</p>
                                                <p className="text-[16px] font-bold text-[#111111] tabular-nums">
                                                    {formatRupiah(order.grandTotal)}
                                                </p>
                                            </div>
                                            {order.paymentStatus !== 'paid' && (
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            const res = await checkMidtransStatusApi(order.orderNumber);
                                                            if (res.paid && res.order) {
                                                                onOrderUpdated?.(res.order);
                                                            }
                                                            onNotifyToast?.({
                                                                title: res.paid ? 'Pembayaran Lunas' : 'Status Pembayaran',
                                                                subtitle:
                                                                    res.message ||
                                                                    `Status Midtrans: ${res.transactionStatus || 'pending'}`,
                                                                icon: res.paid ? 'check' : 'user',
                                                            });
                                                        }}
                                                        className="min-h-[36px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
                                                    >
                                                        Cek Status
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            if (hasAuthToken()) {
                                                                const snapRes = await createMidtransTokenApi(order.orderNumber);
                                                                if (snapRes.configured && snapRes.ok && snapRes.data?.snapToken) {
                                                                    try {
                                                                        const snap = await loadMidtransSnapScript(
                                                                            snapRes.data.snapJsUrl,
                                                                            snapRes.data.clientKey
                                                                        );
                                                                        snap.pay(snapRes.data.snapToken, {
                                                                            onSuccess: async (result) => {
                                                                                const settled = await payOrderApi(order.orderNumber, {
                                                                                    payment_reference:
                                                                                        result?.transaction_id ||
                                                                                        `MID-${order.orderNumber}`,
                                                                                    gateway_payload: result || {},
                                                                                });
                                                                                if (settled.ok && settled.data) {
                                                                                    onOrderUpdated?.(settled.data);
                                                                                }
                                                                                onNotifyToast?.({
                                                                                    title: 'Pembayaran Berhasil',
                                                                                    subtitle: `Pembayaran untuk ${order.orderNumber} berhasil dikonfirmasi.`,
                                                                                    icon: 'check',
                                                                                });
                                                                            },
                                                                        });
                                                                        return;
                                                                    } catch {
                                                                        // Fallback to manual settle below
                                                                    }
                                                                }
                                                            }

                                                            onPayOrder(order.orderNumber);
                                                            const msg = `Pembayaran untuk ${order.orderNumber} berhasil dikonfirmasi.`;
                                                            if (onNotifyToast) {
                                                                onNotifyToast({
                                                                    title: 'Pembayaran Dikonfirmasi',
                                                                    subtitle: msg,
                                                                    icon: 'check',
                                                                });
                                                            } else {
                                                                setActionNotice(msg);
                                                            }
                                                        }}
                                                        className="min-h-[38px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                    >
                                                        Bayar Sekarang
                                                    </button>
                                                </div>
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
                                                                    <ProductVisual type={item.visual} imageUrl={item.imageUrl} className="h-full w-full" />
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
                                                                    const msg = `Pesanan ${so.invoiceCode} dari ${so.storeName} ditandai selesai.`;
                                                                    if (onNotifyToast) {
                                                                        onNotifyToast({
                                                                            title: 'Pesanan Selesai',
                                                                            subtitle: msg,
                                                                            icon: 'check',
                                                                        });
                                                                    } else {
                                                                        setActionNotice(msg);
                                                                    }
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
                                            imageUrl={product.imageUrl}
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

            {/* Tab: Konsultasi & Hire Pakar */}
            {activeTab === 'consultations' && (
                <section className="mt-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-[16px] font-bold text-[#111111]">
                                Pengajuan Hire &amp; Riwayat Konsultasi Pakar
                            </h2>
                            <p className="text-[12.5px] text-[#595959]">
                                Pantau persetujuan Hire oleh Ahli Pakar dan selesaikan pembayaran sesi di sini.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={loadConsultations}
                                disabled={loadingConsultations}
                                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111] disabled:opacity-60"
                            >
                                {loadingConsultations ? 'Memuat...' : 'Muat Ulang'}
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/pakar')}
                                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                                Cari Ahli Pakar
                            </button>
                        </div>
                    </div>

                    {loadingConsultations ? (
                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center text-[13px] text-[#595959]">
                            Memuat data konsultasi dan pengajuan hire...
                        </div>
                    ) : consultations.length === 0 ? (
                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-12 text-center">
                            <p className="text-[15px] font-semibold text-[#111111]">
                                Belum ada sesi konsultasi atau pengajuan Hire
                            </p>
                            <p className="mt-1.5 text-[13px] text-[#595959]">
                                Pilih ahli pakar hewan peliharaan untuk mulai chat atau mengajukan pendampingan terjadwal.
                            </p>
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/pakar')}
                                className="mt-5 min-h-[42px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white"
                            >
                                Buka Direktori Pakar
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {consultations.map((c) => {
                                const canPayHire =
                                    c.type === 'hire' &&
                                    c.paymentStatus !== 'paid' &&
                                    (c.status === 'disetujui_pakar' ||
                                        c.status === 'pembayaran' ||
                                        c.status === 'menunggu_pembayaran');
                                const canOpenChat =
                                    c.type === 'chat' ||
                                    (c.type === 'hire' && (c.status === 'berjalan' || c.status === 'selesai'));
                                const isPaying = payingConsultationId === c.id;

                                return (
                                    <article
                                        key={c.id}
                                        className="rounded-2xl border border-[#E5E5E5] bg-white p-5 transition-colors hover:border-[#D4D4D4]"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
                                                        {c.type === 'hire' ? 'Hire Pendampingan' : 'Chat Konsultasi'}
                                                    </span>
                                                    <span className="text-[12px] font-semibold text-[#595959]">{c.code}</span>
                                                </div>
                                                <h3 className="mt-1.5 text-[15.5px] font-bold text-[#111111]">
                                                    {c.expert?.name || 'Ahli Pakar Animora'}
                                                </h3>
                                                <p className="text-[12.5px] text-[#595959]">
                                                    {c.expert?.specialty || 'Konsultasi Hewan'} · {c.petNameType || c.petInfo}
                                                </p>
                                            </div>

                                            <div className="text-left sm:text-right">
                                                <span className="inline-flex rounded-full bg-[#F5F5F5] px-3 py-1 text-[11.5px] font-semibold text-[#111111]">
                                                    {CONSULTATION_STATUS_LABEL[c.status] || c.status}
                                                </span>
                                                <p className="mt-1.5 text-[14px] font-bold text-[#111111]">
                                                    {formatRupiah(c.fee)}
                                                    <span className="ml-1.5 text-[11px] font-medium text-[#595959]">
                                                        ({c.paymentStatus === 'paid' ? 'Lunas' : 'Belum Dibayar'})
                                                    </span>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                                            <div className="space-y-1 text-[#595959]">
                                                {c.scheduledAt && (
                                                    <p>
                                                        Jadwal: <strong className="text-[#111111]">{c.schedule}</strong>
                                                    </p>
                                                )}
                                                {c.notes && <p className="whitespace-pre-line">{c.notes}</p>}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {canPayHire && (
                                                    <button
                                                        type="button"
                                                        disabled={isPaying}
                                                        onClick={() => handlePayConsultation(c.id)}
                                                        className="min-h-[38px] rounded-full bg-[#111111] px-5 text-[12px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                                    >
                                                        {isPaying
                                                            ? 'Memproses...'
                                                            : `Bayar Biaya Hire (${formatRupiah(c.fee)})`}
                                                    </button>
                                                )}
                                                {canOpenChat && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenExpertChat?.(c.expert, c.id)}
                                                        className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
                                                    >
                                                        {c.type === 'hire' ? 'Buka Chat Sesi' : 'Buka Ruang Chat'}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* Tab 4: Profil & Alamat Pengiriman */}
            {activeTab === 'profile' && (
                <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                    <div className="space-y-4 lg:col-span-5">
                        <form onSubmit={handleSaveAccountProfile} className="space-y-3 rounded-2xl border border-[#E5E5E5] bg-white p-5">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                    Informasi Akun
                                </p>
                                {currentUser?.roleLabel && (
                                    <span className="inline-flex rounded-full bg-[#F5F5F5] px-3 py-0.5 text-[11px] font-semibold text-[#111111]">
                                        {currentUser.roleLabel}
                                    </span>
                                )}
                            </div>

                            <p className="text-[12.5px] text-[#595959]">{currentUser?.email}</p>

                            <div>
                                <label htmlFor="profile-name" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                    Nama Lengkap
                                </label>
                                <input
                                    id="profile-name"
                                    type="text"
                                    required
                                    value={profileForm.name}
                                    onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                                    className="min-h-[40px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="profile-phone" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                        Nomor WhatsApp
                                    </label>
                                    <input
                                        id="profile-phone"
                                        type="text"
                                        value={profileForm.phone}
                                        onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                                        placeholder="0812..."
                                        className="min-h-[40px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="profile-city" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                        Kota Domisili
                                    </label>
                                    <input
                                        id="profile-city"
                                        type="text"
                                        value={profileForm.city}
                                        onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
                                        placeholder="Jakarta / Bandung"
                                        className="min-h-[40px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isSavingProfile}
                                className="min-h-[40px] w-full rounded-xl bg-[#111111] px-4 text-[12.5px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                            >
                                {isSavingProfile ? 'Menyimpan...' : 'Simpan Profil Akun'}
                            </button>
                        </form>

                        <form onSubmit={handleSavePassword} className="space-y-3 rounded-2xl border border-[#E5E5E5] bg-white p-5">
                            <h2 className="text-[14px] font-semibold text-[#111111]">
                                Ubah Kata Sandi Akun
                            </h2>
                            {currentUser?.hasPassword !== false && (
                                <input
                                    type="password"
                                    required
                                    value={passwordForm.current_password}
                                    onChange={(e) =>
                                        setPasswordForm((p) => ({ ...p, current_password: e.target.value }))
                                    }
                                    placeholder="Kata sandi saat ini"
                                    className="min-h-[40px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                />
                            )}
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={passwordForm.password}
                                onChange={(e) => setPasswordForm((p) => ({ ...p, password: e.target.value }))}
                                placeholder="Kata sandi baru (min. 6 karakter)"
                                className="min-h-[40px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                            />
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={passwordForm.password_confirmation}
                                onChange={(e) =>
                                    setPasswordForm((p) => ({ ...p, password_confirmation: e.target.value }))
                                }
                                placeholder="Konfirmasi kata sandi baru"
                                className="min-h-[40px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                            />
                            <button
                                type="submit"
                                disabled={isSavingPassword}
                                className="min-h-[40px] w-full rounded-xl border border-[#111111] bg-white px-4 text-[12.5px] font-semibold text-[#111111] transition-colors hover:bg-[#111111] hover:text-white disabled:opacity-60"
                            >
                                {isSavingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
                            </button>
                        </form>

                        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5">
                            <h2 className="text-[14px] font-semibold text-[#111111]">
                                Layanan Pengiriman Bawaan
                            </h2>
                            <p className="mt-1 text-[12px] text-[#595959]">
                                Pilihan ini otomatis dipilih saat Anda melakukan checkout agar transaksi lebih cepat.
                            </p>
                            <div className="mt-3 space-y-2">
                                {[
                                    { id: 'reguler', label: 'Reguler (Gratis · 2-3 hari)' },
                                    { id: 'ekspres', label: 'Ekspres Besok Sampai (Rp 18.000)' },
                                    { id: 'instan', label: 'Kurir Instan Kota (Rp 28.000)' },
                                ].map((opt) => {
                                    const active = preferredShipping === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => {
                                                onChangePreferredShipping?.(opt.id);
                                                if (onNotifyToast) {
                                                    onNotifyToast({
                                                        title: 'Pengiriman bawaan diperbarui',
                                                        subtitle: opt.label,
                                                        icon: 'check',
                                                    });
                                                } else {
                                                    setActionNotice(`Pengiriman bawaan diatur ke ${opt.label}.`);
                                                }
                                            }}
                                            className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3.5 text-left text-[12.5px] transition-colors ${
                                                active
                                                    ? 'border-[#111111] bg-[#111111] font-semibold text-white'
                                                    : 'border-[#E5E5E5] bg-white font-medium text-[#111111] hover:border-[#111111]'
                                            }`}
                                        >
                                            <span>{opt.label}</span>
                                            {active && <CheckIcon className="h-3.5 w-3.5" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4 lg:col-span-7">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-[16px] font-bold text-[#111111]">
                                    Daftar Alamat Pengiriman
                                </h2>
                                <p className="text-[12.5px] text-[#595959]">
                                    Simpan alamat utama di sini agar halaman checkout otomatis terisi setiap transaksi.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={openNewAddressForm}
                                className="min-h-[38px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                            >
                                + Tambah Alamat
                            </button>
                        </div>

                        {savedAddresses.length > 0 && (
                            <div className="space-y-3">
                                {savedAddresses.map((addr) => (
                                    <div
                                        key={addr.id}
                                        className={`rounded-2xl border p-4 transition-colors ${
                                            addr.is_default
                                                ? 'border-[#111111] bg-[#FAFAFA]'
                                                : 'border-[#E5E5E5] bg-white'
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="text-[14px] font-semibold text-[#111111]">
                                                        {addr.recipient_name}
                                                    </p>
                                                    {addr.is_default && (
                                                        <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                                            Alamat Utama
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 text-[12.5px] font-medium text-[#595959]">
                                                    {addr.phone}
                                                </p>
                                                <p className="mt-1.5 text-[13px] text-[#111111]">
                                                    {addr.address_line_1}
                                                    {addr.address_line_2 ? `, ${addr.address_line_2}` : ''}
                                                </p>
                                                <p className="text-[12.5px] text-[#595959]">
                                                    {addr.city}, {addr.province} {addr.postal_code}
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                {!addr.is_default && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onSetDefaultAddress?.(addr)}
                                                        className="min-h-[34px] rounded-full border border-[#E5E5E5] bg-white px-3 text-[11.5px] font-medium text-[#111111] hover:border-[#111111]"
                                                    >
                                                        Jadikan Utama
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => openEditAddressForm(addr)}
                                                    className="min-h-[34px] rounded-full border border-[#E5E5E5] bg-white px-3 text-[11.5px] font-medium text-[#111111] hover:border-[#111111]"
                                                >
                                                    Ubah
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onDeleteAddress?.(addr.id)}
                                                    className="min-h-[34px] rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 text-[11.5px] font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                                                >
                                                    Hapus
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {addressFormOpen && (
                            <form
                                onSubmit={handleSubmitAddress}
                                className="space-y-3.5 rounded-2xl border border-[#E5E5E5] bg-white p-5"
                            >
                                <div className="flex items-center justify-between">
                                    <h3 className="text-[14.5px] font-bold text-[#111111]">
                                        {editingAddressId ? 'Edit Alamat Pengiriman' : 'Tambah Alamat Pengiriman'}
                                    </h3>
                                    {savedAddresses.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAddressFormOpen(false);
                                                setEditingAddressId(null);
                                            }}
                                            className="text-[12px] font-medium text-[#595959] hover:text-[#111111]"
                                        >
                                            Batal
                                        </button>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="prof-rec-name" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                            Nama Penerima
                                        </label>
                                        <input
                                            id="prof-rec-name"
                                            type="text"
                                            value={addressForm.recipient_name}
                                            onChange={(e) =>
                                                setAddressForm((p) => ({ ...p, recipient_name: e.target.value }))
                                            }
                                            placeholder="Nama lengkap penerima"
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="prof-rec-phone" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                            Nomor Telepon / WhatsApp
                                        </label>
                                        <input
                                            id="prof-rec-phone"
                                            type="tel"
                                            value={addressForm.phone}
                                            onChange={(e) =>
                                                setAddressForm((p) => ({ ...p, phone: e.target.value }))
                                            }
                                            placeholder="081234567890"
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="prof-addr-1" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                        Alamat Lengkap
                                    </label>
                                    <input
                                        id="prof-addr-1"
                                        type="text"
                                        value={addressForm.address_line_1}
                                        onChange={(e) =>
                                            setAddressForm((p) => ({ ...p, address_line_1: e.target.value }))
                                        }
                                        placeholder="Nama jalan, nomor rumah, RT/RW, kecamatan"
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="prof-addr-2" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                        Patokan / Detail Tambahan (Opsional)
                                    </label>
                                    <input
                                        id="prof-addr-2"
                                        type="text"
                                        value={addressForm.address_line_2}
                                        onChange={(e) =>
                                            setAddressForm((p) => ({ ...p, address_line_2: e.target.value }))
                                        }
                                        placeholder="Blok, gedung, atau ciri rumah"
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <label htmlFor="prof-city" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                            Kota / Kabupaten
                                        </label>
                                        <input
                                            id="prof-city"
                                            type="text"
                                            value={addressForm.city}
                                            onChange={(e) =>
                                                setAddressForm((p) => ({ ...p, city: e.target.value }))
                                            }
                                            placeholder="Kota"
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="prof-prov" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                            Provinsi
                                        </label>
                                        <input
                                            id="prof-prov"
                                            type="text"
                                            value={addressForm.province}
                                            onChange={(e) =>
                                                setAddressForm((p) => ({ ...p, province: e.target.value }))
                                            }
                                            placeholder="Provinsi"
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="prof-zip" className="mb-1 block text-[11.5px] font-semibold text-[#111111]">
                                            Kode Pos
                                        </label>
                                        <input
                                            id="prof-zip"
                                            type="text"
                                            value={addressForm.postal_code}
                                            onChange={(e) =>
                                                setAddressForm((p) => ({ ...p, postal_code: e.target.value }))
                                            }
                                            placeholder="40115"
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                        />
                                    </div>
                                </div>

                                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#595959]">
                                    <input
                                        type="checkbox"
                                        checked={addressForm.is_default}
                                        onChange={(e) =>
                                            setAddressForm((p) => ({ ...p, is_default: e.target.checked }))
                                        }
                                        className="h-4 w-4 rounded accent-[#111111]"
                                    />
                                    <span>Jadikan sebagai alamat pengiriman utama</span>
                                </label>

                                <button
                                    type="submit"
                                    disabled={isSavingAddress}
                                    className="min-h-[42px] rounded-xl bg-[#111111] px-5 text-[13px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                >
                                    {isSavingAddress ? 'Menyimpan...' : 'Simpan Alamat'}
                                </button>
                            </form>
                        )}
                    </div>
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
