import React, { useEffect, useRef, useState } from 'react';
import { AI_SCAN_PRESETS, formatRupiah } from '../data/animoraData';
import { submitAiScan } from '../services/api';
import {
    ArrowLeftIcon,
    ArrowUpIcon,
    CameraIcon,
    ChatIcon,
    ChevronDownIcon,
    CloseIcon,
    GridIcon,
    HistoryIcon,
    HomeIcon,
    MedicalCrossIcon,
    PaperclipIcon,
    SidebarToggleIcon,
    UserIcon,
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

export default function MoraAiPage({
    products,
    experts,
    currentUser,
    initialPreset,
    onBackHome,
    onNavigatePath,
    onSelectCategoryAndGo,
    onOpenProduct,
    onAddToCart,
    onConsultExpert,
}) {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [toolsExpanded, setToolsExpanded] = useState(true);
    const [petType, setPetType] = useState(initialPreset?.petType || 'Kucing');
    const [promptText, setPromptText] = useState('');
    const [attachedImage, setAttachedImage] = useState(null); // { url, name }
    const [activePresetId, setActivePresetId] = useState(initialPreset?.id || 'scan-skin');
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [messages, setMessages] = useState([]);
    const [historyList, setHistoryList] = useState([
        { id: 'h-1', label: 'Iritasi Kulit Kucing', presetId: 'scan-skin', time: 'Hari ini' },
        { id: 'h-2', label: 'Mata Berair Ringan', presetId: 'scan-eye', time: 'Kemarin' },
    ]);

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
        setAttachedImage({ url: dataUrl, name: 'kamera-mora-ai.jpg' });
        handleCloseCamera();
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        setAttachedImage({ url, name: file.name });
        setCameraOpen(false);
    };

    const inferPresetFromText = (text, fallbackId) => {
        const lower = (text || '').toLowerCase();
        if (lower.includes('mata')) return 'scan-eye';
        if (lower.includes('telinga') || lower.includes('garuk telinga')) return 'scan-ear';
        if (lower.includes('kulit') || lower.includes('bulu') || lower.includes('jamur')) return 'scan-skin';
        return fallbackId || 'scan-skin';
    };

    const runAnalysis = async ({ presetId, pet, text, imageUrl }) => {
        const chosenPresetId = inferPresetFromText(text, presetId);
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
        setIsAnalyzing(true);

        const response = await submitAiScan({
            petType: pet,
            notes: userEntry.text,
            presetId: chosenPresetId,
        });

        const presetObj = AI_SCAN_PRESETS.find((p) => p.id === chosenPresetId) || AI_SCAN_PRESETS[0];

        const aiEntry = {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            title: presetObj.label,
            data: response.data,
        };

        setMessages((prev) => [...prev, aiEntry]);
        setIsAnalyzing(false);

        setHistoryList((prev) => {
            const exists = prev.some((h) => h.label === presetObj.label);
            if (exists) return prev;
            return [{ id: `h-${Date.now()}`, label: presetObj.label, presetId: chosenPresetId, time: 'Baru saja' }, ...prev];
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!promptText.trim() && !attachedImage) return;
        runAnalysis({
            presetId: activePresetId,
            pet: petType,
            text: promptText.trim(),
            imageUrl: attachedImage?.url || '',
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
        setMessages([]);
        setPromptText('');
        setAttachedImage(null);
    };

    const greetingName = currentUser?.name ? `, ${currentUser.name}` : '';

    return (
        <div className="flex min-h-[100dvh] w-full bg-[#FAF9F8] text-[#111111]">
            {/* Collapsible Left Sidebar (SETO reference layout) */}
            {sidebarOpen && (
                <aside
                    aria-label="Sidebar Mora AI"
                    className="fixed inset-y-0 left-0 z-30 flex w-[256px] shrink-0 flex-col justify-between border-r border-[#EAEAEA] bg-[#FFFFFF] p-4 lg:static"
                >
                    <div className="space-y-5 overflow-y-auto">
                        {/* Sidebar Top Brand + Close button */}
                        <div className="flex items-center justify-between px-1 pt-1">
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

                        {/* Main Navigation Items */}
                        <nav aria-label="Navigasi Mora AI" className="space-y-1">
                            <button
                                type="button"
                                onClick={handleNewScan}
                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition-colors ${
                                    messages.length === 0
                                        ? 'bg-[#F5F5F5] font-semibold text-[#111111]'
                                        : 'font-medium text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]'
                                }`}
                            >
                                <HomeIcon className="h-4 w-4 shrink-0" />
                                <span>Scan Baru</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onNavigatePath('/')}
                                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <ArrowLeftIcon className="h-4 w-4 shrink-0" />
                                <span>Beranda Animora</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onNavigatePath('/katalog')}
                                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <GridIcon className="h-4 w-4 shrink-0" />
                                <span>Katalog Produk</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onNavigatePath('/edukasi')}
                                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <HistoryIcon className="h-4 w-4 shrink-0" />
                                <span>Artikel &amp; Edukasi</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onSelectCategoryAndGo('Obat Dokter')}
                                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <MedicalCrossIcon className="h-4 w-4 shrink-0" />
                                <span>Obat Label Dokter</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onConsultExpert(experts[0], 'chat', '')}
                                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                            >
                                <ChatIcon className="h-4 w-4 shrink-0" />
                                <span>Konsultasi Pakar</span>
                            </button>
                        </nav>

                        {/* Collapsible AI Tools & Scan History section */}
                        <div className="border-t border-[#F0F0F0] pt-4">
                            <button
                                type="button"
                                onClick={() => setToolsExpanded((prev) => !prev)}
                                aria-expanded={toolsExpanded}
                                className="flex w-full items-center justify-between px-2 py-1 text-[12px] font-semibold text-[#111111]"
                            >
                                <span>Alat &amp; Riwayat Scan</span>
                                <ChevronDownIcon
                                    className={`h-3.5 w-3.5 text-[#595959] transition-transform ${
                                        toolsExpanded ? 'rotate-180' : ''
                                    }`}
                                />
                            </button>

                            {toolsExpanded && (
                                <div className="mt-2 space-y-1">
                                    <button
                                        type="button"
                                        onClick={handleOpenCamera}
                                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] font-medium text-[#111111] hover:bg-[#F5F5F5]"
                                    >
                                        <CameraIcon className="h-4 w-4 shrink-0" />
                                        <span>Kamera Cepat</span>
                                    </button>

                                    {historyList.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => {
                                                const found =
                                                    AI_SCAN_PRESETS.find((p) => p.id === item.presetId) ||
                                                    AI_SCAN_PRESETS[0];
                                                runAnalysis({
                                                    presetId: found.id,
                                                    pet: found.petType,
                                                    text: found.notes,
                                                    imageUrl: '',
                                                });
                                            }}
                                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[12px] text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <HistoryIcon className="h-3.5 w-3.5 shrink-0" />
                                                <span className="truncate">{item.label}</span>
                                            </span>
                                            <span className="shrink-0 text-[10px] text-[#737373]">{item.time}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Bottom User / Back Card matching SETO reference */}
                    <div className="mt-4 space-y-2.5 rounded-2xl bg-[#EAECEF] p-3">
                        <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111]">
                                <UserIcon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-[12px] font-semibold text-[#111111]">
                                    {currentUser ? currentUser.name : 'Pemilik Hewan'}
                                </p>
                                <p className="truncate text-[11px] text-[#595959]">
                                    {currentUser ? currentUser.roleLabel : 'Mode Tamu Animora'}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onBackHome}
                            className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span>Kembali ke Animora</span>
                        </button>
                    </div>
                </aside>
            )}

            {/* Main Mora AI Workspace */}
            <div className="relative flex min-h-[100dvh] flex-1 flex-col justify-between bg-[radial-gradient(circle_at_top_right,#F4ECE8_0%,#FAF9F8_42%,#FAF9F8_100%)]">
                {/* Top Minimal Bar: Sidebar Toggle + Always-accessible Simple Back Button */}
                <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
                <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-6 sm:px-8">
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

                            {/* 3-Column Quick Templates matching SETO 3-column card grid */}
                            <div className="mt-8 grid w-full max-w-3xl grid-cols-1 gap-4 text-left md:grid-cols-3">
                                {MORA_TEMPLATES.map((tpl) => (
                                    <button
                                        key={tpl.id}
                                        type="button"
                                        onClick={() => handleTemplateClick(tpl)}
                                        className="flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-5 transition-colors hover:border-[#111111]"
                                    >
                                        <TemplateBadgeIcon type={tpl.iconType} />
                                        <div className="mt-5">
                                            <h2 className="text-[14px] font-semibold text-[#111111]">{tpl.title}</h2>
                                            <p className="mt-1 text-[12px] leading-relaxed text-[#595959]">
                                                {tpl.description}
                                            </p>
                                        </div>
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

                                const recommendedProducts = (msg.data?.recommendedProductIds || [])
                                    .map((id) => products.find((p) => p.id === id))
                                    .filter(Boolean);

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

                                        <p className="text-[14px] leading-relaxed text-[#595959]">
                                            {msg.data.summary}
                                        </p>

                                        <div>
                                            <h3 className="text-[13px] font-semibold text-[#111111]">
                                                Solusi &amp; Langkah Awal
                                            </h3>
                                            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#595959]">
                                                {(msg.data.solutions || []).map((step, i) => (
                                                    <li key={i}>{step}</li>
                                                ))}
                                            </ol>
                                        </div>

                                        <div>
                                            <h3 className="text-[13px] font-semibold text-[#111111]">
                                                Contoh Produk Rekomendasi Animora
                                            </h3>
                                            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                {recommendedProducts.map((prod) => (
                                                    <div
                                                        key={prod.id}
                                                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] p-3"
                                                    >
                                                        <div className="flex min-w-0 items-center gap-3">
                                                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EAECEF]">
                                                                <ProductVisual type={prod.visual} className="h-full w-full" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => onOpenProduct(prod)}
                                                                    className="block truncate text-left text-[13px] font-semibold text-[#111111] hover:underline"
                                                                >
                                                                    {prod.name}
                                                                </button>
                                                                <p className="text-[12px] text-[#595959]">
                                                                    {formatRupiah(prod.price)}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => onAddToCart(prod)}
                                                            className="shrink-0 rounded-full bg-[#111111] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#2B2B2B]"
                                                        >
                                                            Tambah
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F0F0] pt-3">
                                            <p className="text-[11px] text-[#595959]">
                                                {msg.data.disclaimer}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => onConsultExpert(experts[0], 'chat', msg.title)}
                                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#111111] bg-white px-4 text-[12px] font-semibold text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
                                            >
                                                <ChatIcon className="h-3.5 w-3.5" />
                                                <span>Tanya Ahli Pakar</span>
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}

                            {isAnalyzing && (
                                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5 text-[13px] text-[#595959]">
                                    Mora AI sedang menganalisis foto dan gejala hewan Anda...
                                </div>
                            )}

                            <div ref={threadEndRef} />
                        </div>
                    )}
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

                {/* Bottom Sticky Composer Box matching SETO reference */}
                <div className="sticky bottom-0 z-10 w-full px-4 pt-2 pb-5 sm:px-8">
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

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F2F2] pt-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3.5 py-1.5 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAECEF]"
                                >
                                    <PaperclipIcon className="h-3.5 w-3.5" />
                                    <span>Lampirkan</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleOpenCamera}
                                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3.5 py-1.5 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAECEF]"
                                >
                                    <CameraIcon className="h-3.5 w-3.5" />
                                    <span>Kamera</span>
                                </button>

                                <label htmlFor="mora-pet-select" className="sr-only">
                                    Pilih jenis hewan
                                </label>
                                <select
                                    id="mora-pet-select"
                                    value={petType}
                                    onChange={(e) => setPetType(e.target.value)}
                                    className="min-h-[34px] cursor-pointer rounded-full bg-[#F5F5F5] px-3.5 py-1.5 text-[12px] font-medium text-[#111111] hover:bg-[#EAECEF]"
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
                                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-40"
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
