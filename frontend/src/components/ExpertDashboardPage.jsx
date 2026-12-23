import React, { useEffect, useState } from 'react';
import { INITIAL_EXPERT_BOOKINGS, formatChatTime, formatRupiah } from '../data/animoraData';
import {
    decideExpertHireApi,
    fetchConsultationMessagesApi,
    fetchExpertDashboardApi,
    hasAuthToken,
    sendConsultationMessageApi,
    updateExpertProfileApi,
} from '../services/api';
import {
    ArrowLeftIcon,
    ArrowUpIcon,
    CalendarIcon,
    ChatIcon,
    CheckIcon,
    CloseIcon,
    HomeIcon,
    MedicalCrossIcon,
    MenuIcon,
    SettingsIcon,
    UserIcon,
} from './Icons';

export default function ExpertDashboardPage({
    currentUser,
    allProducts,
    initialDashboard = null,
    onNavigatePath,
    onLogout,
}) {
    const [activeSection, setActiveSection] = useState('overview'); // 'overview' | 'chats' | 'hires' | 'profile'
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [chats, setChats] = useState(INITIAL_EXPERT_BOOKINGS.chats);
    const [activeChatId, setActiveChatId] = useState(INITIAL_EXPERT_BOOKINGS.chats[0]?.id || '');
    const [replyText, setReplyText] = useState('');
    const [selectedRecProductId, setSelectedRecProductId] = useState('');

    const [hires, setHires] = useState(INITIAL_EXPERT_BOOKINGS.hires);

    const [profile, setProfile] = useState({
        name: currentUser?.name || 'drh. Nadia Larasati',
        specialty: currentUser?.specialty || 'Dokter Hewan Umum & Penyakit Kulit',
        licenseNumber: currentUser?.licenseNumber || 'STRV-3174-2022',
        schedule: 'Senin - Sabtu, 09.00 - 20.00 WIB',
        chatRate: 45000,
        hireRate: 185000,
        available: true,
        verificationStatus: currentUser?.verificationStatus || 'verified',
        bio: 'Menangani skrining penyakit kulit, jamur, mata berair pada kucing, serta evaluasi hasil foto Mora AI sebelum pemberian obat berlabel dokter.',
    });
    const [profileNotice, setProfileNotice] = useState('');
    const [hireNotice, setHireNotice] = useState('');
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

    const applyExpertDashboardPayload = (dashData) => {
        if (!dashData) return;
        const { profile: apiProfile, chats: apiChats, hires: apiHires } = dashData;
        if (apiProfile) {
            setProfile((prev) => ({
                ...prev,
                name: apiProfile.name || prev.name,
                specialty: apiProfile.specialty || prev.specialty,
                licenseNumber: apiProfile.license || prev.licenseNumber,
                schedule: apiProfile.schedule || prev.schedule,
                chatRate: apiProfile.chatRate ?? prev.chatRate,
                hireRate: apiProfile.hireRate ?? prev.hireRate,
                available: apiProfile.available ?? prev.available,
                verificationStatus: apiProfile.verificationStatus || prev.verificationStatus,
                bio: apiProfile.bio || prev.bio,
            }));
        }
        if (Array.isArray(apiChats)) {
            setChats(apiChats);
            if (apiChats.length > 0) {
                setActiveChatId(apiChats[0].id);
            }
        }
        if (Array.isArray(apiHires)) {
            setHires(apiHires);
        }
    };

    useEffect(() => {
        if (initialDashboard?.profile) {
            applyExpertDashboardPayload(initialDashboard);
            return undefined;
        }
        let active = true;
        if (!hasAuthToken()) return undefined;

        fetchExpertDashboardApi().then((res) => {
            if (!active || !res.ok || !res.data) return;
            applyExpertDashboardPayload(res.data);
        });

        return () => {
            active = false;
        };
    }, [currentUser?.id, initialDashboard]);

    const activeChat = chats.find((c) => String(c.id) === String(activeChatId)) || chats[0];

    useEffect(() => {
        const consultationId = activeChat?.id;
        if (activeSection !== 'chats' || typeof consultationId !== 'number' || !hasAuthToken()) {
            return undefined;
        }

        let cancelled = false;
        let inFlight = false;

        const pollChatMessages = async () => {
            if (cancelled || inFlight) return;
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            inFlight = true;
            try {
                const res = await fetchConsultationMessagesApi(consultationId);
                if (cancelled || !res.ok || !Array.isArray(res.data)) return;

                setChats((prev) => {
                    let changed = false;
                    const updated = prev.map((item) => {
                        if (item.id !== consultationId) return item;
                        const prevMsgs = item.messages || [];
                        const prevLastId = prevMsgs[prevMsgs.length - 1]?.id;
                        const nextLastId = res.data[res.data.length - 1]?.id;
                        if (prevMsgs.length === res.data.length && prevLastId === nextLastId && item.unread === 0) {
                            return item;
                        }
                        changed = true;
                        return { ...item, unread: 0, messages: res.data };
                    });
                    return changed ? updated : prev;
                });
            } finally {
                inFlight = false;
            }
        };

        pollChatMessages();
        const timerId = window.setInterval(pollChatMessages, 6000);
        return () => {
            cancelled = true;
            window.clearInterval(timerId);
        };
    }, [activeSection, activeChat?.id]);
    const pendingHiresCount = hires.filter((h) => h.status === 'pengajuan').length;
    const totalUnreadChats = chats.reduce((sum, c) => sum + (c.unread || 0), 0);
    const estimatedEarnings = hires
        .filter((h) => h.status === 'berjalan' || h.status === 'selesai')
        .reduce((sum, h) => sum + Number(h.fee || 0), 0);

    const handleSendReply = async (e) => {
        e.preventDefault();
        if (!activeChat || (!replyText.trim() && !selectedRecProductId)) return;

        const trimmedText = replyText.trim();
        const recProduct = allProducts.find((p) => String(p.id) === String(selectedRecProductId));

        if (hasAuthToken() && typeof activeChat.id === 'number') {
            const sentMessages = [];
            if (trimmedText) {
                const resText = await sendConsultationMessageApi(activeChat.id, {
                    message_type: 'text',
                    message: trimmedText,
                });
                if (resText.ok && resText.data) {
                    sentMessages.push(resText.data);
                }
            }
            if (recProduct && typeof recProduct.id === 'number') {
                const resRec = await sendConsultationMessageApi(activeChat.id, {
                    message_type: 'product_recommendation',
                    recommended_product_id: recProduct.id,
                    message: `Rekomendasi: ${recProduct.name} (${formatRupiah(recProduct.price)})`,
                });
                if (resRec.ok && resRec.data) {
                    sentMessages.push(resRec.data);
                }
            }

            if (sentMessages.length > 0) {
                setChats((prev) =>
                    prev.map((c) =>
                        c.id === activeChat.id
                            ? {
                                  ...c,
                                  unread: 0,
                                  updatedAt: 'Baru saja',
                                  messages: [...(c.messages || []), ...sentMessages],
                              }
                            : c
                    )
                );
                setReplyText('');
                setSelectedRecProductId('');
                return;
            }
        }

        const nowMessages = [];
        if (trimmedText) {
            nowMessages.push({
                id: `em-${Date.now()}`,
                sender: 'expert',
                text: trimmedText,
                time: 'Baru saja',
            });
        }

        if (recProduct) {
            nowMessages.push({
                id: `em-rec-${Date.now() + 1}`,
                sender: 'expert',
                type: 'recommendation',
                productName: recProduct.name,
                productPrice: recProduct.price,
                isMedicine: recProduct.isMedicine,
                labelNumber: recProduct.doctorLabel?.labelNumber || '',
                text: `Rekomendasi: ${recProduct.name} (${formatRupiah(recProduct.price)})`,
                time: 'Baru saja',
            });
        }

        setChats((prev) =>
            prev.map((c) =>
                c.id === activeChat.id
                    ? { ...c, unread: 0, updatedAt: 'Baru saja', messages: [...(c.messages || []), ...nowMessages] }
                    : c
            )
        );
        setReplyText('');
        setSelectedRecProductId('');
    };

    const handleHireDecision = async (hireId, nextStatus) => {
        setHireNotice('');
        const actionMap = {
            disetujui_pakar: 'approve',
            ditolak: 'reject',
            berjalan: 'start',
            selesai: 'complete',
        };
        const action = actionMap[nextStatus];

        if (hasAuthToken() && typeof hireId === 'number' && action) {
            const res = await decideExpertHireApi(hireId, action);
            if (!res.ok) {
                setHireNotice(res.message || 'Gagal memperbarui status layanan hire.');
                return;
            }
            if (res.data) {
                setHires((prev) => prev.map((h) => (h.id === hireId ? res.data : h)));
                setHireNotice(res.message || 'Status layanan hire berhasil diperbarui.');
                return;
            }
        }

        setHires((prev) => prev.map((h) => (h.id === hireId ? { ...h, status: nextStatus } : h)));
    };

    const handleToggleAvailability = async () => {
        const nextAvail = !profile.available;
        setProfile((prev) => ({ ...prev, available: nextAvail }));
        if (hasAuthToken()) {
            await updateExpertProfileApi({ is_available: nextAvail });
        }
    };

    const navItems = [
        { id: 'overview', label: 'Ringkasan', icon: HomeIcon },
        { id: 'chats', label: 'Antrean Chat', icon: ChatIcon, badge: totalUnreadChats },
        { id: 'hires', label: 'Permintaan Hire', icon: CalendarIcon, badge: pendingHiresCount },
        { id: 'profile', label: 'Profil & Tarif', icon: SettingsIcon },
    ];

    const currentSectionTitle =
        activeSection === 'overview'
            ? 'Ringkasan Praktik Pakar'
            : activeSection === 'chats'
              ? 'Antrean Chat & Lampiran Mora AI'
              : activeSection === 'hires'
                ? 'Manajemen Permintaan Hire'
                : 'Pengaturan Profil, Jadwal & Tarif';

    return (
        <div className="flex min-h-[100dvh] w-full bg-[#FAFAFA] text-[#111111]">
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/35 lg:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            <aside
                aria-label="Navigasi Dashboard Ahli Pakar"
                className={`fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col justify-between overflow-y-auto border-r border-[#EAEAEA] bg-[#F5F5F5] px-4 py-5 transition-transform duration-200 lg:translate-x-0 ${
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
                            <img
                                src="/images/animora-logo.png"
                                alt="animora"
                                className="h-7 w-auto object-contain mix-blend-multiply"
                            />
                            <span className="rounded-md bg-[#EAECEF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#595959]">
                                Pakar
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            aria-label="Tutup menu pakar"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#595959] lg:hidden"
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
                                            ? 'border border-[#E5E5E5] bg-white font-semibold text-[#111111] shadow-2xs'
                                            : 'font-medium text-[#595959] hover:bg-[#EAECEF]/70 hover:text-[#111111]'
                                    }`}
                                >
                                    <span className="flex items-center gap-3">
                                        <IconComp className="h-4 w-4" />
                                        <span>{item.label}</span>
                                    </span>
                                    {item.badge > 0 && (
                                        <span className="rounded-full bg-[#111111] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                            {item.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>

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
                            setActiveSection('profile');
                            setMobileMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-[#EAECEF]/70"
                    >
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white">
                            <UserIcon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-[#111111]">{profile.name}</p>
                            <p className="truncate text-[11px] text-[#595959]">Profil &amp; Akun Pakar</p>
                        </div>
                    </button>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
                <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] bg-white px-5 py-3.5 lg:px-8">
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Buka navigasi pakar"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] text-[#111111] lg:hidden"
                        >
                            <MenuIcon className="h-4 w-4" />
                        </button>
                        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px] text-[#737373]">
                            <button type="button" onClick={() => onNavigatePath('/')} className="hover:text-[#111111]">
                                Animora
                            </button>
                            <span>/</span>
                            <span>Panel Ahli Pakar</span>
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
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                        >
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Landing Page</span>
                            <span className="sm:hidden">Beranda</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/pakar')}
                            className="hidden rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111111] hover:border-[#111111] sm:inline-flex"
                        >
                            Direktori Pakar
                        </button>
                        <button
                            type="button"
                            onClick={handleToggleAvailability}
                            className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                                profile.available
                                    ? 'border-[#111111] bg-[#111111] text-white'
                                    : 'border-[#E5E5E5] bg-white text-[#595959]'
                            }`}
                        >
                            <span>{profile.available ? 'Status: Tersedia' : 'Status: Sedang Sibuk'}</span>
                        </button>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-[1260px] flex-1 space-y-5 px-5 py-6 lg:px-8">
                    <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                        <div>
                            <p className="text-[12.5px] font-medium text-[#595959]">
                                Selamat datang, {profile.name}
                            </p>
                            <h1 className="mt-0.5 text-[24px] font-bold tracking-tight text-[#111111] sm:text-[28px]">
                                {currentSectionTitle}
                            </h1>
                        </div>
                        <span className="inline-flex w-fit items-center rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#111111]">
                            STRV: {profile.verificationStatus === 'verified' ? 'Verified' : 'Pending Admin'}
                        </span>
                    </section>

                    {activeSection === 'overview' && (
                        <>
                            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                                {[
                                    { label: 'Chat Konsultasi', value: chats.length, sub: `${totalUnreadChats} belum dibaca` },
                                    { label: 'Pengajuan Hire Baru', value: pendingHiresCount, sub: 'Menunggu persetujuan' },
                                    {
                                        label: 'Pendampingan Aktif',
                                        value: hires.filter((h) => h.status === 'berjalan').length,
                                        sub: 'Sesi terjadwal',
                                    },
                                    { label: 'Estimasi Jasa', value: formatRupiah(estimatedEarnings), sub: 'Sesi disetujui/berjalan' },
                                ].map((kpi) => (
                                    <article key={kpi.label} className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                        <p className="text-[12px] font-medium text-[#595959]">{kpi.label}</p>
                                        <p className="mt-2 text-[22px] font-bold tracking-tight text-[#111111] tabular-nums">
                                            {kpi.value}
                                        </p>
                                        <p className="mt-1 text-[11.5px] text-[#737373]">{kpi.sub}</p>
                                    </article>
                                ))}
                            </div>

                            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                                <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                                        <h2 className="text-[15px] font-semibold text-[#111111]">
                                            Chat &amp; Lampiran Mora AI Terbaru
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={() => setActiveSection('chats')}
                                            className="text-[12px] font-semibold text-[#111111] hover:underline"
                                        >
                                            Buka Semua
                                        </button>
                                    </div>
                                    <div className="mt-3 space-y-2.5">
                                        {chats.map((c) => (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => {
                                                    setActiveChatId(c.id);
                                                    setActiveSection('chats');
                                                }}
                                                className="block w-full rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5 text-left transition-colors hover:border-[#111111]"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-[13px] font-semibold text-[#111111]">
                                                        {c.userName} · <span className="font-normal text-[#595959]">{c.petInfo}</span>
                                                    </p>
                                                    <span className="text-[11px] text-[#737373]">{c.updatedAt}</span>
                                                </div>
                                                {c.attachedScanTitle && (
                                                    <p className="mt-1 text-[11.5px] font-medium text-[#111111]">
                                                        Lampiran Mora AI: {c.attachedScanTitle}
                                                    </p>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </section>

                                <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                                        <h2 className="text-[15px] font-semibold text-[#111111]">Permintaan Hire Masuk</h2>
                                        <button
                                            type="button"
                                            onClick={() => setActiveSection('hires')}
                                            className="text-[12px] font-semibold text-[#111111] hover:underline"
                                        >
                                            Kelola Hire
                                        </button>
                                    </div>
                                    <div className="mt-3 space-y-2.5">
                                        {hires.map((h) => (
                                            <div
                                                key={h.id}
                                                className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-[13px] font-semibold text-[#111111]">
                                                        {h.userName} · {h.petNameType}
                                                    </p>
                                                    <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                                                        {h.status}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-[11.5px] text-[#595959]">{h.schedule}</p>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>
                        </>
                    )}

                    {activeSection === 'chats' && (
                        <section className="grid min-h-[480px] grid-cols-1 overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white lg:grid-cols-12">
                            <div className="border-b border-[#EAEAEA] p-4 lg:col-span-4 lg:border-r lg:border-b-0">
                                <h2 className="text-[14px] font-bold text-[#111111]">Daftar Sesi ({chats.length})</h2>
                                <div className="mt-3 space-y-2">
                                    {chats.map((c) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => {
                                                setActiveChatId(c.id);
                                                setChats((prev) =>
                                                    prev.map((item) =>
                                                        item.id === c.id ? { ...item, unread: 0 } : item
                                                    )
                                                );
                                            }}
                                            className={`block w-full rounded-xl border p-3 text-left transition-colors ${
                                                activeChat?.id === c.id
                                                    ? 'border-[#111111] bg-[#111111] text-white'
                                                    : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="truncate text-[13px] font-semibold">{c.userName}</p>
                                                {c.unread > 0 && (
                                                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#111111]">
                                                        {c.unread}
                                                    </span>
                                                )}
                                            </div>
                                            <p
                                                className={`mt-0.5 truncate text-[11.5px] ${
                                                    activeChat?.id === c.id ? 'text-[#D4D4D4]' : 'text-[#595959]'
                                                }`}
                                            >
                                                {c.petInfo}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-col justify-between lg:col-span-8">
                                {activeChat && (
                                    <>
                                        <div className="border-b border-[#EAEAEA] p-4 sm:px-5">
                                            <p className="text-[15px] font-bold text-[#111111]">
                                                {activeChat.userName} · {activeChat.petInfo}
                                            </p>
                                            {activeChat.attachedScanTitle && (
                                                <div className="mt-2.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-[12px]">
                                                    <p className="font-semibold text-[#111111]">
                                                        Lampiran Mora AI Scan: {activeChat.attachedScanTitle} (
                                                        {activeChat.attachedScanUrgency})
                                                    </p>
                                                    <p className="mt-1 text-[#595959]">{activeChat.attachedScanSummary}</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="max-h-[360px] flex-1 space-y-3 overflow-y-auto p-4 sm:px-5">
                                            {activeChat.messages.map((msg) => (
                                                <div
                                                    key={msg.id}
                                                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed ${
                                                        msg.sender === 'expert'
                                                            ? 'ml-auto bg-[#111111] text-white'
                                                            : 'bg-[#F5F5F5] text-[#111111]'
                                                    }`}
                                                >
                                                    {msg.imageUrl && (
                                                        <div className="mb-2 overflow-hidden rounded-xl border border-black/10 bg-white p-1">
                                                            <img
                                                                src={msg.imageUrl}
                                                                alt="Lampiran foto kondisi hewan"
                                                                className="max-h-48 w-full rounded-lg object-cover"
                                                            />
                                                        </div>
                                                    )}
                                                    {msg.type === 'recommendation' ? (
                                                        <div className="space-y-1">
                                                            <p className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-white/75">
                                                                <MedicalCrossIcon className="h-3 w-3" />
                                                                <span>Rekomendasi Produk Pakar</span>
                                                            </p>
                                                            <p className="font-semibold text-white">{msg.productName}</p>
                                                            <p className="text-[12px] text-white/85">
                                                                {formatRupiah(msg.productPrice)}
                                                                {msg.labelNumber ? ` · Label ${msg.labelNumber}` : ''}
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <p>{msg.text}</p>
                                                    )}
                                                    <p className="mt-1 text-[10px] opacity-70">{formatChatTime(msg)}</p>
                                                </div>
                                            ))}
                                        </div>

                                        <form onSubmit={handleSendReply} className="space-y-2.5 border-t border-[#EAEAEA] p-4 sm:px-5">
                                            <select
                                                aria-label="Sematkan rekomendasi produk atau obat"
                                                value={selectedRecProductId}
                                                onChange={(e) => setSelectedRecProductId(e.target.value)}
                                                className="min-h-[38px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[12px] text-[#111111]"
                                            >
                                                <option value="">+ Sematkan Rekomendasi Produk / Obat Dokter (Opsional)</option>
                                                {allProducts.map((prod) => (
                                                    <option key={prod.id} value={prod.id}>
                                                        {prod.name} ({prod.isMedicine ? 'Obat Dokter' : prod.category}) ·{' '}
                                                        {formatRupiah(prod.price)}
                                                    </option>
                                                ))}
                                            </select>
                                            <div className="flex gap-2">
                                                <input
                                                    type="text"
                                                    value={replyText}
                                                    onChange={(e) => setReplyText(e.target.value)}
                                                    placeholder="Tulis evaluasi medis & arahan perawatan..."
                                                    className="min-h-[42px] flex-1 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                                />
                                                <button
                                                    type="submit"
                                                    aria-label="Kirim balasan ke user"
                                                    className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#111111] text-white hover:bg-[#2B2B2B]"
                                                >
                                                    <ArrowUpIcon className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </form>
                                    </>
                                )}
                            </div>
                        </section>
                    )}

                    {activeSection === 'hires' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                            <p className="text-[13px] text-[#595959]">
                                Alur status layanan: Pengajuan → Disetujui Pakar → Pembayaran → Berjalan → Selesai.
                            </p>
                            {hireNotice && (
                                <p className="mt-3 rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                    {hireNotice}
                                </p>
                            )}

                            <div className="mt-4 space-y-3.5">
                                {hires.map((h) => (
                                    <article
                                        key={h.id}
                                        className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-[12.5px] font-bold text-[#111111]">{h.code}</span>
                                                <span className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                                                    {h.status}
                                                </span>
                                            </div>
                                            <p className="text-[14px] font-semibold text-[#111111]">
                                                {h.userName} · {h.petNameType}
                                            </p>
                                            <p className="text-[12px] text-[#595959]">Jadwal: {h.schedule}</p>
                                            <p className="text-[12.5px] text-[#595959]">{h.notes}</p>
                                        </div>

                                        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                                            <p className="text-[15px] font-bold text-[#111111] tabular-nums">{formatRupiah(h.fee)}</p>
                                            <div className="flex flex-wrap gap-2">
                                                {h.status === 'pengajuan' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleHireDecision(h.id, 'disetujui_pakar')}
                                                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            <CheckIcon className="h-3.5 w-3.5" />
                                                            <span>Setujui Hire</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleHireDecision(h.id, 'ditolak')}
                                                            className="min-h-[36px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                                        >
                                                            Tolak
                                                        </button>
                                                    </>
                                                )}
                                                {h.status === 'disetujui_pakar' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleHireDecision(h.id, 'berjalan')}
                                                        className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white"
                                                    >
                                                        Mulai Sesi Pendampingan
                                                    </button>
                                                )}
                                                {h.status === 'berjalan' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleHireDecision(h.id, 'selesai')}
                                                        className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white"
                                                    >
                                                        Tandai Selesai
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </section>
                    )}

                    {activeSection === 'profile' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    if (hasAuthToken()) {
                                        const res = await updateExpertProfileApi({
                                            bio: profile.bio,
                                            schedule_summary: profile.schedule,
                                            chat_rate: Number(profile.chatRate) || 0,
                                            hire_rate: Number(profile.hireRate) || 0,
                                            is_available: Boolean(profile.available),
                                        });
                                        setProfileNotice(
                                            res.ok
                                                ? res.message ||
                                                      'Profil, jadwal, dan tarif keahlian pakar berhasil diperbarui di database.'
                                                : res.message || 'Gagal memperbarui profil pakar.'
                                        );
                                        return;
                                    }
                                    setProfileNotice('Profil, jadwal, dan tarif keahlian pakar berhasil diperbarui.');
                                }}
                                className="max-w-2xl space-y-4"
                            >
                                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#FAFAFA] p-4 border border-[#EAEAEA]">
                                    <div>
                                        <p className="text-[13px] font-semibold text-[#111111]">
                                            Ketersediaan Terima Konsultasi Baru
                                        </p>
                                        <p className="text-[12px] text-[#595959]">
                                            Matikan sementara bila sedang menangani tindakan klinik.
                                        </p>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={profile.available}
                                        onChange={(e) =>
                                            setProfile((p) => ({ ...p, available: e.target.checked }))
                                        }
                                        className="h-4 w-4 accent-[#111111]"
                                    />
                                </label>

                                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="exp-name" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                            Nama &amp; Gelar
                                        </label>
                                        <input
                                            id="exp-name"
                                            type="text"
                                            value={profile.name}
                                            onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="exp-spec" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                            Spesialisasi
                                        </label>
                                        <input
                                            id="exp-spec"
                                            type="text"
                                            value={profile.specialty}
                                            onChange={(e) => setProfile((p) => ({ ...p, specialty: e.target.value }))}
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="exp-chat-rate" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                            Tarif Konsultasi Chat (Rp)
                                        </label>
                                        <input
                                            id="exp-chat-rate"
                                            type="number"
                                            value={profile.chatRate}
                                            onChange={(e) =>
                                                setProfile((p) => ({ ...p, chatRate: Number(e.target.value) || 0 }))
                                            }
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="exp-hire-rate" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                            Tarif Jasa Hire (Rp)
                                        </label>
                                        <input
                                            id="exp-hire-rate"
                                            type="number"
                                            value={profile.hireRate}
                                            onChange={(e) =>
                                                setProfile((p) => ({ ...p, hireRate: Number(e.target.value) || 0 }))
                                            }
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="exp-sched" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Jadwal Layanan
                                    </label>
                                    <input
                                        id="exp-sched"
                                        type="text"
                                        value={profile.schedule}
                                        onChange={(e) => setProfile((p) => ({ ...p, schedule: e.target.value }))}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="exp-bio" className="mb-1 block text-[12px] font-semibold text-[#111111]">
                                        Bio Keahlian
                                    </label>
                                    <textarea
                                        id="exp-bio"
                                        rows={3}
                                        value={profile.bio}
                                        onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                                        className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px]"
                                    />
                                </div>
                                {profileNotice && (
                                    <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2 text-[12px] font-medium text-[#111111]">
                                        {profileNotice}
                                    </p>
                                )}
                                <button
                                    type="submit"
                                    className="min-h-[42px] rounded-xl bg-[#111111] px-6 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                                >
                                    Simpan Perubahan Profil
                                </button>

                                <div className="border-t border-[#EAEAEA] pt-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-[13px] font-semibold text-[#111111]">Sesi Akun Pakar</p>
                                            <p className="text-[12px] text-[#595959]">
                                                Keluar dari dashboard pakar saat selesai menangani konsultasi.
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
                        </section>
                    )}
                </main>
            </div>

            {logoutConfirmOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Konfirmasi Keluar Akun Pakar"
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
                >
                    <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
                        <div>
                            <h2 className="text-[17px] font-bold text-[#111111]">Yakin mau keluar dari akun?</h2>
                            <p className="mt-1.5 text-[13px] leading-relaxed text-[#595959]">
                                Anda akan keluar dari dashboard Ahli Pakar dan perlu login kembali untuk membalas konsultasi.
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
