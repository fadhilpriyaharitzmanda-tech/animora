import React, { useEffect, useRef, useState } from 'react';
import { AI_SCAN_PRESETS, formatRupiah } from '../data/animoraData';
import { submitAiScan } from '../services/api';
import {
    ArrowLeftIcon,
    ArrowUpIcon,
    CameraIcon,
    ChatIcon,
    CloseIcon,
    HistoryIcon,
    MedicalCrossIcon,
    PaperclipIcon,
    PlusIcon,
    SidebarToggleIcon,
    TrashIcon,
} from './Icons';
import { ProductVisual } from './ProductVisuals';

const MORA_TEMPLATES = [
    {
        id: 'scan-skin',
        title: 'Scan Kulit & Bulu',
        description: 'Cek bercak kemerahan, kerak kering, atau bulu rontok lewat foto.',
        petType: 'Kucing',
        prompt: 'Ada bercak kemerahan dan bulu rontok di sekitar leher kucing saya, tolong cek indikasi dan produk yang cocok.',
        iconType: 'skin',
    },
    {
        id: 'scan-eye',
        title: 'Scan Mata & Telinga',
        description: 'Periksa kondisi mata berair, kemerahan, atau telinga kotor pada hewan.',
        petType: 'Kucing',
        prompt: 'Mata sebelah kanan hewan saya berair terus sejak kemarin, apa langkah penanganan awal dan obatnya?',
        iconType: 'eye',
    },
    {
        id: 'scan-ear',
        title: 'Saran Perawatan & Obat',
        description: 'Cari solusi pakan sensitif dan obat berlabel dokter sesuai gejala.',
        petType: 'Anjing',
        prompt: 'Anjing saya sering menggaruk telinga dan pencernaannya sensitif, rekomendasikan perawatan dan produknya.',
        iconType: 'care',
    },
];

function TemplateBadgeIcon({ type }) {
    if (type === 'skin') {
        return (
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAECEF] text-[#111111]">
                <CameraIcon className="h-4 w-4" />
            </span>
        );
    }
    if (type === 'eye') {
        return (
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAECEF] text-[#111111]">
                <MedicalCrossIcon className="h-4 w-4" />
            </span>
        );
    }
    return (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAECEF] text-[#111111]">
            <ChatIcon className="h-4 w-4" />
        </span>
    );
}

function matchCatalogProductsForAi(catalog, diagnosis, title) {
    if (!Array.isArray(catalog) || catalog.length === 0) return [];
    if (diagnosis?.isGreeting || diagnosis?.isPetRelated === false) return [];

    // Strict verified-medicine filter: never recommend pet tools/equipment/accessories
    const medicineCatalog = catalog.filter((prod) => Boolean(prod?.isMedicine));
    if (medicineCatalog.length === 0) return [];

    const contextText = [
        title || '',
        diagnosis?.summary || '',
        ...(diagnosis?.keywords || []),
    ]
        .join(' ')
        .toLowerCase();

    const expandedTerms = new Set(
        (diagnosis?.keywords || [])
            .map((k) => String(k).toLowerCase().trim())
            .filter(Boolean)
    );

    const medicineSynonymGroups = [
        [/kulit|lesi|krusta|keropeng|jamur|gatal|kemerahan|dermatitis|bulu/, ['dermcare', 'salep', 'kulit', 'jamur']],
        [/mata|berair|belekan|konjungtiva|kornea/, ['optivet', 'mata', 'tetes']],
        [/telinga|serumen|otitis|geleng|kuping/, ['auriclean', 'telinga', 'antiseptik']],
    ];

    medicineSynonymGroups.forEach(([pattern, terms]) => {
        if (pattern.test(contextText)) {
            terms.forEach((t) => expandedTerms.add(t));
        }
    });

    const scored = medicineCatalog
        .map((prod) => {
            const haystack = [prod.name, prod.shortDescription, prod.description, prod.category]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            let score = 0;
            expandedTerms.forEach((term) => {
                if (haystack.includes(term)) {
                    score += 25;
                }
            });

            return { prod, score };
        })
        .filter((item) => item.score >= 25);

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((item) => item.prod);
}

