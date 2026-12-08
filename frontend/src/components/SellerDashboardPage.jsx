import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '../data/animoraData';
import {
    ArrowLeftIcon,
    BagIcon,
    BellIcon,
    ChevronDownIcon,
    CloseIcon,
    GridIcon,
    HistoryIcon,
    HomeIcon,
    SearchIcon,
    UserIcon,
} from './Icons';
import { ProductVisual } from './ProductVisuals';
import { BuyerAvatarTile, SellerBannerVisual } from './SellerDashboardVisuals';

const WEEKLY_SALES = [
    { label: 'Sen', value: 840000, orders: 4 },
    { label: 'Sel', value: 1280000, orders: 6 },
    { label: 'Rab', value: 1120000, orders: 5 },
    { label: 'Kam', value: 1640000, orders: 7 },
    { label: 'Jum', value: 1390000, orders: 6 },
    { label: 'Sab', value: 1920000, orders: 9 },
    { label: 'Min', value: 2240000, orders: 10 },
];

const MONTHLY_SALES = [
    { label: 'Mgg 1', value: 4850000, orders: 22 },
    { label: 'Mgg 2', value: 5620000, orders: 26 },
    { label: 'Mgg 3', value: 5190000, orders: 24 },
    { label: 'Mgg 4', value: 6940000, orders: 31 },
    { label: 'Mgg 5', value: 7420000, orders: 34 },
];

const INITIAL_ORDERS = [
    {
        id: 'ORD-2401',
        buyerName: 'Rina Kusuma',
        initials: 'RK',
        petType: 'Kucing',
        productName: 'NutriCare Indoor Kucing 2kg',
        qty: 2,
        total: 490000,
        status: 'Menunggu Proses',
        date: 'Hari ini, 14:20',
        tracking: '',
    },
    {
        id: 'ORD-2402',
        buyerName: 'Dimas Pratama',
        initials: 'DP',
        petType: 'Anjing',
        productName: 'Kasur Linen Bulat Minimalis',
        qty: 1,
        total: 399000,
        status: 'Menunggu Proses',
        date: 'Hari ini, 11:05',
        tracking: '',
    },
    {
        id: 'ORD-2398',
        buyerName: 'Salsa Wijaya',
        initials: 'SW',
        petType: 'Kucing',
        productName: 'Sisir Grooming Kayu Bulu Halus',
        qty: 1,
        total: 110000,
        status: 'Dikirim',
        date: 'Kemarin',
        tracking: 'JNE-88341209',
    },
    {
        id: 'ORD-2395',
        buyerName: 'Bima Saputra',
        initials: 'BS',
        petType: 'Anjing',
        productName: 'ProDigest Pakan Anjing Sensitif 3kg',
        qty: 1,
        total: 315000,
        status: 'Selesai',
        date: '2 hari lalu',
        tracking: 'SICEPAT-441022',
    },
];

