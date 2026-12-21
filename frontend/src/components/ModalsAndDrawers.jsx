import React, { useEffect, useRef, useState } from 'react';
import { AI_SCAN_PRESETS, ROLES_SPEC, formatRupiah } from '../data/animoraData';
import {
    createConsultationApi,
    hasAuthToken,
    sendConsultationMessageApi,
    submitAiScan,
} from '../services/api';
import { CameraIcon, ChatIcon, CloseIcon, HeartIcon, MedicalCrossIcon } from './Icons';
import { ProductVisual } from './ProductVisuals';

function DialogShell({ open, onClose, title, maxWidth = 'max-w-2xl', alignRight = false, children }) {
    const dialogRef = useRef(null);

    useEffect(() => {
        const el = dialogRef.current;
        if (!el) return;
        if (open && !el.open) {
            el.showModal();
        } else if (!open && el.open) {
            el.close();
        }
    }, [open]);

    useEffect(() => {
        const el = dialogRef.current;
        if (!el) return;
        const handleCancel = (e) => {
            e.preventDefault();
            onClose();
        };
        el.addEventListener('cancel', handleCancel);
        return () => el.removeEventListener('cancel', handleCancel);
    }, [onClose]);

    if (!open) return null;

    return (
        <dialog
            ref={dialogRef}
            aria-label={title}
            onClick={(e) => {
                if (e.target === dialogRef.current) onClose();
            }}
            className={`animora-dialog m-0 border-0 bg-transparent p-0 text-[#111111] ${
                alignRight
                    ? 'ml-auto h-[100dvh] max-h-[100dvh] w-full max-w-md'
                    : 'm-auto max-h-[90dvh] w-[calc(100%-2rem)] ' + maxWidth
            }`}
        >
            <div
                className={`flex flex-col bg-white ${
                    alignRight
                        ? 'h-full border-l border-[#E5E5E5]'
                        : 'max-h-[90dvh] rounded-2xl border border-[#E5E5E5]'
                }`}
            >
                <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4">
                    <h2 className="text-[16px] font-semibold text-[#111111]">{title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={`Tutup ${title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#595959] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
                    >
                        <CloseIcon className="h-4 w-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            </div>
        </dialog>
    );
}

export function NavDrawer({
    open,
    onClose,
    activePage,
    onNavigate,
    onNavigatePath,
    onOpenAiScan,
    onOpenExperts,
    onOpenRoles,
    onOpenCart,
    cartCount,
}) {
    const dialogRef = useRef(null);

    useEffect(() => {
        const el = dialogRef.current;
        if (!el) return;
        if (open && !el.open) el.showModal();
        else if (!open && el.open) el.close();
    }, [open]);

    useEffect(() => {
        const el = dialogRef.current;
        if (!el) return;
        const onCancel = (e) => {
            e.preventDefault();
            onClose();
        };
        el.addEventListener('cancel', onCancel);
        return () => el.removeEventListener('cancel', onCancel);
    }, [onClose]);

    if (!open) return null;

    const navItemClass = (isActive) =>
        `flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-[14px] transition-colors ${
            isActive ? 'bg-[#111111] font-semibold text-white' : 'text-[#111111] hover:bg-[#F5F5F5]'
        }`;

    return (
        <dialog
            ref={dialogRef}
            aria-label="Menu Navigasi Animora"
            onClick={(e) => {
                if (e.target === dialogRef.current) onClose();
            }}
            className="animora-dialog m-0 h-[100dvh] max-h-[100dvh] w-[min(20rem,85dvw)] border-0 bg-white p-0 text-[#111111]"
        >
            <div className="flex h-full flex-col justify-between border-r border-[#E5E5E5] p-6">
                <div>
                    <div className="flex items-center justify-between pb-6">
                        <img
                            src="/images/animora-logo.png"
                            alt="animora"
                            className="h-7 w-auto object-contain mix-blend-multiply"
                        />
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Tutup menu"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#595959] hover:bg-[#F5F5F5] hover:text-[#111111]"
                        >
                            <CloseIcon className="h-4 w-4" />
                        </button>
                    </div>

                    <nav aria-label="Menu Drawer" className="space-y-1.5">
                        <button
                            type="button"
                            onClick={() => {
                                onNavigate('home');
                                onClose();
                            }}
                            className={navItemClass(activePage === 'home')}
                        >
                            <span>Home</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onNavigate('catalog');
                                onClose();
                            }}
                            className={navItemClass(activePage === 'catalog')}
                        >
                            <span>Katalog Produk</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onNavigate('education');
                                onClose();
                            }}
                            className={navItemClass(activePage === 'education')}
                        >
                            <span>Artikel &amp; Edukasi</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onOpenAiScan();
                            }}
                            className={navItemClass(false)}
                        >
                            <span>AI Scan Penyakit Hewan</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onNavigate('experts');
                                onClose();
                            }}
                            className={navItemClass(activePage === 'experts')}
                        >
                            <span>Ahli Pakar Hewan</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onNavigatePath('/pakar/chat');
                            }}
                            className={navItemClass(activePage === 'expert-chat')}
                        >
                            <span>Chat Konsultasi Pakar</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onOpenCart();
                            }}
                            className={navItemClass(false)}
                        >
                            <span>Keranjang Belanja</span>
                            <span className="text-[12px] text-[#595959]">{cartCount}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onNavigatePath('/orders');
                            }}
                            className={navItemClass(activePage === 'orders')}
                        >
                            <span>Pesanan &amp; Riwayat AI</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onOpenRoles();
                            }}
                            className={navItemClass(false)}
                        >
                            <span>Role Ekosistem</span>
                        </button>
                        <div className="my-2 border-t border-[#E5E5E5] pt-2">
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onNavigatePath('/login');
                                }}
                                className={navItemClass(activePage === 'login')}
                            >
                                <span>Masuk (User / Mitra / Pakar)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onNavigatePath('/register');
                                }}
                                className={navItemClass(activePage === 'register')}
                            >
                                <span>Daftar Akun Baru (/register)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onNavigatePath('/seller/dashboard');
                                }}
                                className={navItemClass(activePage === 'seller-dashboard')}
                            >
                                <span>Dashboard Toko &amp; Apotek</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onNavigatePath('/expert/dashboard');
                                }}
                                className={navItemClass(activePage === 'expert-dashboard')}
                            >
                                <span>Dashboard Ahli Pakar</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onNavigatePath('/admin');
                                }}
                                className={navItemClass(activePage === 'admin-dashboard')}
                            >
                                <span>Panel Admin Verifikasi</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onNavigatePath('/admin/login');
                                }}
                                className={navItemClass(activePage === 'admin-login')}
                            >
                                <span>Login Admin (/admin/login)</span>
                            </button>
                        </div>
                    </nav>
                </div>

                <p className="border-t border-[#E5E5E5] pt-4 text-[11px] leading-relaxed text-[#595959]">
                    Animora Frontend (React.js) terhubung ke Backend Laravel REST API (/api).
                </p>
            </div>
        </dialog>
    );
}

export function ProductDetailDialog({ product, open, onClose, onAddToCart, isWishlisted, onToggleWishlist }) {
    if (!product) return null;

    return (
        <DialogShell open={open} onClose={onClose} title="Detail Produk" maxWidth="max-w-3xl">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[#EAECEF]">
                    <ProductVisual type={product.visual} imageUrl={product.imageUrl} className="h-full w-full" />
                </div>

                <div className="flex flex-col justify-between">
                    <div>
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#595959]">
                            {product.category} · {product.petType}
                        </p>
                        <h3 className="mt-1 text-[20px] font-semibold text-[#111111]">{product.name}</h3>
                        <p className="mt-2 text-[20px] font-semibold text-[#111111]">
                            {formatRupiah(product.price)}
                        </p>
                        <p className="mt-3 text-[13px] leading-relaxed text-[#595959]">{product.description}</p>

                        <div className="mt-4 rounded-xl bg-[#F5F5F5] p-3.5 text-[12px]">
                            <p className="font-semibold text-[#111111]">{product.sellerName}</p>
                            <p className="mt-0.5 text-[#595959]">
                                Status penjual: {product.sellerType} · Stok tersedia: {product.stock} unit
                            </p>
                        </div>

                        {product.isMedicine && product.doctorLabel ? (
                            <div className="mt-4 space-y-2 rounded-xl border border-[#E5E5E5] bg-white p-4 text-[12px]">
                                <div className="flex items-center gap-2 font-semibold text-[#111111]">
                                    <MedicalCrossIcon className="h-4 w-4" />
                                    <span>Informasi Obat Berlabel Dokter</span>
                                </div>
                                <p className="text-[#595959]">
                                    <strong className="text-[#111111]">Nomor Label:</strong> {product.doctorLabel.labelNumber}
                                </p>
                                <p className="text-[#595959]">
                                    <strong className="text-[#111111]">Verifikasi:</strong> {product.doctorLabel.verifiedBy}
                                </p>
                                <p className="text-[#595959]">
                                    <strong className="text-[#111111]">Kandungan:</strong> {product.doctorLabel.activeIngredients}
                                </p>
                                <p className="text-[#595959]">
                                    <strong className="text-[#111111]">Aturan Pakai:</strong> {product.doctorLabel.dosage}
                                </p>
                                <p className="text-[#595959]">
                                    <strong className="text-[#111111]">Peringatan:</strong> {product.doctorLabel.warning}
                                </p>
                            </div>
                        ) : (
                            product.specs && (
                                <dl className="mt-4 space-y-1.5 border-t border-[#E5E5E5] pt-3 text-[12px]">
                                    {Object.entries(product.specs).map(([key, value]) => (
                                        <div key={key} className="flex justify-between gap-4">
                                            <dt className="capitalize text-[#595959]">{key}</dt>
                                            <dd className="text-right font-medium text-[#111111]">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )
                        )}
                    </div>

                    <div className="mt-6 flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => onToggleWishlist(product.id)}
                            aria-label={isWishlisted ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
                            className={`inline-flex min-h-[44px] items-center justify-center rounded-full border px-4 transition-colors ${
                                isWishlisted
                                    ? 'border-[#DC2626] text-[#DC2626]'
                                    : 'border-[#E5E5E5] text-[#595959] hover:border-[#111111] hover:text-[#111111]'
                            }`}
                        >
                            <HeartIcon filled={isWishlisted} className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onAddToCart(product);
                                onClose();
                            }}
                            className="min-h-[44px] flex-1 rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            Tambah ke Keranjang
                        </button>
                    </div>
                </div>
            </div>
        </DialogShell>
    );
}

export function AiScanDialog({
    open,
    products,
    experts,
    initialPreset,
    onClose,
    onAddToCart,
    onOpenProduct,
    onConsultExpert,
}) {
    const [selectedPresetId, setSelectedPresetId] = useState(initialPreset?.id || AI_SCAN_PRESETS[0].id);
    const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState('');
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [petType, setPetType] = useState(initialPreset?.petType || 'Kucing');
    const [notes, setNotes] = useState(initialPreset?.notes || AI_SCAN_PRESETS[0].notes);
    const [scanState, setScanState] = useState(initialPreset ? 'done' : 'idle');
    const [scanResult, setScanResult] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        if (initialPreset) {
            setSelectedPresetId(initialPreset.id);
            setPetType(initialPreset.petType);
            setNotes(initialPreset.notes);
            setScanResult({
                petType: initialPreset.petType,
                urgency: initialPreset.urgency,
                summary: initialPreset.summary,
                solutions: initialPreset.solutions,
                recommendedProductIds: initialPreset.recommendedProductIds,
                disclaimer:
                    'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.',
            });
            setScanState('done');
            setErrorMessage('');
        }
    }, [initialPreset]);

    useEffect(() => {
        return () => {
            if (uploadedPreviewUrl) {
                URL.revokeObjectURL(uploadedPreviewUrl);
            }
        };
    }, [uploadedPreviewUrl]);

    const activePreset = AI_SCAN_PRESETS.find((p) => p.id === selectedPresetId) || AI_SCAN_PRESETS[0];
    const currentResult = scanResult || activePreset;
    const recommendedProducts = (currentResult.recommendedProductIds || [])
        .map((id) => products.find((p) => p.id === id))
        .filter(Boolean);

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setScanState('error');
            setErrorMessage('Format file harus berupa gambar (JPG, PNG, atau WEBP).');
            return;
        }
        if (uploadedPreviewUrl) {
            URL.revokeObjectURL(uploadedPreviewUrl);
        }
        const url = URL.createObjectURL(file);
        setUploadedPreviewUrl(url);
        setUploadedFileName(file.name);
        setErrorMessage('');
    };

    const handleAnalyze = async (e) => {
        e.preventDefault();
        if (!uploadedPreviewUrl && !selectedPresetId) {
            setScanState('error');
            setErrorMessage('Unggah foto hewan atau pilih salah satu contoh kasus terlebih dahulu.');
            return;
        }
        setErrorMessage('');
        setScanState('loading');
        const response = await submitAiScan({
            petType,
            notes,
            presetId: selectedPresetId,
        });
        setScanResult(response.data);
        setScanState('done');
    };

    return (
        <DialogShell open={open} onClose={onClose} title="AI Agent Scan Penyakit Hewan" maxWidth="max-w-4xl">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <form onSubmit={handleAnalyze} className="space-y-4">
                    <div>
                        <p className="text-[12px] font-semibold text-[#111111]">1. Unggah Foto atau Pilih Contoh Kasus</p>
                        <label
                            htmlFor="ai-photo-upload"
                            className="mt-2 flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#CCCCCC] bg-[#EAECEF] p-5 text-center transition-colors hover:border-[#111111]"
                        >
                            {uploadedPreviewUrl ? (
                                <div className="w-full space-y-2">
                                    <img
                                        src={uploadedPreviewUrl}
                                        alt="Pratinjau foto hewan"
                                        className="mx-auto max-h-36 rounded-xl object-contain"
                                    />
                                    <p className="text-[11px] font-medium text-[#111111]">{uploadedFileName}</p>
                                </div>
                            ) : (
                                <>
                                    <CameraIcon className="h-6 w-6 text-[#111111]" />
                                    <p className="mt-2 text-[13px] font-medium text-[#111111]">
                                        Pilih foto kondisi kulit, mata, atau telinga hewan
                                    </p>
                                    <p className="mt-1 text-[11px] text-[#595959]">
                                        Atau pilih salah satu simulasi di bawah untuk pratinjau cepat.
                                    </p>
                                </>
                            )}
                            <input
                                id="ai-photo-upload"
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                className="sr-only"
                            />
                        </label>
                    </div>

                    <div>
                        <p className="text-[12px] font-semibold text-[#111111]">Contoh Kasus Simulasi</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {AI_SCAN_PRESETS.map((preset) => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedPresetId(preset.id);
                                        setPetType(preset.petType);
                                        setNotes(preset.notes);
                                        setScanState('idle');
                                    }}
                                    className={`rounded-full border px-3.5 py-1.5 text-[11px] font-medium transition-colors ${
                                        selectedPresetId === preset.id
                                            ? 'border-[#111111] bg-[#111111] text-white'
                                            : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                    }`}
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                            <label htmlFor="ai-pet-type" className="block text-[11px] font-semibold text-[#111111]">
                                Jenis Hewan
                            </label>
                            <select
                                id="ai-pet-type"
                                value={petType}
                                onChange={(e) => setPetType(e.target.value)}
                                className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-2 text-[12px] text-[#111111]"
                            >
                                <option value="Kucing">Kucing</option>
                                <option value="Anjing">Anjing</option>
                                <option value="Burung">Burung</option>
                                <option value="Hewan Kecil">Hewan Kecil</option>
                            </select>
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="ai-notes" className="block text-[11px] font-semibold text-[#111111]">
                                Keluhan Singkat
                            </label>
                            <input
                                id="ai-notes"
                                type="text"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Contoh: sering menggaruk sejak 2 hari lalu"
                                className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-2 text-[12px] text-[#111111]"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="min-h-[44px] w-full rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                    >
                        Analisis Foto Sekarang
                    </button>
                </form>

                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5">
                    {scanState === 'idle' && (
                        <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                            <p className="text-[14px] font-semibold text-[#111111]">Hasil Analisis Belum Dijalankan</p>
                            <p className="mt-1.5 max-w-xs text-[12px] leading-relaxed text-[#595959]">
                                Klik tombol Analisis Foto untuk melihat indikasi awal, saran perawatan, dan contoh produk terkait.
                            </p>
                        </div>
                    )}

                    {scanState === 'loading' && (
                        <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                            <p className="text-[14px] font-semibold text-[#111111]">
                                {uploadedPreviewUrl
                                    ? 'Menganalisis gambar dan masalah hewan...'
                                    : 'Menganalisis pertanyaan Anda...'}
                            </p>
                            <p className="mt-1 text-[12px] text-[#595959]">
                                Mengirim data skrining ke REST API / AI Agent Animora.
                            </p>
                        </div>
                    )}

                    {scanState === 'error' && (
                        <div className="rounded-xl bg-[#F5F5F5] p-4">
                            <p className="text-[13px] font-semibold text-[#111111]">Tidak dapat memproses foto</p>
                            <p className="mt-1 text-[12px] text-[#595959]">{errorMessage}</p>
                        </div>
                    )}

                    {scanState === 'done' && (
                        <div className="space-y-4">
                            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
                                <div>
                                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#595959]">
                                        Indikasi Awal · {petType}
                                    </p>
                                    <h3 className="mt-0.5 text-[15px] font-semibold text-[#111111]">
                                        {activePreset.label}
                                    </h3>
                                </div>
                                <span className="rounded-lg bg-[#F5F5F5] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                                    {currentResult.urgency}
                                </span>
                            </div>

                            <p className="text-[12px] leading-relaxed text-[#595959]">{currentResult.summary}</p>

                            <div>
                                <p className="text-[12px] font-semibold text-[#111111]">Solusi &amp; Langkah Awal</p>
                                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[12px] text-[#595959]">
                                    {(currentResult.solutions || []).map((step, i) => (
                                        <li key={i}>{step}</li>
                                    ))}
                                </ol>
                            </div>

                            <div>
                                <p className="text-[12px] font-semibold text-[#111111]">Contoh Produk Terkait</p>
                                <div className="mt-2 space-y-2">
                                    {recommendedProducts.map((prod) => (
                                        <div
                                            key={prod.id}
                                            className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] p-2.5"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#EAECEF]">
                                                    <ProductVisual type={prod.visual} imageUrl={prod.imageUrl} className="h-full w-full" />
                                                </div>
                                                <div className="min-w-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            onClose();
                                                            onOpenProduct(prod);
                                                        }}
                                                        className="block truncate text-left text-[12px] font-semibold text-[#111111] hover:underline"
                                                    >
                                                        {prod.name}
                                                    </button>
                                                    <p className="text-[11px] text-[#595959]">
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

                            <p className="rounded-xl bg-[#F5F5F5] p-3 text-[11px] leading-relaxed text-[#595959]">
                                Catatan medis: {currentResult.disclaimer || 'Hasil AI Scan bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.'}
                            </p>

                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onConsultExpert(experts[0], 'chat', activePreset.label);
                                }}
                                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#111111] bg-white px-4 py-2 text-[12px] font-semibold text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
                            >
                                <ChatIcon className="h-4 w-4" />
                                <span>Konsultasikan Hasil Ini ke Ahli Pakar</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </DialogShell>
    );
}

export function ExpertDialog({ open, experts, expert, initialMode = 'chat', attachedScanLabel = '', onClose, onViewConsultations = null }) {
    const [selectedExpertId, setSelectedExpertId] = useState(expert?.id || experts[0]?.id || '');
    const [mode, setMode] = useState(initialMode);
    const [chatInput, setChatInput] = useState('');
    const [messages, setMessages] = useState([]);
    const [chatConsultationId, setChatConsultationId] = useState(null);
    const [hirePetName, setHirePetName] = useState('');
    const [hireSchedule, setHireSchedule] = useState('');
    const [hireNotes, setHireNotes] = useState('');
    const [hireFeedback, setHireFeedback] = useState('');
    const [hireCreatedCode, setHireCreatedCode] = useState('');

    useEffect(() => {
        if (expert?.id) setSelectedExpertId(expert.id);
        setMode(initialMode);
        setHireFeedback('');
        setHireCreatedCode('');
        setChatConsultationId(null);
        const chosen = expert || experts[0];
        if (!chosen) return;
        setMessages([
            {
                sender: 'expert',
                text: attachedScanLabel
                    ? `Halo, saya ${chosen.name}. Saya menerima lampiran AI Scan "${attachedScanLabel}". Boleh ceritakan sejak kapan gejala ini muncul?`
                    : `Halo, saya ${chosen.name}. Ada keluhan atau kebutuhan perawatan hewan peliharaan yang ingin dikonsultasikan?`,
            },
        ]);
    }, [expert, experts, initialMode, attachedScanLabel, open]);

    const currentExpert = experts.find((e) => String(e.id) === String(selectedExpertId)) || experts[0];
    if (!currentExpert) return null;

    const handleSendMessage = async (e) => {
        e.preventDefault();
        const trimmed = chatInput.trim();
        if (!trimmed) return;
        const nextMessages = [...messages, { sender: 'user', text: trimmed }];
        setMessages(nextMessages);
        setChatInput('');

        if (hasAuthToken() && typeof currentExpert.id === 'number') {
            if (typeof chatConsultationId === 'number') {
                const res = await sendConsultationMessageApi(chatConsultationId, {
                    message_type: 'text',
                    message: trimmed,
                });
                if (!res.ok && res.message) {
                    setMessages((prev) => [...prev, { sender: 'expert', text: `Catatan sistem: ${res.message}` }]);
                }
                return;
            }

            const res = await createConsultationApi({
                expert_profile_id: currentExpert.id,
                type: 'chat',
                pet_name_type: 'Hewan Peliharaan',
                notes: attachedScanLabel ? `Lampiran Mora AI: ${attachedScanLabel}` : undefined,
                initial_message: trimmed,
            });
            if (res.ok && res.data?.id) {
                setChatConsultationId(res.data.id);
                return;
            }
            if (res.source === 'api' && res.message) {
                setMessages((prev) => [...prev, { sender: 'expert', text: `Catatan sistem: ${res.message}` }]);
                return;
            }
        }

        window.setTimeout(() => {
            setMessages((prev) => [
                ...prev,
                {
                    sender: 'expert',
                    text: 'Terima kasih atas penjelasannya. Untuk langkah aman sementara, pantau nafsu makan hewan dan hindari penggunaan obat manusia. Jika memerlukan obat berlabel dokter, pilih produk dari Penjual Obat Terverifikasi di katalog Animora.',
                },
            ]);
        }, 400);
    };

    const handleHireSubmit = async (e) => {
        e.preventDefault();
        if (!hirePetName.trim() || !hireSchedule.trim()) {
            setHireFeedback('Mohon isi nama/jenis hewan dan jadwal yang diinginkan.');
            return;
        }

        if (!hasAuthToken()) {
            setHireFeedback('Silakan masuk akun terlebih dahulu untuk mengajukan Hire Pakar.');
            return;
        }

        if (typeof currentExpert.id !== 'number') {
            setHireFeedback('Data pakar sedang disinkronkan. Muat ulang halaman lalu coba kembali.');
            return;
        }

        const parsedMs = Date.parse(hireSchedule.trim());
        const scheduledIso = Number.isNaN(parsedMs)
            ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
            : new Date(parsedMs).toISOString();
        const combinedNotes = [
            hireNotes.trim(),
            Number.isNaN(parsedMs) ? `Jadwal pilihan user: ${hireSchedule.trim()}` : '',
            attachedScanLabel ? `Lampiran AI Scan: ${attachedScanLabel}` : '',
        ]
            .filter(Boolean)
            .join('\n');

        const res = await createConsultationApi({
            expert_profile_id: currentExpert.id,
            type: 'hire',
            pet_name_type: hirePetName.trim(),
            notes: combinedNotes,
            scheduled_at: scheduledIso,
        });

        if (res.ok && res.data) {
            setHireCreatedCode(res.data.code || '');
            setHireFeedback(
                `Permintaan hire #${res.data.code} untuk ${currentExpert.name} berhasil dikirim. Anda dapat memantau persetujuan & bayar di menu Pesanan → Konsultasi & Hire.`
            );
            setHirePetName('');
            setHireSchedule('');
            setHireNotes('');
            return;
        }

        setHireFeedback(res.message || 'Gagal mengajukan permintaan hire pakar.');
    };

    return (
        <DialogShell open={open} onClose={onClose} title="Ahli Pakar Khusus Hewan Peliharaan" maxWidth="max-w-3xl">
            <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                    {experts.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                                setSelectedExpertId(item.id);
                                setChatConsultationId(null);
                            }}
                            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                                String(item.id) === String(currentExpert.id)
                                    ? 'border-[#111111] bg-[#111111] text-white'
                                    : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                            }`}
                        >
                            {item.name}
                        </button>
                    ))}
                </div>

                <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#F5F5F5] p-4 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-[11px] font-medium text-[#595959]">
                            {currentExpert.specialty} · {currentExpert.license}
                        </p>
                        <h3 className="mt-0.5 text-[16px] font-semibold text-[#111111]">{currentExpert.name}</h3>
                        <p className="mt-1 text-[12px] text-[#595959]">{currentExpert.bio}</p>
                    </div>
                    <div className="shrink-0 text-left sm:text-right">
                        <p className="text-[13px] font-semibold text-[#111111]">
                            Chat: {formatRupiah(currentExpert.chatRate)}
                        </p>
                        <p className="text-[12px] text-[#595959]">Hire: {formatRupiah(currentExpert.hireRate)}</p>
                    </div>
                </div>

                <div className="grid grid-cols-2 rounded-xl border border-[#E5E5E5] p-1">
                    <button
                        type="button"
                        onClick={() => setMode('chat')}
                        className={`rounded-lg py-2 text-[12px] font-medium transition-colors ${
                            mode === 'chat' ? 'bg-[#111111] text-white' : 'text-[#595959] hover:text-[#111111]'
                        }`}
                    >
                        Konsultasi Chat
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('hire')}
                        className={`rounded-lg py-2 text-[12px] font-medium transition-colors ${
                            mode === 'hire' ? 'bg-[#111111] text-white' : 'text-[#595959] hover:text-[#111111]'
                        }`}
                    >
                        Hire Jasa Pakar
                    </button>
                </div>

                {mode === 'chat' ? (
                    <div className="space-y-3">
                        <div className="max-h-60 space-y-2.5 overflow-y-auto rounded-2xl border border-[#E5E5E5] p-4">
                            {messages.map((msg, index) => (
                                <div
                                    key={index}
                                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[12px] leading-relaxed ${
                                        msg.sender === 'user'
                                            ? 'ml-auto bg-[#111111] text-white'
                                            : 'bg-[#F5F5F5] text-[#111111]'
                                    }`}
                                >
                                    {msg.text}
                                </div>
                            ))}
                        </div>
                        <form onSubmit={handleSendMessage} className="flex gap-2">
                            <label htmlFor="expert-chat-input" className="sr-only">
                                Tulis pesan konsultasi
                            </label>
                            <input
                                id="expert-chat-input"
                                type="text"
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                placeholder="Tulis pertanyaan kondisi hewan..."
                                className="min-h-[42px] flex-1 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[12px] text-[#111111]"
                            />
                            <button
                                type="submit"
                                className="min-h-[42px] rounded-full bg-[#111111] px-5 text-[12px] font-medium text-white hover:bg-[#2B2B2B]"
                            >
                                Kirim
                            </button>
                        </form>
                    </div>
                ) : (
                    <form onSubmit={handleHireSubmit} className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label htmlFor="hire-pet" className="block text-[11px] font-semibold text-[#111111]">
                                    Nama &amp; Jenis Hewan
                                </label>
                                <input
                                    id="hire-pet"
                                    type="text"
                                    value={hirePetName}
                                    onChange={(e) => setHirePetName(e.target.value)}
                                    placeholder="Contoh: Milo (Kucing Persia)"
                                    className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-2 text-[12px] text-[#111111]"
                                />
                            </div>
                            <div>
                                <label htmlFor="hire-schedule" className="block text-[11px] font-semibold text-[#111111]">
                                    Rencana Jadwal
                                </label>
                                <input
                                    id="hire-schedule"
                                    type="text"
                                    value={hireSchedule}
                                    onChange={(e) => setHireSchedule(e.target.value)}
                                    placeholder="Contoh: Sabtu, 10.00 WIB"
                                    className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-2 text-[12px] text-[#111111]"
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="hire-notes" className="block text-[11px] font-semibold text-[#111111]">
                                Kebutuhan Pendampingan
                            </label>
                            <textarea
                                id="hire-notes"
                                rows={3}
                                value={hireNotes}
                                onChange={(e) => setHireNotes(e.target.value)}
                                placeholder="Tuliskan kebutuhan perawatan, nutrisi, atau pemulihan hewan..."
                                className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[12px] text-[#111111]"
                            />
                        </div>
                        {hireFeedback && (
                            <div className="space-y-2 rounded-xl bg-[#F5F5F5] p-3 text-[12px] font-medium text-[#111111]">
                                <p>{hireFeedback}</p>
                                {hireCreatedCode && onViewConsultations && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onClose();
                                            onViewConsultations();
                                        }}
                                        className="inline-flex min-h-[34px] items-center rounded-full bg-[#111111] px-4 text-[11.5px] font-semibold text-white hover:bg-[#2B2B2B]"
                                    >
                                        Lihat &amp; Kelola di Konsultasi &amp; Hire
                                    </button>
                                )}
                            </div>
                        )}
                        <button
                            type="submit"
                            className="min-h-[44px] w-full rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#2B2B2B]"
                        >
                            Ajukan Hire Pakar ({formatRupiah(currentExpert.hireRate)})
                        </button>
                    </form>
                )}
            </div>
        </DialogShell>
    );
}

