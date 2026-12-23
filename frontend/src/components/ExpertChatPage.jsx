import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AI_SCAN_PRESETS, formatChatTime, formatRupiah } from '../data/animoraData';
import {
    createConsultationApi,
    fetchConsultationMessagesApi,
    fetchConsultationsApi,
    hasAuthToken,
    sendConsultationMessageApi,
    updateConsultationStateApi,
} from '../services/api';
import { ExpertPortraitVisual } from './ExpertVisuals';
import {
    ArrowLeftIcon,
    ArrowUpIcon,
    CameraIcon,
    ChatIcon,
    CloseIcon,
    PaperclipIcon,
    PlusIcon,
    SearchIcon,
    UserIcon,
} from './Icons';

function normalizeExpertEntry(expId, fallbackExpert = null, expertsList = []) {
    const matched = expertsList.find((e) => String(e.id) === String(expId));
    if (matched) {
        return matched;
    }
    if (fallbackExpert) {
        return {
            id: fallbackExpert.id ?? expId,
            name: fallbackExpert.name || 'Ahli Pakar Animora',
            specialty: fallbackExpert.specialty || 'Konsultasi Kesehatan Hewan',
            petFocus: fallbackExpert.petFocus || 'Hewan Peliharaan',
            visual: fallbackExpert.visual || 'expert-nadia',
            chatRate: fallbackExpert.chatRate ?? 45000,
            hireRate: fallbackExpert.hireRate ?? 185000,
            available: fallbackExpert.available ?? true,
            experienceYears: fallbackExpert.experienceYears || 5,
            license: fallbackExpert.license || 'STRV Terverifikasi',
            bio: fallbackExpert.bio || '',
            schedule: fallbackExpert.schedule || 'Senin - Sabtu',
        };
    }
    return null;
}

function buildSavedThreadsMap(consultations, expertsList) {
    const map = {};
    const list = Array.isArray(consultations) ? consultations : [];

    // API returns newest first; keep the latest chat session per expert like a single DM thread.
    list.filter((c) => c.type === 'chat').forEach((c) => {
        const expId = c.expert?.id;
        if (!expId) return;
        const key = String(expId);
        if (map[key]) return;

        map[key] = {
            consultationId: c.id,
            type: 'chat',
            code: c.code || '',
            status: c.status || 'berjalan',
            paymentStatus: c.paymentStatus || 'unpaid',
            petNameType: c.petNameType || c.petInfo || '',
            expert: normalizeExpertEntry(expId, c.expert, expertsList),
            messages: Array.isArray(c.messages) ? c.messages : [],
            unread: Number(c.unread) || 0,
            followUp: Boolean(c.isFollowUp),
            archived: Boolean(c.isArchivedByUser),
            updatedAt: c.updatedAt || '',
            isDraft: false,
        };
    });

    // Also include active, completed, or messaged Hire sessions so users can chat inside paid hires.
    list.filter(
        (c) =>
            c.type === 'hire' &&
            (c.status === 'berjalan' || c.status === 'selesai' || (c.messages?.length || 0) > 0)
    ).forEach((c) => {
        const expId = c.expert?.id;
        if (!expId) return;
        const key = `hire-${c.id}`;
        map[key] = {
            consultationId: c.id,
            type: 'hire',
            code: c.code || '',
            status: c.status || 'berjalan',
            paymentStatus: c.paymentStatus || 'paid',
            petNameType: c.petNameType || c.petInfo || '',
            expert: normalizeExpertEntry(expId, c.expert, expertsList),
            messages: Array.isArray(c.messages) ? c.messages : [],
            unread: Number(c.unread) || 0,
            followUp: Boolean(c.isFollowUp),
            archived: Boolean(c.isArchivedByUser),
            updatedAt: c.updatedAt || '',
            isDraft: false,
        };
    });

    return map;
}

function findThreadKeyByConsultationId(threadsMap, consultationId) {
    if (!consultationId) return null;
    const match = Object.entries(threadsMap || {}).find(
        ([, thr]) => Number(thr.consultationId) === Number(consultationId)
    );
    return match ? match[0] : null;
}