function SalesLineChart({ data }) {
    const [activeIdx, setActiveIdx] = useState(Math.min(3, data.length - 1));
    const safeIdx = Math.min(activeIdx, data.length - 1);

    const width = 620;
    const height = 160;
    const padX = 28;
    const padY = 26;
    const maxVal = Math.max(...data.map((d) => d.value), 1);
    const minVal = Math.min(...data.map((d) => d.value)) * 0.72;

    const points = data.map((d, i) => {
        const x = padX + (i * (width - padX * 2)) / Math.max(data.length - 1, 1);
        const norm = (d.value - minVal) / Math.max(maxVal - minVal, 1);
        const y = height - padY - norm * (height - padY * 2);
        return { ...d, x, y };
    });

    // Smooth cubic path through points
    const pathD = points.reduce((acc, pt, idx, arr) => {
        if (idx === 0) return `M ${pt.x} ${pt.y}`;
        const prev = arr[idx - 1];
        const midX = (prev.x + pt.x) / 2;
        return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');

    const activePoint = points[safeIdx] || points[0];

    return (
        <div>
            <div className="relative w-full">
                <svg viewBox={`0 0 ${width} ${height + 24}`} className="h-44 w-full overflow-visible" role="img" aria-label="Grafik penjualan produk toko">
                    {/* Subtle horizontal guide lines */}
                    <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#F0F0F0" strokeDasharray="4 4" />
                    <line x1={padX} y1={height / 2} x2={width - padX} y2={height / 2} stroke="#F0F0F0" strokeDasharray="4 4" />
                    <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#F0F0F0" />

                    {/* Smooth curve */}
                    <path d={pathD} fill="none" stroke="#1F2937" strokeWidth="2.4" strokeLinecap="round" />

                    {/* Data points */}
                    {points.map((pt, i) => {
                        const isActive = i === safeIdx;
                        return (
                            <g key={pt.label}>
                                <text
                                    x={pt.x}
                                    y={height + 14}
                                    textAnchor="middle"
                                    fill={isActive ? '#111111' : '#737373'}
                                    fontSize="11"
                                    fontWeight={isActive ? '600' : '400'}
                                >
                                    {pt.label}
                                </text>
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isActive ? 5.5 : 3.5}
                                    fill={isActive ? '#111111' : '#FFFFFF'}
                                    stroke="#111111"
                                    strokeWidth="2"
                                    className="cursor-pointer"
                                    onClick={() => setActiveIdx(i)}
                                />
                            </g>
                        );
                    })}

                    {/* Floating dark value tooltip above active point (matching "1.2k" pill in photo) */}
                    {activePoint && (
                        <g transform={`translate(${Math.min(Math.max(activePoint.x, 76), width - 76)}, ${Math.max(activePoint.y - 26, 14)})`}>
                            <rect x="-56" y="-13" width="112" height="24" rx="7" fill="#111111" />
                            <text x="0" y="3" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="600">
                                {formatRupiah(activePoint.value)}
                            </text>
                        </g>
                    )}
                </svg>
            </div>
            <p className="mt-1 text-[12px] text-[#595959]">
                Titik terpilih ({activePoint?.label}): <strong className="text-[#111111]">{formatRupiah(activePoint?.value)}</strong> dari {activePoint?.orders} pesanan.
            </p>
        </div>
    );
}

export default function SellerDashboardPage({
    allProducts,
    currentUser,
    onAddSellerProduct,
    onNavigatePath,
    onLogout,
}) {
    const [activeSection, setActiveSection] = useState('overview'); // 'overview' | 'products' | 'orders' | 'settings'
    const [searchQuery, setSearchQuery] = useState('');
    const [chartPeriod, setChartPeriod] = useState('weekly');
    const [orders, setOrders] = useState(INITIAL_ORDERS);

    // Store profile settings
    const [storeProfile, setStoreProfile] = useState({
        name: currentUser?.name || 'PawPantry Official',
        city: 'Bandung',
        description: 'Menyediakan pakan kucing, anjing, kandang, dan perlengkapan harian terkurasi.',
    });
    const [settingsNotice, setSettingsNotice] = useState('');

    // Add Product modal/drawer state (non-medicine enforced per sistem.md)
    const [addProductOpen, setAddProductOpen] = useState(false);
    const [newProdName, setNewProdName] = useState('');
    const [newProdCategory, setNewProdCategory] = useState('Makanan');
    const [newProdPet, setNewProdPet] = useState('Kucing');
    const [newProdPrice, setNewProdPrice] = useState('');
    const [newProdStock, setNewProdStock] = useState('10');
    const [newProdDesc, setNewProdDesc] = useState('');
    const [addProdError, setAddProdError] = useState('');

    useEffect(() => {
        if (!addProductOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setAddProductOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [addProductOpen]);

    // Only non-medicine products belong to regular Seller role
    const sellerProducts = useMemo(() => {
        return allProducts.filter((p) => !p.isMedicine);
    }, [allProducts]);

    const filteredProducts = useMemo(() => {
        if (!searchQuery.trim()) return sellerProducts;
        const q = searchQuery.toLowerCase();
        return sellerProducts.filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                p.petType.toLowerCase().includes(q)
        );
    }, [sellerProducts, searchQuery]);

    const filteredOrders = useMemo(() => {
        if (!searchQuery.trim()) return orders;
        const q = searchQuery.toLowerCase();
        return orders.filter(
            (o) =>
                o.id.toLowerCase().includes(q) ||
                o.buyerName.toLowerCase().includes(q) ||
                o.productName.toLowerCase().includes(q)
        );
    }, [orders, searchQuery]);

    const pendingOrdersCount = orders.filter((o) => o.status === 'Menunggu Proses').length;
    const totalSoldUnits = orders.reduce((sum, o) => sum + o.qty, 0);
    const topThreeProducts = filteredProducts.slice(0, 3);

    const handleAdvanceOrder = (orderId) => {
        setOrders((prev) =>
            prev.map((o) => {
                if (o.id !== orderId) return o;
                if (o.status === 'Menunggu Proses') {
                    return { ...o, status: 'Dikirim', tracking: `ANM-${Math.floor(100000 + Math.random() * 900000)}` };
                }
                if (o.status === 'Dikirim') {
                    return { ...o, status: 'Selesai' };
                }
                return o;
            })
        );
    };

    const handleCreateProduct = (e) => {
        e.preventDefault();
        if (!newProdName.trim() || !newProdPrice || Number(newProdPrice) <= 0) {
            setAddProdError('Mohon isi nama produk dan harga jual yang valid.');
            return;
        }

        const visualByCategory =
            newProdCategory === 'Makanan'
                ? newProdPet === 'Anjing'
                    ? 'food-dog'
                    : 'food-cat'
                : newProdCategory === 'Aksesoris'
                  ? 'collar-sage'
                  : 'bed-linen';

        const created = {
            id: `prod-seller-${Date.now()}`,
            slug: `produk-${Date.now()}`,
            name: newProdName.trim(),
            description:
                newProdDesc.trim() ||
                `${newProdName.trim()} untuk kebutuhan harian ${newProdPet.toLowerCase()} dari ${storeProfile.name}.`,
            price: Number(newProdPrice),
            category: newProdCategory,
            petType: newProdPet,
            sellerName: storeProfile.name,
            sellerType: 'Penjual Perlengkapan',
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
        setAddProdError('');
        setAddProductOpen(false);
        setActiveSection('products');
    };

    const railNav = [
        { id: 'overview', label: 'Ringkasan Toko', icon: HomeIcon },
        { id: 'products', label: 'Produk Toko', icon: GridIcon },
        { id: 'orders', label: 'Pesanan Masuk', icon: BagIcon },
        { id: 'settings', label: 'Pengaturan Toko', icon: HistoryIcon },
    ];

    return (
        <div className="min-h-[100dvh] w-full bg-[#FAFAFA] p-3 text-[#111111] sm:p-4 lg:p-5">
            <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-[1360px] flex-col gap-5 lg:flex-row">
                {/* Left Vertical Black Pill Rail (matching reference image) */}
                <aside
                    aria-label="Navigasi Dashboard Penjual"
                    className="flex shrink-0 items-center justify-between rounded-[22px] bg-[#111111] px-4 py-3 text-white lg:w-[74px] lg:flex-col lg:px-0 lg:py-5"
                >
                    <button
                        type="button"
                        onClick={() => onNavigatePath('/')}
                        title="Kembali ke Beranda Animora"
                        aria-label="Kembali ke Beranda Animora"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[17px] font-bold text-[#111111] transition-transform hover:scale-105"
                    >
                        A
                    </button>

                    <nav className="flex items-center gap-2 lg:flex-col lg:gap-3 lg:w-full">
                        {railNav.map((item) => {
                            const IconComp = item.icon;
                            const isActive = activeSection === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setActiveSection(item.id)}
                                    aria-label={item.label}
                                    title={item.label}
                                    className={`relative flex h-11 w-11 items-center justify-center transition-colors lg:h-12 lg:w-full ${
                                        isActive
                                            ? 'rounded-xl bg-[#FAFAFA] text-[#111111] lg:ml-2.5 lg:w-[calc(100%-10px)] lg:rounded-l-2xl lg:rounded-r-none'
                                            : 'rounded-xl text-[#A3A3A3] hover:text-white'
                                    }`}
                                >
                                    <IconComp className="h-[19px] w-[19px]" />
                                </button>
                            );
                        })}
                    </nav>

                    <button
                        type="button"
                        onClick={() => {
                            if (onLogout) onLogout();
                            onNavigatePath('/');
                        }}
                        title="Keluar & Kembali ke Etalase"
                        aria-label="Keluar & Kembali ke Etalase"
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A3A3A3] transition-colors hover:bg-white/10 hover:text-white"
                    >
                        <ArrowLeftIcon className="h-[18px] w-[18px]" />
                    </button>
                </aside>

                {/* Main Content + Right Rail */}
                <div className="flex min-w-0 flex-1 flex-col gap-5">
                    {/* Top Dashboard Header Bar */}
                    <header className="flex flex-wrap items-center justify-between gap-4">
                        <div className="relative min-w-[220px] flex-1 max-w-md">
                            <label htmlFor="seller-search" className="sr-only">
                                Cari produk atau pesanan toko
                            </label>
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                            <input
                                id="seller-search"
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari produk atau nomor pesanan..."
                                className="min-h-[44px] w-full rounded-2xl border border-[#EAEAEA] bg-white pr-4 pl-11 text-[13px] text-[#111111] placeholder:text-[#737373]"
                            />
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/')}
                                className="hidden min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111] sm:inline-flex"
                            >
                                <span>Lihat Etalase</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveSection('orders')}
                                aria-label={`Pesanan menunggu proses: ${pendingOrdersCount}`}
                                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#111111]"
                            >
                                <BellIcon className="h-4 w-4" />
                                {pendingOrdersCount > 0 && (
                                    <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-semibold text-white">
                                        {pendingOrdersCount}
                                    </span>
                                )}
                            </button>

                            <div className="flex items-center gap-2.5 pl-1">
                                <div className="text-right">
                                    <p className="text-[13px] font-semibold text-[#111111]">{storeProfile.name}</p>
                                    <p className="text-[11px] text-[#595959]">Penjual Perlengkapan</p>
                                </div>
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-[13px] font-semibold text-white">
                                    {storeProfile.name
                                        .split(' ')
                                        .slice(0, 2)
                                        .map((w) => w[0])
                                        .join('')
                                        .toUpperCase()}
                                </span>
                            </div>
                        </div>
                    </header>

                    {/* Body Grid: Main Workspace + Right Summary Rail */}
                    <div className="grid flex-1 grid-cols-1 gap-5 xl:grid-cols-[1fr_330px]">
                        {/* Left/Center Column */}
                        <main className="min-w-0 space-y-5">
                            {activeSection === 'overview' && (
                                <>
                                    {/* Hero Greeting Card (matching "Hi John Doe" card) */}
                                    <section className="flex flex-col items-center justify-between gap-6 rounded-[24px] border border-[#EAEAEA] bg-white px-6 py-6 sm:flex-row sm:px-8">
                                        <div className="max-w-md">
                                            <h1 className="text-[26px] font-bold tracking-tight text-[#111111] sm:text-[30px]">
                                                Halo, {storeProfile.name}.
                                            </h1>
                                            <p className="mt-2.5 text-[14px] leading-relaxed text-[#595959]">
                                                Kelola produk makanan, kandang, dan aksesoris hewan dengan rapi. Pantau stok dan selesaikan pesanan pelanggan hari ini.
                                            </p>
                                            <div className="mt-5 flex flex-wrap gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setAddProductOpen(true)}
                                                    className="min-h-[42px] rounded-xl bg-[#111111] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#2B2B2B]"
                                                >
                                                    Tambah Produk
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveSection('products')}
                                                    className="min-h-[42px] rounded-xl border border-[#E5E5E5] bg-white px-5 py-2 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                                >
                                                    Lihat Semua Produk
                                                </button>
                                            </div>
                                        </div>

                                        <div className="w-full max-w-[270px] shrink-0">
                                            <SellerBannerVisual className="h-auto w-full" />
                                        </div>
                                    </section>

                                    {/* Middle 3-Card Row (matching "Trending Blogs" with middle dark highlight card) */}
                                    <section aria-label="Produk unggulan toko">
                                        <div className="mb-3 flex items-center justify-between">
                                            <h2 className="text-[16px] font-semibold text-[#111111]">Produk Toko Teratas</h2>
                                            <button
                                                type="button"
                                                onClick={() => setActiveSection('products')}
                                                className="text-[12px] font-medium text-[#595959] hover:text-[#111111]"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                            {topThreeProducts.map((prod, idx) => {
                                                const isHighlighted = idx === 1;
                                                return (
                                                    <article
                                                        key={prod.id}
                                                        className={`flex flex-col justify-between rounded-[22px] border p-5 transition-colors ${
                                                            isHighlighted
                                                                ? 'border-[#111111] bg-[#111111] text-white'
                                                                : 'border-[#EAEAEA] bg-white text-[#111111]'
                                                        }`}
                                                    >
                                                        <div>
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span
                                                                    className={`text-[11px] font-medium ${
                                                                        isHighlighted ? 'text-[#D4D4D4]' : 'text-[#595959]'
                                                                    }`}
                                                                >
                                                                    {prod.category} · {prod.petType}
                                                                </span>
                                                            </div>
                                                            <h3 className="mt-2 line-clamp-1 text-[16px] font-semibold">
                                                                {prod.name}
                                                            </h3>
                                                            <p
                                                                className={`mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed ${
                                                                    isHighlighted ? 'text-[#D4D4D4]' : 'text-[#595959]'
                                                                }`}
                                                            >
                                                                {prod.description}
                                                            </p>
                                                        </div>

                                                        <div className="mt-4 flex items-center justify-between border-t border-current/10 pt-3 text-[12px]">
                                                            <span className="font-semibold">{formatRupiah(prod.price)}</span>
                                                            <span className={isHighlighted ? 'text-[#D4D4D4]' : 'text-[#595959]'}>
                                                                Stok: {prod.stock}
                                                            </span>
                                                        </div>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    </section>

                                    {/* Bottom Analytics Chart Card (matching "Analitics" + Weekly/Monthly toggle) */}
                                    <section className="rounded-[24px] border border-[#EAEAEA] bg-white p-6">
                                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                                            <div>
                                                <h2 className="text-[17px] font-semibold text-[#111111]">
                                                    Statistik Penjualan Toko
                                                </h2>
                                                <p className="text-[12px] text-[#595959]">
                                                    Total omzet produk non-obat ({chartPeriod === 'weekly' ? '7 hari terakhir' : '5 minggu terakhir'})
                                                </p>
                                            </div>

                                            <div className="inline-flex rounded-xl bg-[#F5F5F5] p-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setChartPeriod('weekly')}
                                                    className={`rounded-lg px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                                                        chartPeriod === 'weekly'
                                                            ? 'bg-[#111111] text-white'
                                                            : 'text-[#595959] hover:text-[#111111]'
                                                    }`}
                                                >
                                                    Mingguan
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setChartPeriod('monthly')}
                                                    className={`rounded-lg px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                                                        chartPeriod === 'monthly'
                                                            ? 'bg-[#111111] text-white'
                                                            : 'text-[#595959] hover:text-[#111111]'
                                                    }`}
                                                >
                                                    Bulanan
                                                </button>
                                            </div>
                                        </div>

                                        <SalesLineChart data={chartPeriod === 'weekly' ? WEEKLY_SALES : MONTHLY_SALES} />
                                    </section>
                                </>
                            )}

                            {activeSection === 'products' && (
                                <section className="rounded-[24px] border border-[#EAEAEA] bg-white p-6">
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                                        <div>
                                            <h1 className="text-[20px] font-bold text-[#111111]">Produk Toko (Non-Obat)</h1>
                                            <p className="mt-0.5 text-[13px] text-[#595959]">
                                                Role Penjual hanya dapat mengelola Makanan, Perlengkapan, dan Aksesoris hewan.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAddProductOpen(true)}
                                            className="min-h-[42px] rounded-full bg-[#111111] px-5 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                                        >
                                            + Tambah Produk
                                        </button>
                                    </div>

                                    {filteredProducts.length === 0 ? (
                                        <div className="py-12 text-center">
                                            <p className="text-[14px] font-semibold text-[#111111]">
                                                Produk tidak ditemukan
                                            </p>
                                            <p className="mt-1 text-[12px] text-[#595959]">
                                                Coba hapus kata kunci pencarian atau tambah produk baru.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="mt-4 divide-y divide-[#F0F0F0]">
                                            {filteredProducts.map((prod) => (
                                                <div key={prod.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                                                    <div className="flex min-w-0 items-center gap-3.5">
                                                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF]">
                                                            <ProductVisual type={prod.visual} className="h-full w-full" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="truncate text-[14px] font-semibold text-[#111111]">
                                                                {prod.name}
                                                            </p>
                                                            <p className="text-[12px] text-[#595959]">
                                                                {prod.category} · {prod.petType}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-6 text-[13px]">
                                                        <div className="text-right">
                                                            <p className="font-semibold text-[#111111]">
                                                                {formatRupiah(prod.price)}
                                                            </p>
                                                            <p className="text-[12px] text-[#595959]">Stok: {prod.stock} unit</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            )}

                            {activeSection === 'orders' && (
                                <section className="rounded-[24px] border border-[#EAEAEA] bg-white p-6">
                                    <div className="border-b border-[#F0F0F0] pb-4">
                                        <h1 className="text-[20px] font-bold text-[#111111]">Pesanan Masuk</h1>
                                        <p className="mt-0.5 text-[13px] text-[#595959]">
                                            Proses pesanan pelanggan dan perbarui status pengiriman.
                                        </p>
                                    </div>

                                    {filteredOrders.length === 0 ? (
                                        <div className="py-12 text-center">
                                            <p className="text-[14px] font-semibold text-[#111111]">Belum ada pesanan cocok</p>
                                        </div>
                                    ) : (
                                        <div className="mt-4 space-y-3">
                                            {filteredOrders.map((order) => (
                                                <div
                                                    key={order.id}
                                                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EAEAEA] p-4 sm:flex-row sm:items-center"
                                                >
                                                    <div>
                                                        <div className="flex items-center gap-2.5 text-[12px] text-[#595959]">
                                                            <span className="font-semibold text-[#111111]">{order.id}</span>
                                                            <span>·</span>
                                                            <span>{order.date}</span>
                                                        </div>
                                                        <p className="mt-1 text-[14px] font-semibold text-[#111111]">
                                                            {order.productName} ({order.qty}x)
                                                        </p>
                                                        <p className="text-[12px] text-[#595959]">
                                                            Pembeli: {order.buyerName} ({order.petType})
                                                            {order.tracking ? ` · Resi: ${order.tracking}` : ''}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-3">
                                                        <div className="text-left sm:text-right">
                                                            <p className="text-[14px] font-semibold text-[#111111]">
                                                                {formatRupiah(order.total)}
                                                            </p>
                                                            <p className="text-[12px] font-medium text-[#595959]">
                                                                {order.status}
                                                            </p>
                                                        </div>
                                                        {order.status !== 'Selesai' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleAdvanceOrder(order.id)}
                                                                className="min-h-[38px] shrink-0 rounded-full bg-[#111111] px-4 text-[12px] font-medium text-white hover:bg-[#2B2B2B]"
                                                            >
                                                                {order.status === 'Menunggu Proses'
                                                                    ? 'Kirim Pesanan'
                                                                    : 'Tandai Selesai'}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            )}

                            {activeSection === 'settings' && (
                                <section className="rounded-[24px] border border-[#EAEAEA] bg-white p-6">
                                    <h1 className="text-[20px] font-bold text-[#111111]">Pengaturan Toko Penjual</h1>
                                    <p className="mt-1 text-[13px] text-[#595959]">
                                        Perbarui identitas toko non-obat Anda yang tampil di katalog Animora.
                                    </p>

                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            setSettingsNotice('Perubahan profil toko disimpan sebagai pratinjau.');
                                        }}
                                        className="mt-5 max-w-lg space-y-4"
                                    >
                                        <div>
                                            <label htmlFor="store-name" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                                Nama Toko
                                            </label>
                                            <input
                                                id="store-name"
                                                type="text"
                                                value={storeProfile.name}
                                                onChange={(e) => setStoreProfile((prev) => ({ ...prev, name: e.target.value }))}
                                                className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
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
                                                onChange={(e) => setStoreProfile((prev) => ({ ...prev, city: e.target.value }))}
                                                className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                            />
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
                                            className="min-h-[42px] rounded-full bg-[#111111] px-6 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                                        >
                                            Simpan Perubahan
                                        </button>
                                    </form>
                                </section>
                            )}
                        </main>

                        {/* Right Rail Panel (matching right column in reference photo) */}
                        <aside aria-label="Ringkasan Aktivitas Toko" className="space-y-4 rounded-[24px] border border-[#EAEAEA] bg-[#F4F5F7] p-4 sm:p-5">
                            {/* 3 Stacked Stat Cards */}
                            <div className="space-y-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveSection('products')}
                                    className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left transition-colors hover:border-[#111111]"
                                >
                                    <div className="flex items-center gap-3.5">
                                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAECEF] text-[#111111]">
                                            <GridIcon className="h-5 w-5" />
                                        </span>
                                        <div>
                                            <p className="text-[12px] text-[#595959]">Produk Aktif</p>
                                            <p className="text-[20px] font-bold text-[#111111]">{sellerProducts.length}</p>
                                        </div>
                                    </div>
                                    <ChevronDownIcon className="h-4 w-4 -rotate-90 text-[#595959]" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveSection('orders')}
                                    className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left transition-colors hover:border-[#111111]"
                                >
                                    <div className="flex items-center gap-3.5">
                                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAECEF] text-[#111111]">
                                            <BagIcon className="h-5 w-5" />
                                        </span>
                                        <div>
                                            <p className="text-[12px] text-[#595959]">Pesanan Perlu Diproses</p>
                                            <p className="text-[20px] font-bold text-[#111111]">{pendingOrdersCount}</p>
                                        </div>
                                    </div>
                                    <ChevronDownIcon className="h-4 w-4 -rotate-90 text-[#595959]" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveSection('orders')}
                                    className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left transition-colors hover:border-[#111111]"
                                >
                                    <div className="flex items-center gap-3.5">
                                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAECEF] text-[#111111]">
                                            <UserIcon className="h-5 w-5" />
                                        </span>
                                        <div>
                                            <p className="text-[12px] text-[#595959]">Total Unit Terjual</p>
                                            <p className="text-[20px] font-bold text-[#111111]">{totalSoldUnits}</p>
                                        </div>
                                    </div>
                                    <ChevronDownIcon className="h-4 w-4 -rotate-90 text-[#595959]" />
                                </button>
                            </div>

                            {/* Recent Buyers Strip (matching "Followers" tile strip in photo) */}
                            <div className="pt-1">
                                <div className="mb-3 flex items-center justify-between">
                                    <h2 className="text-[14px] font-semibold text-[#111111]">Pembeli Terbaru</h2>
                                    <button
                                        type="button"
                                        onClick={() => setActiveSection('orders')}
                                        className="text-[12px] text-[#595959] hover:text-[#111111]"
                                    >
                                        Lihat Semua
                                    </button>
                                </div>

                                <div className="grid grid-cols-3 gap-2.5">
                                    {orders.slice(0, 3).map((ord, idx) => (
                                        <button
                                            key={ord.id}
                                            type="button"
                                            onClick={() => setActiveSection('orders')}
                                            className="group relative aspect-[4/4.3] overflow-hidden rounded-2xl text-left"
                                        >
                                            <BuyerAvatarTile
                                                initials={ord.initials}
                                                tone={idx === 0 ? 'dark' : idx === 1 ? 'slate' : 'light'}
                                                className="h-full w-full text-[18px]"
                                            />
                                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                                                <p className="truncate text-[11px] font-semibold text-white">
                                                    {ord.buyerName.split(' ')[0]}
                                                </p>
                                                <p className="truncate text-[10px] text-[#D4D4D4]">{ord.petType}</p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Bottom Action Card (matching "Buy Pro Account" card adapted to Seller role rules) */}
                            <div className="rounded-[22px] bg-white p-5 text-center">
                                <h3 className="text-[15px] font-semibold leading-snug text-[#111111]">
                                    Tambah Produk Perlengkapan atau Pakan Baru
                                </h3>
                                <p className="mt-1.5 text-[12px] leading-relaxed text-[#595959]">
                                    Kategori obat berlabel dokter diblokir di akun Penjual umum untuk keamanan hewan.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setAddProductOpen(true)}
                                    className="mt-4 min-h-[42px] w-full rounded-xl bg-[#111111] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#2B2B2B]"
                                >
                                    Tambah Produk Baru
                                </button>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>

            {/* Add Non-Medicine Product Modal */}
            {addProductOpen && (
                <div
                    role="dialog"
                    aria-label="Tambah Produk Toko Baru"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
                >
                    <div className="w-full max-w-lg rounded-2xl border border-[#E5E5E5] bg-white p-6">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                            <h2 className="text-[16px] font-semibold text-[#111111]">Tambah Produk Toko</h2>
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
                                    placeholder="Contoh: Snack Kucing Salmon 150g"
                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="prod-cat" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Kategori (Non-Obat)
                                    </label>
                                    <select
                                        id="prod-cat"
                                        value={newProdCategory}
                                        onChange={(e) => setNewProdCategory(e.target.value)}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                    >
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
                                    placeholder="Jelaskan bahan, ukuran, atau manfaat produk..."
                                    className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                                />
                            </div>

                            <p className="rounded-xl bg-[#F5F5F5] p-3 text-[11px] text-[#595959]">
                                Batasan sistem: Penjual umum hanya dapat menambahkan produk non-obat. Kategori Obat Dokter hanya tersedia pada portal Penjual Obat Terverifikasi.
                            </p>

                            {addProdError && <p className="text-[12px] text-[#991B1B]">{addProdError}</p>}

                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setAddProductOpen(false)}
                                    className="min-h-[42px] rounded-full border border-[#E5E5E5] px-5 text-[13px] font-medium text-[#111111]"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    className="min-h-[42px] rounded-full bg-[#111111] px-6 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                                >
                                    Simpan ke Katalog
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
