import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import {
    createSellerProductApi,
    deleteSellerProductApi,
    fetchCatalogFilters,
    fetchNotificationsApi,
    fetchSellerDashboardApi,
    hasAuthToken,
    markNotificationReadApi,
    processSellerOrderApi,
    shipSellerOrderApi,
    updatePasswordApi,
    updateSellerProductApi,
    updateSellerStoreApi,
} from '../services/api';
import {
    ArrowLeftIcon,
    BagIcon,
    BellIcon,
    CalendarIcon,
    ChartBarIcon,
    CheckIcon,
    ChevronDownIcon,
    ClockIcon,
    CloseIcon,
    ContrastIcon,
    FileTextIcon,
    GlobeIcon,
    HelpCircleIcon,
    HomeIcon,
    ListChecksIcon,
    LockIcon,
    MedicalCrossIcon,
    MenuIcon,
    PaperclipIcon,
    PlusIcon,
    SearchIcon,
    SettingsIcon,
    UserIcon,
    UsersIcon,
} from './Icons';
import { ProductVisual } from './ProductVisuals';

function buildActivitySeries(ordersList, daysCount = 7) {
    const dayLabels = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const now = new Date();
    const series = [];
    for (let i = daysCount - 1; i >= 0; i -= 1) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const matching = ordersList.filter((o) => o.createdDateIso === key);
        const completed = matching.filter((o) => o.status === 'Selesai').length;
        const incoming = matching.length;
        const shortMonth = d.toLocaleDateString('id-ID', { month: 'short' });
        const dayNum = d.getDate();
        series.push({
            label: daysCount === 7 ? dayLabels[d.getDay()] : `${dayNum} ${shortMonth}`,
            dateLabel: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
            completed,
            incoming,
        });
    }
    return series;
}

function KpiBarcodeStrip({ ratio = 0.72 }) {
    const totalBars = 15;
    const filledCount = Math.max(1, Math.min(totalBars, Math.round(totalBars * ratio)));
    return (
        <div className="flex items-end gap-[3px]" aria-hidden="true">
            {Array.from({ length: totalBars }).map((_, i) => (
                <span
                    key={i}
                    className={`w-[3px] rounded-full ${
                        i < filledCount ? 'h-5 bg-[#404040]' : 'h-5 bg-[#E5E5E5]'
                    }`}
                />
            ))}
        </div>
    );
}

