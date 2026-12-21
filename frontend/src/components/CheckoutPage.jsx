import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import {
    checkMidtransStatusApi,
    createCheckoutOrderApi,
    createMidtransTokenApi,
    fetchMyAddressesApi,
    hasAuthToken,
    loadMidtransSnapScript,
    payOrderApi,
} from '../services/api';
import { ArrowLeftIcon, CheckIcon, HistoryIcon, LockIcon } from './Icons';
import { ProductVisual } from './ProductVisuals';

const SHIPPING_OPTIONS = [
    { id: 'reguler', label: 'Reguler (Gratis)', cost: 0, eta: '2-3 hari kerja' },
    { id: 'ekspres', label: 'Ekspres Besok Sampai', cost: 18000, eta: '1 hari kerja' },
    { id: 'instan', label: 'Kurir Instan Kota', cost: 28000, eta: '2-4 jam' },
];

const PAYMENT_METHODS = [
    {
        id: 'midtrans',
        title: 'Midtrans Snap (Demo Sandbox)',
        badge: 'Rekomendasi · VA, QRIS & E-Wallet',
        subtitle: 'Bayar instan melalui popup Midtrans Sandbox (BCA/BNI/BRI/Mandiri VA, QRIS, GoPay, DANA, Kartu).',
    },
    {
        id: 'cod',
        title: 'Bayar di Tempat (COD)',
        badge: 'Bayar Tunai',
        subtitle: 'Bayar tunai langsung kepada kurir saat paket tiba di alamat Anda.',
    },
    {
        id: 'va',
        title: 'Transfer Bank Virtual Account Manual',
        badge: 'Verifikasi Manual',
        subtitle: 'Buat kode VA pesanan lalu selesaikan pembayaran dari menu Riwayat Pesanan.',
    },
];

