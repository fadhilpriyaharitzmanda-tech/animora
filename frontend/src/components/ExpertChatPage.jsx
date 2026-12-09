import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AI_SCAN_PRESETS, formatRupiah } from '../data/animoraData';
import {
    createConsultationApi,
    fetchConsultationsApi,
    hasAuthToken,
    sendConsultationMessageApi,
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

function buildSeedThreads(experts) {
    const nowThreads = {};
    const sampleReplies = {
        'exp-1': [
            {
                id: 'm-1a',
                sender: 'user',
                text: 'Halo drh. Nadia, bulu di sekitar leher kucing Persia saya rontok dan agak kemerahan sejak 3 hari lalu.',
                time: '09.10 WIB',
            },
            {
                id: 'm-1b',
                sender: 'expert',
                text: 'Halo! Kemerahan melingkar dengan kerak tipis sering mengarah ke dermatofitosis (jamur kulit) atau alergi kontak. Apakah kucing masih nafsu makan?',
                time: '09.12 WIB',
            },
            {
                id: 'm-1c',
                sender: 'expert',
                type: 'recommendation',
                title: 'Langkah Awal & Produk Terkait',
                text: 'Jaga area tetap kering, pasang kerah pelindung bila dijilati, dan Anda bisa melihat detail Salep Anti Jamur Berlabel Dokter di Katalog.',
                time: '09.13 WIB',
            },
        ],
        'exp-2': [
            {
                id: 'm-2a',
                sender: 'expert',
                text: 'Halo, saya drh. Bagus. Silakan bagikan jenis pakan harian atau keluhan pencernaan hewan Anda.',
                time: '08.30 WIB',
            },
        ],
        'exp-3': [
            {
                id: 'm-3a',
                sender: 'expert',
                text: 'Halo! Ada kendala perilaku atau pelatihan harian anjing Anda yang ingin dibahas hari ini?',
                time: 'Kemarin',
            },
        ],
        'exp-4': [
            {
                id: 'm-4a',
                sender: 'expert',
                text: 'Selamat datang di ruang konsultasi kucing senior. Ceritakan usia, pola minum, atau kebiasaan litter box kucing Anda.',
                time: 'Kemarin',
            },
        ],
        'exp-5': [
            {
                id: 'm-5a',
                sender: 'expert',
                text: 'Halo, saya drh. Hendra. Saat ini saya sedang menyelesaikan sesi klinik, namun pesan Anda tetap masuk antrean prioritas.',
                time: '2 hari lalu',
            },
        ],
        'exp-6': [
            {
                id: 'm-6a',
                sender: 'expert',
                text: 'Halo! Untuk burung kicau atau hewan kecil seperti kelinci & hamster, silakan kirim foto kondisi atau fesesnya agar mudah dievaluasi.',
                time: '3 hari lalu',
            },
        ],
    };

    experts.forEach((exp, idx) => {
        nowThreads[exp.id] = {
            messages: sampleReplies[exp.id] || [
                {
                    id: `m-${exp.id}-0`,
                    sender: 'expert',
                    text: `Halo! Saya ${exp.name}. Silakan tuliskan gejala atau keluhan hewan peliharaan Anda.`,
                    time: 'Hari ini',
                },
            ],
            unread: idx === 1 ? 2 : idx === 3 ? 1 : 0,
            followUp: idx === 0 || idx === 1,
            archived: idx >= 4,
        };
    });
    return nowThreads;
}

export default function ExpertChatPage({
    experts,
    currentUser,
    initialExpertId,
    initialScanLabel = '',
    onBackToExperts,
    onNavigatePath,
    onHireExpert,
}) {
    const [threads, setThreads] = useState(() => buildSeedThreads(experts));
    const [activeExpertId, setActiveExpertId] = useState(() => initialExpertId || experts[0]?.id || 'exp-1');
    const [inboxTab, setInboxTab] = useState('all'); // 'all' | 'unread' | 'followup' | 'archived'
    const [searchQuery, setSearchQuery] = useState('');
    const [draftMessage, setDraftMessage] = useState('');
    const [attachedScan, setAttachedScan] = useState(initialScanLabel || '');
    const [attachedPhoto, setAttachedPhoto] = useState(null); // { url, name, file }
    const [chatNotice, setChatNotice] = useState('');
    const [showProfileDrawer, setShowProfileDrawer] = useState(false);
    const [mobileShowThread, setMobileShowThread] = useState(Boolean(initialExpertId));

    const fileInputRef = useRef(null);
    const bottomRef = useRef(null);

    useEffect(() => {
        setThreads((prev) => {
            const seeded = buildSeedThreads(experts);
            const merged = { ...seeded };
            Object.entries(prev).forEach(([k, val]) => {
                if (val?.consultationId) {
                    merged[k] = val;
                }
            });
            return merged;
        });
        if (!experts.some((e) => String(e.id) === String(activeExpertId)) && experts[0]) {
            setActiveExpertId(experts[0].id);
        }
    }, [experts]);

    useEffect(() => {
        let active = true;
        if (!hasAuthToken()) return undefined;

        fetchConsultationsApi().then((res) => {
            if (!active || res.source !== 'api' || !Array.isArray(res.data)) return;
            const chatSessions = res.data.filter((c) => c.type === 'chat');
            if (chatSessions.length === 0) return;

            setThreads((prev) => {
                const next = { ...prev };
                chatSessions.forEach((c) => {
                    const expId = c.expert?.id;
                    if (!expId) return;
                    if (next[expId]?.consultationId && next[expId].consultationId !== c.id) {
                        return;
                    }
                    next[expId] = {
                        consultationId: c.id,
                        messages: Array.isArray(c.messages) ? c.messages : [],
                        unread: Number(c.unread) || 0,
                        followUp: Boolean(c.isFollowUp),
                        archived: Boolean(c.isArchivedByUser),
                    };
                });
                return next;
            });
        });

        return () => {
            active = false;
        };
    }, [currentUser?.id]);

    useEffect(() => {
        if (initialExpertId && experts.some((e) => String(e.id) === String(initialExpertId))) {
            setActiveExpertId(initialExpertId);
            setMobileShowThread(true);
        }
    }, [initialExpertId, experts]);

    useEffect(() => {
        if (initialScanLabel) {
            setAttachedScan(initialScanLabel);
        }
    }, [initialScanLabel]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [activeExpertId, threads]);

    const activeExpert = experts.find((e) => String(e.id) === String(activeExpertId)) || experts[0];
    const activeThread = threads[activeExpert?.id] || { messages: [], unread: 0, followUp: false, archived: false };

    const unreadTotal = useMemo(() => {
        return Object.values(threads).reduce((sum, t) => sum + (t.unread || 0), 0);
    }, [threads]);

    const filteredExperts = useMemo(() => {
        return experts.filter((exp) => {
            const thr = threads[exp.id] || {};
            if (inboxTab === 'unread' && !(thr.unread > 0)) return false;
            if (inboxTab === 'followup' && !thr.followUp) return false;
            if (inboxTab === 'archived' && !thr.archived) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const match =
                    exp.name.toLowerCase().includes(q) ||
                    exp.specialty.toLowerCase().includes(q) ||
                    exp.petFocus.toLowerCase().includes(q);
                if (!match) return false;
            }
            return true;
        });
    }, [experts, threads, inboxTab, searchQuery]);

    const handleSelectExpert = (expertId) => {
        setActiveExpertId(expertId);
        setMobileShowThread(true);
        setThreads((prev) => ({
            ...prev,
            [expertId]: {
                ...(prev[expertId] || { messages: [] }),
                unread: 0,
            },
        }));
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
        if (!file || !file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        setAttachedPhoto({ url, name: file.name, file });
        e.target.value = '';
    };

    const handleNewConsultation = async () => {
        if (!activeExpert) return;
        setDraftMessage('');
        setAttachedPhoto(null);
        setAttachedScan('');
        setChatNotice('');

        if (hasAuthToken() && typeof activeExpert.id === 'number') {
            const res = await createConsultationApi({
                expert_profile_id: activeExpert.id,
                type: 'chat',
                pet_name_type: 'Hewan Peliharaan',
                initial_message: `Halo ${activeExpert.name}, saya ingin memulai sesi konsultasi baru.`,
            });
            if (res.ok && res.data) {
                setThreads((prev) => ({
                    ...prev,
                    [activeExpert.id]: {
                        consultationId: res.data.id,
                        archived: false,
                        followUp: true,
                        unread: 0,
                        messages: Array.isArray(res.data.messages) ? res.data.messages : [],
                    },
                }));
                return;
            }
            if (res.source === 'api' && res.message) {
                setChatNotice(res.message);
                return;
            }
        }

        setThreads((prev) => ({
            ...prev,
            [activeExpert.id]: {
                ...(prev[activeExpert.id] || {}),
                archived: false,
                followUp: true,
                unread: 0,
                messages: [
                    ...(prev[activeExpert.id]?.messages || []),
                    {
                        id: `m-reset-${Date.now()}`,
                        sender: 'expert',
                        text: `Sesi konsultasi baru dibuka dengan ${activeExpert.name} (${activeExpert.petFocus}). Silakan sampaikan keluhan terbaru hewan Anda.`,
                        time: 'Baru saja',
                    },
                ],
            },
        }));
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if ((!draftMessage.trim() && !attachedPhoto && !attachedScan) || !activeExpert) return;

        setChatNotice('');
        const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
        const userText =
            draftMessage.trim() ||
            (attachedPhoto ? 'Berikut foto kondisi hewan peliharaan saya untuk ditinjau.' : `Melampirkan ringkasan Mora AI: ${attachedScan}`);

        const expertTarget = activeExpert;
        const scanContext = attachedScan;
        const photoSnap = attachedPhoto;

        if (hasAuthToken() && typeof expertTarget.id === 'number') {
            const existingThread = threads[expertTarget.id];
            setDraftMessage('');
            setAttachedPhoto(null);
            setAttachedScan('');

            if (typeof existingThread?.consultationId === 'number') {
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

                const res = await sendConsultationMessageApi(existingThread.consultationId, payload);
                if (res.ok && res.data) {
                    setThreads((prev) => ({
                        ...prev,
                        [expertTarget.id]: {
                            ...(prev[expertTarget.id] || {}),
                            archived: false,
                            unread: 0,
                            messages: [
                                ...(prev[expertTarget.id]?.messages || []),
                                {
                                    ...res.data,
                                    imageUrl: photoSnap?.url || '',
                                    scanBadge: scanContext || '',
                                },
                            ],
                        },
                    }));
                    return;
                }
            } else {
                const res = await createConsultationApi({
                    expert_profile_id: expertTarget.id,
                    type: 'chat',
                    pet_name_type: 'Hewan Peliharaan',
                    notes: scanContext ? `Lampiran Mora AI: ${scanContext}` : undefined,
                    initial_message: userText,
                });
                if (res.ok && res.data) {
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
                                { ...attRes.data, imageUrl: photoSnap.url },
                            ];
                        }
                    }
                    setThreads((prev) => ({
                        ...prev,
                        [expertTarget.id]: {
                            consultationId: res.data.id,
                            archived: false,
                            followUp: true,
                            unread: 0,
                            messages: appendedMessages,
                        },
                    }));
                    return;
                }
                if (res.source === 'api' && res.message) {
                    setChatNotice(res.message);
                    return;
                }
            }
        }

        const newUserMsg = {
            id: `m-u-${Date.now()}`,
            sender: 'user',
            text: userText,
            imageUrl: photoSnap?.url || '',
            scanBadge: scanContext || '',
            time: nowTime,
        };

        setThreads((prev) => ({
            ...prev,
            [expertTarget.id]: {
                ...(prev[expertTarget.id] || {}),
                archived: false,
                unread: 0,
                messages: [...(prev[expertTarget.id]?.messages || []), newUserMsg],
            },
        }));

        setDraftMessage('');
        setAttachedPhoto(null);
        setAttachedScan('');

        window.setTimeout(() => {
            const replyText = scanContext
                ? `Terima kasih telah melampirkan hasil "${scanContext}". Berdasarkan area fokus ${expertTarget.petFocus}, gejala ini perlu dipantau 24 jam ke depan. Jika membutuhkan pendampingan intensif atau evaluasi dosis obat dokter, Anda dapat menekan tombol Hire Pakar di kanan atas.`
                : `Terima kasih atas pesannya. Untuk kasus ${expertTarget.petFocus} tersebut, ${expertTarget.name} menyarankan pemantauan nafsu makan serta kebersihan area terkait. Jika ingin pemeriksaan terjadwal, gunakan opsi Hire Pakar (${formatRupiah(expertTarget.hireRate)}).`;

            setThreads((prev) => ({
                ...prev,
                [expertTarget.id]: {
                    ...(prev[expertTarget.id] || {}),
                    messages: [
                        ...(prev[expertTarget.id]?.messages || []),
                        {
                            id: `m-e-${Date.now()}`,
                            sender: 'expert',
                            text: replyText,
                            time: nowTime,
                        },
                    ],
                },
            }));
        }, 420);
    };

    return (
        <div className="flex min-h-[100dvh] w-full flex-col bg-[#FAFAFA] text-[#111111]">
            {/* Top Bar: stays aligned cleanly on 1 horizontal row on mobile and desktop */}
            <header className="flex items-center justify-between gap-2 border-b border-[#EAEAEA] bg-white px-4 py-3 sm:px-8 sm:py-3.5">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <button
                        type="button"
                        onClick={onBackToExperts}
                        aria-label="Kembali ke Pakar"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[12.5px] font-medium text-[#111111] transition-colors hover:border-[#111111] sm:w-auto sm:gap-1.5 sm:px-3.5"
                    >
                        <ArrowLeftIcon className="h-4 w-4 shrink-0" />
                        <span className="hidden sm:inline">Kembali ke Pakar</span>
                    </button>
                    <h1 className="truncate text-[17px] font-bold tracking-tight text-[#111111] sm:text-[20px]">
                        Chat Ahli Pakar
                    </h1>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <button
                        type="button"
                        onClick={() => onNavigatePath('/')}
                        className="hidden min-h-[38px] rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-[12.5px] font-medium text-[#595959] hover:text-[#111111] sm:inline-flex sm:items-center"
                    >
                        Beranda
                    </button>
                    <button
                        type="button"
                        onClick={handleNewConsultation}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] sm:min-h-[38px] sm:rounded-xl sm:px-4 sm:text-[12.5px]"
                    >
                        <PlusIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <span className="sm:hidden">Baru</span>
                        <span className="hidden sm:inline">Konsultasi Baru</span>
                    </button>
                </div>
            </header>

            {/* Main 2-Column Chat Container */}
            <main className="mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-1 gap-4 p-4 sm:p-6 lg:h-[calc(100dvh-68px)] lg:grid-cols-[350px_1fr]">
                {/* Left Thread List Column (Inbox / Unread / Follow-ups / Archived) */}
                <section
                    aria-label="Daftar percakapan ahli pakar"
                    className={`flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white ${
                        mobileShowThread ? 'hidden lg:flex' : 'flex'
                    }`}
                >
                    <div className="space-y-3 border-b border-[#F1F1F1] p-4">
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <label htmlFor="chat-expert-search" className="sr-only">
                                    Cari ahli pakar
                                </label>
                                <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                                <input
                                    id="chat-expert-search"
                                    type="search"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari pakar atau hewan..."
                                    className="min-h-[38px] w-full rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] pr-3 pl-9 text-[12.5px] text-[#111111] placeholder:text-[#737373]"
                                />
                            </div>
                            <span
                                aria-hidden="true"
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-white"
                            >
                                <ChatIcon className="h-4 w-4" />
                            </span>
                        </div>

                        {/* Tabs matching reference: Inbox / Unread / Follow-ups / Archived */}
                        <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#F5F5F5] p-1 text-[11px] font-medium">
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
                                    className={`min-h-[30px] rounded-lg px-1.5 transition-colors ${
                                        inboxTab === tab.id
                                            ? 'bg-white font-semibold text-[#111111] shadow-2xs'
                                            : 'text-[#595959] hover:text-[#111111]'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 divide-y divide-[#F5F5F5] overflow-y-auto p-2">
                        {filteredExperts.length === 0 ? (
                            <div className="py-10 text-center text-[12.5px] text-[#595959]">
                                Tidak ada percakapan di tab ini.
                            </div>
                        ) : (
                            filteredExperts.map((exp) => {
                                const thr = threads[exp.id] || { messages: [], unread: 0 };
                                const lastMsg = thr.messages[thr.messages.length - 1];
                                const isSelected = String(exp.id) === String(activeExpert?.id);
                                return (
                                    <button
                                        key={exp.id}
                                        type="button"
                                        onClick={() => handleSelectExpert(exp.id)}
                                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                                            isSelected ? 'bg-[#F3F4F6]' : 'hover:bg-[#FAFAFA]'
                                        }`}
                                    >
                                        <div className="relative h-11 w-11 shrink-0">
                                            <div className="h-11 w-11 overflow-hidden rounded-full bg-[#EAECEF]">
                                                <ExpertPortraitVisual variant={exp.visual} className="h-full w-full object-cover" />
                                            </div>
                                            <span
                                                title={exp.available ? 'Tersedia' : 'Sedang Sibuk'}
                                                className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                                                    exp.available ? 'bg-[#16A34A]' : 'bg-[#737373]'
                                                }`}
                                            />
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="truncate text-[13px] font-semibold text-[#111111]">
                                                    {exp.name}
                                                </p>
                                                <span className="shrink-0 text-[10.5px] text-[#737373]">
                                                    {lastMsg?.time || ''}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 flex items-center justify-between gap-2">
                                                <p className="truncate text-[12px] text-[#595959]">
                                                    {lastMsg?.text || exp.specialty}
                                                </p>
                                                {thr.unread > 0 && (
                                                    <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#18181B] px-1 text-[10px] font-semibold text-white">
                                                        {thr.unread}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </section>

                {/* Right Conversation Area */}
                <section
                    aria-label="Ruang percakapan konsultasi pakar"
                    className={`min-w-0 flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white ${
                        mobileShowThread ? 'flex' : 'hidden lg:flex'
                    }`}
                >
                    {activeExpert && (
                        <>
                            {/* Conversation Header */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F1F1] px-4 py-3.5 sm:px-6">
                                <div className="flex min-w-0 items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setMobileShowThread(false)}
                                        aria-label="Kembali ke daftar pakar"
                                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] text-[#111111] lg:hidden"
                                    >
                                        <ArrowLeftIcon className="h-4 w-4" />
                                    </button>

                                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#EAECEF]">
                                        <ExpertPortraitVisual variant={activeExpert.visual} className="h-full w-full object-cover" />
                                    </div>

                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="truncate text-[15px] font-semibold text-[#111111]">
                                                {activeExpert.name}
                                            </h2>
                                            <span className="rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#111111]">
                                                {activeExpert.available ? 'Tersedia' : 'Antrean'}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowProfileDrawer((prev) => !prev)}
                                            className="mt-0.5 text-left text-[12px] text-[#595959] hover:text-[#111111] hover:underline"
                                        >
                                            {activeExpert.specialty} · Chat {formatRupiah(activeExpert.chatRate)}/sesi
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => onHireExpert(activeExpert)}
                                        className="min-h-[36px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#111111] transition-colors hover:border-[#111111]"
                                    >
                                        Hire ({formatRupiah(activeExpert.hireRate)})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setShowProfileDrawer((prev) => !prev)}
                                        aria-label="Detail profil dan sertifikasi pakar"
                                        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                                            showProfileDrawer
                                                ? 'border-[#111111] bg-[#18181B] text-white'
                                                : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                                        }`}
                                    >
                                        <UserIcon className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Collapsible Expert Info Strip */}
                            {showProfileDrawer && (
                                <div className="border-b border-[#EAEAEA] bg-[#FAFAFA] px-6 py-4">
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div className="max-w-2xl space-y-1 text-[12.5px]">
                                            <p className="font-semibold text-[#111111]">
                                                Fokus: {activeExpert.petFocus} · Pengalaman {activeExpert.experienceYears || 5} tahun · {activeExpert.license}
                                            </p>
                                            <p className="text-[#595959]">{activeExpert.bio}</p>
                                            <p className="text-[#595959]">Jadwal praktik: {activeExpert.schedule}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowProfileDrawer(false)}
                                            aria-label="Tutup detail pakar"
                                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595959] hover:bg-[#EAECEF]"
                                        >
                                            <CloseIcon className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Chat Messages Feed */}
                            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
                                <div className="flex flex-col items-center gap-2 py-1">
                                    <span className="rounded-full border border-[#EAEAEA] bg-[#FAFAFA] px-3 py-1 text-[11px] font-medium text-[#595959]">
                                        Terhubung dengan Mora AI &amp; Resep Dokter
                                    </span>
                                    <span className="rounded-full bg-[#F5F5F5] px-3 py-0.5 text-[11px] font-medium text-[#595959]">
                                        Hari Ini
                                    </span>
                                </div>

                                {activeThread.messages.map((msg) => {
                                    const isUser = msg.sender === 'user';
                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                                        >
                                            {!isUser && (
                                                <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-[#EAECEF]">
                                                    <ExpertPortraitVisual
                                                        variant={activeExpert.visual}
                                                        className="h-full w-full object-cover"
                                                    />
                                                </div>
                                            )}

                                            <div className={`max-w-[82%] space-y-1 sm:max-w-[68%] ${isUser ? 'items-end text-right' : 'items-start'}`}>
                                                {msg.scanBadge && (
                                                    <p className="inline-block rounded-full bg-[#18181B] px-3 py-1 text-[11px] font-medium text-white">
                                                        Lampiran Mora AI: {msg.scanBadge}
                                                    </p>
                                                )}

                                                {msg.imageUrl && (
                                                    <div className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white p-1.5">
                                                        <img
                                                            src={msg.imageUrl}
                                                            alt="Foto kondisi hewan peliharaan"
                                                            className="max-h-52 w-full rounded-xl object-cover"
                                                        />
                                                    </div>
                                                )}

                                                <div
                                                    className={`rounded-2xl px-4 py-2.5 text-left text-[13.5px] leading-relaxed ${
                                                        isUser
                                                            ? 'rounded-br-sm bg-[#EAECEF] text-[#111111]'
                                                            : msg.type === 'recommendation'
                                                              ? 'rounded-bl-sm border border-[#E5E5E5] bg-white text-[#111111]'
                                                              : 'rounded-bl-sm bg-[#F5F5F5] text-[#111111]'
                                                    }`}
                                                >
                                                    {msg.title && (
                                                        <p className="mb-1 text-[12px] font-semibold text-[#111111]">
                                                            {msg.title}
                                                        </p>
                                                    )}
                                                    <p>{msg.text}</p>
                                                    {msg.type === 'recommendation' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onNavigatePath('/katalog')}
                                                            className="mt-2 inline-flex min-h-[32px] items-center rounded-full bg-[#18181B] px-3.5 text-[11.5px] font-medium text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            Lihat Obat &amp; Produk di Katalog
                                                        </button>
                                                    )}
                                                </div>
                                                <p className="px-1 text-[10.5px] text-[#737373]">{msg.time}</p>
                                            </div>

                                            {isUser && (
                                                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[10px] font-semibold text-white">
                                                    {currentUser?.name ? currentUser.name[0].toUpperCase() : 'U'}
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                                <div ref={bottomRef} />
                            </div>

                            {/* Bottom Message Composer */}
                            <form onSubmit={handleSendMessage} className="border-t border-[#F1F1F1] px-4 py-3.5 sm:px-6">
                                {chatNotice && (
                                    <p className="mb-2.5 rounded-xl bg-[#FEF2F2] px-3.5 py-2 text-[12px] font-medium text-[#991B1B]">
                                        {chatNotice}
                                    </p>
                                )}
                                {/* Attachment & Quick Scan Pills */}
                                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                                    {attachedScan && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-3 py-1 text-[11px] font-medium text-white">
                                            <span>Mora AI: {attachedScan}</span>
                                            <button
                                                type="button"
                                                onClick={() => setAttachedScan('')}
                                                aria-label="Hapus lampiran scan"
                                                className="hover:opacity-75"
                                            >
                                                <CloseIcon className="h-3 w-3" />
                                            </button>
                                        </span>
                                    )}
                                    {attachedPhoto && (
                                        <span className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1 text-[11px] font-medium text-[#111111]">
                                            <img
                                                src={attachedPhoto.url}
                                                alt="Lampiran"
                                                className="h-4 w-4 rounded object-cover"
                                            />
                                            <span className="max-w-[140px] truncate">{attachedPhoto.name}</span>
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
                                    {!attachedScan && (
                                        <button
                                            type="button"
                                            onClick={() => setAttachedScan(AI_SCAN_PRESETS[0].label)}
                                            className="rounded-full border border-[#E5E5E5] bg-white px-3 py-1 text-[11px] font-medium text-[#595959] hover:border-[#111111] hover:text-[#111111]"
                                        >
                                            + Lampirkan Hasil Mora AI
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] py-1.5 pr-1.5 pl-4 focus-within:border-[#111111] focus-within:bg-white">
                                    <input
                                        type="text"
                                        value={draftMessage}
                                        onChange={(e) => setDraftMessage(e.target.value)}
                                        placeholder={`Kirim pesan ke ${activeExpert.name}...`}
                                        className="min-h-[38px] flex-1 bg-transparent text-[13px] text-[#111111] placeholder:text-[#737373] focus:outline-none"
                                    />

                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handlePhotoChange}
                                        className="sr-only"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setAttachedScan(AI_SCAN_PRESETS[0].label)}
                                        title="Lampirkan ringkasan Mora AI"
                                        aria-label="Lampirkan ringkasan Mora AI"
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#595959] hover:bg-[#EAECEF] hover:text-[#111111]"
                                    >
                                        <PaperclipIcon className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        title="Unggah foto hewan"
                                        aria-label="Unggah foto hewan"
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#595959] hover:bg-[#EAECEF] hover:text-[#111111]"
                                    >
                                        <CameraIcon className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="submit"
                                        aria-label="Kirim pesan"
                                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-white transition-colors hover:bg-[#2B2B2B]"
                                    >
                                        <ArrowUpIcon className="h-4 w-4" />
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </section>
            </main>
        </div>
    );
}
