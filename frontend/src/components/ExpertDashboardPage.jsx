import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatChatTime, formatRupiah } from '../data/animoraData';
import {
    decideExpertHireApi,
    fetchConsultationMessagesApi,
    fetchExpertDashboardApi,
    hasAuthToken,
    saveAuthSession,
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
    SearchIcon,
    SettingsIcon,
    UserIcon,
} from './Icons';

const CONSULTATION_STATUS_LABEL = {
    pengajuan: 'Menunggu Persetujuan',
    disetujui_pakar: 'Disetujui · Menunggu Bayar',
    pembayaran: 'Menunggu Pembayaran',
    berjalan: 'Sesi Aktif',
    selesai: 'Selesai',
    ditolak: 'Ditolak',
    dibatalkan: 'Dibatalkan',
};

const CONSULTATION_STATUS_BADGE = {
    pengajuan: 'border-[#E5E5E5] bg-white text-[#111111]',
    disetujui_pakar: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    pembayaran: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    berjalan: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]',
    selesai: 'border-[#E5E5E5] bg-[#F5F5F5] text-[#595959]',
    ditolak: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]',
    dibatalkan: 'border-[#E5E5E5] bg-[#F5F5F5] text-[#737373]',
};

function getLastMessagePreview(consultation) {
    const msgs = Array.isArray(consultation?.messages) ? consultation.messages : [];
    const last = msgs[msgs.length - 1];
    if (!last) {
        return consultation?.type === 'hire'
            ? consultation?.notes || 'Sesi pendampingan terjadwal'
            : 'Belum ada pesan';
    }
    if (last.type === 'recommendation' && last.productName) {
        return `Rekomendasi: ${last.productName}`;
    }
    if (last.imageUrl && !last.text && !last.message) {
        return 'Mengirim foto lampiran';
    }
    const prefix = last.sender === 'expert' || last.senderRole === 'expert' ? 'Anda: ' : '';
    return `${prefix}${last.text || last.message || ''}`;
}

function getLastMessageTime(consultation) {
    const msgs = Array.isArray(consultation?.messages) ? consultation.messages : [];
    const last = msgs[msgs.length - 1];
    if (last) {
        return formatChatTime(last);
    }
    return consultation?.updatedAt || '';
}

function formatSyncTime(dateObj) {
    if (!dateObj) return '';
    const hh = String(dateObj.getHours()).padStart(2, '0');
    const mm = String(dateObj.getMinutes()).padStart(2, '0');
    const ss = String(dateObj.getSeconds()).padStart(2, '0');
    return `${hh}.${mm}.${ss}`;
}

function buildInitialProfile(currentUser, initialDashboard) {
    const apiProfile = initialDashboard?.profile;
    return {
        name: apiProfile?.name || currentUser?.name || '',
        specialty: apiProfile?.specialty || currentUser?.specialty || '',
        licenseNumber: apiProfile?.license || currentUser?.licenseNumber || '-',
        schedule: apiProfile?.schedule || '',
        chatRate: apiProfile?.chatRate ?? 0,
        hireRate: apiProfile?.hireRate ?? 0,
        available: apiProfile?.available ?? true,
        verificationStatus: apiProfile?.verificationStatus || currentUser?.verificationStatus || 'pending',
        bio: apiProfile?.bio || '',
    };
}

