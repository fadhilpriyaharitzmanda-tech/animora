import React, { useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import { createCheckoutOrderApi, hasAuthToken, validatePromoCodeApi } from '../services/api';
import {
    ArrowLeftIcon,
    CheckIcon,
    HistoryIcon,
    LockIcon,
} from './Icons';
import { ProductVisual } from './ProductVisuals';

const SHIPPING_OPTIONS = [
    { id: 'reguler', label: 'Reguler (Gratis)', cost: 0, eta: '2-3 hari kerja' },
    { id: 'ekspres', label: 'Ekspres Besok Sampai', cost: 18000, eta: '1 hari kerja' },
    { id: 'instan', label: 'Kurir Instan Kota', cost: 28000, eta: '2-4 jam' },
];

const PAYMENT_METHODS = [
    {
        id: 'va',
        title: 'Transfer Bank Virtual Account',
        subtitle: 'BCA, Mandiri, BNI, dan BRI (verifikasi otomatis)',
    },
    {
        id: 'qris',
        title: 'QRIS Animora',
        subtitle: 'Pindai QR lewat seluruh aplikasi bank dan e-wallet',
    },
    {
        id: 'ewallet',
        title: 'Dompet Digital',
        subtitle: 'GoPay, OVO, atau DANA terhubung',
    },
    {
        id: 'cod',
        title: 'Bayar di Tempat (COD)',
        subtitle: 'Bayar tunai kepada kurir saat paket tiba',
    },
];

export default function CheckoutPage({
    items,
    currentUser,
    isDirectBuy = false,
    onBack,
    onCompleteOrder,
    onNavigatePath,
}) {
    const [step, setStep] = useState(1); // 1: Pengiriman, 2: Pembayaran, 3: Tinjau
    const [formError, setFormError] = useState('');
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    const [orderSuccess, setOrderSuccess] = useState(null);

    const [contactEmail, setContactEmail] = useState(currentUser?.email || 'rina.kusuma@animora.id');
    const [fullName, setFullName] = useState(currentUser?.name || 'Rina Kusuma');
    const [phone, setPhone] = useState(currentUser?.phone || '081234567890');
    const [addressLine1, setAddressLine1] = useState('Jl. Diponegoro No. 48, Citarum');
    const [addressLine2, setAddressLine2] = useState('Dekat Taman Lansia, pagar putih');
    const [city, setCity] = useState(currentUser?.city || 'Bandung');
    const [province, setProvince] = useState('Jawa Barat');
    const [postalCode, setPostalCode] = useState('40115');
    const [shippingByStore, setShippingByStore] = useState({});
    const [saveAddress, setSaveAddress] = useState(true);

    const [paymentId, setPaymentId] = useState('va');
    const [promoInput, setPromoInput] = useState('ANIMORA10');
    const [discountApplied, setDiscountApplied] = useState(false);
    const [discountAmountOverride, setDiscountAmountOverride] = useState(null);

    const storeGroups = useMemo(() => {
        const map = new Map();
        items.forEach((entry) => {
            const storeName = entry.product.sellerName || 'Toko Resmi Animora';
            const storeKey = String(entry.product.storeId || storeName);
            if (!map.has(storeKey)) {
                map.set(storeKey, {
                    storeKey,
                    storeId: entry.product.storeId || null,
                    storeName,
                    isMedicineStore: Boolean(
                        entry.product.isMedicine || entry.product.sellerType?.includes('Obat')
                    ),
                    items: [],
                    subtotal: 0,
                });
            }
            const group = map.get(storeKey);
            group.items.push(entry);
            group.subtotal += entry.product.price * entry.qty;
        });

        return Array.from(map.values()).map((group) => {
            const selectedShippingId = shippingByStore[group.storeKey] || 'reguler';
            const shippingOption =
                SHIPPING_OPTIONS.find((s) => s.id === selectedShippingId) || SHIPPING_OPTIONS[0];
            return {
                ...group,
                shippingOption,
            };
        });
    }, [items, shippingByStore]);

    const subtotal = useMemo(() => {
        return items.reduce((sum, entry) => sum + entry.product.price * entry.qty, 0);
    }, [items]);

    const shippingCost = useMemo(() => {
        return storeGroups.reduce((sum, group) => sum + group.shippingOption.cost, 0);
    }, [storeGroups]);

    const discountAmount = discountApplied
        ? (discountAmountOverride ?? Math.min(50000, Math.round(subtotal * 0.1)))
        : 0;
    const grandTotal = Math.max(0, subtotal + shippingCost - discountAmount);
    const containsMedicine = items.some((entry) => entry.product.isMedicine);

    const handleContinueToPayment = (e) => {
        e.preventDefault();
        if (
            !contactEmail.trim() ||
            !fullName.trim() ||
            !phone.trim() ||
            !addressLine1.trim() ||
            !city.trim() ||
            !postalCode.trim()
        ) {
            setFormError('Mohon lengkapi email, nama penerima, nomor HP, alamat utama, kota, dan kode pos.');
            return;
        }
        setFormError('');
        setStep(2);
    };

    const handleApplyPromo = async () => {
        const code = promoInput.trim().toUpperCase();
        if (!code) {
            setDiscountApplied(false);
            setDiscountAmountOverride(null);
            setFormError('Masukkan kode promo terlebih dahulu.');
            return;
        }

        if (hasAuthToken()) {
            const res = await validatePromoCodeApi(code, subtotal);
            if (res.ok && res.data) {
                setDiscountApplied(true);
                setDiscountAmountOverride(res.data.discountAmount);
                setFormError('');
                return;
            }
            if (res.source === 'api') {
                setDiscountApplied(false);
                setDiscountAmountOverride(null);
                setFormError(res.message || 'Kode promo tidak berlaku.');
                return;
            }
        }

        if (code === 'ANIMORA10') {
            setDiscountApplied(true);
            setDiscountAmountOverride(null);
            setFormError('');
        } else {
            setDiscountApplied(false);
            setDiscountAmountOverride(null);
            setFormError('Gunakan kode ANIMORA10 untuk potongan 10%.');
        }
    };

    const handlePlaceOrder = async () => {
        setFormError('');
        const paymentTitle = PAYMENT_METHODS.find((m) => m.id === paymentId)?.title || 'Virtual Account';

        if (hasAuthToken() && items.every((entry) => typeof entry.product?.id === 'number')) {
            setIsPlacingOrder(true);
            const shippingMethodsPayload = {};
            storeGroups.forEach((group) => {
                if (group.storeId) {
                    shippingMethodsPayload[String(group.storeId)] = group.shippingOption.id;
                }
            });

            const res = await createCheckoutOrderApi({
                payment_method: paymentId,
                promo_code: discountApplied ? promoInput.trim().toUpperCase() : null,
                shipping_methods: shippingMethodsPayload,
                items: items.map((entry) => ({
                    product_id: entry.product.id,
                    qty: entry.qty,
                })),
                shipping_address: {
                    recipient_name: fullName.trim(),
                    phone: phone.trim(),
                    address_line_1: addressLine1.trim(),
                    address_line_2: addressLine2.trim() || null,
                    city: city.trim(),
                    province: province.trim(),
                    postal_code: postalCode.trim(),
                },
            });
            setIsPlacingOrder(false);

            if (!res.ok && res.source === 'api') {
                setFormError(res.message || 'Gagal memproses pesanan checkout ke server.');
                return;
            }

            if (res.ok && res.data) {
                setOrderSuccess({
                    orderNumber: res.data.orderNumber,
                    total: res.data.grandTotal,
                    paymentTitle: res.data.paymentMethod || paymentTitle,
                    storeCount: res.data.storeOrders?.length || storeGroups.length,
                });
                onCompleteOrder(isDirectBuy, res.data);
                return;
            }
        }

        const orderNumber = `ORD-ANM-${Math.floor(10000 + Math.random() * 89999)}`;
        const isImmediateProcess = paymentId === 'cod';

        const createdOrder = {
            orderNumber,
            createdAt: 'Baru saja',
            paymentMethod: paymentTitle,
            paymentStatus: isImmediateProcess ? 'paid' : 'unpaid',
            discountTotal: discountAmount,
            grandTotal,
            shippingAddress: {
                fullName: fullName.trim(),
                addressLine1: addressLine1.trim(),
                city: city.trim(),
                province: province.trim(),
                postalCode: postalCode.trim(),
            },
            storeOrders: storeGroups.map((group, idx) => ({
                id: `so-${Date.now()}-${idx}`,
                invoiceCode: `ORD-${Math.floor(2410 + Math.random() * 5000)}`,
                storeName: group.storeName,
                isMedicineStore: group.isMedicineStore,
                shippingLabel: group.shippingOption.label,
                shippingCost: group.shippingOption.cost,
                courierName:
                    group.shippingOption.id === 'instan'
                        ? 'Kurir Instan Animora'
                        : group.shippingOption.id === 'ekspres'
                          ? 'SiCepat Best'
                          : 'JNE Reguler',
                trackingNumber: '',
                status: isImmediateProcess ? 'diproses' : 'menunggu_pembayaran',
                items: group.items.map(({ product, qty }) => ({
                    productId: product.id,
                    name: product.name,
                    visual: product.visual,
                    category: product.category,
                    petType: product.petType,
                    price: product.price,
                    qty,
                    isMedicine: Boolean(product.isMedicine),
                    labelNumber: product.doctorLabel?.labelNumber || '',
                })),
            })),
        };

        setOrderSuccess({
            orderNumber,
            total: grandTotal,
            paymentTitle,
            storeCount: storeGroups.length,
        });
        onCompleteOrder(isDirectBuy, createdOrder);
    };

    if (orderSuccess) {
        return (
            <div className="min-h-[100dvh] bg-[#FAFAFA] px-4 py-10 text-[#111111] sm:px-8">
                <div className="mx-auto max-w-xl rounded-2xl border border-[#EAEAEA] bg-white p-8 text-center">
                    <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#111111] text-white">
                        <CheckIcon className="h-6 w-6" />
                    </span>
                    <h1 className="mt-4 text-[24px] font-bold tracking-tight text-[#111111]">
                        Pesanan Berhasil Dibuat
                    </h1>
                    <p className="mt-2 text-[14px] text-[#595959]">
                        Nomor pesanan Anda{' '}
                        <strong className="text-[#111111]">{orderSuccess.orderNumber}</strong> ({orderSuccess.storeCount}{' '}
                        toko) sebesar <strong className="text-[#111111]">{formatRupiah(orderSuccess.total)}</strong>{' '}
                        melalui {orderSuccess.paymentTitle}.
                    </p>
                    <div className="mt-5 rounded-xl bg-[#F5F5F5] p-4 text-left text-[13px] text-[#595959]">
                        <p className="font-semibold text-[#111111]">Pengiriman ke:</p>
                        <p className="mt-1">
                            {fullName} · {addressLine1}, {city}, {province} {postalCode}
                        </p>
                    </div>
                    <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/orders')}
                            className="min-h-[44px] flex-1 rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                        >
                            Lihat Riwayat Pesanan
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/katalog')}
                            className="min-h-[44px] flex-1 rounded-full border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] hover:border-[#111111]"
                        >
                            Belanja Lagi
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (items.length === 0) {
        return (
            <div className="min-h-[100dvh] bg-[#FAFAFA] px-4 py-12 text-[#111111] sm:px-8">
                <div className="mx-auto max-w-lg rounded-2xl border border-[#EAEAEA] bg-white p-8 text-center">
                    <h1 className="text-[20px] font-bold text-[#111111]">Belum ada produk untuk dibayar</h1>
                    <p className="mt-2 text-[13.5px] text-[#595959]">
                        Pilih produk kebutuhan hewan di katalog Animora terlebih dahulu.
                    </p>
                    <button
                        type="button"
                        onClick={() => onNavigatePath('/katalog')}
                        className="mt-5 min-h-[44px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white"
                    >
                        Jelajahi Katalog
                    </button>
                </div>
            </div>
        );
    }

    const stepsMeta = [
        { num: 1, label: 'Pengiriman' },
        { num: 2, label: 'Pembayaran' },
        { num: 3, label: 'Tinjau' },
    ];

    return (
        <div className="min-h-[100dvh] w-full bg-[#FAFAFA] text-[#111111]">
            <header className="border-b border-[#EAEAEA] bg-white">
                <div className="mx-auto flex w-full max-w-[1140px] items-center justify-between gap-4 px-4 py-4 sm:px-8">
                    <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-2 text-[13px] font-medium text-[#111111] hover:underline underline-offset-4"
                    >
                        <ArrowLeftIcon className="h-4 w-4" />
                        <span>{isDirectBuy ? 'Kembali ke Produk' : 'Kembali ke Keranjang'}</span>
                    </button>

                    <div className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#595959]">
                        <LockIcon className="h-4 w-4 text-[#111111]" />
                        <span>Pembayaran Aman</span>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-[1140px] px-4 py-7 sm:px-8 sm:py-10">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                    <section className="lg:col-span-7">
                        <h1 className="text-[28px] font-bold tracking-tight text-[#111111] sm:text-[32px]">
                            Checkout
                        </h1>

                        <nav aria-label="Tahap pembayaran" className="mt-5 flex items-center gap-2 sm:gap-4">
                            {stepsMeta.map((s, idx) => {
                                const isActive = step === s.num;
                                const isDone = step > s.num;
                                return (
                                    <React.Fragment key={s.num}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (s.num < step) setStep(s.num);
                                            }}
                                            disabled={s.num > step}
                                            className="inline-flex items-center gap-2 text-left"
                                        >
                                            <span
                                                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                                                    isActive || isDone
                                                        ? 'bg-[#111111] text-white'
                                                        : 'bg-[#EAECEF] text-[#595959]'
                                                }`}
                                            >
                                                {isDone ? <CheckIcon className="h-3 w-3" /> : s.num}
                                            </span>
                                            <span
                                                className={`text-[12.5px] sm:text-[13px] ${
                                                    isActive || isDone
                                                        ? 'font-semibold text-[#111111]'
                                                        : 'font-medium text-[#737373]'
                                                }`}
                                            >
                                                {s.label}
                                            </span>
                                        </button>
                                        {idx < stepsMeta.length - 1 && (
                                            <span className="h-[1px] flex-1 bg-[#E5E5E5]" aria-hidden="true" />
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </nav>

                        {step === 1 && (
                            <form onSubmit={handleContinueToPayment} className="mt-7 space-y-6">
                                <div>
                                    <h2 className="text-[15px] font-semibold text-[#111111]">Informasi Kontak</h2>
                                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label
                                                htmlFor="checkout-email"
                                                className="mb-1.5 block text-[11.5px] font-medium text-[#595959]"
                                            >
                                                Alamat Email
                                            </label>
                                            <input
                                                id="checkout-email"
                                                type="email"
                                                value={contactEmail}
                                                onChange={(e) => setContactEmail(e.target.value)}
                                                placeholder="email@animora.id"
                                                className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                        </div>
                                        <div>
                                            <label
                                                htmlFor="checkout-phone"
                                                className="mb-1.5 block text-[11.5px] font-medium text-[#595959]"
                                            >
                                                Nomor Telepon / WhatsApp
                                            </label>
                                            <input
                                                id="checkout-phone"
                                                type="tel"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                                placeholder="081234567890"
                                                className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="text-[15px] font-semibold text-[#111111]">Alamat Pengiriman</h2>
                                    <div className="mt-3 space-y-3">
                                        <input
                                            aria-label="Nama Lengkap Penerima"
                                            type="text"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            placeholder="Nama Lengkap Penerima"
                                            className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                        />
                                        <input
                                            aria-label="Alamat Baris 1"
                                            type="text"
                                            value={addressLine1}
                                            onChange={(e) => setAddressLine1(e.target.value)}
                                            placeholder="Nama jalan, nomor rumah, dan kecamatan"
                                            className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                        />
                                        <input
                                            aria-label="Detail Alamat Opsional"
                                            type="text"
                                            value={addressLine2}
                                            onChange={(e) => setAddressLine2(e.target.value)}
                                            placeholder="Apartemen, blok, atau patokan (Opsional)"
                                            className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                        />
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                            <input
                                                aria-label="Kota atau Kabupaten"
                                                type="text"
                                                value={city}
                                                onChange={(e) => setCity(e.target.value)}
                                                placeholder="Kota / Kabupaten"
                                                className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                            <input
                                                aria-label="Provinsi"
                                                type="text"
                                                value={province}
                                                onChange={(e) => setProvince(e.target.value)}
                                                placeholder="Provinsi"
                                                className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                            <input
                                                aria-label="Kode Pos"
                                                type="text"
                                                value={postalCode}
                                                onChange={(e) => setPostalCode(e.target.value)}
                                                placeholder="Kode Pos"
                                                className="min-h-[46px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13.5px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="text-[15px] font-semibold text-[#111111]">
                                        Pengiriman per Toko ({storeGroups.length} Paket)
                                    </h2>
                                    <div className="mt-3 space-y-3">
                                        {storeGroups.map((group) => (
                                            <div
                                                key={group.storeName}
                                                className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 sm:flex-row sm:items-center"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-[13.5px] font-semibold text-[#111111]">
                                                        {group.storeName}
                                                    </p>
                                                    <p className="text-[12px] text-[#595959]">
                                                        {group.items.length} produk ·{' '}
                                                        {group.isMedicineStore
                                                            ? 'Penjual Obat Terverifikasi'
                                                            : 'Penjual Resmi'}
                                                    </p>
                                                </div>
                                                <select
                                                    aria-label={`Pilih pengiriman untuk ${group.storeName}`}
                                                    value={group.shippingOption.id}
                                                    onChange={(e) =>
                                                        setShippingByStore((prev) => ({
                                                            ...prev,
                                                            [group.storeKey]: e.target.value,
                                                        }))
                                                    }
                                                    className="min-h-[40px] cursor-pointer rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[12.5px] font-medium text-[#111111]"
                                                >
                                                    {SHIPPING_OPTIONS.map((opt) => (
                                                        <option key={opt.id} value={opt.id}>
                                                            {opt.label} ({opt.cost === 0 ? 'Rp 0' : formatRupiah(opt.cost)})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] text-[#595959]">
                                    <input
                                        type="checkbox"
                                        checked={saveAddress}
                                        onChange={(e) => setSaveAddress(e.target.checked)}
                                        className="h-4 w-4 rounded accent-[#111111]"
                                    />
                                    <span>Simpan informasi alamat ini untuk pesanan berikutnya</span>
                                </label>

                                {formError && <p className="text-[12.5px] text-[#991B1B]">{formError}</p>}

                                <button
                                    type="submit"
                                    className="min-h-[48px] w-full rounded-xl bg-[#111111] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B2B2B]"
                                >
                                    Lanjut ke Pembayaran -&gt;
                                </button>
                            </form>
                        )}

                        {step === 2 && (
                            <div className="mt-7 space-y-6">
                                <div>
                                    <h2 className="text-[15px] font-semibold text-[#111111]">Pilih Metode Pembayaran</h2>
                                    <div className="mt-3 space-y-2.5">
                                        {PAYMENT_METHODS.map((method) => {
                                            const active = paymentId === method.id;
                                            return (
                                                <button
                                                    key={method.id}
                                                    type="button"
                                                    onClick={() => setPaymentId(method.id)}
                                                    className={`flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition-colors ${
                                                        active
                                                            ? 'border-[#111111] bg-white'
                                                            : 'border-[#E5E5E5] bg-white hover:border-[#BDBDBD]'
                                                    }`}
                                                >
                                                    <div>
                                                        <p className="text-[13.5px] font-semibold text-[#111111]">
                                                            {method.title}
                                                        </p>
                                                        <p className="mt-0.5 text-[12px] text-[#595959]">
                                                            {method.subtitle}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                                            active
                                                                ? 'border-[#111111] bg-[#111111] text-white'
                                                                : 'border-[#CCCCCC]'
                                                        }`}
                                                    >
                                                        {active && <CheckIcon className="h-3 w-3" />}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {containsMedicine && (
                                    <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 text-[12.5px] text-[#595959]">
                                        <p className="font-semibold text-[#111111]">Verifikasi Produk Obat Dokter</p>
                                        <p className="mt-1">
                                            Keranjang Anda menyertakan obat berlabel dokter. Paket akan dikirim langsung dari Penjual Obat Terverifikasi beserta panduan dosis resmi.
                                        </p>
                                    </div>
                                )}

                                <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                                    <label htmlFor="promo-code" className="block text-[12px] font-semibold text-[#111111]">
                                        Kode Voucher Promo
                                    </label>
                                    <div className="mt-2 flex gap-2">
                                        <input
                                            id="promo-code"
                                            type="text"
                                            value={promoInput}
                                            onChange={(e) => setPromoInput(e.target.value)}
                                            placeholder="Masukkan kode promo (ANIMORA10)"
                                            className="min-h-[40px] flex-1 rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleApplyPromo}
                                            className="min-h-[40px] rounded-xl bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                        >
                                            {discountApplied ? 'Aktif' : 'Terapkan'}
                                        </button>
                                    </div>
                                    {formError && <p className="mt-2 text-[12px] text-[#991B1B]">{formError}</p>}
                                </div>

                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="min-h-[48px] rounded-xl border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] hover:border-[#111111]"
                                    >
                                        Kembali
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFormError('');
                                            setStep(3);
                                        }}
                                        className="min-h-[48px] flex-1 rounded-xl bg-[#111111] px-6 text-[14px] font-semibold text-white hover:bg-[#2B2B2B]"
                                    >
                                        Tinjau Pesanan -&gt;
                                    </button>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="mt-7 space-y-5">
                                <div className="space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-5 text-[13px]">
                                    <div className="flex items-start justify-between gap-3 border-b border-[#F0F0F0] pb-3">
                                        <div>
                                            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                                Dikirim Ke
                                            </p>
                                            <p className="mt-1 font-semibold text-[#111111]">{fullName}</p>
                                            <p className="text-[#595959]">
                                                {addressLine1}
                                                {addressLine2 ? `, ${addressLine2}` : ''}
                                            </p>
                                            <p className="text-[#595959]">
                                                {city}, {province} {postalCode} · {contactEmail}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setStep(1)}
                                            className="text-[12px] font-semibold text-[#111111] underline underline-offset-4"
                                        >
                                            Ubah
                                        </button>
                                    </div>

                                    <div className="flex items-start justify-between gap-3 border-b border-[#F0F0F0] pb-3">
                                        <div>
                                            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                                Rincian Pengiriman per Toko
                                            </p>
                                            <ul className="mt-1.5 space-y-1">
                                                {storeGroups.map((group) => (
                                                    <li key={group.storeName} className="text-[#111111]">
                                                        <strong>{group.storeName}</strong> · {group.shippingOption.label} (
                                                        {group.shippingOption.eta})
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setStep(1)}
                                            className="text-[12px] font-semibold text-[#111111] underline underline-offset-4"
                                        >
                                            Ubah
                                        </button>
                                    </div>

                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                                Metode Pembayaran
                                            </p>
                                            <p className="mt-1 font-semibold text-[#111111]">
                                                {PAYMENT_METHODS.find((m) => m.id === paymentId)?.title}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setStep(2)}
                                            className="text-[12px] font-semibold text-[#111111] underline underline-offset-4"
                                        >
                                            Ubah
                                        </button>
                                    </div>
                                </div>

                                {formError && <p className="text-[12.5px] font-medium text-[#991B1B]">{formError}</p>}

                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setStep(2)}
                                        disabled={isPlacingOrder}
                                        className="min-h-[48px] rounded-xl border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] hover:border-[#111111] disabled:opacity-60"
                                    >
                                        Kembali
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handlePlaceOrder}
                                        disabled={isPlacingOrder}
                                        className="min-h-[48px] flex-1 rounded-xl bg-[#111111] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-60"
                                    >
                                        {isPlacingOrder
                                            ? 'Memproses Pesanan...'
                                            : `Bayar & Buat Pesanan (${formatRupiah(grandTotal)})`}
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>

                    <aside
                        aria-label="Ringkasan Pesanan"
                        className="rounded-2xl border border-[#EAEAEA] bg-white p-6 lg:sticky lg:top-8 lg:col-span-5"
                    >
                        <h2 className="text-[16px] font-semibold text-[#111111]">
                            Ringkasan Pesanan ({storeGroups.length} Toko)
                        </h2>

                        <div className="mt-4 space-y-4 border-b border-[#F0F0F0] pb-5">
                            {storeGroups.map((group) => (
                                <div key={group.storeName} className="space-y-2.5 rounded-xl bg-[#FAFAFA] p-3">
                                    <div className="flex items-center justify-between gap-2 text-[12px]">
                                        <span className="font-semibold text-[#111111]">{group.storeName}</span>
                                        <span className="text-[#595959]">
                                            {group.isMedicineStore ? 'Apotek Terverifikasi' : 'Toko Resmi'}
                                        </span>
                                    </div>
                                    {group.items.map(({ product, qty }) => (
                                        <div key={product.id} className="flex items-start justify-between gap-3">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF]">
                                                    <ProductVisual type={product.visual} className="h-full w-full" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                        {product.name}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-[#595959]">
                                                        {product.category} · {product.petType}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-[#595959]">Jumlah: {qty}</p>
                                                </div>
                                            </div>
                                            <span className="shrink-0 text-[13px] font-semibold text-[#111111]">
                                                {formatRupiah(product.price * qty)}
                                            </span>
                                        </div>
                                    ))}
                                    <div className="flex items-center justify-between border-t border-[#EAEAEA] pt-2 text-[11.5px] text-[#595959]">
                                        <span>Ongkir ({group.shippingOption.label})</span>
                                        <span className="font-medium text-[#111111]">
                                            {group.shippingOption.cost === 0
                                                ? 'Rp 0'
                                                : formatRupiah(group.shippingOption.cost)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-5 space-y-2.5 text-[13px]">
                            <div className="flex items-center justify-between text-[#595959]">
                                <span>Subtotal Produk</span>
                                <span className="font-medium text-[#111111]">{formatRupiah(subtotal)}</span>
                            </div>
                            <div className="flex items-center justify-between text-[#595959]">
                                <span>Total Ongkos Kirim ({storeGroups.length} toko)</span>
                                <span className="font-medium text-[#111111]">
                                    {shippingCost === 0 ? 'Rp 0' : formatRupiah(shippingCost)}
                                </span>
                            </div>
                            {discountAmount > 0 && (
                                <div className="flex items-center justify-between text-[#111111]">
                                    <span>Diskon (ANIMORA10)</span>
                                    <span className="font-semibold">-{formatRupiah(discountAmount)}</span>
                                </div>
                            )}
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-[#EAEAEA] pt-4">
                            <span className="text-[15px] font-semibold text-[#111111]">Total</span>
                            <span className="text-[22px] font-bold tracking-tight text-[#111111]">
                                {formatRupiah(grandTotal)}
                            </span>
                        </div>

                        <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#F0F0F0] pt-5 text-center text-[11px] text-[#595959]">
                            <div className="flex flex-col items-center gap-1.5">
                                <LockIcon className="h-5 w-5 text-[#111111]" />
                                <span className="leading-tight">Pembayaran Aman</span>
                            </div>
                            <div className="flex flex-col items-center gap-1.5">
                                <CheckIcon className="h-5 w-5 text-[#111111]" />
                                <span className="leading-tight">Multi-Toko</span>
                            </div>
                            <div className="flex flex-col items-center gap-1.5">
                                <HistoryIcon className="h-5 w-5 text-[#111111]" />
                                <span className="leading-tight">Retur Mudah</span>
                            </div>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}