export function CartDrawer({ open, onClose, cartItems, onUpdateQty, onRemoveItem, onClearCart, onCheckout }) {
    const [checkoutNotice, setCheckoutNotice] = useState('');
    const total = cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0);

    const storeGroups = cartItems.reduce((groups, entry) => {
        const key = entry.product.sellerName || 'Toko Resmi Animora';
        if (!groups[key]) {
            groups[key] = {
                sellerName: key,
                isMedicineStore: Boolean(entry.product.isMedicine || entry.product.sellerType?.includes('Obat')),
                items: [],
                subtotal: 0,
            };
        }
        groups[key].items.push(entry);
        groups[key].subtotal += entry.product.price * entry.qty;
        return groups;
    }, {});
    const groupList = Object.values(storeGroups);

    useEffect(() => {
        if (cartItems.length > 0) {
            setCheckoutNotice('');
        }
    }, [cartItems.length]);

    return (
        <DialogShell open={open} onClose={onClose} title="Keranjang Belanja" alignRight>
            {cartItems.length === 0 ? (
                <div className="py-12 text-center">
                    <p className="text-[14px] font-semibold text-[#111111]">Keranjang masih kosong</p>
                    <p className="mt-1.5 text-[12px] text-[#595959]">
                        Pilih makanan, perlengkapan, atau obat berlabel dokter dari katalog Animora.
                    </p>
                    {checkoutNotice && (
                        <p className="mt-4 rounded-xl bg-[#F5F5F5] p-3 text-[12px] font-medium text-[#111111]">
                            {checkoutNotice}
                        </p>
                    )}
                </div>
            ) : (
                <div className="flex h-full flex-col justify-between gap-6">
                    <div className="space-y-4">
                        {groupList.map((group) => (
                            <section key={group.sellerName} className="space-y-2.5 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                                <div className="flex items-center justify-between gap-2 border-b border-[#EAEAEA] pb-2">
                                    <div className="min-w-0">
                                        <p className="truncate text-[12.5px] font-semibold text-[#111111]">
                                            {group.sellerName}
                                        </p>
                                        <p className="text-[11px] text-[#595959]">
                                            {group.isMedicineStore ? 'Penjual Obat Terverifikasi' : 'Penjual Resmi'}
                                        </p>
                                    </div>
                                    <span className="shrink-0 text-[11.5px] font-semibold text-[#111111]">
                                        {formatRupiah(group.subtotal)}
                                    </span>
                                </div>

                                <div className="space-y-2.5">
                                    {group.items.map(({ product, qty }) => (
                                        <div key={product.id} className="flex gap-3 rounded-xl border border-[#E5E5E5] bg-white p-2.5">
                                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EAECEF]">
                                                <ProductVisual type={product.visual} imageUrl={product.imageUrl} className="h-full w-full" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-[12.5px] font-semibold text-[#111111]">{product.name}</p>
                                                <p className="text-[11px] text-[#595959]">
                                                    {product.category} · {product.petType}
                                                </p>
                                                <div className="mt-2 flex items-center justify-between">
                                                    <span className="text-[12px] font-semibold text-[#111111]">
                                                        {formatRupiah(product.price * qty)}
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => onUpdateQty(product.id, qty - 1)}
                                                            aria-label={`Kurangi jumlah ${product.name}`}
                                                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#E5E5E5] text-[12px] text-[#111111] hover:border-[#111111]"
                                                        >
                                                            -
                                                        </button>
                                                        <span className="w-4 text-center text-[11.5px] font-medium">{qty}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => onUpdateQty(product.id, qty + 1)}
                                                            aria-label={`Tambah jumlah ${product.name}`}
                                                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#E5E5E5] text-[12px] text-[#111111] hover:border-[#111111]"
                                                        >
                                                            +
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => onRemoveItem(product.id)}
                                                            className="ml-1 text-[11px] text-[#595959] hover:text-[#111111]"
                                                        >
                                                            Hapus
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>

                    <div className="border-t border-[#E5E5E5] pt-4">
                        <div className="flex items-center justify-between text-[12px] text-[#595959]">
                            <span>Total toko pengiriman</span>
                            <span className="font-medium text-[#111111]">{groupList.length} toko</span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[14px]">
                            <span className="text-[#595959]">Total Estimasi</span>
                            <span className="font-semibold text-[#111111]">{formatRupiah(total)}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                if (onCheckout) {
                                    onCheckout();
                                } else {
                                    setCheckoutNotice('Pesanan pratinjau tercatat.');
                                    onClearCart();
                                }
                            }}
                            className="mt-4 min-h-[44px] w-full rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
                        >
                            Lanjut ke Checkout
                        </button>
                    </div>
                </div>
            )}
        </DialogShell>
    );
}

export function RolesDialog({ open, onClose }) {
    return (
        <DialogShell open={open} onClose={onClose} title="Struktur Role Sistem Animora" maxWidth="max-w-2xl">
            <div className="space-y-3">
                <p className="text-[12px] leading-relaxed text-[#595959]">
                    Sesuai spesifikasi sistem Animora, setiap pengguna memiliki wewenang berbeda demi keamanan transaksi dan distribusi obat berlabel dokter.
                </p>
                {ROLES_SPEC.map((role) => (
                    <div key={role.id} className="rounded-xl border border-[#E5E5E5] p-4">
                        <h3 className="text-[13px] font-semibold text-[#111111]">{role.title}</h3>
                        <p className="mt-1 text-[12px] leading-relaxed text-[#595959]">{role.summary}</p>
                    </div>
                ))}
            </div>
        </DialogShell>
    );
}

export function NotificationsDialog({
    open,
    onClose,
    apiSource,
    notifications = [],
    onMarkAllRead,
    onMarkItemRead,
}) {
    const unreadCount = notifications.filter((n) => !n.readAt).length;
    const categoryLabelMap = {
        auth: 'Akun',
        order: 'Pesanan',
        payment: 'Pembayaran',
        consultation: 'Konsultasi',
        verification: 'Verifikasi',
        system: 'Sistem',
    };

    const formatTime = (iso) => {
        if (!iso) return '';
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleString('id-ID', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <DialogShell open={open} onClose={onClose} title="Notifikasi Platform Animora" maxWidth="max-w-lg">
            <div className="space-y-4 text-[12px]">
                {notifications.length > 0 ? (
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <p className="font-semibold text-[#111111]">
                                Aktivitas Akun ({unreadCount} belum dibaca)
                            </p>
                            {unreadCount > 0 && onMarkAllRead && (
                                <button
                                    type="button"
                                    onClick={onMarkAllRead}
                                    className="text-[11.5px] font-semibold text-[#111111] underline hover:opacity-75"
                                >
                                    Tandai Semua Dibaca
                                </button>
                            )}
                        </div>
                        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                            {notifications.map((notif) => {
                                const title = notif.data?.title || notif.title || 'Pembaruan Animora';
                                const message = notif.data?.message || notif.message || '';
                                const category = categoryLabelMap[notif.data?.category || notif.category] || 'Info';
                                const timeText = formatTime(notif.createdAt);
                                const isUnread = !notif.readAt;
                                return (
                                    <button
                                        key={notif.id}
                                        type="button"
                                        onClick={() => isUnread && onMarkItemRead?.(notif.id)}
                                        className={`block w-full rounded-xl border p-3.5 text-left transition-colors ${
                                            isUnread
                                                ? 'border-[#111111] bg-[#FAFAFA]'
                                                : 'border-[#E5E5E5] bg-white'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-2">
                                                <span className="shrink-0 rounded-md bg-[#EAECEF] px-2 py-0.5 text-[10px] font-semibold text-[#111111]">
                                                    {category}
                                                </span>
                                                <p className="truncate font-semibold text-[#111111]">{title}</p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                {timeText && (
                                                    <span className="text-[10.5px] text-[#737373]">{timeText}</span>
                                                )}
                                                {isUnread && (
                                                    <span className="h-2 w-2 rounded-full bg-[#111111]" />
                                                )}
                                            </div>
                                        </div>
                                        {message && (
                                            <p className="mt-1.5 leading-relaxed text-[#595959]">{message}</p>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                        <p className="font-semibold text-[#111111]">Belum ada notifikasi aktivitas</p>
                        <p className="mt-1 leading-relaxed text-[#595959]">
                            Notifikasi akun seperti berhasil masuk, pesanan dibuat, pembayaran lunas, pengiriman, hingga pesanan diterima akan muncul di sini setelah Anda login.
                        </p>
                    </div>
                )}
            </div>
        </DialogShell>
    );
}