export default function ExpertChatPage({
    experts,
    currentUser,
    initialExpertId,
    initialConsultationId = null,
    initialScanLabel = '',
    onBackToExperts,
    onNavigatePath,
    onHireExpert,
}) {
    const [savedThreads, setSavedThreads] = useState({});
    const [draftExpertId, setDraftExpertId] = useState(() => (initialExpertId ? String(initialExpertId) : null));
    const [activeExpertId, setActiveExpertId] = useState(() => (initialExpertId ? String(initialExpertId) : null));
    const [inboxTab, setInboxTab] = useState('all'); // 'all' | 'unread' | 'followup' | 'archived'
    const [searchQuery, setSearchQuery] = useState('');
    const [draftMessage, setDraftMessage] = useState('');
    const [attachedScan, setAttachedScan] = useState(initialScanLabel || '');
    const [attachedPhoto, setAttachedPhoto] = useState(null); // { url, name, file }
    const [chatNotice, setChatNotice] = useState('');
    const [isLoadingInbox, setIsLoadingInbox] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [showProfileDrawer, setShowProfileDrawer] = useState(false);
    const [newChatModalOpen, setNewChatModalOpen] = useState(false);
    const [pickerSearch, setPickerSearch] = useState('');
    const [mobileShowThread, setMobileShowThread] = useState(Boolean(initialExpertId));

    const fileInputRef = useRef(null);
    const bottomRef = useRef(null);

    const syncConsultations = useCallback(
        async ({ keepCurrentSelection = true } = {}) => {
            if (!hasAuthToken()) {
                setSavedThreads({});
                setIsLoadingInbox(false);
                return;
            }
            const res = await fetchConsultationsApi();
            setIsLoadingInbox(false);

            if (!res.ok || res.source !== 'api' || !Array.isArray(res.data)) {
                return;
            }

            const nextSaved = buildSavedThreadsMap(res.data, experts);
            setSavedThreads(nextSaved);

            const matchedConsultKey = findThreadKeyByConsultationId(nextSaved, initialConsultationId);
            if (matchedConsultKey) {
                setDraftExpertId(null);
                setActiveExpertId(matchedConsultKey);
                setMobileShowThread(true);
                return;
            }

            const targetKey = initialExpertId ? String(initialExpertId) : null;
            if (targetKey && nextSaved[targetKey]) {
                setDraftExpertId((prev) => (prev === targetKey ? null : prev));
                setActiveExpertId(targetKey);
                setMobileShowThread(true);
                return;
            }

            if (keepCurrentSelection && activeExpertId && (nextSaved[activeExpertId] || draftExpertId === activeExpertId)) {
                return;
            }

            if (!targetKey) {
                const firstSavedKey =
                    Object.keys(nextSaved).find((k) => !nextSaved[k].archived) || Object.keys(nextSaved)[0] || null;
                setActiveExpertId(firstSavedKey);
            }
        },
        [experts, initialExpertId, initialConsultationId, activeExpertId, draftExpertId]
    );

    useEffect(() => {
        let active = true;
        setIsLoadingInbox(true);
        fetchConsultationsApi().then((res) => {
            if (!active) return;
            setIsLoadingInbox(false);
            if (!res.ok || res.source !== 'api' || !Array.isArray(res.data)) {
                return;
            }
            const nextSaved = buildSavedThreadsMap(res.data, experts);
            setSavedThreads(nextSaved);

            const matchedConsultKey = findThreadKeyByConsultationId(nextSaved, initialConsultationId);
            if (matchedConsultKey) {
                setDraftExpertId(null);
                setActiveExpertId(matchedConsultKey);
                setMobileShowThread(true);
                return;
            }

            const targetKey = initialExpertId ? String(initialExpertId) : null;
            if (targetKey) {
                if (nextSaved[targetKey]) {
                    setDraftExpertId(null);
                } else {
                    setDraftExpertId(targetKey);
                }
                setActiveExpertId(targetKey);
                setMobileShowThread(true);
                return;
            }

            const firstKey = Object.keys(nextSaved).find((k) => !nextSaved[k].archived) || Object.keys(nextSaved)[0] || null;
            setActiveExpertId(firstKey);
        });

        return () => {
            active = false;
        };
    }, [currentUser?.id, initialConsultationId]);

    useEffect(() => {
        if (!Array.isArray(experts) || experts.length === 0) return;
        setSavedThreads((prev) => {
            let changed = false;
            const updated = {};
            Object.entries(prev).forEach(([key, thr]) => {
                const refreshed = normalizeExpertEntry(key, thr.expert, experts);
                if (refreshed && refreshed !== thr.expert) {
                    changed = true;
                    updated[key] = { ...thr, expert: refreshed };
                } else {
                    updated[key] = thr;
                }
            });
            return changed ? updated : prev;
        });
    }, [experts]);

    useEffect(() => {
        if (!initialExpertId || initialConsultationId) return;
        const targetKey = String(initialExpertId);
        setActiveExpertId(targetKey);
        setMobileShowThread(true);
        setInboxTab('all');
        setSavedThreads((prev) => {
            if (!prev[targetKey]) {
                setDraftExpertId(targetKey);
                return prev;
            }
            setDraftExpertId(null);
            return prev;
        });
    }, [initialExpertId, initialConsultationId]);

    useEffect(() => {
        if (initialScanLabel) {
            setAttachedScan(initialScanLabel);
        }
    }, [initialScanLabel]);

    const allDmEntries = useMemo(() => {
        const list = Object.entries(savedThreads).map(([key, thr]) => ({
            key,
            ...thr,
            expert: normalizeExpertEntry(key, thr.expert, experts),
        }));

        if (draftExpertId && !savedThreads[draftExpertId]) {
            const draftExpert = normalizeExpertEntry(draftExpertId, null, experts);
            if (draftExpert) {
                list.unshift({
                    key: draftExpertId,
                    consultationId: null,
                    expert: draftExpert,
                    messages: [],
                    unread: 0,
                    followUp: false,
                    archived: false,
                    updatedAt: 'Baru',
                    isDraft: true,
                });
            }
        }

        return list.filter((entry) => Boolean(entry.expert));
    }, [savedThreads, draftExpertId, experts]);

    const activeEntry = useMemo(() => {
        if (!activeExpertId) return null;
        return allDmEntries.find((entry) => entry.key === String(activeExpertId)) || null;
    }, [allDmEntries, activeExpertId]);

    const activeExpert = activeEntry?.expert || null;
    const activeThread = activeEntry || { messages: [], unread: 0, followUp: false, archived: false, isDraft: true };

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [activeExpertId, activeThread.messages.length]);

    useEffect(() => {
        const consultationId = activeEntry?.consultationId;
        const entryKey = activeEntry?.key;
        if (typeof consultationId !== 'number' || !entryKey || !hasAuthToken()) {
            return undefined;
        }

        let cancelled = false;
        let inFlight = false;

        const pollMessages = async () => {
            if (cancelled || inFlight) return;
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            inFlight = true;
            try {
                const res = await fetchConsultationMessagesApi(consultationId);
                if (cancelled || !res.ok || !Array.isArray(res.data)) return;

                setSavedThreads((prev) => {
                    const current = prev[entryKey];
                    if (!current || current.consultationId !== consultationId) return prev;

                    const prevMsgs = current.messages || [];
                    const prevLastId = prevMsgs[prevMsgs.length - 1]?.id;
                    const nextLastId = res.data[res.data.length - 1]?.id;
                    if (prevMsgs.length === res.data.length && prevLastId === nextLastId && current.unread === 0) {
                        return prev;
                    }

                    return {
                        ...prev,
                        [entryKey]: {
                            ...current,
                            unread: 0,
                            messages: res.data,
                        },
                    };
                });
            } finally {
                inFlight = false;
            }
        };

        const timerId = window.setInterval(pollMessages, 6000);
        return () => {
            cancelled = true;
            window.clearInterval(timerId);
        };
    }, [activeEntry?.consultationId, activeEntry?.key]);

    const unreadTotal = useMemo(() => {
        return allDmEntries.reduce((sum, item) => sum + (item.unread || 0), 0);
    }, [allDmEntries]);

    const filteredDmEntries = useMemo(() => {
        return allDmEntries.filter((entry) => {
            if (inboxTab === 'all' && entry.archived && entry.key !== activeExpertId) return false;
            if (inboxTab === 'unread' && !(entry.unread > 0)) return false;
            if (inboxTab === 'followup' && !entry.followUp) return false;
            if (inboxTab === 'archived' && !entry.archived) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const exp = entry.expert;
                const match =
                    exp.name.toLowerCase().includes(q) ||
                    (exp.specialty || '').toLowerCase().includes(q) ||
                    (exp.petFocus || '').toLowerCase().includes(q);
                if (!match) return false;
            }
            return true;
        });
    }, [allDmEntries, inboxTab, searchQuery, activeExpertId]);

    const pickerExperts = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        if (!q) return experts;
        return experts.filter(
            (exp) =>
                exp.name.toLowerCase().includes(q) ||
                (exp.specialty || '').toLowerCase().includes(q) ||
                (exp.petFocus || '').toLowerCase().includes(q)
        );
    }, [experts, pickerSearch]);

    const handleSelectDmEntry = async (entry) => {
        if (!entry) return;
        setActiveExpertId(entry.key);
        setMobileShowThread(true);
        setShowProfileDrawer(false);
        setChatNotice('');

        if (entry.consultationId) {
            if (entry.unread > 0) {
                setSavedThreads((prev) =>
                    prev[entry.key] ? { ...prev, [entry.key]: { ...prev[entry.key], unread: 0 } } : prev
                );
            }
            const msgRes = await fetchConsultationMessagesApi(entry.consultationId);
            if (msgRes.ok && Array.isArray(msgRes.data)) {
                setSavedThreads((prev) =>
                    prev[entry.key]
                        ? {
                              ...prev,
                              [entry.key]: {
                                  ...prev[entry.key],
                                  unread: 0,
                                  messages: msgRes.data,
                              },
                          }
                        : prev
                );
            }
        }
    };

    const handleStartChatWithExpert = (expert) => {
        if (!expert?.id) return;
        const key = String(expert.id);
        setNewChatModalOpen(false);
        setPickerSearch('');
        setInboxTab('all');
        setShowProfileDrawer(false);
        setChatNotice('');

        if (!savedThreads[key]) {
            setDraftExpertId(key);
        }
        setActiveExpertId(key);
        setMobileShowThread(true);

        if (savedThreads[key]?.consultationId) {
            handleSelectDmEntry({ key, ...savedThreads[key] });
        }
    };

    const handleToggleConsultationFlag = async (field) => {
        if (!activeEntry?.consultationId) return;
        const nextVal = field === 'is_archived_by_user' ? !activeEntry.archived : !activeEntry.followUp;

        const res = await updateConsultationStateApi(activeEntry.consultationId, { [field]: nextVal });
        if (!res.ok || !res.data) {
            setChatNotice(res.message || 'Gagal memperbarui status percakapan.');
            return;
        }

        setSavedThreads((prev) => {
            if (!prev[activeEntry.key]) return prev;
            return {
                ...prev,
                [activeEntry.key]: {
                    ...prev[activeEntry.key],
                    archived: Boolean(res.data.isArchivedByUser),
                    followUp: Boolean(res.data.isFollowUp),
                },
            };
        });
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
        if (!file || !file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        setAttachedPhoto({ url, name: file.name, file });
        e.target.value = '';
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (isSending || !activeExpert || (!draftMessage.trim() && !attachedPhoto && !attachedScan)) return;

        if (!hasAuthToken()) {
            setChatNotice('Sesi login tidak ditemukan. Silakan masuk kembali untuk mengirim pesan.');
            return;
        }

        setChatNotice('');
        setIsSending(true);

        const userText =
            draftMessage.trim() ||
            (attachedPhoto
                ? 'Berikut foto kondisi hewan peliharaan saya untuk ditinjau.'
                : `Melampirkan ringkasan Mora AI: ${attachedScan}`);

        const expertTarget = activeExpert;
        const targetKey = activeEntry?.key || String(expertTarget.id);
        const scanContext = attachedScan;
        const photoSnap = attachedPhoto;

        try {
            if (typeof activeEntry?.consultationId === 'number') {
                const payload = photoSnap?.file
                    ? {
                          message_type: 'image',
                          message: userText,
                          attachment: photoSnap.file,
                      }
                    : {
                          message_type: scanContext ? 'ai_scan_share' : 'text',
                          message: scanContext ? `${userText} (${scanContext})` : userText,
                      };

                const res = await sendConsultationMessageApi(activeEntry.consultationId, payload);
                if (!res.ok || !res.data) {
                    setChatNotice(res.message || 'Gagal mengirim pesan. Silakan coba lagi.');
                    return;
                }

                setDraftMessage('');
                setAttachedPhoto(null);
                setAttachedScan('');
                setSavedThreads((prev) => ({
                    ...prev,
                    [targetKey]: {
                        ...(prev[targetKey] || {}),
                        expert: expertTarget,
                        consultationId: activeEntry.consultationId,
                        archived: false,
                        unread: 0,
                        messages: [
                            ...(prev[targetKey]?.messages || []),
                            {
                                ...res.data,
                                imageUrl: res.data.imageUrl || photoSnap?.url || '',
                                scanBadge: scanContext || '',
                            },
                        ],
                    },
                }));
                return;
            }

            if (typeof expertTarget.id !== 'number') {
                setChatNotice('Profil pakar belum sinkron dengan server. Muat ulang halaman lalu coba kembali.');
                return;
            }

            const res = await createConsultationApi({
                expert_profile_id: expertTarget.id,
                type: 'chat',
                pet_name_type: 'Hewan Peliharaan',
                notes: scanContext ? `Lampiran Mora AI: ${scanContext}` : undefined,
                initial_message: userText,
            });

            if (!res.ok || !res.data) {
                setChatNotice(res.message || 'Gagal memulai sesi chat pakar. Silakan coba lagi.');
                return;
            }

            let appendedMessages = Array.isArray(res.data.messages) ? res.data.messages : [];
            if (photoSnap?.file) {
                const attRes = await sendConsultationMessageApi(res.data.id, {
                    message_type: 'image',
                    message: 'Lampiran foto kondisi hewan',
                    attachment: photoSnap.file,
                });
                if (attRes.ok && attRes.data) {
                    appendedMessages = [
                        ...appendedMessages,
                        { ...attRes.data, imageUrl: attRes.data.imageUrl || photoSnap.url },
                    ];
                }
            }

            setDraftMessage('');
            setAttachedPhoto(null);
            setAttachedScan('');
            setDraftExpertId((prev) => (prev === targetKey ? null : prev));
            setSavedThreads((prev) => ({
                ...prev,
                [targetKey]: {
                    consultationId: res.data.id,
                    expert: expertTarget,
                    archived: false,
                    followUp: Boolean(res.data.isFollowUp),
                    unread: 0,
                    updatedAt: res.data.updatedAt || 'Baru saja',
                    messages: appendedMessages,
                },
            }));
        } finally {
            setIsSending(false);
        }
    };

    const showInboxOnMobile = !(mobileShowThread && activeExpert);

    return (
        <div className="flex h-[100dvh] w-full overflow-hidden bg-[#FAF9F8] text-[#111111]">
            {/* Left DM Inbox Sidebar: clean white panel matching Animora Mora AI sidebar */}
            <aside
                aria-label="Kotak masuk chat ahli pakar"
                className={`h-full w-full shrink-0 flex-col overflow-hidden border-r border-[#E5E5E5] bg-white lg:w-[320px] xl:w-[340px] ${
                    showInboxOnMobile ? 'flex' : 'hidden lg:flex'
                }`}
            >
                {/* Sidebar Header */}
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E5E5E5] px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <button
                            type="button"
                            onClick={onBackToExperts}
                            aria-label="Kembali ke direktori pakar"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <ArrowLeftIcon className="h-4 w-4" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="truncate text-[15px] font-semibold tracking-tight text-[#111111]">
                                Chat Pakar
                            </h1>
                            <p className="truncate text-[11px] text-[#737373]">
                                {allDmEntries.length > 0
                                    ? `${allDmEntries.length} percakapan tersimpan`
                                    : 'Konsultasi langsung'}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setNewChatModalOpen(true)}
                        className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#111111] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                    >
                        <PlusIcon className="h-3.5 w-3.5" />
                        <span>Baru</span>
                    </button>
                </div>

                {/* Search & Inbox Filter Tabs */}
                <div className="shrink-0 space-y-2.5 border-b border-[#F0F0F0] px-4 py-3">
                    <div className="relative">
                        <label htmlFor="chat-expert-search" className="sr-only">
                            Cari percakapan pakar
                        </label>
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                        <input
                            id="chat-expert-search"
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari percakapan..."
                            className="min-h-[36px] w-full rounded-full bg-[#F5F5F5] pr-3.5 pl-9 text-[12.5px] text-[#111111] placeholder:text-[#737373]"
                        />
                    </div>

                    <div className="grid grid-cols-4 gap-1 rounded-full bg-[#F5F5F5] p-1 text-[11px] font-medium">
                        {[
                            { id: 'all', label: 'Semua' },
                            { id: 'unread', label: unreadTotal > 0 ? `Baru (${unreadTotal})` : 'Baru' },
                            { id: 'followup', label: 'Pantau' },
                            { id: 'archived', label: 'Arsip' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setInboxTab(tab.id)}
                                className={`min-h-[28px] rounded-full px-1.5 transition-colors ${
                                    inboxTab === tab.id
                                        ? 'bg-white font-semibold text-[#111111]'
                                        : 'text-[#595959] hover:text-[#111111]'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Thread List */}
                <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
                    {isLoadingInbox ? (
                        <div className="py-12 text-center text-[12.5px] text-[#737373]">
                            Memuat percakapan...
                        </div>
                    ) : filteredDmEntries.length === 0 ? (
                        <div className="space-y-3 px-4 py-12 text-center">
                            <p className="text-[13px] font-semibold text-[#111111]">
                                {inboxTab === 'all' && allDmEntries.length === 0
                                    ? 'Belum ada percakapan'
                                    : 'Tidak ada chat di tab ini'}
                            </p>
                            <p className="text-[12px] leading-relaxed text-[#595959]">
                                {inboxTab === 'all' && allDmEntries.length === 0
                                    ? 'Hanya pakar yang pernah Anda chat yang muncul di daftar ini.'
                                    : 'Ubah kata kunci pencarian atau pilih tab lainnya.'}
                            </p>
                            {inboxTab === 'all' && allDmEntries.length === 0 && (
                                <button
                                    type="button"
                                    onClick={() => setNewChatModalOpen(true)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    <PlusIcon className="h-3.5 w-3.5" />
                                    <span>Pilih Ahli Pakar</span>
                                </button>
                            )}
                        </div>
                    ) : (
                        filteredDmEntries.map((entry) => {
                            const exp = entry.expert;
                            const lastMsg = entry.messages[entry.messages.length - 1];
                            const isSelected = entry.key === String(activeExpert?.id);

                            return (
                                <button
                                    key={entry.key}
                                    type="button"
                                    onClick={() => handleSelectDmEntry(entry)}
                                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                                        isSelected ? 'bg-[#EAECEF]' : 'hover:bg-[#F5F5F5]'
                                    }`}
                                >
                                    <div className="relative h-10 w-10 shrink-0">
                                        <div className="h-10 w-10 overflow-hidden rounded-full bg-[#EAECEF]">
                                            <ExpertPortraitVisual
                                                variant={exp.visual}
                                                className="h-full w-full object-cover"
                                            />
                                        </div>
                                        <span
                                            title={exp.available ? 'Tersedia' : 'Sedang Sibuk'}
                                            className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                                                exp.available ? 'bg-[#16A34A]' : 'bg-[#737373]'
                                            }`}
                                        />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-baseline justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                {entry.type === 'hire' && (
                                                    <span className="shrink-0 rounded bg-[#111111] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-white">
                                                        Hire
                                                    </span>
                                                )}
                                                <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                    {exp.name}
                                                </p>
                                            </div>
                                            <span className="shrink-0 text-[10.5px] text-[#737373]">
                                                {lastMsg ? formatChatTime(lastMsg) : entry.isDraft ? 'Baru' : entry.updatedAt}
                                            </span>
                                        </div>
                                        <div className="mt-0.5 flex items-center justify-between gap-2">
                                            <p className="truncate text-[12px] text-[#595959]">
                                                {lastMsg?.text ||
                                                    lastMsg?.message ||
                                                    (entry.isDraft ? 'Mulai percakapan baru' : exp.specialty)}
                                            </p>
                                            {entry.unread > 0 && (
                                                <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-semibold text-white">
                                                    {entry.unread}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>

                {/* Subtle Sidebar Footer Link */}
                <div className="flex shrink-0 items-center justify-between border-t border-[#F0F0F0] px-4 py-2.5 text-[11.5px] text-[#595959]">
                    <button
                        type="button"
                        onClick={() => onNavigatePath('/')}
                        className="font-medium hover:text-[#111111]"
                    >
                        Beranda Animora
                    </button>
                    <button
                        type="button"
                        onClick={() => syncConsultations()}
                        className="font-medium hover:text-[#111111]"
                    >
                        Muat ulang
                    </button>
                </div>
            </aside>

            {/* Right Conversation Workspace */}
            <section
                aria-label="Ruang percakapan konsultasi pakar"
                className={`h-full min-w-0 flex-1 flex-col overflow-hidden bg-[#FAF9F8] ${
                    !showInboxOnMobile ? 'flex' : 'hidden lg:flex'
                }`}
            >
                {!activeExpert ? (
                    isLoadingInbox ? (
                        <div className="flex flex-1 items-center justify-center px-6 py-12 text-[13px] text-[#737373]">
                            Memuat ruang chat pakar...
                        </div>
                    ) : (
                        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#111111]">
                                <ChatIcon className="h-5 w-5" />
                            </span>
                            <h2 className="mt-4 text-[18px] font-semibold tracking-tight text-[#111111]">
                                {allDmEntries.length === 0 ? 'Mulai Chat dengan Ahli Pakar' : 'Pilih Percakapan'}
                            </h2>
                            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#595959]">
                                {allDmEntries.length === 0
                                    ? 'Pilih dokter hewan atau pakar pilihan Anda untuk memulai konsultasi pribadi.'
                                    : 'Buka salah satu chat tersimpan di sisi kiri atau mulai percakapan baru.'}
                            </p>
                            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setNewChatModalOpen(true)}
                                    className="min-h-[42px] rounded-full bg-[#111111] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                >
                                    Pilih Ahli Pakar
                                </button>
                                <button
                                    type="button"
                                    onClick={onBackToExperts}
                                    className="min-h-[42px] rounded-full border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    Lihat Direktori
                                </button>
                            </div>
                        </div>
                    )
                ) : (
                    <>
                        {/* Conversation Header */}
                        <header className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E5E5] bg-white px-4 py-3 sm:px-6">
                            <div className="flex min-w-0 items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setMobileShowThread(false)}
                                    aria-label="Kembali ke daftar chat pakar"
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] text-[#111111] lg:hidden"
                                >
                                    <ArrowLeftIcon className="h-4 w-4" />
                                </button>

                                <div className="relative h-10 w-10 shrink-0">
                                    <div className="h-10 w-10 overflow-hidden rounded-full bg-[#EAECEF]">
                                        <ExpertPortraitVisual
                                            variant={activeExpert.visual}
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                    <span
                                        className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                                            activeExpert.available ? 'bg-[#16A34A]' : 'bg-[#737373]'
                                        }`}
                                    />
                                </div>

                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h2 className="truncate text-[14.5px] font-semibold tracking-tight text-[#111111]">
                                                {activeExpert.name}
                                            </h2>
                                            {activeEntry?.type === 'hire' && (
                                                <span className="shrink-0 rounded-md bg-[#111111] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-white">
                                                    Sesi Hire
                                                </span>
                                            )}
                                            {activeEntry?.consultationId && (
                                                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#F5F5F5] px-2 py-0.5 text-[10px] font-medium text-[#595959] sm:inline-flex">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                                                    <span>Live</span>
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowProfileDrawer((prev) => !prev)}
                                            className="block max-w-full truncate text-left text-[12px] text-[#595959] hover:text-[#111111]"
                                        >
                                            {activeEntry?.code ? `${activeEntry.code} · ` : ''}
                                            {activeExpert.specialty}
                                            {activeEntry?.type === 'hire'
                                                ? ''
                                                : ` · ${formatRupiah(activeExpert.chatRate)}/sesi`}
                                        </button>
                                    </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => onHireExpert(activeExpert)}
                                    className="min-h-[36px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    Hire Pakar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowProfileDrawer((prev) => !prev)}
                                    aria-label="Detail profil dan pengaturan percakapan"
                                    aria-expanded={showProfileDrawer}
                                    className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                                        showProfileDrawer
                                            ? 'border-[#111111] bg-[#111111] text-white'
                                            : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                                    }`}
                                >
                                    <UserIcon className="h-4 w-4" />
                                </button>
                            </div>
                        </header>

                        {/* Collapsible Profile & Thread Controls Drawer */}
                        {showProfileDrawer && (
                            <div className="shrink-0 border-b border-[#E5E5E5] bg-white px-4 py-4 sm:px-6">
                                <div className="mx-auto flex max-w-3xl flex-wrap items-start justify-between gap-4">
                                    <div className="max-w-xl space-y-1 text-[12.5px]">
                                        <p className="font-semibold text-[#111111]">
                                            {activeExpert.petFocus} · Pengalaman {activeExpert.experienceYears || 5} tahun · {activeExpert.license}
                                        </p>
                                        {activeExpert.bio && <p className="leading-relaxed text-[#595959]">{activeExpert.bio}</p>}
                                        <p className="text-[#737373]">Jadwal praktik: {activeExpert.schedule}</p>
                                    </div>

                                    {activeEntry?.consultationId && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleConsultationFlag('is_follow_up')}
                                                className={`min-h-[34px] rounded-full border px-3.5 text-[12px] font-medium transition-colors ${
                                                    activeEntry.followUp
                                                        ? 'border-[#111111] bg-[#111111] text-white'
                                                        : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                                                }`}
                                            >
                                                {activeEntry.followUp ? 'Sedang Dipantau' : 'Tandai Pantau'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleToggleConsultationFlag('is_archived_by_user')}
                                                className="min-h-[34px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                            >
                                                {activeEntry.archived ? 'Keluarkan dari Arsip' : 'Arsipkan Chat'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Scrollable Messages Feed */}
                        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
                            <div className="mx-auto flex w-full max-w-3xl flex-col">
                                {activeThread.messages.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-14 text-center">
                                        <div className="h-16 w-16 overflow-hidden rounded-full bg-[#EAECEF]">
                                            <ExpertPortraitVisual
                                                variant={activeExpert.visual}
                                                className="h-full w-full object-cover"
                                            />
                                        </div>
                                        <h3 className="mt-4 text-[16px] font-semibold tracking-tight text-[#111111]">
                                            {activeExpert.name}
                                        </h3>
                                        <p className="mt-1 text-[12.5px] font-medium text-[#595959]">
                                            {activeExpert.specialty} · {activeExpert.petFocus}
                                        </p>
                                        <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-[#737373]">
                                            Ceritakan gejala atau pertanyaan perawatan hewan Anda di bawah. Anda juga bisa melampirkan foto atau ringkasan Mora AI.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {activeThread.messages.map((msg, idx) => {
                                            const isUser = msg.sender === 'user' || msg.senderRole === 'user';
                                            const prevMsg = activeThread.messages[idx - 1];
                                            const prevIsUser = prevMsg
                                                ? prevMsg.sender === 'user' || prevMsg.senderRole === 'user'
                                                : null;
                                            const showExpertAvatar = !isUser && prevIsUser !== false;

                                            return (
                                                <div
                                                    key={msg.id}
                                                    className={`flex items-end gap-2.5 ${
                                                        isUser ? 'justify-end' : 'justify-start'
                                                    } ${prevIsUser !== null && prevIsUser !== isUser ? 'pt-2' : ''}`}
                                                >
                                                    {!isUser && (
                                                        <div className="h-7 w-7 shrink-0">
                                                            {showExpertAvatar && (
                                                                <div className="h-7 w-7 overflow-hidden rounded-full bg-[#EAECEF]">
                                                                    <ExpertPortraitVisual
                                                                        variant={activeExpert.visual}
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    <div
                                                        className={`flex max-w-[80%] flex-col gap-1 sm:max-w-[68%] ${
                                                            isUser ? 'items-end' : 'items-start'
                                                        }`}
                                                    >
                                                        {msg.scanBadge && (
                                                            <span className="rounded-full bg-[#EAECEF] px-3 py-1 text-[11px] font-medium text-[#111111]">
                                                                Mora AI: {msg.scanBadge}
                                                            </span>
                                                        )}

                                                        {msg.imageUrl && (
                                                            <div className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white p-1">
                                                                <img
                                                                    src={msg.imageUrl}
                                                                    alt="Foto kondisi hewan peliharaan"
                                                                    className="max-h-56 w-full rounded-xl object-cover"
                                                                />
                                                            </div>
                                                        )}

                                                        <div
                                                            className={`rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-line ${
                                                                isUser
                                                                    ? 'rounded-br-sm bg-[#111111] text-white'
                                                                    : 'rounded-bl-sm border border-[#E5E5E5] bg-white text-[#111111]'
                                                            }`}
                                                        >
                                                            {msg.type === 'recommendation' ? (
                                                                <div className="space-y-1">
                                                                    <p className="text-[10.5px] font-semibold uppercase tracking-wider opacity-70">
                                                                        Rekomendasi Produk Pakar
                                                                    </p>
                                                                    <p className="font-semibold">
                                                                        {msg.productName || msg.text || msg.message}
                                                                    </p>
                                                                    {msg.productPrice ? (
                                                                        <p className="text-[12px] opacity-80">
                                                                            {formatRupiah(msg.productPrice)}
                                                                            {msg.labelNumber
                                                                                ? ` · Label ${msg.labelNumber}`
                                                                                : ''}
                                                                        </p>
                                                                    ) : null}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => onNavigatePath('/katalog')}
                                                                        className="mt-2 inline-flex min-h-[32px] items-center rounded-full bg-[#111111] px-3.5 text-[11.5px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                                                    >
                                                                        Lihat Obat di Katalog
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <>
                                                                    {msg.title && (
                                                                        <p className="mb-1 text-[12px] font-semibold">
                                                                            {msg.title}
                                                                        </p>
                                                                    )}
                                                                    <p>{msg.text || msg.message}</p>
                                                                </>
                                                            )}
                                                        </div>

                                                        <span className="px-1 text-[10.5px] text-[#737373]">
                                                            {formatChatTime(msg)}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                                <div ref={bottomRef} />
                            </div>
                        </main>

                        {/* Bottom Pinned Composer matching Animora Mora AI composer */}
                        <div className="z-10 w-full shrink-0 px-4 pt-2 pb-4 sm:px-8">
                            <form
                                onSubmit={handleSendMessage}
                                className="mx-auto w-full max-w-3xl rounded-2xl border border-[#E5E5E5] bg-white p-3 transition-colors focus-within:border-[#111111]"
                            >
                                {chatNotice && (
                                    <p className="mb-2.5 rounded-xl bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#991B1B]">
                                        {chatNotice}
                                    </p>
                                )}

                                {(attachedScan || attachedPhoto) && (
                                    <div className="mb-2.5 flex flex-wrap items-center gap-2">
                                        {attachedScan && (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAECEF] px-3 py-1 text-[11px] font-medium text-[#111111]">
                                                <span>Mora AI: {attachedScan}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setAttachedScan('')}
                                                    aria-label="Hapus lampiran scan"
                                                    className="text-[#595959] hover:text-[#111111]"
                                                >
                                                    <CloseIcon className="h-3 w-3" />
                                                </button>
                                            </span>
                                        )}
                                        {attachedPhoto && (
                                            <span className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-2.5 py-1 text-[11px] font-medium text-[#111111]">
                                                <img
                                                    src={attachedPhoto.url}
                                                    alt="Lampiran"
                                                    className="h-4 w-4 rounded object-cover"
                                                />
                                                <span className="max-w-[160px] truncate">{attachedPhoto.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setAttachedPhoto(null)}
                                                    aria-label="Hapus lampiran foto"
                                                    className="text-[#595959] hover:text-[#111111]"
                                                >
                                                    <CloseIcon className="h-3 w-3" />
                                                </button>
                                            </span>
                                        )}
                                    </div>
                                )}

                                <label htmlFor="expert-chat-composer" className="sr-only">
                                    Tulis pesan untuk {activeExpert.name}
                                </label>
                                <textarea
                                    id="expert-chat-composer"
                                    rows={1}
                                    value={draftMessage}
                                    onChange={(e) => setDraftMessage(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSendMessage(e);
                                        }
                                    }}
                                    placeholder={`Tulis pesan ke ${activeExpert.name}...`}
                                    disabled={isSending}
                                    className="max-h-32 min-h-[36px] w-full resize-none bg-transparent px-1 text-[13.5px] leading-relaxed text-[#111111] placeholder:text-[#737373] focus:outline-none disabled:opacity-60"
                                />

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handlePhotoChange}
                                    className="sr-only"
                                />

                                <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#F5F5F5] pt-2">
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 text-[11.5px] font-medium text-[#595959] transition-colors hover:border-[#111111] hover:text-[#111111]"
                                        >
                                            <CameraIcon className="h-3.5 w-3.5" />
                                            <span>Foto</span>
                                        </button>
                                        {!attachedScan && (
                                            <button
                                                type="button"
                                                onClick={() => setAttachedScan(AI_SCAN_PRESETS[0].label)}
                                                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 text-[11.5px] font-medium text-[#595959] transition-colors hover:border-[#111111] hover:text-[#111111]"
                                            >
                                                <PaperclipIcon className="h-3.5 w-3.5" />
                                                <span>Mora AI</span>
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isSending || (!draftMessage.trim() && !attachedPhoto && !attachedScan)}
                                        aria-label="Kirim pesan"
                                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-40"
                                    >
                                        <ArrowUpIcon className="h-4 w-4" />
                                    </button>
                                </div>
                            </form>
                        </div>
                    </>
                )}
            </section>

            {/* Compose New DM Picker Modal */}
            {newChatModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="new-expert-chat-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                >
                    <div className="flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white">
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4">
                            <div>
                                <h2 id="new-expert-chat-title" className="text-[15.5px] font-semibold text-[#111111]">
                                    Mulai Chat dengan Ahli Pakar
                                </h2>
                                <p className="text-[12px] text-[#595959]">
                                    Pilih satu pakar untuk membuka ruang chat pribadi.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setNewChatModalOpen(false)}
                                aria-label="Tutup pilihan pakar"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5]"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="border-b border-[#F0F0F0] px-5 py-3">
                            <div className="relative">
                                <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                                <input
                                    type="search"
                                    value={pickerSearch}
                                    onChange={(e) => setPickerSearch(e.target.value)}
                                    placeholder="Cari nama pakar, spesialisasi, atau hewan..."
                                    className="min-h-[38px] w-full rounded-full bg-[#F5F5F5] pr-4 pl-9 text-[12.5px] text-[#111111]"
                                />
                            </div>
                        </div>

                        <div className="flex-1 divide-y divide-[#F5F5F5] overflow-y-auto p-3">
                            {pickerExperts.length === 0 ? (
                                <p className="py-8 text-center text-[12.5px] text-[#595959]">
                                    Tidak ada pakar yang sesuai pencarian.
                                </p>
                            ) : (
                                pickerExperts.map((exp) => {
                                    const alreadySaved = Boolean(savedThreads[String(exp.id)]);
                                    return (
                                        <button
                                            key={exp.id}
                                            type="button"
                                            onClick={() => handleStartChatWithExpert(exp)}
                                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[#F5F5F5]"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#EAECEF]">
                                                    <ExpertPortraitVisual
                                                        variant={exp.visual}
                                                        className="h-full w-full object-cover"
                                                    />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                        {exp.name}
                                                    </p>
                                                    <p className="truncate text-[11.5px] text-[#595959]">
                                                        {exp.specialty} · {exp.petFocus}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="shrink-0 rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#111111]">
                                                {alreadySaved ? 'Buka' : 'Chat'}
                                            </span>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