function SalesActivityChart({ data }) {
    const defaultIndex = data.length > 8 ? 8 : Math.min(1, data.length - 1);
    const [selectedIndex, setSelectedIndex] = useState(defaultIndex);

    useEffect(() => {
        setSelectedIndex(data.length > 8 ? 8 : Math.min(1, data.length - 1));
    }, [data]);

    const safeIdx = Math.min(selectedIndex, data.length - 1);
    const activeDatum = data[safeIdx] || data[0];

    const chartWidth = 640;
    const chartHeight = 175;
    const padLeft = 30;
    const padRight = 14;
    const padTop = 18;
    const padBottom = 26;
    const plotW = chartWidth - padLeft - padRight;
    const plotH = chartHeight - padTop - padBottom;
    const maxY = 40;

    const barSlot = plotW / data.length;
    const barW = Math.min(20, Math.max(10, barSlot * 0.56));

    const points = data.map((d, idx) => {
        const cx = padLeft + barSlot * idx + barSlot / 2;
        const cyCompleted = padTop + plotH - (d.completed / maxY) * plotH;
        const cyIncoming = padTop + plotH - (d.incoming / maxY) * plotH;
        return { ...d, idx, cx, cyCompleted, cyIncoming };
    });

    const linePath = points.reduce((acc, pt, idx, arr) => {
        if (idx === 0) return `M ${pt.cx} ${pt.cyIncoming}`;
        const prev = arr[idx - 1];
        const midX = (prev.cx + pt.cx) / 2;
        return `${acc} C ${midX} ${prev.cyIncoming}, ${midX} ${pt.cyIncoming}, ${pt.cx} ${pt.cyIncoming}`;
    }, '');

    const activePt = points[safeIdx];
    const tooltipLeftPct = activePt ? Math.min(Math.max((activePt.cx / chartWidth) * 100, 14), 82) : 50;

    const tickValues = [0, 10, 20, 30, 40];
    const labelEvery = data.length > 10 ? 3 : 1;

    return (
        <div className="relative mt-4">
            {/* Interactive Tooltip matching reference image */}
            {activeDatum && (
                <div
                    className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-[#EAEAEA] bg-white px-3.5 py-2.5 shadow-sm"
                    style={{ left: `${tooltipLeftPct}%` }}
                >
                    <p className="text-[11px] font-semibold text-[#111111]">{activeDatum.dateLabel}</p>
                    <div className="mt-1.5 space-y-1 text-[11px]">
                        <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-[#595959]">
                                <span className="h-2 w-2 rounded-full bg-[#111111]" />
                                Selesai
                            </span>
                            <span className="font-semibold text-[#111111]">{activeDatum.completed}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-[#595959]">
                                <span className="h-2 w-2 rounded-full bg-[#D4D4D8]" />
                                Masuk
                            </span>
                            <span className="font-semibold text-[#111111]">{activeDatum.incoming}</span>
                        </div>
                    </div>
                </div>
            )}

            <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="h-[195px] w-full overflow-visible"
                role="img"
                aria-label="Grafik batang dan garis aktivitas pesanan"
            >
                {/* Horizontal gridlines & Y ticks */}
                {tickValues.map((val) => {
                    const y = padTop + plotH - (val / maxY) * plotH;
                    return (
                        <g key={val}>
                            <line
                                x1={padLeft}
                                y1={y}
                                x2={chartWidth - padRight}
                                y2={y}
                                stroke="#F1F1F1"
                                strokeDasharray={val === 0 ? undefined : '3 3'}
                            />
                            <text x={padLeft - 8} y={y + 3} textAnchor="end" fill="#737373" fontSize="10">
                                {val}
                            </text>
                        </g>
                    );
                })}

                {/* Bars */}
                {points.map((pt) => {
                    const isSelected = pt.idx === safeIdx;
                    const barHeight = Math.max(4, padTop + plotH - pt.cyCompleted);
                    return (
                        <g key={pt.label}>
                            <rect
                                x={pt.cx - barW / 2}
                                y={pt.cyCompleted}
                                width={barW}
                                height={barHeight}
                                rx={5}
                                fill={isSelected ? '#18181B' : '#E5E7EB'}
                                className="cursor-pointer transition-colors hover:fill-[#52525B]"
                                onClick={() => setSelectedIndex(pt.idx)}
                            />
                            {(pt.idx % labelEvery === 0 || pt.idx === points.length - 1) && (
                                <text
                                    x={pt.cx}
                                    y={chartHeight - 6}
                                    textAnchor="middle"
                                    fill={isSelected ? '#111111' : '#737373'}
                                    fontSize="10"
                                    fontWeight={isSelected ? '600' : '400'}
                                >
                                    {pt.label}
                                </text>
                            )}
                        </g>
                    );
                })}

                {/* Trend Line overlay */}
                <path d={linePath} fill="none" stroke="#9CA3AF" strokeWidth="1.75" strokeLinecap="round" />

                {/* Highlight point ring on selected bar */}
                {activePt && (
                    <circle
                        cx={activePt.cx}
                        cy={activePt.cyCompleted + 12}
                        r="4"
                        fill="#18181B"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                    />
                )}
            </svg>
        </div>
    );
}

function StatusDonutChart({ segments, totalCount }) {
    const size = 148;
    const strokeWidth = 20;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    let cumulativePct = 0;

    return (
        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
            <div className="relative h-[148px] w-[148px] shrink-0">
                <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" role="img" aria-label="Diagram status pesanan">
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="#F1F1F1"
                        strokeWidth={strokeWidth}
                    />
                    {segments.map((seg) => {
                        const dash = (seg.pct / 100) * circumference;
                        const gap = circumference - dash;
                        const offset = -((cumulativePct / 100) * circumference);
                        cumulativePct += seg.pct;
                        return (
                            <circle
                                key={seg.label}
                                cx={size / 2}
                                cy={size / 2}
                                r={radius}
                                fill="none"
                                stroke={seg.color}
                                strokeWidth={strokeWidth}
                                strokeDasharray={`${Math.max(dash - 2, 0)} ${gap + 2}`}
                                strokeDashoffset={offset}
                                strokeLinecap="butt"
                            />
                        );
                    })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[24px] font-bold leading-none text-[#111111]">{totalCount}</span>
                    <span className="mt-1 text-[11px] text-[#595959]">Pesanan</span>
                </div>
            </div>

            <div className="w-full flex-1 space-y-2.5">
                {segments.map((seg) => (
                    <div key={seg.label} className="flex items-center justify-between gap-2 text-[12px]">
                        <div className="flex items-center gap-2">
                            <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: seg.color }}
                            />
                            <span className="text-[#595959]">{seg.label}</span>
                        </div>
                        <div className="flex items-center gap-3 tabular-nums">
                            <span className="font-semibold text-[#111111]">{seg.count}</span>
                            <span className="w-8 text-right text-[#737373]">{seg.pct}%</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

const BACKEND_STATUS_TO_UI = {
    menunggu_pembayaran: 'Baru',
    diproses: 'Dikemas',
    dikirim: 'Dikirim',
    selesai: 'Selesai',
    dibatalkan: 'Dibatalkan',
};

function mapStoreOrderToUi(so) {
    const items = Array.isArray(so?.items) ? so.items : [];
    const firstItem = items[0] || null;
    const totalQty = items.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    const buyerName = so?.buyerName || 'Pembeli Animora';
    const initials = buyerName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

    let formattedDate = 'Hari ini';
    let dueDay = 'Hari ini';
    let dueWeekDay = '-';
    let createdDateIso = new Date().toISOString().slice(0, 10);
    if (so?.createdAt) {
        const parsed = new Date(so.createdAt);
        if (!Number.isNaN(parsed.getTime())) {
            createdDateIso = parsed.toISOString().slice(0, 10);
            formattedDate = parsed.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            });
            dueDay = parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
            dueWeekDay = parsed.toLocaleDateString('id-ID', { weekday: 'short' });
        }
    }

    return {
        id: so?.invoiceCode || String(so?.id || ''),
        storeOrderId: typeof so?.id === 'number' ? so.id : null,
        productName:
            items.length > 1
                ? `${firstItem?.name || 'Pesanan Toko'} (+${items.length - 1} lainnya)`
                : firstItem?.name || so?.invoiceCode || 'Pesanan Toko',
        qty: totalQty || 1,
        buyerName,
        initials: initials || 'PA',
        petType: firstItem?.petType || 'Hewan Peliharaan',
        total: Number(so?.subtotal || 0) + Number(so?.shippingCost || 0),
        date: formattedDate,
        dueDay,
        dueWeekDay,
        createdDateIso,
        status: BACKEND_STATUS_TO_UI[so?.status] || 'Baru',
        tracking: so?.trackingNumber || '',
        courierName: so?.courierName || 'JNE Reguler',
    };
}

export default function SellerDashboardPage({
    allProducts,
    pendingMedicines = [],
    catalogFilters = null,
    notifications = null,
    initialDashboard = null,
    currentUser,
    onAddSellerProduct,
    onSubmitMedicineForReview,
    onRefreshCatalog,
    onNavigatePath,
    onLogout,
}) {
    const isMedicineSeller = currentUser?.role === 'medicine_seller';
    const [apiVerificationStatus, setApiVerificationStatus] = useState(null);
    const pharmacyVerificationStatus = isMedicineSeller
        ? apiVerificationStatus || currentUser?.verificationStatus || 'verified'
        : 'verified';
    const isPharmacyVerified = pharmacyVerificationStatus === 'verified';

    const [activeSection, setActiveSection] = useState('overview'); // 'overview' | 'products' | 'orders' | 'timeline' | 'customers' | 'reports' | 'settings'
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [dateRangePreset, setDateRangePreset] = useState('Des 1 - Des 31, 2026');
    const [activityPeriod, setActivityPeriod] = useState('30d'); // '30d' | '7d'
    const [orders, setOrders] = useState([]);
    const [orderStatusFilter, setOrderStatusFilter] = useState('Semua');
    const [orderActionNotice, setOrderActionNotice] = useState('');
    const [dashboardError, setDashboardError] = useState('');
    const [apiStoreProducts, setApiStoreProducts] = useState(null);
    const [resolvedFilters, setResolvedFilters] = useState(catalogFilters);
    const [timelines, setTimelines] = useState([]);
    const [timelineOffset, setTimelineOffset] = useState(0);
    const [notifOpen, setNotifOpen] = useState(false);
    const [storeNotifications, setStoreNotifications] = useState(() => (Array.isArray(notifications) ? notifications : []));
    const [storeMetrics, setStoreMetrics] = useState({
        paidRevenue: 0,
        escrowHeldAmount: 0,
        pendingPayoutAmount: 0,
        disbursedPayoutAmount: 0,
    });
    const [storePayouts, setStorePayouts] = useState([]);

    const searchInputRef = useRef(null);

    const [storeProfile, setStoreProfile] = useState({
        name:
            currentUser?.storeName ||
            (isMedicineSeller ? 'Apotek Satwa Sehat' : currentUser?.name || 'Toko Sahabat Anabul'),
        email: currentUser?.email || (isMedicineSeller ? 'apotek@animora.id' : 'toko@animora.id'),
        city: 'Bandung',
        hours: 'Senin - Sabtu, 08.00 - 17.00 WIB',
        licenseNumber: currentUser?.licenseNumber || 'SIPA-VET-3171-2025',
        vetSupervisor: currentUser?.vetSupervisor || 'drh. Nadia Larasati (STRV-3174)',
        description: isMedicineSeller
            ? 'Apotek hewan terverifikasi yang menyalurkan obat hewan berlabel dokter serta perlengkapan pendukung.'
            : 'Menyediakan pakan kucing, anjing, kandang lipat, pasir, dan perlengkapan harian non-obat terkurasi.',
    });
    const [activeSettingKey, setActiveSettingKey] = useState('profile');
    const [settingsNotice, setSettingsNotice] = useState('');
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
    const [storePrefs, setStorePrefs] = useState({
        twoFactor: true,
        notifNewOrder: true,
        notifLowStock: true,
        notifReviews: true,
        notifWeeklyReport: false,
        language: 'Indonesia',
        themeMode: 'Terang',
        sameDayCutoff: '15:00 WIB',
        couriers: ['JNE Reguler', 'SiCepat', 'Anteraja'],
        bankName: 'BCA',
        bankAccount: '',
        bankHolder: currentUser?.name || '',
        payoutCycle: 'Otomatis Saat Pesanan Selesai',
    });
    const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
    const [helpTicketText, setHelpTicketText] = useState('');

    // Add Product modal state (includes Doctor Label fields for verified medicine_seller)
    const [addProductOpen, setAddProductOpen] = useState(false);
    const [newProdName, setNewProdName] = useState('');
    const [newProdCategory, setNewProdCategory] = useState(isMedicineSeller ? 'Obat Dokter' : 'Makanan');
    const [newProdPet, setNewProdPet] = useState('Kucing');
    const [newProdPrice, setNewProdPrice] = useState('');
    const [newProdStock, setNewProdStock] = useState('12');
    const [newProdDesc, setNewProdDesc] = useState('');
    const [newProdImageFile, setNewProdImageFile] = useState(null);
    const [doctorLabelNumber, setDoctorLabelNumber] = useState('');
    const [verifiedDoctorName, setVerifiedDoctorName] = useState(
        currentUser?.vetSupervisor || 'drh. Nadia Larasati'
    );
    const [labelImageName, setLabelImageName] = useState('');
    const [labelImageFile, setLabelImageFile] = useState(null);
    const [activeIngredients, setActiveIngredients] = useState('');
    const [dosageInstruction, setDosageInstruction] = useState('');
    const [medicineWarnings, setMedicineWarnings] = useState('');
    const [addProdError, setAddProdError] = useState('');
    const [isSavingProduct, setIsSavingProduct] = useState(false);
    const [editProductTarget, setEditProductTarget] = useState(null);
    const [editProdForm, setEditProdForm] = useState({
        name: '',
        category: 'Makanan',
        petType: 'Kucing',
        price: '',
        stock: '0',
        description: '',
        isActive: true,
        imageFile: null,
    });
    const [editProdError, setEditProdError] = useState('');
    const [isUpdatingProduct, setIsUpdatingProduct] = useState(false);
    const [productNotice, setProductNotice] = useState('');

    useEffect(() => {
        if (catalogFilters?.categories?.length > 0) {
            setResolvedFilters(catalogFilters);
        }
    }, [catalogFilters]);

    useEffect(() => {
        if (Array.isArray(notifications)) {
            setStoreNotifications(notifications);
        }
    }, [notifications]);

    const applyDashboardPayload = (dashData) => {
        if (!dashData) return;
        const { store, products, orders: apiOrders, metrics, payouts } = dashData;
        if (store) {
            setStoreProfile((prev) => ({
                ...prev,
                name: store.name || prev.name,
                city: store.city || prev.city,
                licenseNumber: store.licenseNumber || prev.licenseNumber,
                vetSupervisor: store.vetSupervisor || prev.vetSupervisor,
            }));
            setStorePrefs((prev) => ({
                ...prev,
                bankName: store.bankName || prev.bankName,
                bankAccount: store.bankAccount || '',
                bankHolder: store.bankHolder || store.name || prev.bankHolder,
            }));
            if (store.verificationStatus) {
                setApiVerificationStatus(store.verificationStatus);
            }
            if (store.vetSupervisor) {
                setVerifiedDoctorName(store.vetSupervisor);
            }
        }
        if (metrics) {
            setStoreMetrics({
                paidRevenue: Number(metrics.paidRevenue || 0),
                escrowHeldAmount: Number(metrics.escrowHeldAmount || 0),
                pendingPayoutAmount: Number(metrics.pendingPayoutAmount || 0),
                disbursedPayoutAmount: Number(metrics.disbursedPayoutAmount || 0),
            });
        }
        if (Array.isArray(payouts)) {
            setStorePayouts(payouts);
        }
        if (Array.isArray(products)) {
            setApiStoreProducts(
                products.map((p) => ({
                    ...p,
                    approvalStatus: p.approvalStatus || p.doctorLabel?.approvalStatus,
                }))
            );
        }
        if (Array.isArray(apiOrders)) {
            const mappedOrders = apiOrders.map(mapStoreOrderToUi);
            setOrders(mappedOrders);
            setTimelines(
                mappedOrders.slice(0, 4).map((o, idx) => ({
                    id: `tl-${o.id}`,
                    category: o.productName,
                    meta: `${o.qty} unit`,
                    progress: o.status === 'Selesai' ? 100 : o.status === 'Dikirim' ? 75 : o.status === 'Dikemas' ? 40 : 15,
                    taskLabel: `${o.id} (${o.status})`,
                    dateRange: o.date,
                    startPct: Math.min(60, idx * 14 + 4),
                    widthPct: 36,
                    avatars: [o.initials],
                }))
            );
        }
    };

    const loadSellerWorkspace = async (isCancelled = () => false, { includeNotifications = false } = {}) => {
        if (!hasAuthToken()) return;
        setDashboardError('');
        const shouldFetchNotifs = includeNotifications || !Array.isArray(notifications);
        const [dashRes, filterRes, notifRes] = await Promise.all([
            fetchSellerDashboardApi(),
            catalogFilters?.categories?.length ? Promise.resolve({ data: catalogFilters }) : fetchCatalogFilters(),
            shouldFetchNotifs ? fetchNotificationsApi() : Promise.resolve(null),
        ]);
        if (isCancelled()) return;
        if (filterRes?.data) {
            setResolvedFilters(filterRes.data);
        }
        if (notifRes?.source === 'api' && Array.isArray(notifRes.data)) {
            setStoreNotifications(notifRes.data);
        }
        if (!dashRes.ok) {
            setDashboardError('Gagal memuat data toko dari server. Klik Muat Ulang untuk menyegarkan.');
            return;
        }
        if (dashRes.data) {
            applyDashboardPayload(dashRes.data);
        }
    };

    useEffect(() => {
        if (initialDashboard?.store) {
            applyDashboardPayload(initialDashboard);
            return undefined;
        }
        let active = true;
        loadSellerWorkspace(() => !active, { includeNotifications: false });

        return () => {
            active = false;
        };
    }, [currentUser?.id, initialDashboard]);

    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
            if (e.key === 'Escape') {
                setAddProductOpen(false);
                setNotifOpen(false);
                setMobileMenuOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Role-based catalog filtering: Penjual umum dilarang keras melihat/mengelola obat; Penjual Obat mengelola obat + pendamping
    const sellerProducts = useMemo(() => {
        if (apiStoreProducts !== null) {
            return apiStoreProducts;
        }
        if (isMedicineSeller) {
            const approvedMeds = allProducts.filter((p) => p.isMedicine);
            const queued = pendingMedicines.map((m) => ({
                id: m.id,
                name: m.productName,
                category: 'Obat Dokter',
                petType: m.petType,
                price: m.price,
                stock: m.stock,
                visual: 'medicine-dropper',
                isMedicine: true,
                approvalStatus: m.status,
                doctorLabel: { labelNumber: m.doctorLabelNumber },
            }));
            return [...queued, ...approvedMeds];
        }
        return allProducts.filter((p) => !p.isMedicine);
    }, [apiStoreProducts, allProducts, isMedicineSeller, pendingMedicines]);

    const filteredProducts = useMemo(() => {
        if (!searchQuery.trim()) return sellerProducts;
        const q = searchQuery.toLowerCase();
        return sellerProducts.filter(
            (p) =>
                (p.name || '').toLowerCase().includes(q) ||
                (p.category || '').toLowerCase().includes(q) ||
                (p.petType || '').toLowerCase().includes(q)
        );
    }, [sellerProducts, searchQuery]);

    const filteredOrders = useMemo(() => {
        return orders.filter((o) => {
            if (orderStatusFilter !== 'Semua' && o.status !== orderStatusFilter) return false;
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase();
            return (
                String(o.id || '').toLowerCase().includes(q) ||
                (o.buyerName || '').toLowerCase().includes(q) ||
                (o.productName || '').toLowerCase().includes(q)
            );
        });
    }, [orders, orderStatusFilter, searchQuery]);

    // Live derived KPI numbers calibrated around real orders & products
    const newOrdersCount = orders.filter((o) => o.status === 'Baru').length;
    const packedOrdersCount = orders.filter((o) => o.status === 'Dikemas').length;
    const actionableOrdersCount = newOrdersCount + packedOrdersCount;
    const unreadNotifCount = storeNotifications.filter((n) => !n.readAt).length;
    const bellAlertCount = unreadNotifCount > 0 ? unreadNotifCount : actionableOrdersCount;
    const shippingOrdersCount = orders.filter((o) => o.status === 'Dikirim').length;
    const completedOrdersCount = orders.filter((o) => o.status === 'Selesai').length;
    const lowStockCount = sellerProducts.filter((p) => (p.stock || 0) <= 10).length;

    const totalOrdersCount = orders.length;
    const totalDoneDisplay = completedOrdersCount;
    const totalProcessDisplay = newOrdersCount + packedOrdersCount + shippingOrdersCount;
    const totalLowStockDisplay = lowStockCount;

    const activityChartData = useMemo(
        () => buildActivitySeries(orders, activityPeriod === '7d' ? 7 : 14),
        [orders, activityPeriod]
    );

    const statusSegments = useMemo(() => {
        const baru = newOrdersCount;
        const dikemas = packedOrdersCount;
        const dikirim = shippingOrdersCount;
        const selesai = completedOrdersCount;
        const sum = baru + dikemas + dikirim + selesai;
        const safePct = (val) => (sum > 0 ? Math.round((val / sum) * 100) : 0);
        return {
            total: sum,
            items: [
                { label: 'Pesanan Baru', count: baru, pct: safePct(baru), color: '#18181B' },
                { label: 'Dikemas', count: dikemas, pct: safePct(dikemas), color: '#52525B' },
                { label: 'Dikirim', count: dikirim, pct: safePct(dikirim), color: '#A1A1AA' },
                { label: 'Selesai', count: selesai, pct: safePct(selesai), color: '#D4D4D8' },
            ],
        };
    }, [newOrdersCount, packedOrdersCount, shippingOrdersCount, completedOrdersCount]);

    const recentActivities = useMemo(() => {
        if (storeNotifications.length > 0) {
            return storeNotifications.slice(0, 3).map((n) => ({
                id: n.id,
                initials: 'AN',
                actor: n.data?.title || n.title || 'Notifikasi',
                action: '',
                context: n.data?.message || n.message || '',
                timeAgo: 'Terbaru',
            }));
        }
        return orders.slice(0, 3).map((ord) => ({
            id: `act-${ord.id}`,
            initials: ord.initials,
            actor: ord.buyerName,
            action: `memesan ${ord.productName}`,
            context: `${ord.id} (${ord.status})`,
            timeAgo: ord.date,
        }));
    }, [storeNotifications, orders]);

    const upcomingDeliveries = useMemo(() => {
        return orders.filter((o) => o.status !== 'Selesai').slice(0, 4);
    }, [orders]);

    const customersSummary = useMemo(() => {
        const map = new Map();
        orders.forEach((o) => {
            const prev = map.get(o.buyerName) || {
                name: o.buyerName,
                initials: o.initials,
                petType: o.petType,
                orderCount: 0,
                totalSpent: 0,
                lastOrder: o.date,
            };
            prev.orderCount += 1;
            prev.totalSpent += o.total;
            map.set(o.buyerName, prev);
        });
        return Array.from(map.values());
    }, [orders]);

    const handleAdvanceOrder = async (orderId) => {
        const target = orders.find((o) => o.id === orderId);
        if (!target) return;

        setOrderActionNotice('');

        if (hasAuthToken() && typeof target.storeOrderId === 'number') {
            if (target.status === 'Baru') {
                const res = await processSellerOrderApi(target.storeOrderId);
                if (!res.ok) {
                    setOrderActionNotice(res.message || 'Gagal memproses pesanan ini.');
                    return;
                }
                const mapped = res.data ? mapStoreOrderToUi(res.data) : { ...target, status: 'Dikemas' };
                setOrders((prev) => prev.map((o) => (o.id === orderId ? mapped : o)));
                setOrderActionNotice(`Pesanan ${orderId} dipindahkan ke status Dikemas.`);
                return;
            }
            if (target.status === 'Dikemas') {
                const resi = `ANM-${Math.floor(100000 + Math.random() * 900000)}`;
                const res = await shipSellerOrderApi(target.storeOrderId, {
                    courierName: target.courierName || 'JNE Reguler',
                    trackingNumber: resi,
                });
                if (!res.ok) {
                    setOrderActionNotice(res.message || 'Gagal menyimpan resi pengiriman.');
                    return;
                }
                const mapped = res.data
                    ? mapStoreOrderToUi(res.data)
                    : { ...target, status: 'Dikirim', tracking: resi };
                setOrders((prev) => prev.map((o) => (o.id === orderId ? mapped : o)));
                setOrderActionNotice(`Resi ${resi} tersimpan dan status menjadi Dikirim.`);
                return;
            }
            if (target.status === 'Dikirim') {
                setOrderActionNotice('Menunggu konfirmasi pesanan diterima oleh pembeli di halaman Pesanan Saya.');
                return;
            }
        }

        setOrders((prev) =>
            prev.map((o) => {
                if (o.id !== orderId) return o;
                if (o.status === 'Baru') return { ...o, status: 'Dikemas' };
                if (o.status === 'Dikemas') {
                    return {
                        ...o,
                        status: 'Dikirim',
                        tracking: `ANM-${Math.floor(100000 + Math.random() * 900000)}`,
                    };
                }
                if (o.status === 'Dikirim') return { ...o, status: 'Selesai' };
                return o;
            })
        );
    };

    const handleCreateProduct = async (e) => {
        e.preventDefault();
        const isCreatingMedicine = newProdCategory === 'Obat Dokter';

        if (isCreatingMedicine && !isMedicineSeller) {
            setAddProdError('Diblokir sistem: Penjual umum tidak diperbolehkan menjual kategori Obat Dokter.');
            return;
        }
        if (isCreatingMedicine && !isPharmacyVerified) {
            setAddProdError('Akun Penjual Obat Anda belum berstatus Verified oleh Admin.');
            return;
        }
        if (!newProdName.trim() || !newProdPrice || Number(newProdPrice) <= 0) {
            setAddProdError('Mohon isi nama produk dan harga jual yang valid.');
            return;
        }
        if (
            isCreatingMedicine &&
            (!doctorLabelNumber.trim() ||
                !activeIngredients.trim() ||
                !dosageInstruction.trim() ||
                !medicineWarnings.trim() ||
                !labelImageName)
        ) {
            setAddProdError(
                'Produk Obat Dokter wajib melengkapi Nomor Label Dokter, foto kemasan label, kandungan aktif, dosis, dan peringatan.'
            );
            return;
        }

        const visualByCategory = isCreatingMedicine
            ? 'medicine-dropper'
            : newProdCategory === 'Makanan'
              ? newProdPet === 'Anjing'
                  ? 'food-dog'
                  : 'food-cat'
              : newProdCategory === 'Aksesoris'
                ? 'collar-sage'
                : 'bed-linen';

        const resolvedDesc =
            newProdDesc.trim() ||
            (isCreatingMedicine
                ? `${newProdName.trim()} berlabel dokter hewan untuk ${newProdPet.toLowerCase()}.`
                : `${newProdName.trim()} untuk kebutuhan harian ${newProdPet.toLowerCase()} dari ${storeProfile.name}.`);

        if (hasAuthToken()) {
            const categoryList = resolvedFilters?.categories || [];
            const petList = resolvedFilters?.petTypes || [];
            const matchedCat =
                categoryList.find((c) => c.name.toLowerCase() === newProdCategory.toLowerCase()) ||
                categoryList.find((c) => Boolean(c.is_medicine_category) === isCreatingMedicine) ||
                categoryList[0];
            const matchedPet =
                petList.find((pt) => pt.name.toLowerCase() === newProdPet.toLowerCase()) ||
                petList[0];

            if (matchedCat?.id && matchedPet?.id) {
                setIsSavingProduct(true);
                setAddProdError('');
                const apiPayload = {
                    name: newProdName.trim(),
                    category_id: matchedCat.id,
                    pet_type_id: matchedPet.id,
                    short_description: resolvedDesc.slice(0, 180),
                    description: resolvedDesc,
                    price: Math.max(100, Math.round(Number(newProdPrice))),
                    stock: Math.max(0, Math.round(Number(newProdStock) || 10)),
                    visual_key: visualByCategory,
                    is_medicine: isCreatingMedicine,
                    is_new: true,
                };

                if (isCreatingMedicine) {
                    apiPayload.doctor_label_number = doctorLabelNumber.trim().toUpperCase();
                    apiPayload.verified_doctor_name =
                        verifiedDoctorName.trim() || 'drh. Penanggung Jawab';
                    apiPayload.active_ingredients = activeIngredients.trim();
                    apiPayload.dosage_instruction = dosageInstruction.trim();
                    apiPayload.warnings = medicineWarnings.trim();
                    if (labelImageFile instanceof File) {
                        apiPayload.doctor_label_image = labelImageFile;
                    }
                }
                if (newProdImageFile instanceof File) {
                    apiPayload.image = newProdImageFile;
                }

                const res = await createSellerProductApi(apiPayload);
                setIsSavingProduct(false);

                if (!res.ok) {
                    setAddProdError(
                        res.message || 'Gagal menyimpan produk ke server. Periksa kelengkapan data.'
                    );
                    return;
                }

                if (res.data) {
                    const createdProduct = {
                        ...res.data,
                        approvalStatus:
                            res.data.approvalStatus ||
                            res.data.doctorLabel?.approvalStatus ||
                            (isCreatingMedicine ? 'pending' : 'approved'),
                    };
                    setApiStoreProducts((prev) =>
                        Array.isArray(prev) ? [createdProduct, ...prev] : [createdProduct]
                    );
                    if (!isCreatingMedicine && onAddSellerProduct) {
                        onAddSellerProduct(createdProduct);
                    }
                    if (!isCreatingMedicine && onRefreshCatalog) {
                        onRefreshCatalog();
                    }
                }

                setNewProdName('');
                setNewProdPrice('');
                setNewProdDesc('');
                setNewProdImageFile(null);
                setDoctorLabelNumber('');
                setLabelImageName('');
                setLabelImageFile(null);
                setActiveIngredients('');
                setDosageInstruction('');
                setMedicineWarnings('');
                setAddProdError('');
                setAddProductOpen(false);
                setActiveSection('products');
                return;
            }
        }

        if (isCreatingMedicine && onSubmitMedicineForReview) {
            onSubmitMedicineForReview({
                id: `ver-med-${Date.now()}`,
                productName: newProdName.trim(),
                storeName: storeProfile.name,
                petType: newProdPet,
                price: Number(newProdPrice),
                stock: Number(newProdStock) || 10,
                description: resolvedDesc,
                doctorLabelNumber: doctorLabelNumber.trim().toUpperCase(),
                verifiedDoctorName: verifiedDoctorName.trim() || 'drh. Penanggung Jawab',
                labelImageName,
                activeIngredients: activeIngredients.trim(),
                dosage: dosageInstruction.trim(),
                warning: medicineWarnings.trim(),
                submittedAt: 'Baru saja',
                status: 'pending',
                note: '',
            });
            setNewProdName('');
            setNewProdPrice('');
            setNewProdDesc('');
            setDoctorLabelNumber('');
            setLabelImageName('');
            setLabelImageFile(null);
            setActiveIngredients('');
            setDosageInstruction('');
            setMedicineWarnings('');
            setAddProdError('');
            setAddProductOpen(false);
            setActiveSection('products');
            return;
        }

        const created = {
            id: `prod-seller-${Date.now()}`,
            slug: `produk-${Date.now()}`,
            name: newProdName.trim(),
            description: resolvedDesc,
            price: Number(newProdPrice),
            category: newProdCategory,
            petType: newProdPet,
            sellerName: storeProfile.name,
            sellerType: isMedicineSeller ? 'Penjual Obat Terverifikasi' : 'Penjual Perlengkapan',
            visual: visualByCategory,
            isNew: true,
            isMedicine: false,
            stock: Number(newProdStock) || 10,
            specs: {
                penjual: storeProfile.name,
                kategori: newProdCategory,
            },
        };

        onAddSellerProduct(created);
        setNewProdName('');
        setNewProdPrice('');
        setNewProdDesc('');
        setNewProdImageFile(null);
        setAddProdError('');
        setAddProductOpen(false);
        setActiveSection('products');
    };

    const openEditProductModal = (prod) => {
        setEditProdError('');
        setEditProductTarget(prod);
        setEditProdForm({
            name: prod.name || '',
            category: prod.category || (isMedicineSeller ? 'Obat Dokter' : 'Makanan'),
            petType: prod.petType || 'Kucing',
            price: String(prod.price ?? ''),
            stock: String(prod.stock ?? 0),
            description: prod.description || '',
            isActive: prod.isActive !== false && !prod.isSuspended,
            imageFile: null,
        });
    };

    const handleUpdateProduct = async (e) => {
        e.preventDefault();
        if (!editProductTarget || typeof editProductTarget.id !== 'number') return;
        if (!editProdForm.name.trim() || !editProdForm.price || Number(editProdForm.price) < 100) {
            setEditProdError('Nama produk dan harga minimal Rp 100 wajib diisi.');
            return;
        }

        const categoryList = resolvedFilters?.categories || [];
        const petList = resolvedFilters?.petTypes || [];
        const matchedCat = categoryList.find((c) => c.name.toLowerCase() === editProdForm.category.toLowerCase());
        const matchedPet = petList.find((pt) => pt.name.toLowerCase() === editProdForm.petType.toLowerCase());

        const payload = {
            name: editProdForm.name.trim(),
            price: Math.max(100, Math.round(Number(editProdForm.price))),
            stock: Math.max(0, Math.round(Number(editProdForm.stock) || 0)),
            description: editProdForm.description.trim() || editProdForm.name.trim(),
            short_description: (editProdForm.description.trim() || editProdForm.name.trim()).slice(0, 180),
            is_active: Boolean(editProdForm.isActive),
        };
        if (matchedCat?.id) payload.category_id = matchedCat.id;
        if (matchedPet?.id) payload.pet_type_id = matchedPet.id;
        if (editProdForm.imageFile instanceof File) payload.image = editProdForm.imageFile;

        setIsUpdatingProduct(true);
        setEditProdError('');
        const res = await updateSellerProductApi(editProductTarget.id, payload);
        setIsUpdatingProduct(false);

        if (!res.ok || !res.data) {
            setEditProdError(res.message || 'Gagal memperbarui produk.');
            return;
        }

        const updatedProduct = {
            ...res.data,
            approvalStatus: res.data.approvalStatus || res.data.doctorLabel?.approvalStatus,
        };
        setApiStoreProducts((prev) =>
            Array.isArray(prev)
                ? prev.map((item) => (item.id === updatedProduct.id ? updatedProduct : item))
                : prev
        );
        setEditProductTarget(null);
        setProductNotice(`Produk "${updatedProduct.name}" berhasil diperbarui.`);
        onRefreshCatalog?.();
    };

    const handleDeleteProduct = async (prod) => {
        if (!prod || typeof prod.id !== 'number') return;
        const res = await deleteSellerProductApi(prod.id);
        if (!res.ok) {
            setProductNotice(res.message || 'Gagal menghapus produk.');
            return;
        }
        setApiStoreProducts((prev) =>
            Array.isArray(prev) ? prev.filter((item) => item.id !== prod.id) : prev
        );
        setProductNotice(`Produk "${prod.name}" berhasil dihapus dari toko.`);
        onRefreshCatalog?.();
    };

    const handleBoostTimeline = (id) => {
        setTimelines((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, progress: Math.min(100, item.progress + 10) } : item
            )
        );
    };

    const navItems = [
        { id: 'overview', label: 'Ringkasan', icon: HomeIcon },
        { id: 'products', label: 'Produk Toko', icon: ListChecksIcon },
        { id: 'orders', label: 'Pesanan', icon: BagIcon },
        { id: 'timeline', label: 'Jadwal Kirim', icon: CalendarIcon },
        { id: 'customers', label: 'Pelanggan', icon: UsersIcon },
        { id: 'reports', label: 'Dana & Laporan', icon: ChartBarIcon },
        { id: 'settings', label: 'Pengaturan', icon: SettingsIcon },
    ];

    const currentNavLabel = navItems.find((n) => n.id === activeSection)?.label || 'Ringkasan';
    const storeInitials = storeProfile.name
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

    return (
        <div className="flex min-h-[100dvh] w-full bg-[#FAFAFA] text-[#111111]">
            {/* Mobile Sidebar Overlay */}
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/35 lg:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* Left Fixed Workspace Sidebar (stays fixed when scrolling main content) */}
            <aside
                aria-label="Navigasi Dashboard Penjual"
                className={`fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col justify-between overflow-y-auto border-r border-[#EAEAEA] bg-[#F5F5F5] px-4 py-5 transition-transform duration-200 lg:translate-x-0 ${
                    mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div>
                    {/* Top Animora Logo + Seller label */}
                    <div className="flex items-center justify-between px-2 pb-6">
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/')}
                            aria-label="Kembali ke beranda Animora"
                            className="inline-flex items-center gap-2"
                        >
                            <img
                                src="/images/animora-logo.png"
                                alt="animora"
                                className="h-7 w-auto object-contain mix-blend-multiply"
                            />
                            <span className="rounded-md bg-[#EAECEF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#595959]">
                                {isMedicineSeller ? 'Apotek' : 'Toko'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            aria-label="Tutup menu sidebar"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#595959] hover:bg-[#EAECEF] lg:hidden"
                        >
                            <CloseIcon className="h-4 w-4" />
                        </button>
                    </div>

                    {/* Menu Navigation */}
                    <nav className="space-y-1">
                        {navItems.map((item) => {
                            const IconComp = item.icon;
                            const isActive = activeSection === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                        setActiveSection(item.id);
                                        setMobileMenuOpen(false);
                                    }}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3.5 text-[13px] transition-colors ${
                                        isActive
                                            ? 'border border-[#E5E5E5] bg-white font-semibold text-[#111111] shadow-2xs'
                                            : 'font-medium text-[#595959] hover:bg-[#EAECEF]/70 hover:text-[#111111]'
                                    }`}
                                >
                                    <span className="flex items-center gap-3">
                                        <IconComp className="h-4 w-4" />
                                        <span>{item.label}</span>
                                    </span>
                                    {item.id === 'orders' && actionableOrdersCount > 0 && (
                                        <span className="rounded-full bg-[#111111] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                            {actionableOrdersCount}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* Bottom Seller Profile & Landing Page Return */}
                <div className="space-y-2.5 border-t border-[#E5E5E5] pt-4">
                    <button
                        type="button"
                        onClick={() => onNavigatePath('/')}
                        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl border border-[#E5E5E5] bg-white px-3 text-[12px] font-semibold text-[#111111] transition-colors hover:border-[#111111]"
                    >
                        <ArrowLeftIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Kembali ke Landing Page</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveSection('settings');
                            setActiveSettingKey('profile');
                            setMobileMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-[#EAECEF]/70"
                    >
                        <div className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[12px] font-semibold text-white">
                                {storeInitials}
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-[#111111]">
                                    {storeProfile.name}
                                </p>
                                <p className="truncate text-[11px] text-[#595959]">
                                    Profil &amp; Pengaturan
                                </p>
                            </div>
                        </div>
                        <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 -rotate-90 text-[#737373]" />
                    </button>
                </div>
            </aside>

            {/* Right Main Workspace (offset by fixed sidebar width on lg+) */}
            <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
                {/* Top Breadcrumb + Search Header (matching reference top bar) */}
                <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] bg-white px-5 py-3 lg:px-8">
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Buka navigasi toko"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] text-[#111111] lg:hidden"
                        >
                            <MenuIcon className="h-4 w-4" />
                        </button>

                        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px] text-[#737373]">
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/')}
                                className="hover:text-[#111111]"
                            >
                                Animora
                            </button>
                            <span>/</span>
                            <button
                                type="button"
                                onClick={() => setActiveSection('overview')}
                                className="hover:text-[#111111]"
                            >
                                {isMedicineSeller ? 'Apotek Obat' : 'Toko Penjual'}
                            </button>
                            <span>/</span>
                            <span className="font-semibold text-[#111111]">{currentNavLabel}</span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Landing Page</span>
                            <span className="sm:hidden">Beranda</span>
                        </button>

                        <div className="relative hidden sm:block sm:w-56 lg:w-64">
                            <label htmlFor="seller-top-search" className="sr-only">
                                Cari produk atau pesanan
                            </label>
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                            <input
                                ref={searchInputRef}
                                id="seller-top-search"
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari produk, pesanan..."
                                className="min-h-[38px] w-full rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] pr-12 pl-9 text-[12.5px] text-[#111111] placeholder:text-[#737373]"
                            />
                            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#737373] border border-[#E5E5E5]">
                                Ctrl K
                            </span>
                        </div>

                        {/* Notification Bell with Popover */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    const nextOpen = !notifOpen;
                                    setNotifOpen(nextOpen);
                                    if (nextOpen) {
                                        loadSellerWorkspace(() => false, { includeNotifications: true });
                                    }
                                }}
                                aria-label="Notifikasi pesanan dan pencairan dana"
                                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#111111]"
                            >
                                <BellIcon className="h-4 w-4" />
                                {bellAlertCount > 0 && (
                                    <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[9px] font-bold text-white">
                                        {bellAlertCount}
                                    </span>
                                )}
                            </button>

                            {notifOpen && (
                                <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-[#E5E5E5] bg-white p-3.5 shadow-lg">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-[12px] font-semibold text-[#111111]">
                                            Notifikasi Toko ({bellAlertCount} aktif)
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setNotifOpen(false);
                                                setActiveSection('orders');
                                            }}
                                            className="text-[11px] font-semibold text-[#595959] hover:text-[#111111]"
                                        >
                                            Kelola Pesanan
                                        </button>
                                    </div>
                                    <div className="mt-2.5 max-h-80 space-y-2 overflow-y-auto">
                                        {storeNotifications.length > 0 ? (
                                            storeNotifications.slice(0, 6).map((notif) => {
                                                const notifTitle = notif.data?.title || notif.title || 'Notifikasi Toko';
                                                const notifMessage = notif.data?.message || notif.message || '';
                                                const notifCategory = notif.data?.category || notif.category || 'order';
                                                return (
                                                    <button
                                                        key={notif.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setNotifOpen(false);
                                                            if (!notif.readAt && hasAuthToken()) {
                                                                markNotificationReadApi(notif.id);
                                                                setStoreNotifications((prev) =>
                                                                    prev.map((item) =>
                                                                        item.id === notif.id
                                                                            ? { ...item, readAt: new Date().toISOString() }
                                                                            : item
                                                                    )
                                                                );
                                                            }
                                                            if (notifCategory === 'payout') {
                                                                setActiveSection('reports');
                                                            } else {
                                                                setActiveSection('orders');
                                                                setOrderStatusFilter('Semua');
                                                            }
                                                        }}
                                                        className={`block w-full rounded-xl p-2.5 text-left transition-colors ${
                                                            notif.readAt
                                                                ? 'bg-[#FAFAFA] hover:bg-[#F3F3F3]'
                                                                : 'border border-[#E5E5E5] bg-[#F5F5F7] hover:bg-[#EAECEF]'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-[12px] font-semibold text-[#111111]">
                                                                {notifTitle}
                                                            </p>
                                                            {!notif.readAt && (
                                                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[#595959]">
                                                            {notifMessage}
                                                        </p>
                                                    </button>
                                                );
                                            })
                                        ) : orders.length > 0 ? (
                                            orders.slice(0, 4).map((ord) => (
                                                <button
                                                    key={ord.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setNotifOpen(false);
                                                        setActiveSection('orders');
                                                    }}
                                                    className="block w-full rounded-xl bg-[#FAFAFA] p-2.5 text-left hover:bg-[#F3F3F3]"
                                                >
                                                    <p className="text-[12px] font-semibold text-[#111111]">
                                                        {ord.id} · {ord.buyerName}
                                                    </p>
                                                    <p className="mt-0.5 truncate text-[11px] text-[#595959]">
                                                        {ord.productName} ({ord.status})
                                                    </p>
                                                </button>
                                            ))
                                        ) : (
                                            <p className="py-3 text-center text-[11.5px] text-[#737373]">
                                                Belum ada notifikasi atau pesanan baru.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setActiveSection('settings')}
                            title="Pengaturan profil toko"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-[12px] font-semibold text-white"
                        >
                            {storeInitials}
                        </button>
                    </div>
                </header>

                {/* Main Content Area */}
                <main className="mx-auto w-full max-w-[1260px] flex-1 space-y-5 px-5 py-6 lg:px-8">
                    {dashboardError && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[12.5px] text-[#991B1B]">
                            <span>{dashboardError}</span>
                            <button
                                type="button"
                                onClick={() => loadSellerWorkspace(() => false, { includeNotifications: true })}
                                className="rounded-lg bg-[#991B1B] px-3 py-1.5 text-[11.5px] font-semibold text-white"
                            >
                                Muat Ulang
                            </button>
                        </div>
                    )}
                    {activeSection === 'overview' && (
                        <>
                            {/* Top Greeting & Date / Create Product CTA */}
                            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                                <div>
                                    <p className="text-[12.5px] font-medium text-[#595959]">
                                        Selamat datang, {storeProfile.name}
                                    </p>
                                    <h1 className="mt-0.5 text-[24px] font-bold tracking-tight text-[#111111] sm:text-[28px]">
                                        Ringkasan Performa Toko
                                    </h1>
                                    <p className="mt-1 text-[13.5px] text-[#595959]">
                                        Pantau pesanan pakan dan perlengkapan, status pengiriman, serta stok produk harian Anda.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5">
                                    <div className="relative">
                                        <CalendarIcon className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#595959]" />
                                        <select
                                            aria-label="Pilih rentang tanggal"
                                            value={dateRangePreset}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setDateRangePreset(val);
                                                setActivityPeriod(val.includes('7') ? '7d' : '30d');
                                            }}
                                            className="min-h-[40px] cursor-pointer appearance-none rounded-xl border border-[#E5E5E5] bg-white pr-8 pl-9 text-[12.5px] font-medium text-[#111111]"
                                        >
                                            <option value="Des 1 - Des 31, 2026">Des 1 - Des 31, 2026</option>
                                            <option value="7 Hari Terakhir">7 Hari Terakhir</option>
                                        </select>
                                        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-[#595959]" />
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setAddProductOpen(true)}
                                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#18181B] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2B2B2B]"
                                    >
                                        <PlusIcon className="h-4 w-4" />
                                        <span>Tambah Produk</span>
                                    </button>
                                </div>
                            </section>

                            {/* Row 1: 4 KPI Stat Cards with Vertical Barcode Strips */}
                            <section aria-label="Ringkasan statistik toko" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                <article className="flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[12.5px] font-medium text-[#595959]">Total Pesanan</span>
                                        <ListChecksIcon className="h-4 w-4 text-[#737373]" />
                                    </div>
                                    <div className="mt-4 flex items-end justify-between gap-3">
                                        <div>
                                            <p className="text-[28px] font-bold leading-none text-[#111111] tabular-nums">
                                                {totalOrdersCount}
                                            </p>
                                            <p className="mt-2 text-[11px] font-medium text-[#595959]">
                                                <span className="font-semibold text-[#111111]">Naik 12%</span> vs bulan lalu
                                            </p>
                                        </div>
                                        <KpiBarcodeStrip ratio={0.8} />
                                    </div>
                                </article>

                                <article className="flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[12.5px] font-medium text-[#595959]">Pesanan Selesai</span>
                                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#18181B] text-white">
                                            <CheckIcon className="h-3 w-3" />
                                        </span>
                                    </div>
                                    <div className="mt-4 flex items-end justify-between gap-3">
                                        <div>
                                            <p className="text-[28px] font-bold leading-none text-[#111111] tabular-nums">
                                                {totalDoneDisplay}
                                            </p>
                                            <p className="mt-2 text-[11px] font-medium text-[#595959]">
                                                <span className="font-semibold text-[#111111]">Naik 27%</span> vs bulan lalu
                                            </p>
                                        </div>
                                        <KpiBarcodeStrip ratio={0.73} />
                                    </div>
                                </article>

                                <article className="flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[12.5px] font-medium text-[#595959]">Dalam Pengiriman</span>
                                        <ClockIcon className="h-4 w-4 text-[#737373]" />
                                    </div>
                                    <div className="mt-4 flex items-end justify-between gap-3">
                                        <div>
                                            <p className="text-[28px] font-bold leading-none text-[#111111] tabular-nums">
                                                {totalProcessDisplay}
                                            </p>
                                            <p className="mt-2 text-[11px] font-medium text-[#595959]">
                                                <span className="font-semibold text-[#111111]">Naik 8%</span> vs bulan lalu
                                            </p>
                                        </div>
                                        <KpiBarcodeStrip ratio={0.55} />
                                    </div>
                                </article>

                                <article className="flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[12.5px] font-medium text-[#595959]">Stok Menipis</span>
                                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#18181B] text-white">
                                            <CloseIcon className="h-3 w-3" />
                                        </span>
                                    </div>
                                    <div className="mt-4 flex items-end justify-between gap-3">
                                        <div>
                                            <p className="text-[28px] font-bold leading-none text-[#111111] tabular-nums">
                                                {totalLowStockDisplay}
                                            </p>
                                            <p className="mt-2 text-[11px] font-medium text-[#595959]">
                                                <span className="font-semibold text-[#111111]">Turun 25%</span> vs bulan lalu
                                            </p>
                                        </div>
                                        <KpiBarcodeStrip ratio={0.28} />
                                    </div>
                                </article>
                            </section>

                            {/* Row 2: Sales Activity Chart (8 col) + Orders by Status Donut (4 col) */}
                            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5 xl:col-span-8">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <ChartBarIcon className="h-4 w-4 text-[#111111]" />
                                                <h2 className="text-[15px] font-semibold text-[#111111]">
                                                    Aktivitas Penjualan
                                                </h2>
                                            </div>
                                            <p className="mt-0.5 text-[12px] text-[#595959]">
                                                Perbandingan pesanan masuk dan pesanan selesai dari waktu ke waktu.
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <select
                                                aria-label="Rentang waktu aktivitas penjualan"
                                                value={activityPeriod}
                                                onChange={(e) => setActivityPeriod(e.target.value)}
                                                className="min-h-[34px] cursor-pointer rounded-lg border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111]"
                                            >
                                                <option value="30d">30 Hari Terakhir</option>
                                                <option value="7d">7 Hari Terakhir</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="mt-2 flex items-center justify-end gap-4 text-[11px] text-[#595959]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-[#18181B]" />
                                            Selesai
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-[#D4D4D8]" />
                                            Masuk
                                        </span>
                                    </div>

                                    <SalesActivityChart
                                        data={activityChartData}
                                    />
                                </article>

                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5 xl:col-span-4">
                                    <div className="flex items-center gap-2">
                                        <ChartBarIcon className="h-4 w-4 text-[#111111]" />
                                        <h2 className="text-[15px] font-semibold text-[#111111]">
                                            Pesanan per Status
                                        </h2>
                                    </div>
                                    <p className="mt-0.5 text-[12px] text-[#595959]">
                                        Distribusi status pesanan di seluruh etalase toko.
                                    </p>

                                    <StatusDonutChart
                                        segments={statusSegments.items}
                                        totalCount={statusSegments.total}
                                    />
                                </article>
                            </section>

                            {/* Row 3: Shipping & Stock Timeline (8 col) + Upcoming & Recent Activity (4 col) */}
                            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5 xl:col-span-8">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <ClockIcon className="h-4 w-4 text-[#111111]" />
                                                <h2 className="text-[15px] font-semibold text-[#111111]">
                                                    Jadwal Kirim &amp; Restock
                                                </h2>
                                            </div>
                                            <p className="mt-0.5 text-[12px] text-[#595959]">
                                                Pantau jadwal pengemasan batch dan restok produk harian.
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <span className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#111111]">
                                                {timelineOffset === 0 ? 'Bulan Ini' : 'Bulan Berikutnya'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setTimelineOffset(0)}
                                                aria-label="Periode sebelumnya"
                                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E5E5] text-[12px] text-[#595959] hover:text-[#111111]"
                                            >
                                                &lt;
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTimelineOffset(1)}
                                                aria-label="Periode berikutnya"
                                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E5E5] text-[12px] text-[#595959] hover:text-[#111111]"
                                            >
                                                &gt;
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveSection('timeline')}
                                                className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#111111] hover:border-[#111111]"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>
                                    </div>

                                    {/* Timeline Grid */}
                                    <div className="no-scrollbar mt-4 overflow-x-auto">
                                        <div className="min-w-[600px]">
                                            <div className="grid grid-cols-[195px_repeat(4,1fr)] items-center border-b border-[#F0F0F0] pb-2 text-[11px] text-[#737373]">
                                                <span className="font-medium text-[#111111]">
                                                    {timelineOffset === 0 ? 'Des 2026' : 'Jan 2027'}
                                                </span>
                                                <span className="text-center">Des 1 - 7</span>
                                                <span className="text-center">Des 8 - 14</span>
                                                <span className="text-center font-medium text-[#111111]">Des 15 - 21</span>
                                                <span className="text-center">Des 22 - 31</span>
                                            </div>

                                            <div className="relative divide-y divide-[#F5F5F5]">
                                                {/* Vertical "Hari Ini" Marker */}
                                                <div
                                                    className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed border-[#A3A3A3]"
                                                    style={{ left: 'calc(195px + 54%)' }}
                                                >
                                                    <span className="absolute -top-3 -translate-x-1/2 rounded-full bg-[#18181B] px-2 py-0.5 text-[9.5px] font-semibold text-white">
                                                        Hari Ini
                                                    </span>
                                                </div>

                                                {timelines.length === 0 ? (
                                                    <p className="py-8 text-center text-[12px] text-[#737373]">
                                                        Belum ada jadwal pengemasan aktif.
                                                    </p>
                                                ) : timelines.map((row) => (
                                                    <div
                                                        key={row.id}
                                                        className="grid grid-cols-[195px_1fr] items-center gap-3 py-3"
                                                    >
                                                        <div className="flex items-center gap-2.5 pr-2">
                                                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5] text-[#111111]">
                                                                <BagIcon className="h-3.5 w-3.5" />
                                                            </span>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate text-[12px] font-semibold text-[#111111]">
                                                                    {row.category}
                                                                </p>
                                                                <div className="mt-1 flex items-center gap-2">
                                                                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#E5E5E5]">
                                                                        <div
                                                                            className="h-full rounded-full bg-[#18181B]"
                                                                            style={{ width: `${row.progress}%` }}
                                                                        />
                                                                    </div>
                                                                    <span className="text-[10.5px] text-[#737373]">
                                                                        {row.progress}%
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="relative h-9">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleBoostTimeline(row.id)}
                                                                title="Klik untuk perbarui progres"
                                                                className="absolute top-0.5 flex h-8 items-center justify-between gap-2 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[11px] hover:border-[#111111]"
                                                                style={{
                                                                    left: `${row.startPct}%`,
                                                                    width: `${row.widthPct}%`,
                                                                }}
                                                            >
                                                                <span className="truncate font-medium text-[#111111]">
                                                                    {row.taskLabel}
                                                                </span>
                                                                <span className="hidden shrink-0 items-center gap-1 sm:inline-flex">
                                                                    {row.avatars.map((av) => (
                                                                        <span
                                                                            key={av}
                                                                            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#18181B] text-[9px] font-semibold text-white"
                                                                        >
                                                                            {av}
                                                                        </span>
                                                                    ))}
                                                                </span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </article>

                                <div className="flex flex-col gap-4 xl:col-span-4">
                                    {/* Upcoming Shipments (matching "Upcoming Tasks") */}
                                    <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <CalendarIcon className="h-4 w-4 text-[#111111]" />
                                                <h2 className="text-[14.5px] font-semibold text-[#111111]">
                                                    Pengiriman Terdekat
                                                </h2>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveSection('orders')}
                                                className="rounded-lg border border-[#E5E5E5] px-2.5 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>

                                        <div className="mt-3.5 space-y-3">
                                            {upcomingDeliveries.length === 0 ? (
                                                <p className="py-4 text-center text-[12px] text-[#737373]">
                                                    Belum ada jadwal pengiriman terdekat.
                                                </p>
                                            ) : upcomingDeliveries.map((ord) => (
                                                <div
                                                    key={ord.id}
                                                    className="flex items-center justify-between gap-3"
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <div className="w-11 shrink-0 text-[11px] leading-tight">
                                                            <p className="font-semibold text-[#111111]">{ord.dueDay}</p>
                                                            <p className="text-[#737373]">{ord.dueWeekDay}</p>
                                                        </div>
                                                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#18181B]" />
                                                        <div className="min-w-0">
                                                            <p className="truncate text-[12px] font-semibold text-[#111111]">
                                                                {ord.productName}
                                                            </p>
                                                            <p className="truncate text-[11px] text-[#737373]">
                                                                {ord.buyerName} · {ord.petType}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[9.5px] font-semibold text-white">
                                                        {ord.initials}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </article>

                                    {/* Recent Activity (matching "Recent Activity") */}
                                    <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <ChartBarIcon className="h-4 w-4 text-[#111111]" />
                                                <h2 className="text-[14.5px] font-semibold text-[#111111]">
                                                    Aktivitas Terbaru
                                                </h2>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveSection('orders')}
                                                className="rounded-lg border border-[#E5E5E5] px-2.5 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>

                                        <div className="mt-3.5 space-y-3">
                                            {recentActivities.length === 0 ? (
                                                <p className="py-4 text-center text-[12px] text-[#737373]">
                                                    Belum ada aktivitas pesanan terbaru.
                                                </p>
                                            ) : recentActivities.map((act) => (
                                                <div key={act.id} className="flex items-start justify-between gap-2.5">
                                                    <div className="flex min-w-0 items-start gap-2.5">
                                                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAECEF] text-[10.5px] font-semibold text-[#111111]">
                                                            {act.initials}
                                                        </span>
                                                        <div className="min-w-0 text-[11.5px] leading-snug">
                                                            <p className="text-[#111111]">
                                                                <strong>{act.actor}</strong> {act.action}
                                                            </p>
                                                            <p className="mt-0.5 text-[#737373]">{act.context}</p>
                                                        </div>
                                                    </div>
                                                    <span className="shrink-0 text-[10.5px] text-[#737373]">
                                                        {act.timeAgo}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </article>
                                </div>
                            </section>
                        </>
                    )}

                    {activeSection === 'products' && (
                        <>
                            <section className="rounded-2xl border border-[#EAEAEA] bg-white p-4 pb-20 sm:p-6">
                                <div className="flex items-start justify-between gap-3 border-b border-[#F0F0F0] pb-4 sm:items-center">
                                    <div>
                                        <h1 className="text-[18px] font-bold text-[#111111] sm:text-[20px]">
                                            {isMedicineSeller ? 'Katalog Obat Berlabel Dokter' : 'Produk Toko (Non-Obat)'}
                                        </h1>
                                        <p className="mt-0.5 text-[12.5px] text-[#595959] sm:text-[13px]">
                                            {isMedicineSeller
                                                ? 'Produk obat baru berlabel dokter akan masuk antrean validasi Admin sebelum tayang.'
                                                : 'Role Penjual hanya dapat mengelola Makanan, Perlengkapan, dan Aksesoris hewan.'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setAddProductOpen(true)}
                                        className="hidden min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-[#18181B] px-4 text-[12.5px] font-semibold text-white hover:bg-[#2B2B2B] md:inline-flex"
                                    >
                                        <PlusIcon className="h-4 w-4" />
                                        <span>Tambah Produk</span>
                                    </button>
                                </div>

                                {productNotice && (
                                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F5] px-4 py-2.5 text-[12.5px] font-medium text-[#111111]">
                                        <span>{productNotice}</span>
                                        <button
                                            type="button"
                                            onClick={() => setProductNotice('')}
                                            className="text-[#595959] hover:text-[#111111]"
                                        >
                                            <CloseIcon className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                )}

                                {filteredProducts.length === 0 ? (
                                    <div className="py-12 text-center">
                                        <p className="text-[14px] font-semibold text-[#111111]">Produk tidak ditemukan</p>
                                        <p className="mt-1 text-[12px] text-[#595959]">
                                            Ubah kata kunci pencarian atau tambahkan produk baru.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="mt-3 divide-y divide-[#F0F0F0] sm:mt-4">
                                        {filteredProducts.map((prod) => (
                                            <div key={prod.id} className="flex flex-wrap items-center justify-between gap-3 py-3 sm:gap-4 sm:py-3.5">
                                                <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                                                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF] sm:h-14 sm:w-14">
                                                        <ProductVisual type={prod.visual} imageUrl={prod.imageUrl} className="h-full w-full" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-[13.5px] font-semibold text-[#111111] sm:text-[14px]">
                                                            {prod.name}
                                                        </p>
                                                        <p className="truncate text-[11.5px] text-[#595959] sm:text-[12px]">
                                                            {prod.category} · {prod.petType}
                                                            {prod.doctorLabel?.labelNumber
                                                                ? ` · Label ${prod.doctorLabel.labelNumber}`
                                                                : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-3">
                                                    <div className="text-right">
                                                        <p className="text-[13px] font-semibold text-[#111111] sm:text-[13.5px]">
                                                            {formatRupiah(prod.price)}
                                                        </p>
                                                        <span className="mt-0.5 inline-block rounded-md bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-medium text-[#595959] sm:bg-transparent sm:p-0 sm:text-[12px] sm:font-normal">
                                                            {prod.approvalStatus === 'pending'
                                                                ? 'Pending Validasi Admin'
                                                                : prod.approvalStatus === 'rejected'
                                                                  ? 'Perlu Revisi Label'
                                                                  : `Stok: ${prod.stock} unit`}
                                                        </span>
                                                    </div>
                                                    {typeof prod.id === 'number' && (
                                                        <div className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditProductModal(prod)}
                                                                className="min-h-[32px] rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-[11.5px] font-medium text-[#111111] hover:border-[#111111]"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteProduct(prod)}
                                                                className="min-h-[32px] rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-[11.5px] font-medium text-[#991B1B] hover:border-[#991B1B]"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>

                            <button
                                type="button"
                                onClick={() => setAddProductOpen(true)}
                                aria-label="Tambah produk baru"
                                className="fixed right-5 bottom-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#18181B] text-white shadow-[0_8px_24px_rgba(17,17,17,0.22)] transition-transform hover:bg-[#2B2B2B] active:scale-95 md:hidden"
                            >
                                <PlusIcon className="h-5 w-5" />
                            </button>
                        </>
                    )}

                    {activeSection === 'orders' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                            <div className="flex flex-col gap-3 border-b border-[#F0F0F0] pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                                <div>
                                    <h1 className="text-[18px] font-bold text-[#111111] sm:text-[20px]">Manajemen Pesanan</h1>
                                    <p className="mt-0.5 text-[12.5px] text-[#595959] sm:text-[13px]">
                                        Perbarui status pesanan dari Baru ke Dikemas, Dikirim, hingga Selesai.
                                    </p>
                                </div>

                                <div className="sm:hidden">
                                    <label htmlFor="mobile-order-status" className="sr-only">
                                        Filter status pesanan
                                    </label>
                                    <select
                                        id="mobile-order-status"
                                        value={orderStatusFilter}
                                        onChange={(e) => setOrderStatusFilter(e.target.value)}
                                        className="min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[13px] font-medium text-[#111111] outline-none focus:border-[#111111]"
                                    >
                                        {['Semua', 'Baru', 'Dikemas', 'Dikirim', 'Selesai'].map((st) => (
                                            <option key={st} value={st}>
                                                Status: {st}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="hidden sm:flex sm:flex-wrap sm:gap-1.5">
                                    {['Semua', 'Baru', 'Dikemas', 'Dikirim', 'Selesai'].map((st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            onClick={() => setOrderStatusFilter(st)}
                                            className={`min-h-[34px] rounded-full border px-3.5 text-[12px] font-medium ${
                                                orderStatusFilter === st
                                                    ? 'border-[#111111] bg-[#111111] text-white'
                                                    : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                            }`}
                                        >
                                            {st}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {orderActionNotice && (
                                <p className="mt-3 rounded-xl bg-[#F5F5F5] px-3.5 py-2.5 text-[12px] font-medium text-[#111111]">
                                    {orderActionNotice}
                                </p>
                            )}

                            {filteredOrders.length === 0 ? (
                                <div className="py-12 text-center">
                                    <p className="text-[14px] font-semibold text-[#111111]">Belum ada pesanan cocok</p>
                                </div>
                            ) : (
                                <div className="mt-4 space-y-3">
                                    {filteredOrders.map((order) => (
                                        <div
                                            key={order.id}
                                            className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[#EAEAEA] p-4 sm:flex-row sm:items-center sm:gap-4"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-2 text-[12px] text-[#595959] sm:justify-start">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-[#111111]">{order.id}</span>
                                                        <span>·</span>
                                                        <span>{order.date}</span>
                                                    </div>
                                                    <span className="rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#111111] sm:hidden">
                                                        {order.status}
                                                    </span>
                                                </div>
                                                <p className="mt-1.5 text-[14px] font-semibold text-[#111111]">
                                                    {order.productName} ({order.qty}x)
                                                </p>
                                                <p className="mt-0.5 text-[12px] text-[#595959]">
                                                    Pembeli: {order.buyerName} ({order.petType})
                                                    {order.tracking ? ` · Resi: ${order.tracking}` : ''}
                                                </p>
                                            </div>

                                            <div className="flex items-center justify-between gap-3 border-t border-[#F2F2F2] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                                                <div className="text-left sm:text-right">
                                                    <p className="text-[14.5px] font-bold text-[#111111] sm:text-[14px] sm:font-semibold">
                                                        {formatRupiah(order.total)}
                                                    </p>
                                                    <p className="hidden text-[12px] font-medium text-[#595959] sm:block">
                                                        Status: {order.status}
                                                    </p>
                                                </div>
                                                {order.status === 'Dikirim' ? (
                                                    <span className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2 text-[11.5px] font-medium text-[#595959]">
                                                        Menunggu Pembeli Terima
                                                    </span>
                                                ) : order.status !== 'Selesai' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAdvanceOrder(order.id)}
                                                        className="min-h-[38px] shrink-0 rounded-xl bg-[#18181B] px-4 text-[12px] font-medium text-white hover:bg-[#2B2B2B]"
                                                    >
                                                        {order.status === 'Baru'
                                                            ? 'Kemas Paket'
                                                            : 'Kirim Pesanan'}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    {activeSection === 'timeline' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                            <div className="border-b border-[#F0F0F0] pb-4">
                                <h1 className="text-[18px] font-bold text-[#111111] sm:text-[20px]">
                                    Jadwal Pengiriman &amp; Restock
                                </h1>
                                <p className="mt-0.5 text-[12.5px] text-[#595959] sm:text-[13px]">
                                    Klik tombol progres pada tiap jadwal untuk memperbarui persentase pengerjaan batch.
                                </p>
                            </div>
                            <div className="mt-4 space-y-3">
                                {timelines.length === 0 ? (
                                    <p className="py-8 text-center text-[13px] text-[#595959]">
                                        Belum ada jadwal pengiriman atau restock aktif.
                                    </p>
                                ) : timelines.map((row) => (
                                    <div
                                        key={row.id}
                                        className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[#EAEAEA] p-4 sm:flex-row sm:items-center sm:gap-4"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[14px] font-semibold text-[#111111]">
                                                {row.category} · {row.taskLabel}
                                            </p>
                                            <p className="mt-0.5 text-[12px] text-[#595959]">
                                                {row.dateRange} · {row.meta}
                                            </p>
                                        </div>
                                        <div className="flex w-full items-center justify-between gap-3 border-t border-[#F2F2F2] pt-3 sm:w-auto sm:justify-end sm:gap-4 sm:border-t-0 sm:pt-0">
                                            <div className="min-w-0 flex-1 sm:w-32 sm:flex-none">
                                                <div className="flex justify-between text-[11px] font-semibold text-[#111111]">
                                                    <span>Progres</span>
                                                    <span>{row.progress}%</span>
                                                </div>
                                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E5E5]">
                                                    <div
                                                        className="h-full rounded-full bg-[#18181B]"
                                                        style={{ width: `${row.progress}%` }}
                                                    />
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleBoostTimeline(row.id)}
                                                className="min-h-[38px] shrink-0 rounded-xl border border-[#E5E5E5] px-3.5 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                            >
                                                +10% Progres
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {activeSection === 'customers' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                            <div className="border-b border-[#F0F0F0] pb-4">
                                <h1 className="text-[18px] font-bold text-[#111111] sm:text-[20px]">Pelanggan Toko</h1>
                                <p className="mt-0.5 text-[12.5px] text-[#595959] sm:text-[13px]">
                                    Daftar pemilik hewan yang telah bertransaksi di toko {storeProfile.name}.
                                </p>
                            </div>
                            <div className="mt-3 divide-y divide-[#F0F0F0] sm:mt-4">
                                {customersSummary.length === 0 ? (
                                    <p className="py-8 text-center text-[13px] text-[#595959]">
                                        Belum ada data pelanggan karena belum terdapat transaksi pesanan.
                                    </p>
                                ) : customersSummary.map((cust) => (
                                    <div key={cust.name} className="flex items-center justify-between gap-3 py-3 sm:gap-4 sm:py-3.5">
                                        <div className="flex min-w-0 flex-1 items-center gap-3">
                                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[11.5px] font-semibold text-white sm:h-10 sm:w-10 sm:text-[12px]">
                                                {cust.initials}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-[13.5px] font-semibold text-[#111111] sm:text-[14px]">
                                                    {cust.name}
                                                </p>
                                                <p className="truncate text-[11.5px] text-[#595959] sm:text-[12px]">
                                                    {cust.petType} · Pesan {cust.lastOrder}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="text-[13px] font-semibold text-[#111111] sm:text-[13.5px]">
                                                {formatRupiah(cust.totalSpent)}
                                            </p>
                                            <p className="text-[11.5px] text-[#595959] sm:text-[12px]">{cust.orderCount} pesanan</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {activeSection === 'reports' && (
                        <section className="space-y-5">
                            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h1 className="text-[20px] font-bold text-[#111111]">
                                            Dana Escrow &amp; Pencairan Rekening
                                        </h1>
                                        <p className="mt-0.5 text-[13px] text-[#595959]">
                                            Pembayaran pembeli ditahan Admin hingga pembeli mengonfirmasi barang diterima, lalu siap dicairkan ke rekening toko Anda.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveSection('settings');
                                            setActiveSettingKey('payout');
                                        }}
                                        className="min-h-[36px] rounded-xl border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
                                    >
                                        Atur Rekening ({storePrefs.bankName})
                                    </button>
                                </div>

                                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4">
                                        <p className="text-[12px] font-medium text-[#595959]">
                                            Ditahan Escrow (Menunggu Terima)
                                        </p>
                                        <p className="mt-1 text-[22px] font-bold text-[#111111] tabular-nums">
                                            {formatRupiah(storeMetrics.escrowHeldAmount)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-[#737373]">
                                            Sudah lunas dibayar pembeli, cair otomatis setelah konfirmasi terima.
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4">
                                        <p className="text-[12px] font-medium text-[#595959]">
                                            Siap / Antrean Pencairan Admin
                                        </p>
                                        <p className="mt-1 text-[22px] font-bold text-[#111111] tabular-nums">
                                            {formatRupiah(storeMetrics.pendingPayoutAmount)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-[#737373]">
                                            Barang diterima pembeli, menunggu transfer Admin ke {storePrefs.bankName}.
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4">
                                        <p className="text-[12px] font-medium text-[#595959]">
                                            Sudah Cair ke Rekening
                                        </p>
                                        <p className="mt-1 text-[22px] font-bold text-[#111111] tabular-nums">
                                            {formatRupiah(storeMetrics.disbursedPayoutAmount)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-[#737373]">
                                            Rekening tujuan: {storePrefs.bankName}{' '}
                                            {storePrefs.bankAccount || '(Belum diisi)'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                <h2 className="text-[16px] font-bold text-[#111111]">
                                    Riwayat Pencairan Dana Pesanan
                                </h2>
                                {storePayouts.length === 0 ? (
                                    <p className="mt-3 text-[13px] text-[#595959]">
                                        Belum ada antrean pencairan dana. Pencairan terbentuk otomatis ketika pembeli mengonfirmasi pesanan diterima.
                                    </p>
                                ) : (
                                    <div className="mt-4 space-y-2.5">
                                        {storePayouts.map((pay) => (
                                            <div
                                                key={pay.id}
                                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3.5"
                                            >
                                                <div>
                                                    <p className="text-[13.5px] font-semibold text-[#111111]">
                                                        {pay.invoiceCode || `Pencairan #${pay.id}`}
                                                    </p>
                                                    <p className="mt-0.5 text-[12px] text-[#595959]">
                                                        Tujuan: {pay.bankName} · {pay.accountNumber} ({pay.accountHolder})
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[14.5px] font-bold text-[#111111] tabular-nums">
                                                        {formatRupiah(pay.amount)}
                                                    </p>
                                                    <span
                                                        className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                            pay.status === 'processed'
                                                                ? 'bg-[#111111] text-white'
                                                                : 'border border-[#D4D4D4] bg-white text-[#111111]'
                                                        }`}
                                                    >
                                                        {pay.status === 'processed'
                                                            ? 'Sudah Cair ke Rekening'
                                                            : 'Menunggu Transfer Admin'}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

                    {activeSection === 'settings' && (
                        <section className="space-y-5">
                            <div>
                                <h1 className="text-[22px] font-bold tracking-tight text-[#111111]">
                                    Profil &amp; Pengaturan Toko
                                </h1>
                                <p className="mt-1 text-[13px] text-[#595959]">
                                    Kelola akun toko, keamanan, notifikasi, bahasa, preferensi pengiriman, hingga bantuan mitra.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                                {/* Left Menu Column matching reference clean grouped list */}
                                <div className="space-y-5 lg:col-span-5">
                                    {/* Profile Summary Card */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveSettingKey('profile');
                                            setSettingsNotice('');
                                        }}
                                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-left transition-colors ${
                                            activeSettingKey === 'profile'
                                                ? 'border-[#111111]'
                                                : 'border-[#EAEAEA] hover:border-[#BDBDBD]'
                                        }`}
                                    >
                                        <div className="flex min-w-0 items-center gap-3.5">
                                            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[15px] font-semibold text-white">
                                                {storeInitials}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="truncate text-[15px] font-bold text-[#111111]">
                                                    {storeProfile.name}
                                                </p>
                                                <p className="truncate text-[12px] text-[#737373]">
                                                    {storeProfile.email} · {storeProfile.city}
                                                </p>
                                            </div>
                                        </div>
                                        <ChevronDownIcon className="h-4 w-4 shrink-0 -rotate-90 text-[#737373]" />
                                    </button>

                                    {/* Group 1: Akun */}
                                    <div>
                                        <h2 className="mb-2 px-1 text-[12px] font-medium text-[#737373]">Akun</h2>
                                        <div className="overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white divide-y divide-[#F1F1F1]">
                                            {[
                                                {
                                                    key: 'profile',
                                                    label: 'Kelola Profil Toko',
                                                    value: storeProfile.city,
                                                    icon: UserIcon,
                                                },
                                                {
                                                    key: 'security',
                                                    label: 'Kata Sandi & Keamanan',
                                                    value: storePrefs.twoFactor ? '2FA Aktif' : 'Standar',
                                                    icon: LockIcon,
                                                },
                                                {
                                                    key: 'notifications',
                                                    label: 'Notifikasi',
                                                    value: `${[
                                                        storePrefs.notifNewOrder,
                                                        storePrefs.notifLowStock,
                                                        storePrefs.notifReviews,
                                                        storePrefs.notifWeeklyReport,
                                                    ].filter(Boolean).length} aktif`,
                                                    icon: BellIcon,
                                                },
                                                {
                                                    key: 'language',
                                                    label: 'Bahasa',
                                                    value: storePrefs.language,
                                                    icon: GlobeIcon,
                                                },
                                            ].map((row) => {
                                                const IconComp = row.icon;
                                                const selected = activeSettingKey === row.key;
                                                return (
                                                    <button
                                                        key={row.key}
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveSettingKey(row.key);
                                                            setSettingsNotice('');
                                                        }}
                                                        className={`flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                                                            selected ? 'bg-[#F7F7F8]' : 'bg-white hover:bg-[#FAFAFA]'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-3 text-[13.5px] font-medium text-[#111111]">
                                                            <IconComp className="h-[18px] w-[18px] text-[#595959]" />
                                                            <span>{row.label}</span>
                                                        </span>
                                                        <span className="flex items-center gap-2 text-[12px] text-[#737373]">
                                                            <span>{row.value}</span>
                                                            <ChevronDownIcon className="h-3.5 w-3.5 -rotate-90" />
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Group 2: Preferensi */}
                                    <div>
                                        <h2 className="mb-2 px-1 text-[12px] font-medium text-[#737373]">Preferensi</h2>
                                        <div className="overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white divide-y divide-[#F1F1F1]">
                                            {[
                                                {
                                                    key: 'about',
                                                    label: 'Tentang Toko & Aturan',
                                                    value: 'Non-Obat',
                                                    icon: FileTextIcon,
                                                },
                                                {
                                                    key: 'theme',
                                                    label: 'Tampilan',
                                                    value: storePrefs.themeMode,
                                                    icon: ContrastIcon,
                                                },
                                                {
                                                    key: 'shipping',
                                                    label: 'Jadwal & Pengiriman',
                                                    value: `${storePrefs.couriers.length} kurir`,
                                                    icon: CalendarIcon,
                                                },
                                                {
                                                    key: 'payout',
                                                    label: 'Rekening Pencairan',
                                                    value: `${storePrefs.bankName} ··· ${storePrefs.bankAccount.slice(-4)}`,
                                                    icon: BagIcon,
                                                },
                                            ].map((row) => {
                                                const IconComp = row.icon;
                                                const selected = activeSettingKey === row.key;
                                                return (
                                                    <button
                                                        key={row.key}
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveSettingKey(row.key);
                                                            setSettingsNotice('');
                                                        }}
                                                        className={`flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                                                            selected ? 'bg-[#F7F7F8]' : 'bg-white hover:bg-[#FAFAFA]'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-3 text-[13.5px] font-medium text-[#111111]">
                                                            <IconComp className="h-[18px] w-[18px] text-[#595959]" />
                                                            <span>{row.label}</span>
                                                        </span>
                                                        <span className="flex items-center gap-2 text-[12px] text-[#737373]">
                                                            <span>{row.value}</span>
                                                            <ChevronDownIcon className="h-3.5 w-3.5 -rotate-90" />
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Group 3: Dukungan */}
                                    <div>
                                        <h2 className="mb-2 px-1 text-[12px] font-medium text-[#737373]">Dukungan</h2>
                                        <div className="overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white divide-y divide-[#F1F1F1]">
                                            {[
                                                {
                                                    key: 'help',
                                                    label: 'Pusat Bantuan',
                                                    value: '',
                                                    icon: HelpCircleIcon,
                                                },
                                                {
                                                    key: 'medicine-upgrade',
                                                    label: 'Ajukan Penjual Obat',
                                                    value: 'Info Izin',
                                                    icon: ListChecksIcon,
                                                },
                                            ].map((row) => {
                                                const IconComp = row.icon;
                                                const selected = activeSettingKey === row.key;
                                                return (
                                                    <button
                                                        key={row.key}
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveSettingKey(row.key);
                                                            setSettingsNotice('');
                                                        }}
                                                        className={`flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                                                            selected ? 'bg-[#F7F7F8]' : 'bg-white hover:bg-[#FAFAFA]'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-3 text-[13.5px] font-medium text-[#111111]">
                                                            <IconComp className="h-[18px] w-[18px] text-[#595959]" />
                                                            <span>{row.label}</span>
                                                        </span>
                                                    <span className="flex items-center gap-2 text-[12px] text-[#737373]">
                                                        {row.value && <span>{row.value}</span>}
                                                        <ChevronDownIcon className="h-3.5 w-3.5 -rotate-90" />
                                                    </span>
                                                </button>
                                            );
                                        })}
                                        </div>
                                    </div>

                                    {/* Bottom Profile Session & Logout Action */}
                                    <div className="pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setLogoutConfirmOpen(true)}
                                            className="flex min-h-[46px] w-full items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 text-[13px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FEE2E2]"
                                        >
                                            Keluar dari Akun
                                        </button>
                                    </div>
                                </div>

                                {/* Right Interactive Panel for Chosen Option */}
                                <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6 lg:sticky lg:top-20 lg:col-span-7">
                                    {activeSettingKey === 'profile' && (
                                        <form
                                            onSubmit={async (e) => {
                                                e.preventDefault();
                                                if (hasAuthToken()) {
                                                    const res = await updateSellerStoreApi({
                                                        name: storeProfile.name,
                                                        city: storeProfile.city,
                                                        license_number: storeProfile.licenseNumber,
                                                        vet_supervisor_name: storeProfile.vetSupervisor,
                                                    });
                                                    setSettingsNotice(
                                                        res.ok
                                                            ? res.message || 'Profil toko berhasil diperbarui di database.'
                                                            : res.message || 'Gagal memperbarui profil toko.'
                                                    );
                                                    return;
                                                }
                                                setSettingsNotice('Profil toko berhasil diperbarui.');
                                            }}
                                            className="space-y-4"
                                        >
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Kelola Profil Toko</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Informasi ini ditampilkan kepada pembeli pada halaman katalog Animora.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                                <div>
                                                    <label htmlFor="store-name" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                        Nama Toko
                                                    </label>
                                                    <input
                                                        id="store-name"
                                                        type="text"
                                                        value={storeProfile.name}
                                                        onChange={(e) =>
                                                            setStoreProfile((prev) => ({ ...prev, name: e.target.value }))
                                                        }
                                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                                    />
                                                </div>
                                                <div>
                                                    <label htmlFor="store-email" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                        Email Toko
                                                    </label>
                                                    <input
                                                        id="store-email"
                                                        type="email"
                                                        value={storeProfile.email}
                                                        onChange={(e) =>
                                                            setStoreProfile((prev) => ({ ...prev, email: e.target.value }))
                                                        }
                                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                                    />
                                                </div>
                                                <div>
                                                    <label htmlFor="store-city" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                        Kota Pengiriman
                                                    </label>
                                                    <input
                                                        id="store-city"
                                                        type="text"
                                                        value={storeProfile.city}
                                                        onChange={(e) =>
                                                            setStoreProfile((prev) => ({ ...prev, city: e.target.value }))
                                                        }
                                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                                    />
                                                </div>
                                                <div>
                                                    <label htmlFor="store-hours" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                        Jam Operasional
                                                    </label>
                                                    <input
                                                        id="store-hours"
                                                        type="text"
                                                        value={storeProfile.hours}
                                                        onChange={(e) =>
                                                            setStoreProfile((prev) => ({ ...prev, hours: e.target.value }))
                                                        }
                                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] text-[#111111]"
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label htmlFor="store-desc" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                    Deskripsi Toko
                                                </label>
                                                <textarea
                                                    id="store-desc"
                                                    rows={3}
                                                    value={storeProfile.description}
                                                    onChange={(e) =>
                                                        setStoreProfile((prev) => ({ ...prev, description: e.target.value }))
                                                    }
                                                    className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                                                />
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                            <button
                                                type="submit"
                                                className="min-h-[40px] rounded-xl bg-[#18181B] px-5 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                                            >
                                                Simpan Profil Toko
                                            </button>

                                            <div className="border-t border-[#EAEAEA] pt-4">
                                                <div className="flex flex-wrap items-center justify-between gap-3">
                                                    <div>
                                                        <p className="text-[13px] font-semibold text-[#111111]">Sesi Akun</p>
                                                        <p className="text-[12px] text-[#595959]">
                                                            Keluar dari akun penjual saat selesai mengelola toko.
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setLogoutConfirmOpen(true)}
                                                        className="min-h-[40px] rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 text-[12.5px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FEE2E2]"
                                                    >
                                                        Keluar dari Akun
                                                    </button>
                                                </div>
                                            </div>
                                        </form>
                                    )}

                                    {activeSettingKey === 'security' && (
                                        <form
                                            onSubmit={async (e) => {
                                                e.preventDefault();
                                                if (!passwordForm.next || passwordForm.next !== passwordForm.confirm) {
                                                    setSettingsNotice('Konfirmasi kata sandi baru belum cocok.');
                                                    return;
                                                }
                                                const res = await updatePasswordApi({
                                                    current_password: passwordForm.current,
                                                    password: passwordForm.next,
                                                    password_confirmation: passwordForm.confirm,
                                                });
                                                if (!res.ok) {
                                                    setSettingsNotice(res.message || 'Gagal memperbarui kata sandi.');
                                                    return;
                                                }
                                                setPasswordForm({ current: '', next: '', confirm: '' });
                                                setSettingsNotice(res.message || 'Kata sandi akun berhasil diperbarui.');
                                            }}
                                            className="space-y-4"
                                        >
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Kata Sandi &amp; Keamanan</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Lindungi akses dashboard penjual dengan verifikasi dua langkah.
                                                </p>
                                            </div>

                                            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#FAFAFA] p-4">
                                                <div>
                                                    <p className="text-[13px] font-semibold text-[#111111]">Verifikasi 2 Langkah (OTP)</p>
                                                    <p className="text-[12px] text-[#595959]">Kirim kode verifikasi saat login dari perangkat baru.</p>
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    checked={storePrefs.twoFactor}
                                                    onChange={(e) =>
                                                        setStorePrefs((prev) => ({ ...prev, twoFactor: e.target.checked }))
                                                    }
                                                    className="h-4 w-4 accent-[#111111]"
                                                />
                                            </label>

                                            <div className="space-y-3 pt-1">
                                                <input
                                                    type="password"
                                                    placeholder="Kata sandi saat ini"
                                                    value={passwordForm.current}
                                                    onChange={(e) =>
                                                        setPasswordForm((prev) => ({ ...prev, current: e.target.value }))
                                                    }
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px]"
                                                />
                                                <input
                                                    type="password"
                                                    placeholder="Kata sandi baru"
                                                    value={passwordForm.next}
                                                    onChange={(e) =>
                                                        setPasswordForm((prev) => ({ ...prev, next: e.target.value }))
                                                    }
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px]"
                                                />
                                                <input
                                                    type="password"
                                                    placeholder="Konfirmasi kata sandi baru"
                                                    value={passwordForm.confirm}
                                                    onChange={(e) =>
                                                        setPasswordForm((prev) => ({ ...prev, confirm: e.target.value }))
                                                    }
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px]"
                                                />
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                            <button
                                                type="submit"
                                                className="min-h-[40px] rounded-xl bg-[#18181B] px-5 text-[13px] font-semibold text-white"
                                            >
                                                Perbarui Kata Sandi
                                            </button>
                                        </form>
                                    )}

                                    {activeSettingKey === 'notifications' && (
                                        <div className="space-y-4">
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Notifikasi Toko</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Pilih pemberitahuan yang ingin Anda terima secara langsung.
                                                </p>
                                            </div>
                                            <div className="space-y-2.5">
                                                {[
                                                    {
                                                        key: 'notifNewOrder',
                                                        title: 'Pesanan Baru Masuk',
                                                        desc: 'Notifikasi cepat setiap kali pelanggan memesan produk.',
                                                    },
                                                    {
                                                        key: 'notifLowStock',
                                                        title: 'Peringatan Stok Menipis',
                                                        desc: 'Ingatkan saat stok produk tersisa 10 unit atau kurang.',
                                                    },
                                                    {
                                                        key: 'notifReviews',
                                                        title: 'Ulasan & Chat Pembeli',
                                                        desc: 'Beritahu saat ada pertanyaan produk dari pemilik hewan.',
                                                    },
                                                    {
                                                        key: 'notifWeeklyReport',
                                                        title: 'Ringkasan Laporan Mingguan',
                                                        desc: 'Kirim rekap penjualan non-obat setiap Senin pagi.',
                                                    },
                                                ].map((item) => (
                                                    <label
                                                        key={item.key}
                                                        className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#FAFAFA] p-4"
                                                    >
                                                        <div>
                                                            <p className="text-[13px] font-semibold text-[#111111]">{item.title}</p>
                                                            <p className="text-[12px] text-[#595959]">{item.desc}</p>
                                                        </div>
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(storePrefs[item.key])}
                                                            onChange={(e) => {
                                                                setStorePrefs((prev) => ({
                                                                    ...prev,
                                                                    [item.key]: e.target.checked,
                                                                }));
                                                                setSettingsNotice('Preferensi notifikasi disimpan.');
                                                            }}
                                                            className="h-4 w-4 accent-[#111111]"
                                                        />
                                                    </label>
                                                ))}
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {activeSettingKey === 'language' && (
                                        <div className="space-y-4">
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Bahasa &amp; Format</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Pilih bahasa antarmuka dashboard penjual Animora.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                {[
                                                    { value: 'Indonesia', desc: 'Bahasa Indonesia (Mata Uang IDR / Rp)' },
                                                    { value: 'English', desc: 'English (Currency IDR / Rp)' },
                                                ].map((lang) => (
                                                    <button
                                                        key={lang.value}
                                                        type="button"
                                                        onClick={() => {
                                                            setStorePrefs((prev) => ({ ...prev, language: lang.value }));
                                                            setSettingsNotice(`Bahasa dashboard diatur ke ${lang.value}.`);
                                                        }}
                                                        className={`rounded-xl border p-4 text-left transition-colors ${
                                                            storePrefs.language === lang.value
                                                                ? 'border-[#111111] bg-[#FAFAFA]'
                                                                : 'border-[#E5E5E5] bg-white hover:border-[#111111]'
                                                        }`}
                                                    >
                                                        <p className="text-[13.5px] font-semibold text-[#111111]">{lang.value}</p>
                                                        <p className="mt-1 text-[11.5px] text-[#595959]">{lang.desc}</p>
                                                    </button>
                                                ))}
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {activeSettingKey === 'about' && (
                                        <div className="space-y-4">
                                            <h2 className="text-[17px] font-bold text-[#111111]">Tentang Toko &amp; Aturan Ekosistem</h2>
                                            <p className="text-[13px] leading-relaxed text-[#595959]">
                                                Akun <strong>Penjual Perlengkapan</strong> pada Animora berfokus menyediakan produk harian non-obat yang aman bagi hewan peliharaan (Makanan, Perlengkapan, dan Aksesoris).
                                            </p>
                                            <div className="rounded-xl bg-[#FAFAFA] p-4 text-[12.5px] text-[#595959] space-y-2">
                                                <p className="font-semibold text-[#111111]">Ketentuan Kepatuhan Katalog:</p>
                                                <ul className="list-disc space-y-1 pl-4">
                                                    <li>Produk kategori Obat Dokter diblokir otomatis pada role Penjual reguler.</li>
                                                    <li>Setiap kemasan makanan wajib mencantumkan tanggal kedaluwarsa yang jelas.</li>
                                                    <li>Pesanan harian wajib diproses maksimal 1x24 jam hari kerja.</li>
                                                </ul>
                                            </div>
                                        </div>
                                    )}

                                    {activeSettingKey === 'theme' && (
                                        <div className="space-y-4">
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Tampilan Dashboard</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Sesuaikan tema monokrom dan kepadatan kartu analitik Anda.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                {[
                                                    { value: 'Terang', desc: 'Tampilan monokrom terang bersih sesuai standar Animora.' },
                                                    { value: 'Ringkas', desc: 'Tata letak kartu ringkas untuk layar monitor kecil.' },
                                                ].map((mode) => (
                                                    <button
                                                        key={mode.value}
                                                        type="button"
                                                        onClick={() => {
                                                            setStorePrefs((prev) => ({ ...prev, themeMode: mode.value }));
                                                            setSettingsNotice(`Tampilan diatur ke mode ${mode.value}.`);
                                                        }}
                                                        className={`rounded-xl border p-4 text-left ${
                                                            storePrefs.themeMode === mode.value
                                                                ? 'border-[#111111] bg-[#FAFAFA]'
                                                                : 'border-[#E5E5E5] bg-white hover:border-[#111111]'
                                                        }`}
                                                    >
                                                        <p className="text-[13.5px] font-semibold text-[#111111]">{mode.value}</p>
                                                        <p className="mt-1 text-[11.5px] text-[#595959]">{mode.desc}</p>
                                                    </button>
                                                ))}
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {activeSettingKey === 'shipping' && (
                                        <div className="space-y-4">
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Jadwal &amp; Pengiriman</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Atur jasa ekspedisi aktif dan batas jam pemrosesan pesanan hari yang sama.
                                                </p>
                                            </div>
                                            <div>
                                                <p className="mb-2 text-[12px] font-semibold text-[#111111]">Kurir Aktif</p>
                                                <div className="flex flex-wrap gap-2">
                                                    {['JNE Reguler', 'SiCepat', 'Anteraja', 'Instan Kota'].map((courier) => {
                                                        const active = storePrefs.couriers.includes(courier);
                                                        return (
                                                            <button
                                                                key={courier}
                                                                type="button"
                                                                onClick={() => {
                                                                    setStorePrefs((prev) => ({
                                                                        ...prev,
                                                                        couriers: active
                                                                            ? prev.couriers.filter((c) => c !== courier)
                                                                            : [...prev.couriers, courier],
                                                                    }));
                                                                    setSettingsNotice('Daftar kurir pengiriman diperbarui.');
                                                                }}
                                                                className={`min-h-[36px] rounded-full border px-4 text-[12px] font-medium ${
                                                                    active
                                                                        ? 'border-[#111111] bg-[#18181B] text-white'
                                                                        : 'border-[#E5E5E5] bg-white text-[#595959]'
                                                                }`}
                                                            >
                                                                {courier}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                            <div>
                                                <label htmlFor="cutoff-select" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                    Batas Kirim Hari yang Sama
                                                </label>
                                                <select
                                                    id="cutoff-select"
                                                    value={storePrefs.sameDayCutoff}
                                                    onChange={(e) => {
                                                        setStorePrefs((prev) => ({ ...prev, sameDayCutoff: e.target.value }));
                                                        setSettingsNotice('Batas jam kirim hari yang sama disimpan.');
                                                    }}
                                                    className="min-h-[40px] rounded-xl bg-[#F5F5F5] px-3.5 text-[13px] font-medium text-[#111111]"
                                                >
                                                    <option value="13:00 WIB">13:00 WIB</option>
                                                    <option value="15:00 WIB">15:00 WIB</option>
                                                    <option value="17:00 WIB">17:00 WIB</option>
                                                </select>
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {activeSettingKey === 'payout' && (
                                        <form
                                            onSubmit={async (e) => {
                                                e.preventDefault();
                                                if (!storePrefs.bankAccount.trim()) {
                                                    setSettingsNotice('Masukkan nomor rekening pencairan terlebih dahulu.');
                                                    return;
                                                }
                                                if (hasAuthToken()) {
                                                    const res = await updateSellerStoreApi({
                                                        payout_bank_name: storePrefs.bankName,
                                                        payout_account_number: storePrefs.bankAccount.trim(),
                                                        payout_account_holder: storePrefs.bankHolder.trim() || storeProfile.name,
                                                    });
                                                    if (!res.ok) {
                                                        setSettingsNotice(res.message || 'Gagal menyimpan rekening pencairan.');
                                                        return;
                                                    }
                                                }
                                                setSettingsNotice('Rekening pencairan dana toko berhasil disimpan dan tersinkronisasi.');
                                                loadSellerWorkspace();
                                            }}
                                            className="space-y-4"
                                        >
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Rekening Pencairan Dana</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Atur rekening tujuan pencairan dana setelah pesanan dikonfirmasi diterima oleh pembeli.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                                <div>
                                                    <label htmlFor="bank-name" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                        Nama Bank
                                                    </label>
                                                    <select
                                                        id="bank-name"
                                                        value={storePrefs.bankName}
                                                        onChange={(e) =>
                                                            setStorePrefs((prev) => ({ ...prev, bankName: e.target.value }))
                                                        }
                                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px]"
                                                    >
                                                        <option value="BCA">Bank BCA</option>
                                                        <option value="Mandiri">Bank Mandiri</option>
                                                        <option value="BNI">Bank BNI</option>
                                                        <option value="BRI">Bank BRI</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label htmlFor="bank-acc" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                        Nomor Rekening
                                                    </label>
                                                    <input
                                                        id="bank-acc"
                                                        type="text"
                                                        placeholder="Contoh: 1370019988776"
                                                        value={storePrefs.bankAccount}
                                                        onChange={(e) =>
                                                            setStorePrefs((prev) => ({ ...prev, bankAccount: e.target.value }))
                                                        }
                                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label htmlFor="bank-holder" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                    Nama Pemilik Rekening
                                                </label>
                                                <input
                                                    id="bank-holder"
                                                    type="text"
                                                    placeholder="Nama sesuai buku tabungan"
                                                    value={storePrefs.bankHolder}
                                                    onChange={(e) =>
                                                        setStorePrefs((prev) => ({ ...prev, bankHolder: e.target.value }))
                                                    }
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="payout-cycle" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                    Siklus Pencairan
                                                </label>
                                                <select
                                                    id="payout-cycle"
                                                    value={storePrefs.payoutCycle}
                                                    onChange={(e) =>
                                                        setStorePrefs((prev) => ({ ...prev, payoutCycle: e.target.value }))
                                                    }
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px]"
                                                >
                                                    <option value="Mingguan (Setiap Senin)">Mingguan (Setiap Senin)</option>
                                                    <option value="Otomatis Saat Pesanan Selesai">Otomatis Saat Pesanan Selesai</option>
                                                    <option value="Manual Penarikan">Manual Penarikan</option>
                                                </select>
                                            </div>
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                            <button
                                                type="submit"
                                                className="min-h-[40px] rounded-xl bg-[#18181B] px-5 text-[13px] font-semibold text-white"
                                            >
                                                Simpan Rekening
                                            </button>
                                        </form>
                                    )}

                                    {activeSettingKey === 'help' && (
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                if (!helpTicketText.trim()) return;
                                                setHelpTicketText('');
                                                setSettingsNotice('Pesan bantuan dikirim ke tim dukungan mitra Animora.');
                                            }}
                                            className="space-y-4"
                                        >
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Pusat Bantuan Penjual</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Kirim pertanyaan seputar pengiriman, kendala resi, atau pencairan dana toko.
                                                </p>
                                            </div>
                                            <textarea
                                                rows={3}
                                                value={helpTicketText}
                                                onChange={(e) => setHelpTicketText(e.target.value)}
                                                placeholder="Tuliskan kendala atau pertanyaan Anda untuk tim Animora..."
                                                className="w-full rounded-xl bg-[#F5F5F5] p-3.5 text-[13px] text-[#111111]"
                                            />
                                            {settingsNotice && (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                                    {settingsNotice}
                                                </p>
                                            )}
                                            <button
                                                type="submit"
                                                className="min-h-[40px] rounded-xl bg-[#18181B] px-5 text-[13px] font-semibold text-white"
                                            >
                                                Kirim ke Tim Dukungan
                                            </button>
                                        </form>
                                    )}

                                    {activeSettingKey === 'medicine-upgrade' && (
                                        <div className="space-y-4">
                                            <div>
                                                <h2 className="text-[17px] font-bold text-[#111111]">Pengajuan Penjual Obat Terverifikasi</h2>
                                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                                    Untuk menyalurkan produk kategori Obat Dokter, akun Anda wajib lolos verifikasi izin oleh Admin Animora.
                                                </p>
                                            </div>
                                            <div className="rounded-xl bg-[#FAFAFA] p-4 text-[12.5px] text-[#595959] space-y-1.5">
                                                <p className="font-semibold text-[#111111]">Dokumen yang Disiapkan:</p>
                                                <p>1. Nomor izin apotek hewan / SIPA atau STRV penanggung jawab medis.</p>
                                                <p>2. Komitmen penyertaan label dokter, dosis, dan peringatan di setiap SKU obat.</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => onNavigatePath('/register')}
                                                className="min-h-[40px] rounded-xl bg-[#18181B] px-5 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                                            >
                                                Buka Pendaftaran Mitra Terverifikasi
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>
                    )}
                </main>
            </div>

            {/* Add Product Modal (Adapts cleanly for Seller vs Verified Medicine Seller) */}
            {addProductOpen && (
                <div
                    role="dialog"
                    aria-label="Tambah Produk Toko Baru"
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4"
                >
                    <div className="my-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-6">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                            <h2 className="text-[16px] font-semibold text-[#111111]">
                                {isMedicineSeller ? 'Tambah Produk Apotek / Obat Dokter' : 'Tambah Produk Toko'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setAddProductOpen(false)}
                                aria-label="Tutup form tambah produk"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5]"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateProduct} className="mt-4 space-y-3.5">
                            <div>
                                <label htmlFor="prod-name" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Nama Produk
                                </label>
                                <input
                                    id="prod-name"
                                    type="text"
                                    value={newProdName}
                                    onChange={(e) => setNewProdName(e.target.value)}
                                    placeholder={
                                        newProdCategory === 'Obat Dokter'
                                            ? 'Contoh: FleaShield Spot-On Kucing 0.5ml'
                                            : 'Contoh: Snack Kucing Salmon 150g'
                                    }
                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="prod-cat" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        {isMedicineSeller ? 'Kategori Produk' : 'Kategori (Non-Obat)'}
                                    </label>
                                    <select
                                        id="prod-cat"
                                        value={newProdCategory}
                                        onChange={(e) => setNewProdCategory(e.target.value)}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                    >
                                        {isMedicineSeller && <option value="Obat Dokter">Obat Dokter</option>}
                                        <option value="Makanan">Makanan</option>
                                        <option value="Perlengkapan">Perlengkapan</option>
                                        <option value="Aksesoris">Aksesoris</option>
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor="prod-pet" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Jenis Hewan
                                    </label>
                                    <select
                                        id="prod-pet"
                                        value={newProdPet}
                                        onChange={(e) => setNewProdPet(e.target.value)}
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

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="prod-price" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Harga (Rp)
                                    </label>
                                    <input
                                        id="prod-price"
                                        type="number"
                                        value={newProdPrice}
                                        onChange={(e) => setNewProdPrice(e.target.value)}
                                        placeholder="85000"
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="prod-stock" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Stok Awal
                                    </label>
                                    <input
                                        id="prod-stock"
                                        type="number"
                                        value={newProdStock}
                                        onChange={(e) => setNewProdStock(e.target.value)}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="prod-desc" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Deskripsi Singkat
                                </label>
                                <textarea
                                    id="prod-desc"
                                    rows={2}
                                    value={newProdDesc}
                                    onChange={(e) => setNewProdDesc(e.target.value)}
                                    placeholder="Jelaskan bahan, indikasi, ukuran, atau manfaat produk..."
                                    className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Foto Produk (Opsional)
                                </label>
                                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#CCCCCC] bg-[#FAFAFA] px-3 py-2.5 text-[12px]">
                                    <span className="flex min-w-0 items-center gap-2 text-[#111111]">
                                        <PaperclipIcon className="h-4 w-4 shrink-0" />
                                        <span className="truncate font-medium">
                                            {newProdImageFile?.name || 'Unggah foto produk (JPG/PNG/WEBP)'}
                                        </span>
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => setNewProdImageFile(e.target.files?.[0] || null)}
                                        className="sr-only"
                                    />
                                </label>
                            </div>

                            {newProdCategory === 'Obat Dokter' && (
                                <div className="space-y-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                                    <p className="text-[12px] font-semibold text-[#111111]">
                                        Kelengkapan Label Dokter Hewan (Wajib Validasi Admin)
                                    </p>
                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                        <input
                                            type="text"
                                            value={doctorLabelNumber}
                                            onChange={(e) => setDoctorLabelNumber(e.target.value)}
                                            placeholder="No. Label (VET-RX-2026-...)"
                                            className="min-h-[38px] w-full rounded-xl bg-white px-3 text-[12.5px] text-[#111111] border border-[#E5E5E5]"
                                        />
                                        <input
                                            type="text"
                                            value={verifiedDoctorName}
                                            onChange={(e) => setVerifiedDoctorName(e.target.value)}
                                            placeholder="Nama Dokter Penanggung Jawab"
                                            className="min-h-[38px] w-full rounded-xl bg-white px-3 text-[12.5px] text-[#111111] border border-[#E5E5E5]"
                                        />
                                    </div>
                                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#CCCCCC] bg-white px-3 py-2.5 text-[12px]">
                                        <span className="flex min-w-0 items-center gap-2 text-[#111111]">
                                            <PaperclipIcon className="h-4 w-4 shrink-0" />
                                            <span className="truncate font-medium">
                                                {labelImageName || 'Unggah Foto Kemasan Label Dokter (JPG/PNG)'}
                                            </span>
                                        </span>
                                        <input
                                            type="file"
                                            accept="image/*,.pdf"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0] || null;
                                                setLabelImageFile(file);
                                                setLabelImageName(file?.name || '');
                                            }}
                                            className="sr-only"
                                        />
                                    </label>
                                    <input
                                        type="text"
                                        value={activeIngredients}
                                        onChange={(e) => setActiveIngredients(e.target.value)}
                                        placeholder="Kandungan aktif (misal: Miconazole nitrate 2%)"
                                        className="min-h-[38px] w-full rounded-xl bg-white px-3 text-[12.5px] text-[#111111] border border-[#E5E5E5]"
                                    />
                                    <textarea
                                        rows={2}
                                        value={dosageInstruction}
                                        onChange={(e) => setDosageInstruction(e.target.value)}
                                        placeholder="Dosis anjuran & aturan pakai"
                                        className="w-full rounded-xl bg-white p-2.5 text-[12.5px] text-[#111111] border border-[#E5E5E5]"
                                    />
                                    <textarea
                                        rows={2}
                                        value={medicineWarnings}
                                        onChange={(e) => setMedicineWarnings(e.target.value)}
                                        placeholder="Peringatan & kontraindikasi"
                                        className="w-full rounded-xl bg-white p-2.5 text-[12.5px] text-[#111111] border border-[#E5E5E5]"
                                    />
                                </div>
                            )}

                            <p className="rounded-xl bg-[#F5F5F5] p-3 text-[11px] text-[#595959]">
                                {isMedicineSeller
                                    ? 'Aturan Obat Hewan: Produk Obat Dokter hanya tayang di katalog publik setelah label kemasan lolos validasi Admin.'
                                    : 'Batasan sistem: Penjual umum hanya dapat menambahkan produk non-obat. Kategori Obat Dokter hanya tersedia pada portal Penjual Obat Terverifikasi.'}
                            </p>

                            {addProdError && <p className="text-[12px] text-[#991B1B]">{addProdError}</p>}

                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setAddProductOpen(false)}
                                    className="min-h-[42px] rounded-xl border border-[#E5E5E5] px-5 text-[13px] font-medium text-[#111111]"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    className="min-h-[42px] rounded-xl bg-[#18181B] px-6 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                                >
                                    {newProdCategory === 'Obat Dokter' ? 'Ajukan Validasi Admin' : 'Simpan ke Katalog'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Product Modal */}
            {editProductTarget && (
                <div
                    role="dialog"
                    aria-label="Edit Produk Toko"
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4"
                >
                    <div className="my-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-6">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                            <h2 className="text-[16px] font-semibold text-[#111111]">
                                Edit Produk ({editProductTarget.name})
                            </h2>
                            <button
                                type="button"
                                onClick={() => setEditProductTarget(null)}
                                aria-label="Tutup form edit produk"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5]"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateProduct} className="mt-4 space-y-3.5">
                            <div>
                                <label htmlFor="edit-prod-name" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Nama Produk
                                </label>
                                <input
                                    id="edit-prod-name"
                                    type="text"
                                    value={editProdForm.name}
                                    onChange={(e) => setEditProdForm((p) => ({ ...p, name: e.target.value }))}
                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="edit-prod-cat" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Kategori
                                    </label>
                                    <select
                                        id="edit-prod-cat"
                                        value={editProdForm.category}
                                        onChange={(e) => setEditProdForm((p) => ({ ...p, category: e.target.value }))}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                    >
                                        {isMedicineSeller && <option value="Obat Dokter">Obat Dokter</option>}
                                        <option value="Makanan">Makanan</option>
                                        <option value="Perlengkapan">Perlengkapan</option>
                                        <option value="Aksesoris">Aksesoris</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="edit-prod-pet" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Jenis Hewan
                                    </label>
                                    <select
                                        id="edit-prod-pet"
                                        value={editProdForm.petType}
                                        onChange={(e) => setEditProdForm((p) => ({ ...p, petType: e.target.value }))}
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

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="edit-prod-price" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Harga (Rp)
                                    </label>
                                    <input
                                        id="edit-prod-price"
                                        type="number"
                                        value={editProdForm.price}
                                        onChange={(e) => setEditProdForm((p) => ({ ...p, price: e.target.value }))}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="edit-prod-stock" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Stok (unit)
                                    </label>
                                    <input
                                        id="edit-prod-stock"
                                        type="number"
                                        value={editProdForm.stock}
                                        onChange={(e) => setEditProdForm((p) => ({ ...p, stock: e.target.value }))}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="edit-prod-desc" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                    Deskripsi Produk
                                </label>
                                <textarea
                                    id="edit-prod-desc"
                                    rows={2}
                                    value={editProdForm.description}
                                    onChange={(e) => setEditProdForm((p) => ({ ...p, description: e.target.value }))}
                                    className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div>
                                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#CCCCCC] bg-[#FAFAFA] px-3 py-2.5 text-[12px]">
                                    <span className="flex min-w-0 items-center gap-2 text-[#111111]">
                                        <PaperclipIcon className="h-4 w-4 shrink-0" />
                                        <span className="truncate font-medium">
                                            {editProdForm.imageFile?.name || 'Ganti foto produk (opsional)'}
                                        </span>
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) =>
                                            setEditProdForm((p) => ({ ...p, imageFile: e.target.files?.[0] || null }))
                                        }
                                        className="sr-only"
                                    />
                                </label>
                            </div>

                            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#111111]">
                                <input
                                    type="checkbox"
                                    checked={editProdForm.isActive}
                                    onChange={(e) => setEditProdForm((p) => ({ ...p, isActive: e.target.checked }))}
                                    className="h-4 w-4 accent-[#111111]"
                                />
                                <span>Tampilkan produk di katalog publik</span>
                            </label>

                            {editProdError && <p className="text-[12px] text-[#991B1B]">{editProdError}</p>}

                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setEditProductTarget(null)}
                                    className="min-h-[42px] rounded-xl border border-[#E5E5E5] px-5 text-[13px] font-medium text-[#111111]"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={isUpdatingProduct}
                                    className="min-h-[42px] rounded-xl bg-[#18181B] px-6 text-[13px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                >
                                    {isUpdatingProduct ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {logoutConfirmOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Konfirmasi Keluar Akun"
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
                >
                    <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
                        <div>
                            <h2 className="text-[17px] font-bold text-[#111111]">Yakin mau keluar dari akun?</h2>
                            <p className="mt-1.5 text-[13px] leading-relaxed text-[#595959]">
                                Anda akan keluar dari dashboard penjual dan perlu login kembali untuk mengakses panel toko.
                            </p>
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setLogoutConfirmOpen(false)}
                                className="min-h-[40px] rounded-xl border border-[#E5E5E5] bg-white px-4 text-[12.5px] font-medium text-[#111111] hover:border-[#111111]"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setLogoutConfirmOpen(false);
                                    if (onLogout) onLogout();
                                    onNavigatePath('/');
                                }}
                                className="min-h-[40px] rounded-xl bg-[#991B1B] px-5 text-[12.5px] font-semibold text-white hover:bg-[#7F1D1D]"
                            >
                                Ya, Keluar Akun
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