export default function ExpertDashboardPage({
    currentUser,
    allProducts = [],
    initialDashboard = null,
    onUserUpdated = null,
    onDashboardLoaded = null,
    onNavigatePath,
    onLogout,
}) {
    const [activeSection, setActiveSection] = useState('overview'); // 'overview' | 'chats' | 'hires' | 'profile'
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [chats, setChats] = useState(() => (Array.isArray(initialDashboard?.chats) ? initialDashboard.chats : []));
    const [hires, setHires] = useState(() => (Array.isArray(initialDashboard?.hires) ? initialDashboard.hires : []));
    const [activeChatId, setActiveChatId] = useState(() => {
        const firstChat = initialDashboard?.chats?.[0];
        if (firstChat?.id) return firstChat.id;
        const firstActiveHire = (initialDashboard?.hires || []).find((h) => h.status === 'berjalan');
        return firstActiveHire?.id || '';
    });

    const [inboxFilter, setInboxFilter] = useState('all'); // 'all' | 'unread' | 'chat' | 'hire'
    const [inboxSearch, setInboxSearch] = useState('');
    const [replyText, setReplyText] = useState('');
    const [selectedRecProductId, setSelectedRecProductId] = useState('');
    const [isSendingReply, setIsSendingReply] = useState(false);
    const [chatNotice, setChatNotice] = useState('');
    const [chatNoticeTone, setChatNoticeTone] = useState('info'); // 'info' | 'error'

    const [profile, setProfile] = useState(() => buildInitialProfile(currentUser, initialDashboard));
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [profileNotice, setProfileNotice] = useState('');
    const [profileNoticeTone, setProfileNoticeTone] = useState('info');

    const [hireNotice, setHireNotice] = useState('');
    const [hireNoticeTone, setHireNoticeTone] = useState('info');
    const [processingHireId, setProcessingHireId] = useState(null);
    const [rejectingHireId, setRejectingHireId] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    const [isLoading, setIsLoading] = useState(() => !initialDashboard?.profile);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [lastSyncedAt, setLastSyncedAt] = useState(null);
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

    const activeChatIdRef = useRef(activeChatId);
    const profileDirtyRef = useRef(false);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        activeChatIdRef.current = activeChatId;
    }, [activeChatId]);

    const applyExpertDashboardPayload = useCallback(
        (dashData, { syncProfileForm = false } = {}) => {
            if (!dashData) return;
            const { profile: apiProfile, chats: apiChats, hires: apiHires } = dashData;

            if (apiProfile && (syncProfileForm || !profileDirtyRef.current)) {
                setProfile((prev) => ({
                    ...prev,
                    name: apiProfile.name || prev.name,
                    specialty: apiProfile.specialty || prev.specialty,
                    licenseNumber: apiProfile.license || prev.licenseNumber,
                    schedule: apiProfile.schedule ?? prev.schedule,
                    chatRate: apiProfile.chatRate ?? prev.chatRate,
                    hireRate: apiProfile.hireRate ?? prev.hireRate,
                    available: apiProfile.available ?? prev.available,
                    verificationStatus: apiProfile.verificationStatus || prev.verificationStatus,
                    bio: apiProfile.bio ?? prev.bio,
                }));
            }

            const nextChats = Array.isArray(apiChats) ? apiChats : [];
            const nextHires = Array.isArray(apiHires) ? apiHires : [];

            setChats(nextChats);
            setHires(nextHires);
            setLastSyncedAt(new Date());

            const openableList = [
                ...nextChats,
                ...nextHires.filter(
                    (h) => h.status === 'berjalan' || h.status === 'selesai' || (h.messages?.length || 0) > 0
                ),
            ];
            const currentId = activeChatIdRef.current;
            const stillExists = openableList.some((c) => String(c.id) === String(currentId));
            if (!stillExists) {
                setActiveChatId(openableList[0]?.id || '');
            }

            if (onDashboardLoaded) {
                onDashboardLoaded(dashData);
            }
        },
        [onDashboardLoaded]
    );

    const refreshDashboard = useCallback(
        async ({ silent = false, syncProfileForm = false } = {}) => {
            if (!hasAuthToken()) {
                setIsLoading(false);
                setLoadError('Sesi login pakar tidak ditemukan. Silakan masuk kembali.');
                return;
            }
            if (!silent) {
                setIsRefreshing(true);
            }

            const res = await fetchExpertDashboardApi();
            if (!silent) {
                setIsRefreshing(false);
            }
            setIsLoading(false);

            if (!res.ok || !res.data) {
                if (!silent) {
                    setLoadError('Gagal memuat data terbaru dari server. Periksa koneksi backend lalu coba muat ulang.');
                }
                return;
            }

            setLoadError('');
            applyExpertDashboardPayload(res.data, { syncProfileForm });
        },
        [applyExpertDashboardPayload]
    );

    // Seed immediately from initialDashboard if present, AND always fetch fresh live data on mount
    useEffect(() => {
        if (initialDashboard?.profile) {
            applyExpertDashboardPayload(initialDashboard, { syncProfileForm: true });
        }
        refreshDashboard({ silent: Boolean(initialDashboard?.profile), syncProfileForm: true });
    }, [currentUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    // Live polling of entire expert dashboard (new chats, new unread counts, new hires, payment updates)
    useEffect(() => {
        if (!hasAuthToken()) return undefined;

        let cancelled = false;
        let inFlight = false;

        const poll = async () => {
            if (cancelled || inFlight) return;
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            inFlight = true;
            try {
                await refreshDashboard({ silent: true, syncProfileForm: false });
            } finally {
                inFlight = false;
            }
        };

        const timerId = window.setInterval(poll, 8000);
        return () => {
            cancelled = true;
            window.clearInterval(timerId);
        };
    }, [refreshDashboard]);

    // Unified list of openable conversations: all Chat threads + active/completed/messaged Hire sessions
    const conversations = useMemo(() => {
        const hireThreads = hires.filter(
            (h) => h.status === 'berjalan' || h.status === 'selesai' || (h.messages?.length || 0) > 0
        );
        return [...chats, ...hireThreads];
    }, [chats, hires]);

    const filteredConversations = useMemo(() => {
        return conversations.filter((c) => {
            if (inboxFilter === 'unread' && !(c.unread > 0)) return false;
            if (inboxFilter === 'chat' && c.type !== 'chat') return false;
            if (inboxFilter === 'hire' && c.type !== 'hire') return false;

            if (inboxSearch.trim()) {
                const q = inboxSearch.trim().toLowerCase();
                const match =
                    (c.userName || '').toLowerCase().includes(q) ||
                    (c.petInfo || '').toLowerCase().includes(q) ||
                    (c.petNameType || '').toLowerCase().includes(q) ||
                    (c.code || '').toLowerCase().includes(q);
                if (!match) return false;
            }
            return true;
        });
    }, [conversations, inboxFilter, inboxSearch]);

    const activeChat = useMemo(() => {
        if (!conversations.length) return null;
        return conversations.find((c) => String(c.id) === String(activeChatId)) || conversations[0];
    }, [conversations, activeChatId]);

    const updateConsultationInState = useCallback((updated) => {
        if (!updated?.id) return;
        if (updated.type === 'hire') {
            setHires((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
        } else {
            setChats((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
        }
    }, []);

    // Poll messages for the currently open conversation on the Chats tab (and mark them read in DB)
    useEffect(() => {
        const consultationId = activeChat?.id;
        const consultationType = activeChat?.type;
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

                const setter = consultationType === 'hire' ? setHires : setChats;
                setter((prev) => {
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
        const timerId = window.setInterval(pollChatMessages, 5000);
        return () => {
            cancelled = true;
            window.clearInterval(timerId);
        };
    }, [activeSection, activeChat?.id, activeChat?.type]);

    useEffect(() => {
        if (activeSection === 'chats') {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, [activeSection, activeChat?.id, activeChat?.messages?.length]);

    const pendingHiresCount = hires.filter((h) => h.status === 'pengajuan').length;
    const activeHiresCount = hires.filter((h) => h.status === 'berjalan').length;
    const totalUnreadMessages = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
    const paidSessions = useMemo(
        () => [...chats, ...hires].filter((s) => s.paymentStatus === 'paid'),
        [chats, hires]
    );
    const totalPaidEarnings = paidSessions.reduce((sum, s) => sum + Number(s.fee || 0), 0);

    const openConversation = (consultation) => {
        if (!consultation) return;
        setActiveChatId(consultation.id);
        setChatNotice('');
        setActiveSection('chats');
        const setter = consultation.type === 'hire' ? setHires : setChats;
        setter((prev) => prev.map((item) => (item.id === consultation.id ? { ...item, unread: 0 } : item)));
    };

    const handleSendReply = async (e) => {
        e.preventDefault();
        if (isSendingReply || !activeChat || (!replyText.trim() && !selectedRecProductId)) return;

        if (!hasAuthToken() || typeof activeChat.id !== 'number') {
            setChatNoticeTone('error');
            setChatNotice('Sesi percakapan belum terhubung dengan server. Muat ulang dashboard terlebih dahulu.');
            return;
        }

        const trimmedText = replyText.trim();
        const recProduct = allProducts.find((p) => String(p.id) === String(selectedRecProductId));

        setIsSendingReply(true);
        setChatNotice('');

        try {
            const sentMessages = [];
            let firstError = '';

            if (trimmedText) {
                const resText = await sendConsultationMessageApi(activeChat.id, {
                    message_type: 'text',
                    message: trimmedText,
                });
                if (resText.ok && resText.data) {
                    sentMessages.push(resText.data);
                } else {
                    firstError = resText.message || 'Gagal mengirim pesan teks ke pengguna.';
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
                } else if (!firstError) {
                    firstError = resRec.message || 'Gagal mengirim rekomendasi produk.';
                }
            }

            if (sentMessages.length > 0) {
                const setter = activeChat.type === 'hire' ? setHires : setChats;
                setter((prev) =>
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
                if (!firstError) {
                    setReplyText('');
                    setSelectedRecProductId('');
                } else {
                    setChatNoticeTone('error');
                    setChatNotice(firstError);
                }
            } else {
                setChatNoticeTone('error');
                setChatNotice(firstError || 'Pesan gagal dikirim. Silakan coba lagi.');
            }
        } finally {
            setIsSendingReply(false);
        }
    };

    const handleConsultationAction = async (consultation, action, reason = '') => {
        if (!consultation?.id || typeof consultation.id !== 'number') return;
        setHireNotice('');
        setChatNotice('');
        setProcessingHireId(consultation.id);

        try {
            const res = await decideExpertHireApi(consultation.id, action, reason);
            if (!res.ok) {
                const errMsg = res.message || 'Gagal memperbarui status sesi konsultasi.';
                if (activeSection === 'chats') {
                    setChatNoticeTone('error');
                    setChatNotice(errMsg);
                } else {
                    setHireNoticeTone('error');
                    setHireNotice(errMsg);
                }
                return;
            }

            if (res.data) {
                updateConsultationInState(res.data);
            }
            const okMsg = res.message || 'Status sesi berhasil diperbarui.';
            if (activeSection === 'chats') {
                setChatNoticeTone('info');
                setChatNotice(okMsg);
            } else {
                setHireNoticeTone('info');
                setHireNotice(okMsg);
            }
            if (action === 'reject') {
                setRejectingHireId(null);
                setRejectReason('');
            }
        } finally {
            setProcessingHireId(null);
        }
    };

    const handleToggleAvailability = async () => {
        if (!hasAuthToken()) return;
        const nextAvail = !profile.available;
        const prevAvail = profile.available;
        setProfile((prev) => ({ ...prev, available: nextAvail }));
        const res = await updateExpertProfileApi({ is_available: nextAvail });
        if (!res.ok) {
            setProfile((prev) => ({ ...prev, available: prevAvail }));
            setLoadError(res.message || 'Gagal mengubah status ketersediaan.');
        }
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        if (!hasAuthToken()) {
            setProfileNoticeTone('error');
            setProfileNotice('Sesi login pakar tidak aktif.');
            return;
        }
        setIsSavingProfile(true);
        setProfileNotice('');
        try {
            const res = await updateExpertProfileApi({
                name: profile.name.trim(),
                specialty: profile.specialty.trim(),
                bio: profile.bio.trim(),
                schedule_summary: profile.schedule.trim(),
                chat_rate: Number(profile.chatRate) || 0,
                hire_rate: Number(profile.hireRate) || 0,
                is_available: Boolean(profile.available),
            });
            if (!res.ok) {
                setProfileNoticeTone('error');
                setProfileNotice(res.message || 'Gagal memperbarui profil pakar.');
                return;
            }

            profileDirtyRef.current = false;
            if (res.data) {
                setProfile((prev) => ({
                    ...prev,
                    name: res.data.name || prev.name,
                    specialty: res.data.specialty || prev.specialty,
                    schedule: res.data.schedule ?? prev.schedule,
                    chatRate: res.data.chatRate ?? prev.chatRate,
                    hireRate: res.data.hireRate ?? prev.hireRate,
                    available: res.data.available ?? prev.available,
                    bio: res.data.bio ?? prev.bio,
                }));
                if (currentUser) {
                    const updatedUser = {
                        ...currentUser,
                        name: res.data.name || currentUser.name,
                        specialty: res.data.specialty || currentUser.specialty,
                    };
                    saveAuthSession(updatedUser);
                    onUserUpdated?.(updatedUser);
                }
            }
            setProfileNoticeTone('info');
            setProfileNotice(res.message || 'Profil, jadwal, dan tarif keahlian pakar berhasil diperbarui.');
        } finally {
            setIsSavingProfile(false);
        }
    };

    const navItems = [
        { id: 'overview', label: 'Ringkasan', icon: HomeIcon },
        { id: 'chats', label: 'Pesan & Chat', icon: ChatIcon, badge: totalUnreadMessages },
        { id: 'hires', label: 'Permintaan Hire', icon: CalendarIcon, badge: pendingHiresCount },
        { id: 'profile', label: 'Profil & Tarif', icon: SettingsIcon },
    ];

    const currentSectionTitle =
        activeSection === 'overview'
            ? 'Ringkasan Praktik Pakar'
            : activeSection === 'chats'
              ? 'Pesan Masuk & Konsultasi User'
              : activeSection === 'hires'
                ? 'Manajemen Permintaan Hire'
                : 'Pengaturan Profil, Jadwal & Tarif';

    const activeChatClosed = activeChat && ['ditolak', 'dibatalkan'].includes(activeChat.status);
    const activeChatMoraNote =
        activeChat?.attachedScanTitle ||
        (activeChat?.notes && activeChat.notes.includes('Mora AI') ? activeChat.notes : '');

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
                            <p className="truncate text-[12.5px] font-semibold text-[#111111]">
                                {profile.name || currentUser?.name || 'Ahli Pakar'}
                            </p>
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

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => refreshDashboard({ silent: false })}
                            disabled={isRefreshing}
                            className="inline-flex min-h-[36px] items-center rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111] hover:border-[#111111] disabled:opacity-60"
                        >
                            {isRefreshing ? 'Menyinkron...' : 'Muat Ulang'}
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
                            <p className="flex flex-wrap items-center gap-2 text-[12.5px] font-medium text-[#595959]">
                                <span>Selamat datang, {profile.name || currentUser?.name || 'Ahli Pakar'}</span>
                                {lastSyncedAt && (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#595959]">
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                                        <span>Live · {formatSyncTime(lastSyncedAt)}</span>
                                    </span>
                                )}
                            </p>
                            <h1 className="mt-0.5 text-[24px] font-bold tracking-tight text-[#111111] sm:text-[28px]">
                                {currentSectionTitle}
                            </h1>
                        </div>
                        <span className="inline-flex w-fit items-center rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#111111]">
                            STRV: {profile.verificationStatus === 'verified' ? 'Verified' : 'Pending Admin'}
                        </span>
                    </section>

                    {loadError && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[12.5px] text-[#991B1B]">
                            <span>{loadError}</span>
                            <button
                                type="button"
                                onClick={() => refreshDashboard({ silent: false })}
                                className="rounded-full bg-[#991B1B] px-3.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#7F1D1D]"
                            >
                                Coba Lagi
                            </button>
                        </div>
                    )}

                    {isLoading ? (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-10 text-center text-[13px] text-[#595959]">
                            Memuat data konsultasi, antrean chat, dan permintaan hire dari server...
                        </section>
                    ) : null}

                    {!isLoading && activeSection === 'overview' && (
                        <>
                            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                                {[
                                    {
                                        label: 'Sesi Chat Masuk',
                                        value: chats.length,
                                        sub: `${totalUnreadMessages} pesan belum dibaca`,
                                    },
                                    {
                                        label: 'Pengajuan Hire Baru',
                                        value: pendingHiresCount,
                                        sub: 'Menunggu persetujuan',
                                    },
                                    {
                                        label: 'Pendampingan Aktif',
                                        value: activeHiresCount,
                                        sub: 'Sesi hire lunas & berjalan',
                                    },
                                    {
                                        label: 'Pendapatan Lunas',
                                        value: formatRupiah(totalPaidEarnings),
                                        sub: `${paidSessions.length} sesi telah dibayar`,
                                    },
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
                                            Pesan &amp; Chat Terbaru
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
                                        {conversations.length === 0 ? (
                                            <p className="rounded-xl bg-[#FAFAFA] p-5 text-center text-[12.5px] text-[#595959]">
                                                Belum ada pengguna yang mengirim chat konsultasi ke akun Anda.
                                            </p>
                                        ) : (
                                            conversations.slice(0, 5).map((c) => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => openConversation(c)}
                                                    className="block w-full rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5 text-left transition-colors hover:border-[#111111]"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex min-w-0 items-center gap-2">
                                                            <span className="shrink-0 rounded-md bg-[#EAECEF] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#111111]">
                                                                {c.type === 'hire' ? 'Hire' : 'Chat'}
                                                            </span>
                                                            <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                                {c.userName || 'Pengguna'} ·{' '}
                                                                <span className="font-normal text-[#595959]">
                                                                    {c.petInfo || c.petNameType}
                                                                </span>
                                                            </p>
                                                        </div>
                                                        <div className="flex shrink-0 items-center gap-1.5">
                                                            {c.unread > 0 && (
                                                                <span className="rounded-full bg-[#111111] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                                                    {c.unread}
                                                                </span>
                                                            )}
                                                            <span className="text-[11px] text-[#737373]">
                                                                {getLastMessageTime(c)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <p className="mt-1 truncate text-[12px] text-[#595959]">
                                                        {getLastMessagePreview(c)}
                                                    </p>
                                                    {c.attachedScanTitle && (
                                                        <p className="mt-1 text-[11.5px] font-medium text-[#111111]">
                                                            Lampiran Mora AI: {c.attachedScanTitle}
                                                        </p>
                                                    )}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </section>

                                <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5">
                                    <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                                        <h2 className="text-[15px] font-semibold text-[#111111]">
                                            Permintaan Hire Masuk
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={() => setActiveSection('hires')}
                                            className="text-[12px] font-semibold text-[#111111] hover:underline"
                                        >
                                            Kelola Hire
                                        </button>
                                    </div>
                                    <div className="mt-3 space-y-2.5">
                                        {hires.length === 0 ? (
                                            <p className="rounded-xl bg-[#FAFAFA] p-5 text-center text-[12.5px] text-[#595959]">
                                                Belum ada pengajuan layanan hire pendampingan.
                                            </p>
                                        ) : (
                                            hires.slice(0, 5).map((h) => (
                                                <div
                                                    key={h.id}
                                                    className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                            {h.userName || 'Pengguna'} · {h.petNameType}
                                                        </p>
                                                        <span
                                                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                                                                CONSULTATION_STATUS_BADGE[h.status] ||
                                                                'border-[#E5E5E5] bg-white text-[#111111]'
                                                            }`}
                                                        >
                                                            {CONSULTATION_STATUS_LABEL[h.status] || h.status}
                                                        </span>
                                                    </div>
                                                    <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-[#595959]">
                                                        <span>{h.schedule}</span>
                                                        <span className="font-medium text-[#111111]">
                                                            {h.paymentStatus === 'paid' ? 'Lunas' : 'Belum Dibayar'}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </section>
                            </div>
                        </>
                    )}

                    {!isLoading && activeSection === 'chats' && (
                        <section className="grid min-h-[540px] grid-cols-1 overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white lg:grid-cols-12">
                            <div className="flex flex-col border-b border-[#EAEAEA] p-4 lg:col-span-4 lg:border-r lg:border-b-0">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="text-[14px] font-bold text-[#111111]">
                                        Daftar Sesi ({filteredConversations.length})
                                    </h2>
                                    {totalUnreadMessages > 0 && (
                                        <span className="rounded-full bg-[#111111] px-2 py-0.5 text-[10.5px] font-semibold text-white">
                                            {totalUnreadMessages} baru
                                        </span>
                                    )}
                                </div>

                                <div className="relative mt-3">
                                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]" />
                                    <input
                                        type="search"
                                        value={inboxSearch}
                                        onChange={(e) => setInboxSearch(e.target.value)}
                                        placeholder="Cari nama user, hewan, kode..."
                                        className="min-h-[36px] w-full rounded-full bg-[#F5F5F5] pr-3 pl-8 text-[12px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                </div>

                                <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-full bg-[#F5F5F5] p-1 text-[11px] font-medium">
                                    {[
                                        { id: 'all', label: 'Semua' },
                                        { id: 'unread', label: 'Baru' },
                                        { id: 'chat', label: 'Chat' },
                                        { id: 'hire', label: 'Hire' },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setInboxFilter(tab.id)}
                                            className={`min-h-[26px] rounded-full px-1 transition-colors ${
                                                inboxFilter === tab.id
                                                    ? 'bg-white font-semibold text-[#111111]'
                                                    : 'text-[#595959] hover:text-[#111111]'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="mt-3 max-h-[420px] flex-1 space-y-2 overflow-y-auto pr-0.5">
                                    {filteredConversations.length === 0 ? (
                                        <div className="rounded-xl bg-[#FAFAFA] p-5 text-center text-[12px] text-[#595959]">
                                            {conversations.length === 0
                                                ? 'Belum ada sesi chat dari pengguna.'
                                                : 'Tidak ada sesi yang cocok dengan filter.'}
                                        </div>
                                    ) : (
                                        filteredConversations.map((c) => {
                                            const isSelected = activeChat?.id === c.id;
                                            return (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => openConversation(c)}
                                                    className={`block w-full rounded-xl border p-3 text-left transition-colors ${
                                                        isSelected
                                                            ? 'border-[#111111] bg-[#111111] text-white'
                                                            : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex min-w-0 items-center gap-1.5">
                                                            <span
                                                                className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${
                                                                    isSelected
                                                                        ? 'bg-white/20 text-white'
                                                                        : 'bg-[#EAECEF] text-[#111111]'
                                                                }`}
                                                            >
                                                                {c.type === 'hire' ? 'Hire' : 'Chat'}
                                                            </span>
                                                            <p className="truncate text-[13px] font-semibold">
                                                                {c.userName || 'Pengguna'}
                                                            </p>
                                                        </div>
                                                        <div className="flex shrink-0 items-center gap-1.5">
                                                            {c.unread > 0 && (
                                                                <span
                                                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                                                        isSelected
                                                                            ? 'bg-white text-[#111111]'
                                                                            : 'bg-[#111111] text-white'
                                                                    }`}
                                                                >
                                                                    {c.unread}
                                                                </span>
                                                            )}
                                                            <span
                                                                className={`text-[10px] ${
                                                                    isSelected ? 'text-white/70' : 'text-[#737373]'
                                                                }`}
                                                            >
                                                                {getLastMessageTime(c)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <p
                                                        className={`mt-0.5 truncate text-[11.5px] ${
                                                            isSelected ? 'text-white/80' : 'text-[#595959]'
                                                        }`}
                                                    >
                                                        {c.petInfo || c.petNameType} ·{' '}
                                                        {CONSULTATION_STATUS_LABEL[c.status] || c.status}
                                                    </p>
                                                    <p
                                                        className={`mt-1 truncate text-[11.5px] ${
                                                            isSelected ? 'text-white/70' : 'text-[#737373]'
                                                        }`}
                                                    >
                                                        {getLastMessagePreview(c)}
                                                    </p>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-col justify-between lg:col-span-8">
                                {!activeChat ? (
                                    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#E5E5E5] bg-[#FAFAFA] text-[#111111]">
                                            <ChatIcon className="h-5 w-5" />
                                        </span>
                                        <h3 className="mt-4 text-[16px] font-semibold text-[#111111]">
                                            {conversations.length === 0
                                                ? 'Belum Ada Pesan dari Pengguna'
                                                : 'Pilih Sesi Percakapan'}
                                        </h3>
                                        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#595959]">
                                            {conversations.length === 0
                                                ? 'Saat pemilik hewan memulai chat atau melunasi sesi hire dengan Anda, percakapan akan langsung muncul di sini secara otomatis.'
                                                : 'Klik salah satu percakapan di panel kiri untuk membaca pesan dan membalas.'}
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="border-b border-[#EAEAEA] p-4 sm:px-5">
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="rounded-md bg-[#EAECEF] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#111111]">
                                                            {activeChat.type === 'hire' ? 'Sesi Hire' : 'Chat Konsultasi'}
                                                        </span>
                                                        <span className="font-mono text-[11.5px] font-semibold text-[#595959]">
                                                            {activeChat.code}
                                                        </span>
                                                        <span
                                                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                                                                CONSULTATION_STATUS_BADGE[activeChat.status] ||
                                                                'border-[#E5E5E5] bg-white text-[#111111]'
                                                            }`}
                                                        >
                                                            {CONSULTATION_STATUS_LABEL[activeChat.status] ||
                                                                activeChat.status}
                                                        </span>
                                                        {activeChat.type === 'hire' && (
                                                            <span className="rounded-full bg-[#F5F5F5] px-2 py-0.5 text-[10.5px] font-medium text-[#111111]">
                                                                {activeChat.paymentStatus === 'paid'
                                                                    ? 'Lunas'
                                                                    : 'Belum Dibayar'}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-1.5 text-[15px] font-bold text-[#111111]">
                                                        {activeChat.userName || 'Pengguna'} ·{' '}
                                                        {activeChat.petInfo || activeChat.petNameType}
                                                    </p>
                                                </div>

                                                {activeChat.status === 'berjalan' && (
                                                    <button
                                                        type="button"
                                                        disabled={processingHireId === activeChat.id}
                                                        onClick={() => handleConsultationAction(activeChat, 'complete')}
                                                        className="min-h-[34px] shrink-0 rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[11.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] disabled:opacity-60"
                                                    >
                                                        {processingHireId === activeChat.id
                                                            ? 'Menyimpan...'
                                                            : 'Tandai Selesai'}
                                                    </button>
                                                )}
                                            </div>

                                            {activeChatMoraNote && (
                                                <div className="mt-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-[12px]">
                                                    <p className="font-semibold text-[#111111]">
                                                        {activeChat.attachedScanTitle
                                                            ? `Lampiran Mora AI Scan: ${activeChat.attachedScanTitle}${
                                                                  activeChat.attachedScanUrgency
                                                                      ? ` (${activeChat.attachedScanUrgency})`
                                                                      : ''
                                                              }`
                                                            : 'Catatan / Lampiran Awal dari User'}
                                                    </p>
                                                    <p className="mt-1 whitespace-pre-line text-[#595959]">
                                                        {activeChat.attachedScanSummary || activeChat.notes}
                                                    </p>
                                                </div>
                                            )}

                                            {!activeChatMoraNote && activeChat.notes && (
                                                <p className="mt-2 whitespace-pre-line text-[12px] text-[#595959]">
                                                    Catatan: {activeChat.notes}
                                                </p>
                                            )}
                                        </div>

                                        <div className="max-h-[380px] min-h-[280px] flex-1 space-y-3 overflow-y-auto bg-[#FAF9F8] p-4 sm:px-5">
                                            {(activeChat.messages || []).length === 0 ? (
                                                <p className="py-10 text-center text-[12.5px] text-[#737373]">
                                                    Belum ada pesan dalam sesi ini. Kirim sapaan atau evaluasi awal ke
                                                    pengguna.
                                                </p>
                                            ) : (
                                                (activeChat.messages || []).map((msg) => {
                                                    const isExpert =
                                                        msg.sender === 'expert' || msg.senderRole === 'expert';
                                                    return (
                                                        <div
                                                            key={msg.id}
                                                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed ${
                                                                isExpert
                                                                    ? 'ml-auto bg-[#111111] text-white'
                                                                    : 'border border-[#E5E5E5] bg-white text-[#111111]'
                                                            }`}
                                                        >
                                                            {msg.imageUrl && (
                                                                <div className="mb-2 overflow-hidden rounded-xl border border-black/10 bg-white p-1">
                                                                    <img
                                                                        src={msg.imageUrl}
                                                                        alt="Lampiran foto kondisi hewan"
                                                                        className="max-h-52 w-full rounded-lg object-cover"
                                                                    />
                                                                </div>
                                                            )}
                                                            {msg.type === 'recommendation' ? (
                                                                <div className="space-y-1">
                                                                    <p className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider opacity-75">
                                                                        <MedicalCrossIcon className="h-3 w-3" />
                                                                        <span>Rekomendasi Produk Pakar</span>
                                                                    </p>
                                                                    <p className="font-semibold">
                                                                        {msg.productName || msg.text}
                                                                    </p>
                                                                    {msg.productPrice ? (
                                                                        <p className="text-[12px] opacity-85">
                                                                            {formatRupiah(msg.productPrice)}
                                                                            {msg.labelNumber
                                                                                ? ` · Label ${msg.labelNumber}`
                                                                                : ''}
                                                                        </p>
                                                                    ) : null}
                                                                </div>
                                                            ) : (
                                                                <p className="whitespace-pre-line">
                                                                    {msg.text || msg.message}
                                                                </p>
                                                            )}
                                                            <p className="mt-1 text-[10px] opacity-70">
                                                                {formatChatTime(msg)}
                                                            </p>
                                                        </div>
                                                    );
                                                })
                                            )}
                                            <div ref={messagesEndRef} />
                                        </div>

                                        <form
                                            onSubmit={handleSendReply}
                                            className="space-y-2.5 border-t border-[#EAEAEA] bg-white p-4 sm:px-5"
                                        >
                                            {chatNotice && (
                                                <p
                                                    className={`rounded-xl px-3.5 py-2 text-[12px] font-medium ${
                                                        chatNoticeTone === 'error'
                                                            ? 'bg-[#FEF2F2] text-[#991B1B]'
                                                            : 'bg-[#F5F5F5] text-[#111111]'
                                                    }`}
                                                >
                                                    {chatNotice}
                                                </p>
                                            )}

                                            {activeChatClosed ? (
                                                <p className="rounded-xl bg-[#F5F5F5] px-3.5 py-2.5 text-[12px] text-[#595959]">
                                                    Sesi ini telah ditutup ({CONSULTATION_STATUS_LABEL[activeChat.status]}
                                                    ). Anda tidak dapat mengirim pesan baru.
                                                </p>
                                            ) : (
                                                <>
                                                    <select
                                                        aria-label="Sematkan rekomendasi produk atau obat"
                                                        value={selectedRecProductId}
                                                        onChange={(e) => setSelectedRecProductId(e.target.value)}
                                                        disabled={isSendingReply}
                                                        className="min-h-[38px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[12px] text-[#111111] disabled:opacity-60"
                                                    >
                                                        <option value="">
                                                            + Sematkan Rekomendasi Produk / Obat Dokter (Opsional)
                                                        </option>
                                                        {allProducts.map((prod) => (
                                                            <option key={prod.id} value={prod.id}>
                                                                {prod.name} (
                                                                {prod.isMedicine ? 'Obat Dokter' : prod.category}) ·{' '}
                                                                {formatRupiah(prod.price)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <div className="flex gap-2">
                                                        <input
                                                            type="text"
                                                            value={replyText}
                                                            disabled={isSendingReply}
                                                            onChange={(e) => setReplyText(e.target.value)}
                                                            placeholder="Tulis evaluasi medis & arahan perawatan..."
                                                            className="min-h-[42px] flex-1 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#111111] disabled:opacity-60"
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={
                                                                isSendingReply ||
                                                                (!replyText.trim() && !selectedRecProductId)
                                                            }
                                                            aria-label="Kirim balasan ke user"
                                                            className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#111111] text-white hover:bg-[#2B2B2B] disabled:opacity-40"
                                                        >
                                                            <ArrowUpIcon className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </form>
                                    </>
                                )}
                            </div>
                        </section>
                    )}

                    {!isLoading && activeSection === 'hires' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                            <p className="text-[13px] text-[#595959]">
                                Alur status layanan: Pengajuan → Disetujui Pakar → Pembayaran User → Sesi Aktif → Selesai.
                            </p>
                            {hireNotice && (
                                <p
                                    className={`mt-3 rounded-xl px-3.5 py-2 text-[12px] font-medium ${
                                        hireNoticeTone === 'error'
                                            ? 'bg-[#FEF2F2] text-[#991B1B]'
                                            : 'bg-[#F5F5F5] text-[#111111]'
                                    }`}
                                >
                                    {hireNotice}
                                </p>
                            )}

                            <div className="mt-4 space-y-3.5">
                                {hires.length === 0 ? (
                                    <div className="rounded-xl bg-[#FAFAFA] p-8 text-center text-[13px] text-[#595959]">
                                        Belum ada permintaan hire pendampingan dari pengguna.
                                    </div>
                                ) : (
                                    hires.map((h) => {
                                        const isPaid = h.paymentStatus === 'paid';
                                        const isBusy = processingHireId === h.id;
                                        return (
                                            <article
                                                key={h.id}
                                                className="space-y-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4"
                                            >
                                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                                                    <div className="space-y-1">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="font-mono text-[12.5px] font-bold text-[#111111]">
                                                                {h.code}
                                                            </span>
                                                            <span
                                                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                                                    CONSULTATION_STATUS_BADGE[h.status] ||
                                                                    'border-[#E5E5E5] bg-white text-[#111111]'
                                                                }`}
                                                            >
                                                                {CONSULTATION_STATUS_LABEL[h.status] || h.status}
                                                            </span>
                                                            <span className="rounded-full bg-[#EAECEF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#111111]">
                                                                {isPaid ? 'Lunas' : 'Belum Dibayar'}
                                                            </span>
                                                        </div>
                                                        <p className="text-[14px] font-semibold text-[#111111]">
                                                            {h.userName || 'Pengguna'} · {h.petNameType}
                                                        </p>
                                                        {h.schedule && (
                                                            <p className="text-[12px] text-[#595959]">
                                                                Jadwal: {h.schedule}
                                                            </p>
                                                        )}
                                                        {h.notes && (
                                                            <p className="whitespace-pre-line text-[12.5px] text-[#595959]">
                                                                {h.notes}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                                                        <p className="text-[15px] font-bold text-[#111111] tabular-nums">
                                                            {formatRupiah(h.fee)}
                                                        </p>
                                                        <div className="flex flex-wrap gap-2">
                                                            {h.status === 'pengajuan' && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isBusy}
                                                                        onClick={() =>
                                                                            handleConsultationAction(h, 'approve')
                                                                        }
                                                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                                                    >
                                                                        <CheckIcon className="h-3.5 w-3.5" />
                                                                        <span>Setujui Hire</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isBusy}
                                                                        onClick={() => {
                                                                            setRejectingHireId(
                                                                                rejectingHireId === h.id ? null : h.id
                                                                            );
                                                                            setRejectReason('');
                                                                        }}
                                                                        className="min-h-[36px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111] disabled:opacity-60"
                                                                    >
                                                                        Tolak
                                                                    </button>
                                                                </>
                                                            )}
                                                            {(h.status === 'disetujui_pakar' ||
                                                                h.status === 'pembayaran') &&
                                                                !isPaid && (
                                                                    <span className="inline-flex min-h-[34px] items-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3.5 text-[11.5px] font-semibold text-[#92400E]">
                                                                        Menunggu Pembayaran User
                                                                    </span>
                                                                )}
                                                            {(h.status === 'disetujui_pakar' ||
                                                                h.status === 'pembayaran') &&
                                                                isPaid && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={isBusy}
                                                                        onClick={() =>
                                                                            handleConsultationAction(h, 'start')
                                                                        }
                                                                        className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                                                    >
                                                                        Mulai Sesi Pendampingan
                                                                    </button>
                                                                )}
                                                            {h.status === 'berjalan' && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openConversation(h)}
                                                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#111111] bg-white px-4 text-[12px] font-semibold text-[#111111] hover:bg-[#F5F5F5]"
                                                                    >
                                                                        <ChatIcon className="h-3.5 w-3.5" />
                                                                        <span>Buka Chat Sesi</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isBusy}
                                                                        onClick={() =>
                                                                            handleConsultationAction(h, 'complete')
                                                                        }
                                                                        className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                                                    >
                                                                        Tandai Selesai
                                                                    </button>
                                                                </>
                                                            )}
                                                            {h.status === 'selesai' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openConversation(h)}
                                                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                                                                >
                                                                    <ChatIcon className="h-3.5 w-3.5" />
                                                                    <span>Lihat Riwayat Chat</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {rejectingHireId === h.id && (
                                                    <div className="flex flex-col gap-2 border-t border-[#E5E5E5] pt-3 sm:flex-row">
                                                        <input
                                                            type="text"
                                                            value={rejectReason}
                                                            onChange={(e) => setRejectReason(e.target.value)}
                                                            placeholder="Alasan penolakan (opsional, dikirim ke user)..."
                                                            className="min-h-[38px] flex-1 rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-[12.5px]"
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handleConsultationAction(
                                                                    h,
                                                                    'reject',
                                                                    rejectReason.trim()
                                                                )
                                                            }
                                                            className="min-h-[38px] rounded-xl bg-[#991B1B] px-4 text-[12px] font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-60"
                                                        >
                                                            Konfirmasi Tolak
                                                        </button>
                                                    </div>
                                                )}
                                            </article>
                                        );
                                    })
                                )}
                            </div>
                        </section>
                    )}

                    {!isLoading && activeSection === 'profile' && (
                        <section className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
                            <form onSubmit={handleSaveProfile} className="max-w-2xl space-y-4">
                                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4">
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
                                        onChange={(e) => {
                                            profileDirtyRef.current = true;
                                            setProfile((p) => ({ ...p, available: e.target.checked }));
                                        }}
                                        className="h-4 w-4 accent-[#111111]"
                                    />
                                </label>

                                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="exp-name"
                                            className="mb-1 block text-[12px] font-semibold text-[#111111]"
                                        >
                                            Nama &amp; Gelar
                                        </label>
                                        <input
                                            id="exp-name"
                                            type="text"
                                            value={profile.name}
                                            onChange={(e) => {
                                                profileDirtyRef.current = true;
                                                setProfile((p) => ({ ...p, name: e.target.value }));
                                            }}
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="exp-spec"
                                            className="mb-1 block text-[12px] font-semibold text-[#111111]"
                                        >
                                            Spesialisasi
                                        </label>
                                        <input
                                            id="exp-spec"
                                            type="text"
                                            value={profile.specialty}
                                            onChange={(e) => {
                                                profileDirtyRef.current = true;
                                                setProfile((p) => ({ ...p, specialty: e.target.value }));
                                            }}
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="exp-chat-rate"
                                            className="mb-1 block text-[12px] font-semibold text-[#111111]"
                                        >
                                            Tarif Konsultasi Chat (Rp)
                                        </label>
                                        <input
                                            id="exp-chat-rate"
                                            type="number"
                                            min={0}
                                            value={profile.chatRate}
                                            onChange={(e) => {
                                                profileDirtyRef.current = true;
                                                setProfile((p) => ({ ...p, chatRate: Number(e.target.value) || 0 }));
                                            }}
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="exp-hire-rate"
                                            className="mb-1 block text-[12px] font-semibold text-[#111111]"
                                        >
                                            Tarif Jasa Hire (Rp)
                                        </label>
                                        <input
                                            id="exp-hire-rate"
                                            type="number"
                                            min={0}
                                            value={profile.hireRate}
                                            onChange={(e) => {
                                                profileDirtyRef.current = true;
                                                setProfile((p) => ({ ...p, hireRate: Number(e.target.value) || 0 }));
                                            }}
                                            className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label
                                        htmlFor="exp-sched"
                                        className="mb-1 block text-[12px] font-semibold text-[#111111]"
                                    >
                                        Jadwal Layanan
                                    </label>
                                    <input
                                        id="exp-sched"
                                        type="text"
                                        value={profile.schedule}
                                        onChange={(e) => {
                                            profileDirtyRef.current = true;
                                            setProfile((p) => ({ ...p, schedule: e.target.value }));
                                        }}
                                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[13px]"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="exp-bio"
                                        className="mb-1 block text-[12px] font-semibold text-[#111111]"
                                    >
                                        Bio Keahlian
                                    </label>
                                    <textarea
                                        id="exp-bio"
                                        rows={3}
                                        value={profile.bio}
                                        onChange={(e) => {
                                            profileDirtyRef.current = true;
                                            setProfile((p) => ({ ...p, bio: e.target.value }));
                                        }}
                                        className="w-full rounded-xl bg-[#F5F5F5] p-3 text-[13px]"
                                    />
                                </div>
                                {profileNotice && (
                                    <p
                                        className={`rounded-xl px-3.5 py-2 text-[12px] font-medium ${
                                            profileNoticeTone === 'error'
                                                ? 'bg-[#FEF2F2] text-[#991B1B]'
                                                : 'bg-[#F5F5F5] text-[#111111]'
                                        }`}
                                    >
                                        {profileNotice}
                                    </p>
                                )}
                                <button
                                    type="submit"
                                    disabled={isSavingProfile}
                                    className="min-h-[42px] rounded-xl bg-[#111111] px-6 text-[13px] font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                                >
                                    {isSavingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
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
                                Anda akan keluar dari dashboard Ahli Pakar dan perlu login kembali untuk membalas
                                konsultasi.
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
