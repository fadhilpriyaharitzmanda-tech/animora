import React, { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, PET_TYPES, formatRupiah } from '../data/animoraData';
import {
    ArrowLeftIcon,
    BagIcon,
    CheckIcon,
    CloseIcon,
    FileTextIcon,
    GridIcon,
    ListChecksIcon,
    LockIcon,
    MedicalCrossIcon,
    MenuIcon,
    UsersIcon,
} from './Icons';

export default function AdminDashboardPage({
    currentUser,
    allProducts,
    adminQueues,
    adminMasters = null,
    onDecideStore,
    onDecideMedicine,
    onDecideExpert,
    onToggleProductActive,
    onResolveDispute,
    onProcessPayout,
    onCreateCategory,
    onCreatePetType,
    onNavigatePath,
    onLogout,
}) {
    const [activeSection, setActiveSection] = useState('verifications'); // 'verifications' | 'catalog' | 'transactions'
    const [verificationTab, setVerificationTab] = useState('stores'); // 'stores' | 'medicines' | 'experts'
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'decided'
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [rejectModal, setRejectModal] = useState(null); // { type, id, title }
    const [rejectReason, setRejectReason] = useState('');
    const [adminNotice, setAdminNotice] = useState('');
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

    const [categories, setCategories] = useState(CATEGORIES);
    const [petTypes, setPetTypes] = useState(PET_TYPES);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [newPetTypeName, setNewPetTypeName] = useState('');

    useEffect(() => {
        if (Array.isArray(adminMasters?.categories) && adminMasters.categories.length > 0) {
            setCategories(adminMasters.categories.map((c) => (typeof c === 'string' ? c : c.name)));
        }
        if (Array.isArray(adminMasters?.petTypes) && adminMasters.petTypes.length > 0) {
            setPetTypes(adminMasters.petTypes.map((p) => (typeof p === 'string' ? p : p.name)));
        }
    }, [adminMasters]);

    const pendingStoresCount = adminQueues.stores.filter((s) => s.status === 'pending').length;
    const pendingMedicinesCount = adminQueues.medicines.filter((m) => m.status === 'pending').length;
    const pendingExpertsCount = adminQueues.experts.filter((e) => e.status === 'pending').length;
    const totalPendingVerifications = pendingStoresCount + pendingMedicinesCount + pendingExpertsCount;
    const openDisputesCount = adminQueues.disputes.filter((d) => d.status === 'open').length;
    const pendingPayoutsCount = (adminQueues.payouts || []).filter((p) => p.status === 'pending').length;
    const escrowOrders = adminQueues.escrowOrders || [];
    const escrowSummary = adminQueues.escrowSummary || {
        paidHeldTotal: escrowOrders.reduce((s, o) => s + Number(o.amount || 0), 0),
        paidHeldCount: escrowOrders.length,
        pendingPayoutTotal: (adminQueues.payouts || [])
            .filter((p) => p.status === 'pending')
            .reduce((s, p) => s + Number(p.amount || 0), 0),
        pendingPayoutCount: pendingPayoutsCount,
        processedPayoutTotal: (adminQueues.payouts || [])
            .filter((p) => p.status === 'processed')
            .reduce((s, p) => s + Number(p.amount || 0), 0),
    };

    const filterByStatus = (items) => {
        if (statusFilter === 'pending') return items.filter((item) => item.status === 'pending');
        if (statusFilter === 'decided') return items.filter((item) => item.status !== 'pending');
        return items;
    };

    const visibleStores = useMemo(() => filterByStatus(adminQueues.stores), [adminQueues.stores, statusFilter]);
    const visibleMedicines = useMemo(
        () => filterByStatus(adminQueues.medicines),
        [adminQueues.medicines, statusFilter]
    );
    const visibleExperts = useMemo(() => filterByStatus(adminQueues.experts), [adminQueues.experts, statusFilter]);

    const handleConfirmReject = (e) => {
        e.preventDefault();
        if (!rejectModal || !rejectReason.trim()) return;
        if (rejectModal.type === 'store') {
            onDecideStore(rejectModal.id, 'rejected', rejectReason.trim());
        } else if (rejectModal.type === 'medicine') {
            onDecideMedicine(rejectModal.id, 'rejected', rejectReason.trim());
        } else if (rejectModal.type === 'expert') {
            onDecideExpert(rejectModal.id, 'rejected', rejectReason.trim());
        }
        setAdminNotice(`Pengajuan "${rejectModal.title}" ditolak dengan catatan revisi.`);
        setRejectReason('');
        setRejectModal(null);
    };

    const navItems = [
        {
            id: 'verifications',
            label: 'Antrean Verifikasi',
            icon: ListChecksIcon,
            badge: totalPendingVerifications,
        },
        { id: 'catalog', label: 'Katalog & Master', icon: GridIcon },
        { id: 'transactions', label: 'Komplain & Dana', icon: BagIcon, badge: openDisputesCount + pendingPayoutsCount },
    ];

    const currentSectionTitle =
        activeSection === 'verifications'
            ? 'Verifikasi Legalitas & Label Dokter'
            : activeSection === 'catalog'
              ? 'Kelola Master & Moderasi Katalog'
              : 'Monitoring Komplain & Pencairan Dana';

    return (
        <div className="flex min-h-[100dvh] w-full bg-[#FAFAFA] text-[#111111]">
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/35 lg:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            <aside
                aria-label="Navigasi Panel Admin"
                className={`fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col justify-between overflow-y-auto border-r border-[#EAEAEA] bg-[#111111] px-4 py-5 text-white transition-transform duration-200 lg:translate-x-0 ${
                    mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div>
                    <div className="flex items-center justify-between px-2 pb-6">
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/')}
                            className="inline-flex items-center gap-2"
                        >
                            <span className="text-[19px] font-bold tracking-tight text-white">animora</span>
                            <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                                Admin
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            aria-label="Tutup menu admin"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/75 lg:hidden"
                        >
                            <CloseIcon className="h-4 w-4" />
                        </button>
                    </div>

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
                                    className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3.5 text-[13px] transition-colors ${
                                        isActive
                                            ? 'bg-white font-semibold text-[#111111]'
                                            : 'font-medium text-white/75 hover:bg-white/10 hover:text-white'
                                    }`}
                                >
                                    <span className="flex items-center gap-3">
                                        <IconComp className="h-4 w-4" />
                                        <span>{item.label}</span>
                                    </span>
                                    {item.badge > 0 && (
                                        <span
                                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                                isActive ? 'bg-[#111111] text-white' : 'bg-white text-[#111111]'
                                            }`}
                                        >
                                            {item.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                <div className="space-y-3 border-t border-white/15 pt-4">
                    <button
                        type="button"
                        onClick={() => onNavigatePath('/')}
                        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-white/20"
                    >
                        <ArrowLeftIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Kembali ke Landing Page</span>
                    </button>

                    <div className="rounded-xl bg-white/5 p-2.5 space-y-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111]">
                                <LockIcon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-white">
                                    {currentUser?.name || 'Admin Verifikator'}
                                </p>
                                <p className="truncate text-[11px] text-white/65">
                                    {currentUser?.email || 'admin@animora.id'}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setLogoutConfirmOpen(true)}
                            className="flex min-h-[36px] w-full items-center justify-center rounded-lg border border-red-400/40 bg-red-500/15 px-3 text-[12px] font-semibold text-red-200 transition-colors hover:bg-red-500/25"
                        >
                            Keluar dari Akun
                        </button>
                    </div>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
                <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] bg-white px-5 py-3.5 lg:px-8">
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Buka navigasi admin"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] text-[#111111] lg:hidden"
                        >
                            <MenuIcon className="h-4 w-4" />
                        </button>
                        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px] text-[#737373]">
                            <button type="button" onClick={() => onNavigatePath('/')} className="hover:text-[#111111]">
                                Animora
                            </button>
                            <span>/</span>
                            <span>Panel Admin</span>
                            <span>/</span>
                            <span className="font-semibold text-[#111111]">
                                {navItems.find((n) => n.id === activeSection)?.label}
                            </span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Landing Page</span>
                            <span className="sm:hidden">Beranda</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/katalog')}
                            className="rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            Lihat Katalog Publik
                        </button>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-[1260px] flex-1 space-y-5 px-5 py-6 lg:px-8">
                    <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                        <div>
                            <p className="text-[12px] font-medium uppercase tracking-wider text-[#595959]">
                                Pusat Kendali &amp; Legalitas
                            </p>
                            <h1 className="mt-0.5 text-[24px] font-bold tracking-tight text-[#111111] sm:text-[28px]">
                                {currentSectionTitle}
                            </h1>
                        </div>
                        <span className="inline-flex w-fit items-center rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#595959]">
                            Total Antrean Menunggu: <strong className="ml-1 text-[#111111]">{totalPendingVerifications}</strong>
                        </span>
                    </section>

                    {adminNotice && (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-white px-4 py-3 text-[13px] text-[#111111]">
                            <span>{adminNotice}</span>
                            <button
                                type="button"
                                onClick={() => setAdminNotice('')}
                                className="text-[12px] font-semibold text-[#595959] hover:text-[#111111]"
                            >
                                Tutup
                            </button>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        {[
                            { label: 'Apotek Obat Pending', value: pendingStoresCount, icon: MedicalCrossIcon },
                            { label: 'Obat Label Pending', value: pendingMedicinesCount, icon: FileTextIcon },
                            { label: 'STRV Pakar Pending', value: pendingExpertsCount, icon: UsersIcon },
                            { label: 'Komplain Terbuka', value: openDisputesCount, icon: BagIcon },
                        ].map((stat) => {
                            const IconComp = stat.icon;
                            return (
                                <article key={stat.label} className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <div className="flex items-center justify-between text-[#595959]">
                                        <span className="text-[12px] font-medium">{stat.label}</span>
                                        <IconComp className="h-4 w-4 text-[#111111]" />
                                    </div>
                                    <p className="mt-2.5 text-[26px] font-bold tracking-tight text-[#111111] tabular-nums">
                                        {stat.value}
                                    </p>
                                </article>
                            );
                        })}
                    </div>

                    {activeSection === 'verifications' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                            <div className="flex flex-col justify-between gap-4 border-b border-[#F0F0F0] pb-4 lg:flex-row lg:items-center">
                                <div className="flex flex-wrap gap-1.5">
                                    {[
                                        { id: 'stores', label: `Penjual Obat (${pendingStoresCount})` },
                                        { id: 'medicines', label: `Obat Label Dokter (${pendingMedicinesCount})` },
                                        { id: 'experts', label: `Ahli Pakar (${pendingExpertsCount})` },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setVerificationTab(tab.id)}
                                            className={`min-h-[36px] rounded-full border px-4 text-[12px] font-medium transition-colors ${
                                                verificationTab === tab.id
                                                    ? 'border-[#111111] bg-[#111111] text-white'
                                                    : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    {[
                                        { id: 'all', label: 'Semua Status' },
                                        { id: 'pending', label: 'Pending' },
                                        { id: 'decided', label: 'Sudah Diputuskan' },
                                    ].map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setStatusFilter(f.id)}
                                            className={`min-h-[32px] rounded-full border px-3 text-[11.5px] font-medium transition-colors ${
                                                statusFilter === f.id
                                                    ? 'border-[#111111] bg-[#F5F5F5] font-semibold text-[#111111]'
                                                    : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                            }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {verificationTab === 'stores' && (
                                <div className="mt-4 space-y-3.5">
                                    {visibleStores.length === 0 ? (
                                        <p className="py-10 text-center text-[13px] text-[#595959]">
                                            Tidak ada pengajuan apotek pada filter ini.
                                        </p>
                                    ) : (
                                        visibleStores.map((store) => (
                                            <article
                                                key={store.id}
                                                className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 sm:p-5 lg:flex-row lg:items-center"
                                            >
                                                <div className="min-w-0 flex-1 space-y-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h2 className="text-[15px] font-bold text-[#111111]">
                                                            {store.storeName}
                                                        </h2>
                                                        <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                                                            {store.status}
                                                        </span>
                                                    </div>
                                                    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-[12px] sm:grid-cols-2">
                                                        <div>
                                                            <dt className="inline text-[#737373]">Pemilik: </dt>
                                                            <dd className="inline font-medium text-[#111111]">
                                                                {store.ownerName} ({store.email})
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="inline text-[#737373]">Kota: </dt>
                                                            <dd className="inline font-medium text-[#111111]">{store.city}</dd>
                                                        </div>
                                                        <div>
                                                            <dt className="inline text-[#737373]">Izin Apotek: </dt>
                                                            <dd className="inline font-mono font-semibold text-[#111111]">
                                                                {store.licenseNumber}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="inline text-[#737373]">Penanggung Jawab: </dt>
                                                            <dd className="inline font-medium text-[#111111]">
                                                                {store.vetSupervisor}
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    <p className="text-[11.5px] text-[#595959]">
                                                        Berkas:{' '}
                                                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[#111111] border border-[#E5E5E5]">
                                                            {store.documentName}
                                                        </span>{' '}
                                                        · Diajukan {store.submittedAt}
                                                    </p>
                                                    {store.note && (
                                                        <p className="text-[12px] text-[#595959]">Catatan Admin: {store.note}</p>
                                                    )}
                                                </div>

                                                {store.status === 'pending' && (
                                                    <div className="flex shrink-0 flex-wrap gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                onDecideStore(
                                                                    store.id,
                                                                    'verified',
                                                                    'Izin apotek & pengawasan dokter valid.'
                                                                );
                                                                setAdminNotice(
                                                                    `Apotek "${store.storeName}" berhasil diverifikasi.`
                                                                );
                                                            }}
                                                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            <CheckIcon className="h-3.5 w-3.5" />
                                                            <span>Setujui Apotek</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setRejectModal({
                                                                    type: 'store',
                                                                    id: store.id,
                                                                    title: store.storeName,
                                                                })
                                                            }
                                                            className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                                        >
                                                            Tolak
                                                        </button>
                                                    </div>
                                                )}
                                            </article>
                                        ))
                                    )}
                                </div>
                            )}

                            {verificationTab === 'medicines' && (
                                <div className="mt-4 space-y-3.5">
                                    {visibleMedicines.length === 0 ? (
                                        <p className="py-10 text-center text-[13px] text-[#595959]">
                                            Tidak ada pengajuan produk obat pada filter ini.
                                        </p>
                                    ) : (
                                        visibleMedicines.map((med) => (
                                            <article
                                                key={med.id}
                                                className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 sm:p-5 lg:flex-row lg:items-start"
                                            >
                                                <div className="min-w-0 flex-1 space-y-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h2 className="text-[15px] font-bold text-[#111111]">
                                                            {med.productName}
                                                        </h2>
                                                        <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                                                            {med.status}
                                                        </span>
                                                    </div>
                                                    <p className="text-[12.5px] text-[#595959]">
                                                        Apotek: <strong className="text-[#111111]">{med.storeName}</strong> ·
                                                        Hewan: {med.petType} · Harga:{' '}
                                                        <strong className="text-[#111111]">{formatRupiah(med.price)}</strong>
                                                    </p>
                                                    <dl className="grid grid-cols-1 gap-2 rounded-xl border border-[#EAEAEA] bg-white p-3.5 text-[12px] text-[#595959] sm:grid-cols-2">
                                                        <div>
                                                            <dt className="font-semibold text-[#111111]">Nomor Label Dokter</dt>
                                                            <dd className="mt-0.5 font-mono">
                                                                {med.doctorLabelNumber} ({med.verifiedDoctorName})
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="font-semibold text-[#111111]">Foto Kemasan Label</dt>
                                                            <dd className="mt-0.5 font-mono">{med.labelImageName}</dd>
                                                        </div>
                                                        <div className="sm:col-span-2">
                                                            <dt className="font-semibold text-[#111111]">Kandungan Aktif</dt>
                                                            <dd className="mt-0.5">{med.activeIngredients}</dd>
                                                        </div>
                                                        <div className="sm:col-span-2">
                                                            <dt className="font-semibold text-[#111111]">Dosis &amp; Peringatan</dt>
                                                            <dd className="mt-0.5">
                                                                {med.dosage} · {med.warning}
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    {med.note && (
                                                        <p className="text-[12px] text-[#595959]">Catatan Admin: {med.note}</p>
                                                    )}
                                                </div>

                                                {med.status === 'pending' && (
                                                    <div className="flex shrink-0 flex-wrap gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                onDecideMedicine(
                                                                    med.id,
                                                                    'approved',
                                                                    'Label dokter dan aturan dosis lengkap.'
                                                                );
                                                                setAdminNotice(
                                                                    `Obat "${med.productName}" disetujui dan langsung tayang di katalog publik.`
                                                                );
                                                            }}
                                                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            <CheckIcon className="h-3.5 w-3.5" />
                                                            <span>Setujui Tayang</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setRejectModal({
                                                                    type: 'medicine',
                                                                    id: med.id,
                                                                    title: med.productName,
                                                                })
                                                            }
                                                            className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                                        >
                                                            Tolak
                                                        </button>
                                                    </div>
                                                )}
                                            </article>
                                        ))
                                    )}
                                </div>
                            )}

                            {verificationTab === 'experts' && (
                                <div className="mt-4 space-y-3.5">
                                    {visibleExperts.length === 0 ? (
                                        <p className="py-10 text-center text-[13px] text-[#595959]">
                                            Tidak ada pengajuan ahli pakar pada filter ini.
                                        </p>
                                    ) : (
                                        visibleExperts.map((exp) => (
                                            <article
                                                key={exp.id}
                                                className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 sm:p-5 lg:flex-row lg:items-center"
                                            >
                                                <div className="min-w-0 flex-1 space-y-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h2 className="text-[15px] font-bold text-[#111111]">{exp.name}</h2>
                                                        <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                                                            {exp.status}
                                                        </span>
                                                    </div>
                                                    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-[12px] sm:grid-cols-2">
                                                        <div>
                                                            <dt className="inline text-[#737373]">Spesialisasi: </dt>
                                                            <dd className="inline font-medium text-[#111111]">{exp.specialty}</dd>
                                                        </div>
                                                        <div>
                                                            <dt className="inline text-[#737373]">Fokus Hewan: </dt>
                                                            <dd className="inline font-medium text-[#111111]">{exp.petFocus}</dd>
                                                        </div>
                                                        <div>
                                                            <dt className="inline text-[#737373]">Nomor STRV: </dt>
                                                            <dd className="inline font-mono font-semibold text-[#111111]">
                                                                {exp.licenseNumber}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="inline text-[#737373]">Tarif: </dt>
                                                            <dd className="inline font-medium text-[#111111]">
                                                                Chat {formatRupiah(exp.chatRate)} · Hire {formatRupiah(exp.hireRate)}
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    <p className="text-[11.5px] text-[#595959]">
                                                        Berkas:{' '}
                                                        <span className="rounded border border-[#E5E5E5] bg-white px-2 py-0.5 font-mono text-[#111111]">
                                                            {exp.documentName}
                                                        </span>{' '}
                                                        · Diajukan {exp.submittedAt}
                                                    </p>
                                                    {exp.note && (
                                                        <p className="text-[12px] text-[#595959]">Catatan Admin: {exp.note}</p>
                                                    )}
                                                </div>

                                                {exp.status === 'pending' && (
                                                    <div className="flex shrink-0 flex-wrap gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                onDecideExpert(
                                                                    exp.id,
                                                                    'verified',
                                                                    'STRV aktif terverifikasi dan tampil di direktori pakar.'
                                                                );
                                                                setAdminNotice(
                                                                    `Profil "${exp.name}" berhasil diverifikasi dan tampil di direktori Pakar.`
                                                                );
                                                            }}
                                                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            <CheckIcon className="h-3.5 w-3.5" />
                                                            <span>Verifikasi Pakar</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setRejectModal({
                                                                    type: 'expert',
                                                                    id: exp.id,
                                                                    title: exp.name,
                                                                })
                                                            }
                                                            className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                                        >
                                                            Tolak
                                                        </button>
                                                    </div>
                                                )}
                                            </article>
                                        ))
                                    )}
                                </div>
                            )}
                        </section>
                    )}

                    {activeSection === 'catalog' && (
                        <div className="space-y-5">
                            <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                    <h2 className="text-[16px] font-bold text-[#111111]">Master Kategori Produk</h2>
                                    <div className="mt-3.5 flex flex-wrap gap-2">
                                        {categories.map((cat) => (
                                            <span
                                                key={cat}
                                                className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-1.5 text-[12px] font-medium text-[#111111]"
                                            >
                                                {cat}
                                            </span>
                                        ))}
                                    </div>
                                    <form
                                        onSubmit={async (e) => {
                                            e.preventDefault();
                                            const trimmed = newCategoryName.trim();
                                            if (!trimmed) return;
                                            if (!categories.includes(trimmed)) {
                                                const res = onCreateCategory ? await onCreateCategory(trimmed) : { ok: true };
                                                if (res?.ok !== false) {
                                                    setCategories((prev) =>
                                                        prev.includes(trimmed) ? prev : [...prev, trimmed]
                                                    );
                                                    setAdminNotice(`Kategori "${trimmed}" ditambahkan.`);
                                                } else {
                                                    setAdminNotice(res?.message || 'Gagal menambah kategori.');
                                                }
                                            }
                                            setNewCategoryName('');
                                        }}
                                        className="mt-4 flex gap-2"
                                    >
                                        <input
                                            type="text"
                                            value={newCategoryName}
                                            onChange={(e) => setNewCategoryName(e.target.value)}
                                            placeholder="Tambah kategori baru..."
                                            className="min-h-[40px] flex-1 rounded-xl bg-[#F5F5F5] px-3.5 text-[12.5px]"
                                        />
                                        <button
                                            type="submit"
                                            className="min-h-[40px] rounded-xl bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                        >
                                            Tambah
                                        </button>
                                    </form>
                                </article>

                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                    <h2 className="text-[16px] font-bold text-[#111111]">Master Jenis Hewan</h2>
                                    <div className="mt-3.5 flex flex-wrap gap-2">
                                        {petTypes.map((pet) => (
                                            <span
                                                key={pet}
                                                className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-1.5 text-[12px] font-medium text-[#111111]"
                                            >
                                                {pet}
                                            </span>
                                        ))}
                                    </div>
                                    <form
                                        onSubmit={async (e) => {
                                            e.preventDefault();
                                            const trimmed = newPetTypeName.trim();
                                            if (!trimmed) return;
                                            if (!petTypes.includes(trimmed)) {
                                                const res = onCreatePetType ? await onCreatePetType(trimmed) : { ok: true };
                                                if (res?.ok !== false) {
                                                    setPetTypes((prev) =>
                                                        prev.includes(trimmed) ? prev : [...prev, trimmed]
                                                    );
                                                    setAdminNotice(`Jenis hewan "${trimmed}" ditambahkan.`);
                                                } else {
                                                    setAdminNotice(res?.message || 'Gagal menambah jenis hewan.');
                                                }
                                            }
                                            setNewPetTypeName('');
                                        }}
                                        className="mt-4 flex gap-2"
                                    >
                                        <input
                                            type="text"
                                            value={newPetTypeName}
                                            onChange={(e) => setNewPetTypeName(e.target.value)}
                                            placeholder="Tambah jenis hewan (misal: Reptil)..."
                                            className="min-h-[40px] flex-1 rounded-xl bg-[#F5F5F5] px-3.5 text-[12.5px]"
                                        />
                                        <button
                                            type="submit"
                                            className="min-h-[40px] rounded-xl bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                        >
                                            Tambah
                                        </button>
                                    </form>
                                </article>
                            </section>

                            <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                <h2 className="text-[17px] font-bold text-[#111111]">
                                    Moderasi Produk Aktif ({allProducts.length})
                                </h2>
                                <div className="mt-4 divide-y divide-[#F0F0F0]">
                                    {allProducts.map((prod) => (
                                        <div
                                            key={prod.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-[13px]"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate font-semibold text-[#111111]">
                                                    {prod.name}{' '}
                                                    {prod.isSuspended ? (
                                                        <span className="text-[11px] font-medium text-[#991B1B]">
                                                            (Dinonaktifkan Admin)
                                                        </span>
                                                    ) : null}
                                                </p>
                                                <p className="mt-0.5 text-[12px] text-[#595959]">
                                                    {prod.sellerName} · {prod.category} · {formatRupiah(prod.price)}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => onToggleProductActive(prod.id)}
                                                className="min-h-[34px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                            >
                                                {prod.isSuspended ? 'Aktifkan Kembali' : 'Nonaktifkan'}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        </div>
                    )}

                    {activeSection === 'transactions' && (
                        <div className="space-y-5">
                            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <p className="text-[12px] font-medium text-[#595959]">
                                        Dana Ditahan Escrow ({escrowSummary.paidHeldCount || 0} sub-pesanan)
                                    </p>
                                    <p className="mt-1.5 text-[24px] font-bold tracking-tight text-[#111111] tabular-nums">
                                        {formatRupiah(escrowSummary.paidHeldTotal || 0)}
                                    </p>
                                    <p className="mt-1 text-[11.5px] text-[#737373]">
                                        Sudah dibayar pembeli, menunggu konfirmasi barang diterima.
                                    </p>
                                </article>

                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <p className="text-[12px] font-medium text-[#595959]">
                                        Siap Cair ke Penjual ({escrowSummary.pendingPayoutCount || 0})
                                    </p>
                                    <p className="mt-1.5 text-[24px] font-bold tracking-tight text-[#111111] tabular-nums">
                                        {formatRupiah(escrowSummary.pendingPayoutTotal || 0)}
                                    </p>
                                    <p className="mt-1 text-[11.5px] text-[#737373]">
                                        Barang sudah diterima pembeli, siap ditransfer ke rekening toko.
                                    </p>
                                </article>

                                <article className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <p className="text-[12px] font-medium text-[#595959]">
                                        Total Sudah Dicairkan
                                    </p>
                                    <p className="mt-1.5 text-[24px] font-bold tracking-tight text-[#111111] tabular-nums">
                                        {formatRupiah(escrowSummary.processedPayoutTotal || 0)}
                                    </p>
                                    <p className="mt-1 text-[11.5px] text-[#737373]">
                                        Total dana yang telah ditransfer Admin ke penjual &amp; penjual obat.
                                    </p>
                                </article>
                            </section>

                            <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                <h2 className="text-[17px] font-bold text-[#111111]">
                                    Dana Pembayaran Masuk di Escrow ({escrowOrders.length})
                                </h2>
                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                    Dana ditahan aman di platform hingga pembeli mengonfirmasi pesanan diterima.
                                </p>
                                <div className="mt-4 space-y-2.5">
                                    {escrowOrders.length === 0 ? (
                                        <p className="text-[13px] text-[#595959]">
                                            Belum ada pesanan lunas yang masih tertahan di escrow.
                                        </p>
                                    ) : (
                                        escrowOrders.map((eo) => (
                                            <div
                                                key={eo.id}
                                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4"
                                            >
                                                <div>
                                                    <p className="font-mono text-[13px] font-bold text-[#111111]">
                                                        {eo.invoiceCode} ({eo.orderNumber})
                                                    </p>
                                                    <p className="mt-0.5 text-[12px] text-[#595959]">
                                                        Toko: {eo.storeName} ({eo.storeType === 'medicine' ? 'Penjual Obat' : 'Penjual'}) · Pembeli: {eo.buyerName} · Status: {eo.status}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-[15px] font-bold text-[#111111] tabular-nums">
                                                        {formatRupiah(eo.amount)}
                                                    </span>
                                                    <p className="text-[11px] font-medium text-[#595959]">
                                                        Ditahan Escrow
                                                    </p>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </section>

                            <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                <h2 className="text-[17px] font-bold text-[#111111]">Antrean Pencairan Dana Mitra</h2>
                                <p className="mt-0.5 text-[12.5px] text-[#595959]">
                                    Setelah pembeli mengonfirmasi barang diterima, transfer dana escrow ke rekening Penjual atau Penjual Obat di bawah ini.
                                </p>
                                <div className="mt-4 space-y-3">
                                    {adminQueues.payouts.length === 0 ? (
                                        <p className="text-[13px] text-[#595959]">Belum ada permintaan pencairan dana.</p>
                                    ) : (
                                        adminQueues.payouts.map((pay) => (
                                            <div
                                                key={pay.id}
                                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4"
                                            >
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="text-[14px] font-semibold text-[#111111]">
                                                            {pay.recipientName}
                                                        </p>
                                                        <span className="rounded-full border border-[#E5E5E5] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#595959]">
                                                            {pay.roleLabel}
                                                        </span>
                                                        {pay.invoiceCode && (
                                                            <span className="font-mono text-[11px] text-[#737373]">
                                                                {pay.invoiceCode}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-0.5 text-[12px] text-[#595959]">
                                                        Rekening: {pay.bankInfo}
                                                        {pay.accountHolder ? ` a.n. ${pay.accountHolder}` : ''} · Status:{' '}
                                                        <strong className="text-[#111111]">
                                                            {pay.status === 'processed' ? 'Sudah Ditransfer' : 'Siap Dicairkan'}
                                                        </strong>
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-[15px] font-bold text-[#111111] tabular-nums">
                                                        {formatRupiah(pay.amount)}
                                                    </span>
                                                    {pay.status === 'pending' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                onProcessPayout(pay.id);
                                                                setAdminNotice(
                                                                    `Dana sebesar ${formatRupiah(pay.amount)} berhasil ditransfer ke rekening ${pay.recipientName}.`
                                                                );
                                                            }}
                                                            className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            Cairkan ke Rekening
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </section>

                            <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                                <h2 className="text-[17px] font-bold text-[#111111]">Komplain &amp; Dispute Pesanan</h2>
                                <div className="mt-4 space-y-3">
                                    {adminQueues.disputes.map((disp) => (
                                        <article
                                            key={disp.id}
                                            className="flex flex-col justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center"
                                        >
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-mono text-[13px] font-bold text-[#111111]">
                                                        {disp.invoiceCode} ({disp.orderNumber})
                                                    </span>
                                                    <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold">
                                                        {disp.status}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-[12.5px] text-[#595959]">
                                                    Pembeli: {disp.buyerName} · Toko: {disp.storeName} · Nilai:{' '}
                                                    {formatRupiah(disp.amount)}
                                                </p>
                                                <p className="mt-0.5 text-[12.5px] text-[#111111]">
                                                    Alasan: {disp.reason}
                                                </p>
                                            </div>
                                            {disp.status === 'open' && (
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            onResolveDispute(disp.id, 'resolved_refund');
                                                            setAdminNotice(
                                                                `Komplain ${disp.invoiceCode} diputuskan refund ke pembeli.`
                                                            );
                                                        }}
                                                        className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                    >
                                                        Refund Pembeli
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            onResolveDispute(disp.id, 'resolved_release');
                                                            setAdminNotice(
                                                                `Komplain ${disp.invoiceCode} diteruskan ke toko.`
                                                            );
                                                        }}
                                                        className="min-h-[36px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                                    >
                                                        Teruskan ke Toko
                                                    </button>
                                                </div>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            </section>
                        </div>
                    )}
                </main>
            </div>

            {rejectModal && (
                <div
                    role="dialog"
                    aria-label="Alasan Penolakan Verifikasi"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
                >
                    <form
                        onSubmit={handleConfirmReject}
                        className="w-full max-w-md space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-6"
                    >
                        <h2 className="text-[16px] font-bold text-[#111111]">
                            Tolak Pengajuan ({rejectModal.title})
                        </h2>
                        <textarea
                            rows={3}
                            required
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Tuliskan alasan penolakan atau perbaikan berkas..."
                            className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px] text-[#111111]"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setRejectModal(null)}
                                className="min-h-[38px] rounded-xl border border-[#E5E5E5] px-4 text-[12.5px] font-medium text-[#111111]"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                className="min-h-[38px] rounded-xl bg-[#111111] px-5 text-[12.5px] font-semibold text-white"
                            >
                                Konfirmasi Tolak
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {logoutConfirmOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Konfirmasi Keluar Panel Admin"
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
                >
                    <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
                        <div>
                            <h2 className="text-[17px] font-bold text-[#111111]">Yakin mau keluar dari akun?</h2>
                            <p className="mt-1.5 text-[13px] leading-relaxed text-[#595959]">
                                Anda akan keluar dari Panel Administrator dan perlu login kembali di portal admin.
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