function resolveMatchingExpert(experts, diagnosis, title) {
    if (!Array.isArray(experts) || experts.length === 0) return null;

    const hintText = [
        diagnosis?.expertSpecialtyHint || '',
        diagnosis?.petType || '',
        title || '',
        diagnosis?.summary || '',
    ]
        .join(' ')
        .toLowerCase();

    const scored = experts.map((exp) => {
        const profile = [
            exp.specialty,
            exp.bio,
            ...(exp.skills || []),
            ...(exp.petTypes || []),
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();

        let score = exp.available !== false ? 5 : 0;
        const keywords = hintText.split(/[\s,&/]+/).filter((w) => w.length >= 4);
        keywords.forEach((kw) => {
            if (profile.includes(kw)) {
                score += 20;
            }
        });
        return { exp, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.exp || experts[0];
}

function formatHistoryTime(rawDate) {
    if (!rawDate) return 'Baru saja';
    if (typeof rawDate === 'string' && !rawDate.includes('T') && !rawDate.includes('-')) {
        return rawDate;
    }
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return 'Tersimpan';
    return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
    });
}

export default function MoraAiPage({
    products,
    experts,
    currentUser,
    aiHistory = null,
    aiQuota = null,
    initialPreset,
    onBackHome,
    onNavigatePath,
    onSelectCategoryAndGo,
    onOpenProduct,
    onAddToCart,
    onConsultExpert,
    onScanRecorded,
    onQuotaUpdate,
    onDeleteHistory,
    onClearHistory,
}) {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [petType, setPetType] = useState(initialPreset?.petType || 'Kucing');
    const [promptText, setPromptText] = useState('');
    const [attachedImage, setAttachedImage] = useState(null); // { url, name, file }
    const [activePresetId, setActivePresetId] = useState(initialPreset?.id || 'scan-skin');
    const [activeHistoryId, setActiveHistoryId] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analyzingWithImage, setAnalyzingWithImage] = useState(false);
    const [quotaState, setQuotaState] = useState(aiQuota);
    const [messages, setMessages] = useState([]);

    useEffect(() => {
        if (aiQuota) {
            setQuotaState(aiQuota);
        }
    }, [aiQuota]);
    const [localHistoryList, setLocalHistoryList] = useState([
        { id: 'h-1', label: 'Iritasi Kulit Kucing', presetId: 'scan-skin', time: 'Hari ini' },
        { id: 'h-2', label: 'Mata Berair Ringan', presetId: 'scan-eye', time: 'Kemarin' },
    ]);

    const historyList = Array.isArray(aiHistory)
        ? aiHistory.map((item) => ({
              id: item.id,
              label: item.title || 'Hasil Analisis AI',
              presetId: item.presetId || 'scan-skin',
              time: formatHistoryTime(item.createdAt),
              diagnosis: item,
          }))
        : localHistoryList;

    // Live camera state
    const [cameraOpen, setCameraOpen] = useState(false);
    const [cameraError, setCameraError] = useState('');
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const fileInputRef = useRef(null);
    const cameraFileFallbackRef = useRef(null);
    const threadEndRef = useRef(null);

    // Collapse sidebar automatically on narrow screens on initial mount
    useEffect(() => {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setSidebarOpen(false);
        }
    }, []);

    // If opened with a preselected preset from Home ("Simulasikan Scan Ini")
    useEffect(() => {
        if (initialPreset) {
            runAnalysis({
                presetId: initialPreset.id,
                pet: initialPreset.petType,
                text: initialPreset.notes,
                imageUrl: '',
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialPreset]);

    useEffect(() => {
        if (messages.length > 0) {
            threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, [messages, isAnalyzing]);

    const stopCameraStream = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
    };

    useEffect(() => {
        return () => {
            stopCameraStream();
        };
    }, []);

    useEffect(() => {
        if (!cameraOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                stopCameraStream();
                setCameraOpen(false);
                setCameraError('');
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [cameraOpen]);

    const handleOpenCamera = async () => {
        setCameraError('');
        setCameraOpen(true);

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCameraError('Browser atau perangkat tidak mendukung kamera langsung. Gunakan unggah foto di bawah.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: false,
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch {
            setCameraError(
                'Akses kamera tidak diizinkan atau perangkat kamera tidak ditemukan. Anda dapat mengambil foto lewat tombol unggah alternatif.'
            );
        }
    };

    const handleCloseCamera = () => {
        stopCameraStream();
        setCameraOpen(false);
        setCameraError('');
    };

    const handleCaptureFromCamera = () => {
        const video = videoRef.current;
        if (!video) return;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        canvas.toBlob(
            (blob) => {
                const file = blob
                    ? new File([blob], 'kamera-mora-ai.jpg', { type: 'image/jpeg' })
                    : null;
                setAttachedImage({ url: dataUrl, name: 'kamera-mora-ai.jpg', file });
            },
            'image/jpeg',
            0.9
        );
        handleCloseCamera();
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        setAttachedImage({ url, name: file.name, file });
        setCameraOpen(false);
    };

    const inferPresetFromText = (text, fallbackId = null) => {
        const lower = (text || '').toLowerCase();
        if (lower.includes('mata') || lower.includes('berair')) return 'scan-eye';
        if (lower.includes('telinga') || lower.includes('garuk telinga')) return 'scan-ear';
        if (lower.includes('kulit') || lower.includes('bulu') || lower.includes('jamur')) return 'scan-skin';
        return fallbackId || null;
    };

    const runAnalysis = async ({ presetId = null, pet, text, imageUrl, imageFile = null }) => {
        const chosenPresetId = presetId || inferPresetFromText(text, null);
        const recentHistory = messages.slice(-3).map((m) => ({
            role: m.role,
            text: m.role === 'user' ? m.text : `${m.title || ''}: ${m.data?.summary || ''}`,
        }));

        const userEntry = {
            id: `msg-u-${Date.now()}`,
            role: 'user',
            petType: pet,
            text: text || 'Mohon analisis foto kondisi hewan peliharaan saya ini.',
            imageUrl: imageUrl || '',
        };

        setMessages((prev) => [...prev, userEntry]);
        setPromptText('');
        setAttachedImage(null);
        setAnalyzingWithImage(Boolean(imageUrl || imageFile));
        setIsAnalyzing(true);

        const response = await submitAiScan({
            petType: pet,
            notes: userEntry.text,
            presetId: chosenPresetId,
            imageFile,
            history: recentHistory,
        });

        if (response.quota) {
            setQuotaState(response.quota);
            if (onQuotaUpdate) {
                onQuotaUpdate(response.quota);
            }
        }

        if (response.error) {
            const isQuotaError = response.error.status === 429;
            const errorEntry = {
                id: `msg-a-${Date.now()}`,
                role: 'assistant',
                title: isQuotaError ? 'Kuota Konsultasi Harian Tercapai' : 'Sesi Login Diperlukan',
                data: {
                    petType: pet,
                    urgency: isQuotaError ? 'Batas Harian' : 'Butuh Login',
                    isPetRelated: false,
                    isErrorCard: true,
                    errorStatus: response.error.status,
                    summary: response.error.message,
                    solutions: [],
                    redFlags: [],
                    recommendedProductIds: [],
                    disclaimer: 'Silakan konsultasi langsung dengan Ahli Pakar Animora jika membutuhkan pendampingan segera.',
                },
            };
            setMessages((prev) => [...prev, errorEntry]);
            setIsAnalyzing(false);
            setAnalyzingWithImage(false);
            return;
        }

        const presetObj = chosenPresetId
            ? AI_SCAN_PRESETS.find((p) => p.id === chosenPresetId) || null
            : null;

        const aiEntry = {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            title: response.data?.title || presetObj?.label || 'Hasil Analisis Kondisi Hewan',
            data: response.data,
        };

        setMessages((prev) => [...prev, aiEntry]);
        setIsAnalyzing(false);
        setAnalyzingWithImage(false);

        const isTransientReply = Boolean(response.data?.isGreeting) || !response.data?.id;
        if (isTransientReply) {
            return;
        }

        const resolvedTitle = response.data?.title || presetObj?.label || 'Hasil Analisis Kondisi Hewan';
        const resolvedId = response.data?.id || aiEntry.id;

        setActiveHistoryId(resolvedId);

        if (!Array.isArray(aiHistory)) {
            setLocalHistoryList((prev) => [
                {
                    id: resolvedId,
                    label: resolvedTitle,
                    presetId: chosenPresetId,
                    time: 'Baru saja',
                    diagnosis: {
                        id: resolvedId,
                        title: resolvedTitle,
                        petType: pet,
                        notes: userEntry.text,
                        ...response.data,
                    },
                },
                ...prev,
            ]);
        }

        if (onScanRecorded) {
            onScanRecorded({
                id: resolvedId,
                createdAt: response.data?.createdAt || 'Baru saja',
                title: resolvedTitle,
                petType: pet,
                notes: userEntry.text,
                ...response.data,
            });
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!promptText.trim() && !attachedImage) return;
        runAnalysis({
            presetId: null,
            pet: petType,
            text: promptText.trim(),
            imageUrl: attachedImage?.url || '',
            imageFile: attachedImage?.file || null,
        });
    };

    const handleTemplateClick = (tpl) => {
        setActivePresetId(tpl.id);
        setPetType(tpl.petType);
        runAnalysis({
            presetId: tpl.id,
            pet: tpl.petType,
            text: tpl.prompt,
            imageUrl: '',
        });
    };

    const handleNewScan = () => {
        setActiveHistoryId(null);
        setMessages([]);
        setPromptText('');
        setAttachedImage(null);
    };

    const handleSelectHistory = (item) => {
        setActiveHistoryId(item.id);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setSidebarOpen(false);
        }

        if (item.diagnosis?.summary) {
            const diag = item.diagnosis;
            setPetType(diag.petType || 'Kucing');
            setMessages([
                {
                    id: `hist-u-${item.id}`,
                    role: 'user',
                    petType: diag.petType || 'Kucing',
                    text: diag.notes || diag.title || 'Analisis kondisi hewan',
                    imageUrl: '',
                },
                {
                    id: `hist-a-${item.id}`,
                    role: 'assistant',
                    title: diag.title || item.label,
                    data: diag,
                },
            ]);
            return;
        }

        const found =
            AI_SCAN_PRESETS.find((p) => p.id === item.presetId) ||
            AI_SCAN_PRESETS[0];
        runAnalysis({
            presetId: found.id,
            pet: found.petType,
            text: found.notes,
            imageUrl: '',
        });
    };

    const handleDeleteHistoryItem = (e, itemId) => {
        e.stopPropagation();
        if (String(activeHistoryId) === String(itemId)) {
            handleNewScan();
        }
        if (onDeleteHistory) {
            onDeleteHistory(itemId);
        }
        if (!Array.isArray(aiHistory)) {
            setLocalHistoryList((prev) => prev.filter((item) => String(item.id) !== String(itemId)));
        }
    };

    const handleClearAllHistory = () => {
        handleNewScan();
        if (onClearHistory) {
            onClearHistory();
        }
        if (!Array.isArray(aiHistory)) {
            setLocalHistoryList([]);
        }
    };

    const greetingName = currentUser?.name ? `, ${currentUser.name}` : '';

    return (
        <div className="flex h-[100dvh] w-full overflow-hidden bg-[#FAF9F8] text-[#111111]">
            {sidebarOpen && (
                <div
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 z-20 bg-black/30 lg:hidden"
                />
            )}

            {/* Collapsible Left Sidebar: stays fixed while chat area scrolls independently */}
            {sidebarOpen && (
                <aside
                    aria-label="Sidebar Mora AI"
                    className="fixed inset-y-0 left-0 z-30 flex h-full w-[264px] shrink-0 flex-col overflow-hidden border-r border-[#EAEAEA] bg-[#FFFFFF] p-4 lg:static"
                >
                    {/* Sidebar Top Brand + Close button */}
                    <div className="flex shrink-0 items-center justify-between px-1 pt-1">
                        <button
                            type="button"
                            onClick={handleNewScan}
                            className="flex items-center gap-2.5 text-left"
                        >
                            <img
                                src="/images/mora-ai-icon.png"
                                alt="Logo Mora AI"
                                className="h-8 w-8 rounded-full object-contain mix-blend-multiply"
                            />
                            <span className="text-[16px] font-bold tracking-tight text-[#111111]">Mora AI</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setSidebarOpen(false)}
                            aria-label="Tutup sidebar Mora AI"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                        >
                            <SidebarToggleIcon className="h-4 w-4" />
                        </button>
                    </div>

                    {/* Obrolan Baru CTA */}
                    <div className="mt-5 shrink-0">
                        <button
                            type="button"
                            onClick={handleNewScan}
                            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-left text-[13px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                        >
                            <PlusIcon className="h-4 w-4 shrink-0" />
                            <span>Obrolan Baru</span>
                        </button>
                    </div>

                    {/* Riwayat Obrolan & Scan */}
                    <div className="mt-6 flex min-h-0 flex-1 flex-col">
                        <div className="flex items-center justify-between gap-2 px-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                                Riwayat ({historyList.length})
                            </p>
                            {historyList.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleClearAllHistory}
                                    className="text-[11px] font-semibold text-[#737373] transition-colors hover:text-[#991B1B]"
                                >
                                    Hapus Semua
                                </button>
                            )}
                        </div>
                        <div className="mt-2 flex-1 space-y-1 overflow-y-auto pr-1">
                            {historyList.length === 0 ? (
                                <p className="rounded-xl bg-[#FAFAFA] px-3 py-3 text-[12px] text-[#737373]">
                                    Belum ada riwayat chat. Mulai obrolan baru di sebelah kanan.
                                </p>
                            ) : (
                                historyList.map((item) => {
                                    const isSelected = String(activeHistoryId) === String(item.id);
                                    return (
                                        <div
                                            key={item.id}
                                            className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors ${
                                                isSelected
                                                    ? 'bg-[#EAECEF] text-[#111111]'
                                                    : 'text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]'
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => handleSelectHistory(item)}
                                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-[12.5px]"
                                            >
                                                <span className="flex min-w-0 items-center gap-2">
                                                    <HistoryIcon className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="truncate font-medium">{item.label}</span>
                                                </span>
                                                <span className="shrink-0 text-[10px] text-[#737373]">
                                                    {item.time}
                                                </span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteHistoryItem(e, item.id)}
                                                title={`Hapus riwayat ${item.label}`}
                                                aria-label={`Hapus riwayat ${item.label}`}
                                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#737373] transition-colors hover:bg-white hover:text-[#991B1B] sm:opacity-60 sm:group-hover:opacity-100"
                                            >
                                                <TrashIcon className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </aside>
            )}

            {/* Main Mora AI Workspace */}
            <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-[radial-gradient(circle_at_top_right,#F4ECE8_0%,#FAF9F8_42%,#FAF9F8_100%)]">
                {/* Top Pinned Bar */}
                <header className="z-20 flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen((prev) => !prev)}
                            aria-label={sidebarOpen ? 'Sembunyikan sidebar' : 'Buka sidebar'}
                            aria-expanded={sidebarOpen}
                            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <SidebarToggleIcon className="h-4 w-4" />
                            <span className="hidden sm:inline">{sidebarOpen ? 'Tutup Sidebar' : 'Menu Mora AI'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={onBackHome}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-semibold text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <ArrowLeftIcon className="h-4 w-4" />
                            <span>Kembali</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-2">
                        {messages.length > 0 && (
                            <button
                                type="button"
                                onClick={handleNewScan}
                                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                            >
                                Scan Baru
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/katalog')}
                            className="min-h-[38px] rounded-full bg-[#111111] px-4 text-[12px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            Katalog
                        </button>
                    </div>
                </header>

                {/* Center Scrollable Content */}
                <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
                    <div
                        className={`mx-auto flex min-h-full w-full max-w-4xl flex-col ${
                            messages.length === 0 ? 'justify-center' : 'justify-start'
                        }`}
                    >
                    {messages.length === 0 ? (
                        /* Welcome Screen matching SETO reference + Mora AI Mascot + 3 Template Columns */
                        <div className="flex flex-col items-center text-center">
                            <img
                                src="/images/mora-ai-icon.png"
                                alt="Maskot Mora AI"
                                className="h-28 w-28 object-contain mix-blend-multiply sm:h-32 sm:w-32"
                            />

                            <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[#111111] sm:text-[34px]">
                                Halo{greetingName}! Saya Mora AI
                            </h1>
                            <p className="mt-1.5 text-[14px] text-[#595959] sm:text-[15px]">
                                Unggah foto atau gunakan kamera cepat untuk melihat indikasi awal penyakit hewan peliharaan.
                            </p>

                            {/* Quick Camera Hero CTA pill */}
                            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleOpenCamera}
                                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111111] px-5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                                >
                                    <CameraIcon className="h-4 w-4" />
                                    <span>Analisis Lewat Kamera</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-5 py-2 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    <PaperclipIcon className="h-4 w-4" />
                                    <span>Unggah Foto Hewan</span>
                                </button>
                            </div>

                            {/* 3-Column Quick Templates with aligned icons, headings & descriptions */}
                            <div className="mt-8 grid w-full max-w-3xl grid-cols-1 gap-4 text-left md:grid-cols-3">
                                {MORA_TEMPLATES.map((tpl) => (
                                    <button
                                        key={tpl.id}
                                        type="button"
                                        onClick={() => handleTemplateClick(tpl)}
                                        className="flex h-full flex-col items-start justify-start rounded-2xl border border-[#EAEAEA] bg-white p-5 text-left transition-colors hover:border-[#111111]"
                                    >
                                        <TemplateBadgeIcon type={tpl.iconType} />
                                        <h2 className="mt-4 text-[14px] font-semibold text-[#111111]">{tpl.title}</h2>
                                        <p className="mt-1.5 text-[12px] leading-relaxed text-[#595959]">
                                            {tpl.description}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        /* Active Mora AI Scan Thread */
                        <div className="mx-auto w-full max-w-3xl space-y-5 py-2">
                            {messages.map((msg) => {
                                if (msg.role === 'user') {
                                    return (
                                        <div key={msg.id} className="flex justify-end">
                                            <div className="max-w-[85%] space-y-2 rounded-2xl bg-[#111111] px-4 py-3 text-white">
                                                {msg.imageUrl && (
                                                    <img
                                                        src={msg.imageUrl}
                                                        alt="Foto hewan yang dianalisis"
                                                        className="max-h-48 rounded-xl object-cover"
                                                    />
                                                )}
                                                <p className="text-[11px] font-medium text-[#D4D4D4]">
                                                    Jenis Hewan: {msg.petType}
                                                </p>
                                                <p className="text-[13px] leading-relaxed">{msg.text}</p>
                                            </div>
                                        </div>
                                    );
                                }

                                const isBriefNonClinical =
                                    Boolean(msg.data?.isGreeting) ||
                                    Boolean(msg.data?.isErrorCard) ||
                                    (msg.data?.isPetRelated === false && (msg.data?.solutions || []).length === 0);

                                const apiMatchedProducts =
                                    Array.isArray(msg.data?.recommendedProducts) &&
                                    msg.data.recommendedProducts.length > 0
                                        ? msg.data.recommendedProducts
                                        : (msg.data?.recommendedProductIds || [])
                                              .map((id) => products.find((p) => String(p.id) === String(id)))
                                              .filter((p) => Boolean(p && p.isMedicine));

                                const usesStrictBackendIds =
                                    Boolean(msg.data?.aiProvider) || Array.isArray(msg.data?.recommendedProductIds);

                                const recommendedProducts = isBriefNonClinical
                                    ? []
                                    : apiMatchedProducts.length > 0
                                      ? apiMatchedProducts
                                      : usesStrictBackendIds
                                        ? []
                                        : matchCatalogProductsForAi(products, msg.data, msg.title);

                                const redFlags = Array.isArray(msg.data?.redFlags) ? msg.data.redFlags : [];
                                const alternativeAdvice =
                                    !isBriefNonClinical && recommendedProducts.length === 0
                                        ? msg.data?.alternativeAdvice || null
                                        : null;
                                const matchedExpert = resolveMatchingExpert(experts, msg.data, msg.title);

                                if (isBriefNonClinical) {
                                    return (
                                        <article
                                            key={msg.id}
                                            className={`space-y-3 rounded-2xl border p-4 sm:p-5 ${
                                                msg.data?.isErrorCard
                                                    ? 'border-[#FECACA] bg-[#FEF2F2]'
                                                    : 'border-[#E5E5E5] bg-white'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-2.5">
                                                    <img
                                                        src="/images/mora-ai-icon.png"
                                                        alt="Mora AI"
                                                        className="h-7 w-7 rounded-full object-contain mix-blend-multiply"
                                                    />
                                                    <h2 className="text-[14.5px] font-semibold text-[#111111]">
                                                        {msg.title}
                                                    </h2>
                                                </div>
                                                {msg.data?.urgency && (
                                                    <span className="rounded-lg bg-[#F5F5F5] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                                                        {msg.data.urgency}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[13.5px] leading-relaxed text-[#595959]">
                                                {msg.data.summary}
                                            </p>
                                            {msg.data?.isErrorCard && (
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    {msg.data.errorStatus === 401 ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => onNavigatePath('/login')}
                                                            className="min-h-[36px] rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white"
                                                        >
                                                            Login Sekarang
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => onConsultExpert(matchedExpert, 'chat', msg.title)}
                                                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12px] font-semibold text-white"
                                                        >
                                                            <ChatIcon className="h-3.5 w-3.5" />
                                                            <span>Konsultasi ke Ahli Pakar</span>
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </article>
                                    );
                                }

                                return (
                                    <article
                                        key={msg.id}
                                        className="space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F0] pb-3">
                                            <div className="flex items-center gap-2.5">
                                                <img
                                                    src="/images/mora-ai-icon.png"
                                                    alt="Mora AI"
                                                    className="h-8 w-8 rounded-full object-contain mix-blend-multiply"
                                                />
                                                <div>
                                                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#595959]">
                                                        Analisis Mora AI · {msg.data.petType}
                                                    </p>
                                                    <h2 className="text-[16px] font-semibold text-[#111111]">
                                                        {msg.title}
                                                    </h2>
                                                </div>
                                            </div>
                                            <span className="rounded-lg bg-[#F5F5F5] px-3 py-1 text-[12px] font-semibold text-[#111111]">
                                                {msg.data.urgency}
                                            </span>
                                        </div>

                                        <div>
                                            <h3 className="text-[13px] font-semibold text-[#111111]">
                                                Ringkasan Masalah &amp; Solusi
                                            </h3>
                                            <p className="mt-1.5 text-[14px] leading-relaxed text-[#595959]">
                                                {msg.data.summary}
                                            </p>
                                        </div>

                                        {(msg.data.solutions || []).length > 0 && (
                                            <div>
                                                <h3 className="text-[13px] font-semibold text-[#111111]">
                                                    Langkah Penanganan Awal
                                                </h3>
                                                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#595959]">
                                                    {msg.data.solutions.map((step, i) => (
                                                        <li key={i}>{step}</li>
                                                    ))}
                                                </ol>
                                            </div>
                                        )}

                                        {redFlags.length > 0 && (
                                            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
                                                <h3 className="text-[12.5px] font-semibold text-[#991B1B]">
                                                    Tanda Bahaya (Segera ke Klinik &lt;24 Jam)
                                                </h3>
                                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-[#7F1D1D]">
                                                    {redFlags.map((flag, i) => (
                                                        <li key={i}>{flag}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {recommendedProducts.length > 0 ? (
                                            <div>
                                                <h3 className="text-[13px] font-semibold text-[#111111]">
                                                    Rekomendasi Obat Terverifikasi Animora
                                                </h3>
                                                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                                                    {recommendedProducts.map((prod) => (
                                                        <button
                                                            key={prod.id}
                                                            type="button"
                                                            onClick={() => onOpenProduct(prod)}
                                                            className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E5E5] bg-white p-2 text-left transition-colors hover:border-[#111111] sm:p-2.5"
                                                        >
                                                            <div className="aspect-square w-full overflow-hidden rounded-lg bg-[#EAECEF]">
                                                                <ProductVisual
                                                                    type={prod.visual}
                                                                    imageUrl={prod.imageUrl}
                                                                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                                                                />
                                                            </div>
                                                            <div className="mt-2.5 px-0.5">
                                                                <p className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[#111111] group-hover:underline sm:text-[13px]">
                                                                    {prod.name}
                                                                </p>
                                                                <p className="mt-1 text-[12.5px] font-bold text-[#111111] sm:text-[13px]">
                                                                    {formatRupiah(prod.price)}
                                                                </p>
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            alternativeAdvice && (
                                                <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                                                    <h3 className="text-[13px] font-semibold text-[#111111]">
                                                        Belum Ada Obat Terverifikasi yang Cocok di Katalog
                                                    </h3>
                                                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#595959]">
                                                        {alternativeAdvice.honestNote}
                                                    </p>
                                                    {alternativeAdvice.whereToBuy && (
                                                        <p className="mt-2 text-[12.5px] leading-relaxed text-[#111111]">
                                                            <span className="font-semibold">Alternatif tempat beli: </span>
                                                            {alternativeAdvice.whereToBuy}
                                                        </p>
                                                    )}
                                                    {Array.isArray(alternativeAdvice.brandRecommendations) &&
                                                        alternativeAdvice.brandRecommendations.length > 0 && (
                                                            <div className="mt-2.5">
                                                                <p className="text-[12px] font-semibold text-[#111111]">
                                                                    Referensi Merek Veteriner Umum (konfirmasikan dosis ke dokter):
                                                                </p>
                                                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                                    {alternativeAdvice.brandRecommendations.map((brand, i) => (
                                                                        <span
                                                                            key={i}
                                                                            className="rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#111111]"
                                                                        >
                                                                            {brand}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                </div>
                                            )
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F0F0] pt-3">
                                            <p className="text-[11px] text-[#595959]">
                                                {msg.data.disclaimer}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => onConsultExpert(matchedExpert, 'chat', msg.title)}
                                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#111111] bg-white px-4 text-[12px] font-semibold text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
                                            >
                                                <ChatIcon className="h-3.5 w-3.5" />
                                                <span>
                                                    {matchedExpert?.specialty
                                                        ? `Tanya ${matchedExpert.name}`
                                                        : 'Tanya Ahli Pakar'}
                                                </span>
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}

                            {isAnalyzing && (
                                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5 text-[13px] text-[#595959]">
                                    {analyzingWithImage
                                        ? 'Mora AI sedang menganalisis gambar dan masalah hewan Anda...'
                                        : 'Mora AI sedang menganalisis pertanyaan Anda...'}
                                </div>
                            )}

                            <div ref={threadEndRef} />
                        </div>
                    )}
                    </div>
                </main>

                {/* Live Camera Capture Modal / Inline Drawer */}
                {cameraOpen && (
                    <div
                        role="dialog"
                        aria-label="Kamera Cepat Mora AI"
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    >
                        <div className="w-full max-w-lg rounded-2xl border border-[#E5E5E5] bg-white p-5">
                            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                                <h2 className="text-[15px] font-semibold text-[#111111]">
                                    Kamera Cepat Mora AI
                                </h2>
                                <button
                                    type="button"
                                    onClick={handleCloseCamera}
                                    aria-label="Tutup kamera"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5]"
                                >
                                    <CloseIcon className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="mt-4">
                                {cameraError ? (
                                    <div className="rounded-xl bg-[#F5F5F5] p-5 text-center">
                                        <p className="text-[13px] leading-relaxed text-[#595959]">{cameraError}</p>
                                        <button
                                            type="button"
                                            onClick={() => cameraFileFallbackRef.current?.click()}
                                            className="mt-4 min-h-[40px] rounded-full bg-[#111111] px-5 text-[12px] font-medium text-white"
                                        >
                                            Ambil / Pilih Foto dari Perangkat
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#111111]">
                                            <video
                                                ref={videoRef}
                                                autoPlay
                                                playsInline
                                                muted
                                                className="h-full w-full object-cover"
                                            />
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={handleCloseCamera}
                                                className="min-h-[40px] rounded-full border border-[#E5E5E5] px-4 text-[12px] font-medium text-[#111111]"
                                            >
                                                Batal
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleCaptureFromCamera}
                                                className="min-h-[40px] rounded-full bg-[#111111] px-5 text-[12px] font-medium text-white hover:bg-[#2B2B2B]"
                                            >
                                                Ambil Foto Sekarang
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Bottom Pinned Composer Box matching SETO reference */}
                <div className="z-10 w-full shrink-0 px-4 pt-2 pb-5 sm:px-8">
                    <form
                        onSubmit={handleSubmit}
                        className="mx-auto w-full max-w-3xl rounded-2xl border border-[#E5E5E5] bg-white p-3.5 shadow-[0_6px_24px_rgba(17,17,17,0.04)] focus-within:border-[#111111] focus-within:ring-1 focus-within:ring-[#111111]"
                    >
                        {attachedImage && (
                            <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl bg-[#F5F5F5] px-3 py-2">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <img
                                        src={attachedImage.url}
                                        alt="Lampiran foto hewan"
                                        className="h-10 w-10 rounded-lg object-cover"
                                    />
                                    <span className="truncate text-[12px] font-medium text-[#111111]">
                                        {attachedImage.name}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setAttachedImage(null)}
                                    aria-label="Hapus lampiran foto"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595959] hover:bg-white hover:text-[#111111]"
                                >
                                    <CloseIcon className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}

                        <label htmlFor="mora-prompt-input" className="sr-only">
                            Tulis keluhan atau gejala hewan peliharaan
                        </label>
                        <textarea
                            id="mora-prompt-input"
                            rows={2}
                            value={promptText}
                            onChange={(e) => setPromptText(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSubmit(e);
                                }
                            }}
                            placeholder="Ceritakan gejala hewan peliharaan atau lampirkan foto untuk dianalisis Mora AI..."
                            className="w-full resize-none bg-transparent px-1 text-[13px] text-[#111111] placeholder:text-[#737373] focus:outline-none"
                        />

                        {/* Hidden file inputs */}
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileSelect}
                            className="sr-only"
                        />
                        <input
                            ref={cameraFileFallbackRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleFileSelect}
                            className="sr-only"
                        />

                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#F2F2F2] pt-2.5">
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    title="Lampirkan foto"
                                    aria-label="Lampirkan foto hewan"
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAECEF]"
                                >
                                    <PaperclipIcon className="h-4 w-4" />
                                </button>

                                <button
                                    type="button"
                                    onClick={handleOpenCamera}
                                    title="Kamera cepat"
                                    aria-label="Analisis lewat kamera"
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAECEF]"
                                >
                                    <CameraIcon className="h-4 w-4" />
                                </button>

                                <label htmlFor="mora-pet-select" className="sr-only">
                                    Pilih jenis hewan
                                </label>
                                <select
                                    id="mora-pet-select"
                                    value={petType}
                                    onChange={(e) => setPetType(e.target.value)}
                                    className="h-9 cursor-pointer rounded-full bg-[#F5F5F5] px-3 text-[12px] font-medium text-[#111111] hover:bg-[#EAECEF]"
                                >
                                    <option value="Kucing">Kucing</option>
                                    <option value="Anjing">Anjing</option>
                                    <option value="Burung">Burung</option>
                                    <option value="Ikan">Ikan</option>
                                    <option value="Hewan Kecil">Hewan Kecil</option>
                                </select>
                            </div>

                            <button
                                type="submit"
                                disabled={!promptText.trim() && !attachedImage}
                                aria-label="Kirim ke Mora AI"
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-40"
                            >
                                <ArrowUpIcon className="h-4 w-4" />
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