export default function CheckoutPage({
    items,
    currentUser,
    savedAddresses = [],
    preferredShipping = 'reguler',
    isDirectBuy = false,
    onBack,
    onSaveAddress,
    onAddressesLoaded,
    onCompleteOrder,
    onNavigatePath,
}) {
    const [fetchedAddresses, setFetchedAddresses] = useState([]);
    const resolvedAddresses =
        Array.isArray(savedAddresses) && savedAddresses.length > 0 ? savedAddresses : fetchedAddresses;

    const defaultAddress = useMemo(() => {
        if (!Array.isArray(resolvedAddresses) || resolvedAddresses.length === 0) return null;
        return resolvedAddresses.find((a) => a.is_default) || resolvedAddresses[0];
    }, [resolvedAddresses]);

    const [selectedAddressId, setSelectedAddressId] = useState(defaultAddress?.id || null);
    const [editingAddress, setEditingAddress] = useState(!defaultAddress);
    const [manualAddressOverride, setManualAddressOverride] = useState(false);
    const [formError, setFormError] = useState('');
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    const [isCheckingStatus, setIsCheckingStatus] = useState(false);
    const [paymentStatusNotice, setPaymentStatusNotice] = useState('');
    const [orderSuccess, setOrderSuccess] = useState(null);

    const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
    const [fullName, setFullName] = useState(defaultAddress?.recipient_name || currentUser?.name || '');
    const [phone, setPhone] = useState(defaultAddress?.phone || currentUser?.phone || '');
    const [addressLine1, setAddressLine1] = useState(defaultAddress?.address_line_1 || '');
    const [addressLine2, setAddressLine2] = useState(defaultAddress?.address_line_2 || '');
    const [city, setCity] = useState(defaultAddress?.city || currentUser?.city || 'Bandung');
    const [province, setProvince] = useState(defaultAddress?.province || 'Jawa Barat');
    const [postalCode, setPostalCode] = useState(defaultAddress?.postal_code || '40115');
    const [saveAddressToProfile, setSaveAddressToProfile] = useState(true);
    const [shippingByStore, setShippingByStore] = useState({});

    const [paymentId, setPaymentId] = useState('midtrans');

    const applySavedAddressToFields = (addr) => {
        if (!addr) return;
        setSelectedAddressId(addr.id || null);
        setFullName(addr.recipient_name || '');
        setPhone(addr.phone || '');
        setAddressLine1(addr.address_line_1 || '');
        setAddressLine2(addr.address_line_2 || '');
        setCity(addr.city || '');
        setProvince(addr.province || '');
        setPostalCode(addr.postal_code || '');
        setEditingAddress(false);
        setManualAddressOverride(false);
    };

    useEffect(() => {
        if (currentUser?.email && !contactEmail) {
            setContactEmail(currentUser.email);
        }
    }, [currentUser, contactEmail]);

    useEffect(() => {
        let active = true;
        if (hasAuthToken()) {
            fetchMyAddressesApi().then((res) => {
                if (!active || !res.ok || !Array.isArray(res.data)) return;
                setFetchedAddresses(res.data);
                if (onAddressesLoaded) {
                    onAddressesLoaded(res.data);
                }
            });
        }
        return () => {
            active = false;
        };
    }, [currentUser?.id]);

    useEffect(() => {
        if (defaultAddress && !manualAddressOverride) {
            applySavedAddressToFields(defaultAddress);
        } else if (!defaultAddress && resolvedAddresses.length === 0 && !addressLine1) {
            setEditingAddress(true);
        }
    }, [
        defaultAddress?.id,
        defaultAddress?.recipient_name,
        defaultAddress?.phone,
        defaultAddress?.address_line_1,
        defaultAddress?.city,
        defaultAddress?.province,
        defaultAddress?.postal_code,
        resolvedAddresses.length,
        manualAddressOverride,
    ]);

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

        const fallbackShip = preferredShipping || 'reguler';
        return Array.from(map.values()).map((group) => {
            const selectedShippingId = shippingByStore[group.storeKey] || fallbackShip;
            const shippingOption =
                SHIPPING_OPTIONS.find((s) => s.id === selectedShippingId) || SHIPPING_OPTIONS[0];
            return {
                ...group,
                shippingOption,
            };
        });
    }, [items, shippingByStore, preferredShipping]);

    const subtotal = useMemo(() => {
        return items.reduce((sum, entry) => sum + entry.product.price * entry.qty, 0);
    }, [items]);

    const shippingCost = useMemo(() => {
        return storeGroups.reduce((sum, group) => sum + group.shippingOption.cost, 0);
    }, [storeGroups]);

    const grandTotal = Math.max(0, subtotal + shippingCost);
    const containsMedicine = items.some((entry) => entry.product.isMedicine);

    const launchMidtransPopup = async ({ orderNumber, total, paymentTitle, storeCount, currentOrder }) => {
        const snapRes = await createMidtransTokenApi(orderNumber);

        if (!snapRes.configured || !snapRes.ok || !snapRes.data?.snapToken) {
            setOrderSuccess({
                orderNumber,
                total,
                paymentTitle,
                storeCount,
                paymentStatus: 'unpaid',
                midtransNeedsKey: !snapRes.configured,
                snapErrorMessage: snapRes.message || '',
                orderRecord: currentOrder,
            });
            return;
        }

        try {
            const snap = await loadMidtransSnapScript(snapRes.data.snapJsUrl, snapRes.data.clientKey);
            snap.pay(snapRes.data.snapToken, {
                onSuccess: async (result) => {
                    const settleRes = await payOrderApi(orderNumber, {
                        payment_reference: result?.transaction_id || `MID-${orderNumber}`,
                        gateway_payload: result || {},
                    });
                    const updatedOrder = settleRes.ok && settleRes.data ? settleRes.data : currentOrder;
                    setOrderSuccess({
                        orderNumber,
                        total,
                        paymentTitle: `${paymentTitle} (${result?.payment_type || 'Lunas'})`,
                        storeCount,
                        paymentStatus: 'paid',
                        orderRecord: updatedOrder,
                    });
                    onCompleteOrder(isDirectBuy, updatedOrder);
                },
                onPending: () => {
                    setOrderSuccess({
                        orderNumber,
                        total,
                        paymentTitle,
                        storeCount,
                        paymentStatus: 'pending',
                        snapToken: snapRes.data.snapToken,
                        snapConfig: snapRes.data,
                        orderRecord: currentOrder,
                    });
                    onCompleteOrder(isDirectBuy, currentOrder);
                },
                onError: () => {
                    setOrderSuccess({
                        orderNumber,
                        total,
                        paymentTitle,
                        storeCount,
                        paymentStatus: 'unpaid',
                        snapToken: snapRes.data.snapToken,
                        snapConfig: snapRes.data,
                        snapErrorMessage: 'Pembayaran Midtrans belum diselesaikan. Anda dapat mencoba ulang di bawah.',
                        orderRecord: currentOrder,
                    });
                    onCompleteOrder(isDirectBuy, currentOrder);
                },
                onClose: () => {
                    setOrderSuccess({
                        orderNumber,
                        total,
                        paymentTitle,
                        storeCount,
                        paymentStatus: 'unpaid',
                        snapToken: snapRes.data.snapToken,
                        snapConfig: snapRes.data,
                        snapErrorMessage: 'Popup pembayaran Midtrans ditutup sebelum transaksi selesai.',
                        orderRecord: currentOrder,
                    });
                    onCompleteOrder(isDirectBuy, currentOrder);
                },
            });
        } catch (err) {
            setOrderSuccess({
                orderNumber,
                total,
                paymentTitle,
                storeCount,
                paymentStatus: 'unpaid',
                snapErrorMessage: err.message || 'Gagal membuka jendela Midtrans Snap.',
                orderRecord: currentOrder,
            });
            onCompleteOrder(isDirectBuy, currentOrder);
        }
    };

    const handlePlaceOrder = async (e) => {
        e?.preventDefault?.();
        if (isPlacingOrder) return;
        setFormError('');
        setPaymentStatusNotice('');

        if (
            !fullName.trim() ||
            !phone.trim() ||
            !addressLine1.trim() ||
            !city.trim() ||
            !province.trim() ||
            !postalCode.trim()
        ) {
            setEditingAddress(true);
            setFormError('Mohon lengkapi nama penerima, nomor HP, alamat lengkap, kota, provinsi, dan kode pos.');
            return;
        }

        const paymentTitle = PAYMENT_METHODS.find((m) => m.id === paymentId)?.title || 'Midtrans Snap';

        try {
            if (hasAuthToken() && items.every((entry) => typeof entry.product?.id === 'number')) {
                setIsPlacingOrder(true);

                if (saveAddressToProfile && onSaveAddress && (!defaultAddress || editingAddress)) {
                    await onSaveAddress(null, {
                        recipient_name: fullName.trim(),
                        phone: phone.trim(),
                        address_line_1: addressLine1.trim(),
                        address_line_2: addressLine2.trim() || null,
                        city: city.trim(),
                        province: province.trim(),
                        postal_code: postalCode.trim(),
                        is_default: true,
                    });
                }

                const shippingMethodsPayload = {};
                storeGroups.forEach((group) => {
                    if (group.storeId) {
                        shippingMethodsPayload[String(group.storeId)] = group.shippingOption.id;
                    }
                });

                const res = await createCheckoutOrderApi({
                    payment_method: paymentId,
                    promo_code: null,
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

                if (!res.ok && res.source === 'api') {
                    setFormError(res.message || 'Gagal memproses pesanan checkout ke server.');
                    return;
                }

                if (res.ok && res.data) {
                    if (paymentId === 'midtrans') {
                        await launchMidtransPopup({
                            orderNumber: res.data.orderNumber,
                            total: res.data.grandTotal,
                            paymentTitle,
                            storeCount: res.data.storeOrders?.length || storeGroups.length,
                            currentOrder: res.data,
                        });
                        return;
                    }

                    setOrderSuccess({
                        orderNumber: res.data.orderNumber,
                        total: res.data.grandTotal,
                        paymentTitle: res.data.paymentMethod || paymentTitle,
                        storeCount: res.data.storeOrders?.length || storeGroups.length,
                        paymentStatus: paymentId === 'cod' ? 'cod' : 'unpaid',
                        orderRecord: res.data,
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
                discountTotal: 0,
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
                paymentStatus: paymentId === 'midtrans' ? 'unpaid' : isImmediateProcess ? 'cod' : 'unpaid',
                midtransNeedsKey: paymentId === 'midtrans',
                orderRecord: createdOrder,
            });
            onCompleteOrder(isDirectBuy, createdOrder);
        } catch (err) {
            setFormError(err?.message || 'Terjadi kendala saat menyiapkan pembayaran. Silakan coba lagi.');
        } finally {
            setIsPlacingOrder(false);
        }
    };

    const handleCheckMidtransStatus = async () => {
        if (!orderSuccess?.orderNumber) return;
        setIsCheckingStatus(true);
        setPaymentStatusNotice('');
        const res = await checkMidtransStatusApi(orderSuccess.orderNumber);
        setIsCheckingStatus(false);

        if (res.paid) {
            const updatedOrder = res.order || orderSuccess.orderRecord;
            setOrderSuccess((prev) => ({
                ...prev,
                paymentStatus: 'paid',
                snapErrorMessage: '',
                paymentTitle: 'Midtrans Snap (Lunas)',
                orderRecord: updatedOrder,
            }));
            setPaymentStatusNotice(res.message || 'Pembayaran berhasil terkonfirmasi dari Midtrans.');
            onCompleteOrder(isDirectBuy, updatedOrder);
            return;
        }

        setPaymentStatusNotice(
            res.message || `Status Midtrans saat ini: ${res.transactionStatus || 'pending'}.`
        );
    };

    const handleSimulateMidtransDemo = async () => {
        if (!orderSuccess) return;
        setPaymentStatusNotice('');
        if (hasAuthToken()) {
            const res = await payOrderApi(orderSuccess.orderNumber, {
                payment_reference: `DEMO-MID-${orderSuccess.orderNumber}`,
                gateway_payload: { demo: true, payment_type: 'midtrans_sandbox_demo' },
            });
            if (res.ok && res.data) {
                setOrderSuccess((prev) => ({
                    ...prev,
                    paymentStatus: 'paid',
                    midtransNeedsKey: false,
                    snapErrorMessage: '',
                    paymentTitle: 'Midtrans Demo (Lunas)',
                    orderRecord: res.data,
                }));
                onCompleteOrder(isDirectBuy, res.data);
                return;
            }
        }
        setPaymentStatusNotice('Pembayaran demo lokal ditandai lunas. Lihat detailnya di Riwayat Pesanan.');
        setOrderSuccess((prev) => ({ ...prev, paymentStatus: 'paid', midtransNeedsKey: false }));
    };

    if (orderSuccess) {
        const isPaid = orderSuccess.paymentStatus === 'paid' || orderSuccess.paymentStatus === 'cod';
        const savedDiscount = Number(orderSuccess.discount ?? orderSuccess.orderRecord?.discountTotal ?? 0);

        return (
            <div className="flex min-h-[100dvh] items-center justify-center bg-white px-4 py-12 text-[#111111] sm:px-8">
                <div className="w-full max-w-md text-center">
                    {/* Smooth Animated Concentric Green Checkmark Illustration */}
                    <div className="relative mx-auto flex h-56 w-56 items-center justify-center">
                        {/* Outer soft green aura ring */}
                        <div className="animora-success-ring-outer absolute inset-0 rounded-full bg-[#ECFDF3]" />
                        {/* Middle soft green ring */}
                        <div className="animora-success-ring-mid absolute h-40 w-40 rounded-full bg-[#D1FADF]" />

                        {/* Floating 4-point sparkles */}
                        <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="animora-success-sparkle absolute top-7 left-10 h-6 w-6 text-[#58C964]"
                            fill="currentColor"
                        >
                            <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                        </svg>
                        <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="animora-success-sparkle-delay absolute top-11 right-8 h-5 w-5 text-[#58C964]"
                            fill="currentColor"
                        >
                            <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                        </svg>
                        <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="animora-success-sparkle-delay absolute bottom-9 left-11 h-5 w-5 text-[#58C964]"
                            fill="currentColor"
                        >
                            <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                        </svg>

                        {/* Floating golden accent dots */}
                        <span
                            aria-hidden="true"
                            className="animora-success-sparkle absolute top-14 -left-1 inline-flex h-5 w-3.5 items-center justify-center rounded-full border-2 border-[#EAB308] bg-[#FEF08A] text-[8px] font-bold text-[#CA8A04]"
                        >
                            ✦
                        </span>
                        <span
                            aria-hidden="true"
                            className="animora-success-sparkle-delay absolute bottom-6 left-4 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#EAB308] bg-[#FEF08A] text-[9px] font-bold text-[#CA8A04]"
                        >
                            ⚡
                        </span>
                        <span
                            aria-hidden="true"
                            className="animora-success-sparkle absolute top-24 -right-2 inline-flex h-6 w-3 items-center justify-center rounded-full border-2 border-[#EAB308] bg-[#FEF08A]"
                        />

                        {/* Main green badge with smooth stroke-drawn check */}
                        <div className="animora-success-circle relative z-10 flex h-24 w-24 items-center justify-center rounded-full bg-[#58C964] shadow-[0_8px_24px_rgba(88,201,100,0.28)]">
                            <svg
                                viewBox="0 0 36 36"
                                fill="none"
                                className="h-11 w-11 text-white"
                                aria-hidden="true"
                            >
                                <path
                                    d="M9 18.5L15.2 24.5L27.5 11.5"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="animora-success-check"
                                />
                            </svg>
                        </div>
                    </div>

                    <h1 className="mt-4 text-[26px] font-bold tracking-tight text-[#111111]">
                        {orderSuccess.paymentStatus === 'paid' ? 'Pembayaran Berhasil' : 'Pesanan Berhasil Dibuat'}
                    </h1>

                    <p className="mt-2 text-[15px] font-semibold text-[#16A34A]">
                        {savedDiscount > 0
                            ? `Anda hemat ${formatRupiah(savedDiscount)}`
                            : `Total ${formatRupiah(orderSuccess.total)} · ${orderSuccess.paymentTitle}`}
                    </p>

                    <p className="mt-2 text-[13px] text-[#595959]">
                        {orderSuccess.orderNumber} · Kirim ke {fullName}, {city}
                    </p>

                    {orderSuccess.snapErrorMessage && !isPaid && (
                        <div className="mt-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[12.5px] text-[#991B1B]">
                            {orderSuccess.snapErrorMessage}
                        </div>
                    )}

                    {orderSuccess.snapToken && orderSuccess.snapConfig && !isPaid && (
                        <div className="mt-5 space-y-2.5">
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={() =>
                                        launchMidtransPopup({
                                            orderNumber: orderSuccess.orderNumber,
                                            total: orderSuccess.total,
                                            paymentTitle: orderSuccess.paymentTitle,
                                            storeCount: orderSuccess.storeCount,
                                            currentOrder: orderSuccess.orderRecord,
                                        })
                                    }
                                    className="min-h-[42px] flex-1 rounded-full bg-[#111111] px-4 text-[12.5px] font-semibold text-white hover:bg-[#2B2B2B]"
                                >
                                    Bayar Ulang Midtrans
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCheckMidtransStatus}
                                    disabled={isCheckingStatus}
                                    className="min-h-[42px] flex-1 rounded-full border border-[#111111] bg-white px-4 text-[12.5px] font-semibold text-[#111111] hover:bg-[#F5F5F5] disabled:opacity-60"
                                >
                                    {isCheckingStatus ? 'Mengecek...' : 'Cek Status Pembayaran'}
                                </button>
                            </div>
                            <p className="rounded-xl bg-[#FAFAFA] px-3.5 py-2.5 text-left text-[11.5px] leading-relaxed text-[#595959]">
                                <strong className="text-[#111111]">Info QRIS Sandbox:</strong> QRIS pada mode Sandbox hanya dapat dibayar lewat simulator resmi{' '}
                                <span className="font-mono text-[#111111]">simulator.sandbox.midtrans.com</span> (bukan aplikasi DANA/e-wallet asli yang berjalan di jaringan produksi). Setelah bayar, klik <strong>Cek Status Pembayaran</strong>.
                            </p>
                        </div>
                    )}

                    {orderSuccess.midtransNeedsKey && !isPaid && (
                        <div className="mt-5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 text-[12.5px] text-[#595959]">
                            <p className="font-medium text-[#111111]">
                                Mode Demo Midtrans: klik tombol di bawah untuk simulasi lunas.
                            </p>
                            <button
                                type="button"
                                onClick={handleSimulateMidtransDemo}
                                className="mt-3 min-h-[40px] w-full rounded-full bg-[#111111] px-4 text-[12.5px] font-semibold text-white hover:bg-[#2B2B2B]"
                            >
                                Simulasi Bayar Lunas (Demo)
                            </button>
                        </div>
                    )}

                    {paymentStatusNotice && (
                        <p className="mt-3 text-[12.5px] font-medium text-[#16A34A]">{paymentStatusNotice}</p>
                    )}

                    <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/orders')}
                            className="min-h-[44px] flex-1 rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            Lihat Riwayat Pesanan
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/katalog')}
                            className="min-h-[44px] flex-1 rounded-full border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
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

    return (
        <div className="min-h-[100dvh] w-full bg-[#FAFAFA] text-[#111111]">
            <header className="border-b border-[#EAEAEA] bg-white">
                <div className="mx-auto flex w-full max-w-[960px] items-center justify-between gap-4 px-4 py-4 sm:px-8">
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
                        <span>Checkout 1 Halaman · Midtrans Ready</span>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-[960px] px-4 py-7 sm:px-8 sm:py-10">
                <div className="mb-6">
                    <h1 className="text-[28px] font-bold tracking-tight text-[#111111] sm:text-[32px]">
                        Checkout Pesanan
                    </h1>
                    <p className="mt-1 text-[13.5px] text-[#595959]">
                        Periksa alamat pengiriman dari profil Anda, pilih kurir, cek total belanja, dan selesaikan pembayaran dalam satu halaman.
                    </p>
                </div>

                <form onSubmit={handlePlaceOrder} className="space-y-5">
                    {/* 1. TOPMOST: Saved Shipping Address & Delivery */}
                    <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                                    1. Alamat &amp; Pengiriman
                                </p>
                                <h2 className="mt-0.5 text-[16px] font-bold text-[#111111]">
                                    Alamat Tujuan Pengiriman
                                </h2>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {resolvedAddresses.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (editingAddress && defaultAddress) {
                                                applySavedAddressToFields(defaultAddress);
                                            } else {
                                                setManualAddressOverride(true);
                                                setEditingAddress(true);
                                            }
                                        }}
                                        className="min-h-[34px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                    >
                                        {editingAddress ? 'Pakai Alamat Tersimpan' : 'Ubah Alamat'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onNavigatePath('/profile')}
                                    className="min-h-[34px] rounded-full bg-[#F5F5F5] px-3.5 text-[12px] font-semibold text-[#111111] hover:bg-[#EAECEF]"
                                >
                                    Kelola di Profil
                                </button>
                            </div>
                        </div>

                        {resolvedAddresses.length > 1 && !editingAddress && (
                            <div className="mt-3 flex flex-wrap gap-2">
                                {resolvedAddresses.map((addr) => {
                                    const active = String(selectedAddressId) === String(addr.id);
                                    return (
                                        <button
                                            key={addr.id}
                                            type="button"
                                            onClick={() => applySavedAddressToFields(addr)}
                                            className={`rounded-full border px-3 py-1 text-[11.5px] font-medium ${
                                                active
                                                    ? 'border-[#111111] bg-[#111111] text-white'
                                                    : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                            }`}
                                        >
                                            {addr.recipient_name} · {addr.city}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {!editingAddress && addressLine1 ? (
                            <div className="mt-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4">
                                <div className="flex items-center gap-2">
                                    <p className="text-[14px] font-semibold text-[#111111]">{fullName}</p>
                                    <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                        Dari Profil
                                    </span>
                                </div>
                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                    {phone} {contactEmail ? `· ${contactEmail}` : ''}
                                </p>
                                <p className="mt-1.5 text-[13px] text-[#111111]">
                                    {addressLine1}
                                    {addressLine2 ? `, ${addressLine2}` : ''}
                                </p>
                                <p className="text-[12.5px] text-[#595959]">
                                    {city}, {province} {postalCode}
                                </p>
                            </div>
                        ) : (
                            <div className="mt-4 space-y-3 border-t border-[#F0F0F0] pt-4">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <input
                                        aria-label="Nama Lengkap Penerima"
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Nama Lengkap Penerima"
                                        className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                    />
                                    <input
                                        aria-label="Nomor Telepon"
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="Nomor Telepon / WhatsApp"
                                        className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                    />
                                </div>
                                <input
                                    aria-label="Alamat Lengkap"
                                    type="text"
                                    value={addressLine1}
                                    onChange={(e) => setAddressLine1(e.target.value)}
                                    placeholder="Nama jalan, nomor rumah, dan kecamatan"
                                    className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                />
                                <input
                                    aria-label="Detail Alamat Opsional"
                                    type="text"
                                    value={addressLine2}
                                    onChange={(e) => setAddressLine2(e.target.value)}
                                    placeholder="Blok, apartemen, atau patokan (Opsional)"
                                    className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                />
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <input
                                        aria-label="Kota"
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="Kota / Kabupaten"
                                        className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                    />
                                    <input
                                        aria-label="Provinsi"
                                        type="text"
                                        value={province}
                                        onChange={(e) => setProvince(e.target.value)}
                                        placeholder="Provinsi"
                                        className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                    />
                                    <input
                                        aria-label="Kode Pos"
                                        type="text"
                                        value={postalCode}
                                        onChange={(e) => setPostalCode(e.target.value)}
                                        placeholder="Kode Pos"
                                        className="min-h-[44px] w-full rounded-xl border border-[#E5E5E5] bg-white px-4 text-[13px] text-[#111111]"
                                    />
                                </div>
                                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#595959]">
                                    <input
                                        type="checkbox"
                                        checked={saveAddressToProfile}
                                        onChange={(e) => setSaveAddressToProfile(e.target.checked)}
                                        className="h-4 w-4 rounded accent-[#111111]"
                                    />
                                    <span>Simpan alamat ini ke Profil agar tidak perlu mengisi ulang nanti</span>
                                </label>
                            </div>
                        )}

                        {/* Per-Store Shipping Picker */}
                        <div className="mt-5 space-y-2.5 border-t border-[#F0F0F0] pt-4">
                            <p className="text-[13px] font-semibold text-[#111111]">
                                Pengiriman per Toko ({storeGroups.length} Paket)
                            </p>
                            {storeGroups.map((group) => (
                                <div
                                    key={group.storeName}
                                    className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5 sm:flex-row sm:items-center"
                                >
                                    <div>
                                        <p className="text-[13px] font-semibold text-[#111111]">{group.storeName}</p>
                                        <p className="text-[11.5px] text-[#595959]">
                                            {group.items.length} produk ·{' '}
                                            {group.isMedicineStore ? 'Penjual Obat Terverifikasi' : 'Penjual Resmi'}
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
                                        className="min-h-[38px] cursor-pointer rounded-xl border border-[#E5E5E5] bg-white px-3 text-[12.5px] font-medium text-[#111111]"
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
                    </section>

                    {/* 2. MIDDLE: Products List + Promo */}
                    <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                        <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                            2. Daftar Produk &amp; Rincian Harga
                        </p>
                        <div className="mt-4 space-y-4">
                            {storeGroups.map((group) => (
                                <div key={group.storeName} className="space-y-3 rounded-xl bg-[#FAFAFA] p-4">
                                    <div className="flex items-center justify-between text-[12px]">
                                        <span className="font-semibold text-[#111111]">{group.storeName}</span>
                                        <span className="text-[#595959]">
                                            {group.isMedicineStore ? 'Apotek Terverifikasi' : 'Toko Resmi'}
                                        </span>
                                    </div>
                                    {group.items.map(({ product, qty }) => (
                                        <div key={product.id} className="flex items-start justify-between gap-3">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF]">
                                                    <ProductVisual type={product.visual} imageUrl={product.imageUrl} className="h-full w-full" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate text-[13.5px] font-semibold text-[#111111]">
                                                        {product.name}
                                                    </p>
                                                    <p className="mt-0.5 text-[11.5px] text-[#595959]">
                                                        {product.category} · {product.petType} · Qty: {qty}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="shrink-0 text-[13.5px] font-semibold text-[#111111]">
                                                {formatRupiah(product.price * qty)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>

                        {containsMedicine && (
                            <div className="mt-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3.5 text-[12px] text-[#595959]">
                                <strong className="text-[#111111]">Catatan Obat Berlabel Dokter:</strong> Paket obat dikirim oleh Penjual Obat Terverifikasi beserta aturan pakai resmi.
                            </div>
                        )}

                        <div className="mt-5 space-y-2 border-t border-[#F0F0F0] pt-4 text-[13px]">
                            <div className="flex items-center justify-between text-[#595959]">
                                <span>Subtotal Produk</span>
                                <span className="font-medium text-[#111111]">{formatRupiah(subtotal)}</span>
                            </div>
                            <div className="flex items-center justify-between text-[#595959]">
                                <span>Total Ongkos Kirim</span>
                                <span className="font-medium text-[#111111]">
                                    {shippingCost === 0 ? 'Rp 0' : formatRupiah(shippingCost)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between border-t border-[#EAEAEA] pt-3">
                                <span className="text-[15px] font-semibold text-[#111111]">Total Pembayaran</span>
                                <span className="text-[22px] font-bold tracking-tight text-[#111111]">
                                    {formatRupiah(grandTotal)}
                                </span>
                            </div>
                        </div>
                    </section>

                    {/* 3. BOTTOM: Payment Method & Pay Now CTA */}
                    <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                        <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#595959]">
                            3. Metode Pembayaran
                        </p>
                        <h2 className="mt-0.5 text-[16px] font-bold text-[#111111]">
                            Pilih Pembayaran (Termasuk Midtrans Sandbox)
                        </h2>

                        <div className="mt-4 space-y-2.5">
                            {PAYMENT_METHODS.map((method) => {
                                const active = paymentId === method.id;
                                return (
                                    <button
                                        key={method.id}
                                        type="button"
                                        onClick={() => setPaymentId(method.id)}
                                        className={`flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition-colors ${
                                            active
                                                ? 'border-[#111111] bg-[#FAFAFA]'
                                                : 'border-[#E5E5E5] bg-white hover:border-[#BDBDBD]'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-[13.5px] font-semibold text-[#111111]">
                                                    {method.title}
                                                </p>
                                                {method.badge && (
                                                    <span className="rounded-full bg-[#EAECEF] px-2 py-0.5 text-[10px] font-semibold text-[#111111]">
                                                        {method.badge}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="mt-0.5 text-[12px] text-[#595959]">{method.subtitle}</p>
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

                        {formError && (
                            <p className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[12.5px] font-medium text-[#991B1B]">
                                {formError}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isPlacingOrder}
                            className="mt-5 min-h-[50px] w-full rounded-xl bg-[#111111] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-60"
                        >
                            {isPlacingOrder
                                ? 'Menyiapkan Pembayaran...'
                                : `Bayar Sekarang (${formatRupiah(grandTotal)})`}
                        </button>

                        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#F0F0F0] pt-4 text-center text-[11px] text-[#595959]">
                            <div className="flex flex-col items-center gap-1">
                                <LockIcon className="h-4 w-4 text-[#111111]" />
                                <span>Midtrans Encrypted</span>
                            </div>
                            <div className="flex flex-col items-center gap-1">
                                <CheckIcon className="h-4 w-4 text-[#111111]" />
                                <span>Multi-Toko</span>
                            </div>
                            <div className="flex flex-col items-center gap-1">
                                <HistoryIcon className="h-4 w-4 text-[#111111]" />
                                <span>Retur Mudah</span>
                            </div>
                        </div>
                    </section>
                </form>
            </main>
        </div>
    );
}
