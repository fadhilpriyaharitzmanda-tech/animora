import React, { useEffect, useState } from 'react';
import { consumeGoogleRegisterPrefill, registerAccount, startGoogleOAuth } from '../services/api';
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, GoogleIcon, PaperclipIcon } from './Icons';
import { LoginRoleVisual } from './LoginVisuals';

const REGISTER_ROLES = [
    {
        id: 'user',
        shortLabel: 'User',
        titleLead: 'Gabung & rawat',
        titleHighlight: 'sahabat kecilmu.',
        subtitle:
            'Daftar sebagai pemilik hewan untuk berbelanja perlengkapan, memakai Mora AI Scan, dan berkonsultasi dengan pakar.',
        step2Label: '2. Preferensi',
        step3Label: '3. Konfirmasi',
    },
    {
        id: 'seller',
        shortLabel: 'Penjual',
        titleLead: 'Buka toko resmi',
        titleHighlight: 'perlengkapan hewan.',
        subtitle:
            'Pasarkan makanan, kandang, mainan, dan aksesoris hewan peliharaan. Penjual umum tidak diperkenankan menjual obat.',
        step2Label: '2. Data Toko',
        step3Label: '3. Konfirmasi',
    },
    {
        id: 'medicine_seller',
        shortLabel: 'Penjual Obat',
        titleLead: 'Ajukan apotek',
        titleHighlight: 'obat label dokter.',
        subtitle:
            'Lengkapi data izin apotek dan pengawasan dokter hewan untuk diverifikasi Admin sebelum menjual obat hewan.',
        step2Label: '2. Legalitas',
        step3Label: '3. Verifikasi',
    },
    {
        id: 'expert',
        shortLabel: 'Ahli Pakar',
        titleLead: 'Bergabung sebagai',
        titleHighlight: 'ahli pakar hewan.',
        subtitle:
            'Lengkapi sertifikasi STRV dan jadwal layanan untuk menerima konsultasi chat serta permintaan hire dari pemilik hewan.',
        step2Label: '2. Keahlian',
        step3Label: '3. Verifikasi',
    },
];

export default function RegisterPage({ onNavigatePath, onRegisterSuccess }) {
    const [selectedRole, setSelectedRole] = useState('user');
    const [step, setStep] = useState(1); // 1 | 2 | 3
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const [googleVerifiedEmail, setGoogleVerifiedEmail] = useState('');
    const [googleProof, setGoogleProof] = useState('');
    const [feedback, setFeedback] = useState({ type: '', message: '' });

    // Step 1 fields
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    // Step 2 & 3 fields (shared neatly per role)
    const [phone, setPhone] = useState('');
    const [city, setCity] = useState('');
    const [petFocus, setPetFocus] = useState('Kucing');
    const [storeName, setStoreName] = useState('');
    const [mainCategory, setMainCategory] = useState('Makanan');
    const [licenseNumber, setLicenseNumber] = useState('');
    const [vetSupervisor, setVetSupervisor] = useState('');
    const [specialty, setSpecialty] = useState('');
    const [bio, setBio] = useState('');
    const [chatRate, setChatRate] = useState('45000');
    const [hireRate, setHireRate] = useState('180000');
    const [schedule, setSchedule] = useState('');
    const [docFile, setDocFile] = useState(null);
    const [docFileName, setDocFileName] = useState('');
    const [agreed, setAgreed] = useState(false);

    const activeRole = REGISTER_ROLES.find((r) => r.id === selectedRole) || REGISTER_ROLES[0];
    const isGooglePrefilled =
        Boolean(googleVerifiedEmail) && email.trim().toLowerCase() === googleVerifiedEmail.toLowerCase();

    useEffect(() => {
        const prefill = consumeGoogleRegisterPrefill();
        if (!prefill) return;

        if (prefill.role && REGISTER_ROLES.some((r) => r.id === prefill.role)) {
            setSelectedRole(prefill.role);
        }
        if (prefill.name) {
            setFullName(prefill.name);
        }
        if (prefill.email) {
            setEmail(prefill.email);
            setGoogleVerifiedEmail(prefill.email);
        }
        if (prefill.googleProof) {
            setGoogleProof(prefill.googleProof);
        }
        setFeedback({
            type: 'info',
            message:
                'Email Google terverifikasi. Lengkapi nama/peran lalu lanjutkan ke Tahap 2.',
        });
    }, []);
    const stepTabs = [
        { num: 1, label: '1. Akun' },
        { num: 2, label: activeRole.step2Label },
        { num: 3, label: activeRole.step3Label },
    ];

    const validateStep1 = () => {
        if (!fullName.trim() || !email.trim() || (!isGooglePrefilled && password.trim().length < 4)) {
            setFeedback({
                type: 'error',
                message: isGooglePrefilled
                    ? 'Lengkapi nama lengkap dan email akun Google Anda.'
                    : 'Lengkapi nama lengkap, email valid, dan password minimal 4 karakter.',
            });
            return false;
        }
        return true;
    };

    const validateStep2 = () => {
        if (selectedRole === 'user' && (!phone.trim() || !city.trim())) {
            setFeedback({ type: 'error', message: 'Lengkapi nomor HP dan kota domisili Anda.' });
            return false;
        }
        if (selectedRole === 'seller' && (!storeName.trim() || !city.trim())) {
            setFeedback({ type: 'error', message: 'Lengkapi nama toko dan kota lokasi toko.' });
            return false;
        }
        if (
            selectedRole === 'medicine_seller' &&
            (!storeName.trim() || !licenseNumber.trim() || !vetSupervisor.trim())
        ) {
            setFeedback({
                type: 'error',
                message: 'Lengkapi nama apotek, nomor izin usaha, dan nama dokter hewan penanggung jawab.',
            });
            return false;
        }
        if (selectedRole === 'expert' && (!specialty.trim() || !licenseNumber.trim())) {
            setFeedback({
                type: 'error',
                message: 'Lengkapi bidang spesialisasi dan nomor STRV/sertifikat Anda.',
            });
            return false;
        }
        return true;
    };

    const handleNext = () => {
        setFeedback({ type: '', message: '' });
        if (step === 1 && validateStep1()) {
            setStep(2);
        } else if (step === 2 && validateStep2()) {
            setStep(3);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!agreed) {
            setFeedback({
                type: 'error',
                message: 'Centang pernyataan persetujuan ketentuan Animora terlebih dahulu.',
            });
            return;
        }
        if ((selectedRole === 'medicine_seller' || selectedRole === 'expert') && !docFileName) {
            setFeedback({
                type: 'error',
                message: 'Mohon unggah berkas dokumen verifikasi untuk ditinjau Admin.',
            });
            return;
        }

        setIsSubmitting(true);
        setFeedback({ type: '', message: '' });

        const res = await registerAccount({
            role: selectedRole,
            name: fullName.trim(),
            email: email.trim(),
            password,
            authProvider: isGooglePrefilled ? 'google' : 'email',
            googleProof: isGooglePrefilled ? googleProof : '',
            phone: phone.trim(),
            city: city.trim(),
            petFocus,
            storeName: storeName.trim(),
            mainCategory,
            licenseNumber: licenseNumber.trim(),
            vetSupervisor: vetSupervisor.trim(),
            specialty: specialty.trim(),
            bio: bio.trim(),
            chatRate: Number(chatRate) || 0,
            hireRate: Number(hireRate) || 0,
            schedule: schedule.trim(),
            documentName: docFileName,
            documentFile: docFile,
        });

        setIsSubmitting(false);

        if (!res.ok) {
            setFeedback({
                type: 'error',
                message: res.message || 'Gagal mendaftarkan akun. Periksa kembali isian Anda.',
            });
            return;
        }

        onRegisterSuccess({
            ...res.data,
            name: res.data.name || fullName.trim(),
            email: email.trim(),
            role: selectedRole,
            roleLabel: res.data.roleLabel || activeRole.shortLabel,
            storeName: res.data.storeName || storeName.trim() || undefined,
            licenseNumber: res.data.licenseNumber || licenseNumber.trim() || undefined,
            vetSupervisor: res.data.vetSupervisor || vetSupervisor.trim() || undefined,
            specialty: res.data.specialty || specialty.trim() || undefined,
            verificationStatus: res.data.verificationStatus,
            hasToken: Boolean(res.token),
            registrationMessage: res.message || '',
        });
    };

    const handleGoogleRegister = async () => {
        setIsGoogleLoading(true);
        setFeedback({ type: '', message: '' });

        const res = await startGoogleOAuth({
            role: selectedRole,
            mode: 'register',
        });

        if (!res.ok) {
            setIsGoogleLoading(false);
            setFeedback({
                type: 'error',
                message: res.message || 'Gagal memulai pendaftaran cepat dengan Google.',
            });
        }
    };

    return (
        <main className="flex min-h-[100dvh] w-full items-center justify-center bg-[#FAFAFA] px-4 py-4 sm:px-6 lg:h-[100dvh] lg:overflow-hidden">
            <div className="grid w-full max-w-[1060px] grid-cols-1 gap-5 rounded-[28px] border border-[#E5E5E5] bg-white p-4 sm:p-5 lg:h-[min(650px,calc(100dvh-2rem))] lg:grid-cols-12 lg:gap-7 lg:p-6">
                {/* Left Visual Panel (hidden on mobile so mobile shows full registration form cleanly) */}
                <section className="hidden flex-col justify-between overflow-hidden rounded-[22px] bg-[#EAECEF] px-7 pt-7 text-[#111111] lg:col-span-6 lg:flex lg:px-8 lg:pt-8">
                    <div>
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/')}
                            className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span>Kembali ke Beranda</span>
                        </button>

                        <h1 className="text-[clamp(1.75rem,1.3rem+1.3vw,2.45rem)] font-bold leading-[1.12] tracking-tight text-[#111111]">
                            {activeRole.titleLead}
                            <br />
                            <span className="relative inline-block pb-2">
                                {activeRole.titleHighlight}
                                <svg
                                    viewBox="0 0 220 14"
                                    fill="none"
                                    className="absolute right-0 bottom-0 left-0 h-3 w-full"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M2 10C65 3 155 2 218 8"
                                        stroke="#111111"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                    />
                                </svg>
                            </span>
                        </h1>

                        <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[#595959]">
                            {activeRole.subtitle}
                        </p>
                    </div>

                    <div className="mt-3 flex w-full items-end justify-center">
                        <LoginRoleVisual
                            role={activeRole.id}
                            className="h-[215px] w-full max-w-[420px] sm:h-[245px] lg:h-[260px]"
                        />
                    </div>
                </section>

                {/* Right Multi-Step Register Form Panel */}
                <section className="flex flex-col justify-center px-2 py-2 sm:px-4 lg:col-span-6 lg:overflow-y-auto lg:px-5">
                    <div className="mx-auto w-full max-w-[410px]">
                        <div className="mb-3 flex items-center justify-between lg:hidden">
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/')}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 text-[12px] font-medium text-[#111111]"
                            >
                                <ArrowLeftIcon className="h-3.5 w-3.5" />
                                <span>Beranda</span>
                            </button>
                        </div>

                        <div className="flex items-center justify-center">
                            <img
                                src="/images/animora-logo.png"
                                alt="animora"
                                className="h-8 w-auto object-contain mix-blend-multiply"
                            />
                        </div>

                        <div className="mt-2.5 text-center">
                            <h2 className="text-[21px] font-bold tracking-tight text-[#111111]">
                                Daftar Akun {activeRole.shortLabel}
                            </h2>
                            <p className="mt-0.5 text-[12px] text-[#595959]">
                                Lengkapi formulir secara bertahap agar cepat dan rapi
                            </p>
                        </div>

                        {/* 3-Tab Step Switcher */}
                        <div
                            role="tablist"
                            aria-label="Tahap pendaftaran"
                            className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-[#F5F5F5] p-1"
                        >
                            {stepTabs.map((tab) => {
                                const isCurrent = step === tab.num;
                                const canJump = tab.num < step;
                                return (
                                    <button
                                        key={tab.num}
                                        type="button"
                                        role="tab"
                                        aria-selected={isCurrent}
                                        disabled={!canJump && !isCurrent}
                                        onClick={() => {
                                            if (canJump) {
                                                setFeedback({ type: '', message: '' });
                                                setStep(tab.num);
                                            }
                                        }}
                                        className={`rounded-lg py-2 text-[11px] font-semibold transition-colors ${
                                            isCurrent
                                                ? 'bg-[#111111] text-white'
                                                : canJump
                                                  ? 'bg-white text-[#111111] hover:bg-[#EAECEF]'
                                                  : 'text-[#737373]'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
                            {step === 1 && (
                                <>
                                    <div>
                                        <p className="mb-1.5 text-[11px] font-medium text-[#595959]">
                                            Daftar sebagai (Admin dikelola terpisah):
                                        </p>
                                        <div className="grid grid-cols-2 gap-2">
                                            {REGISTER_ROLES.map((role) => {
                                                const isSelected = selectedRole === role.id;
                                                return (
                                                    <button
                                                        key={role.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedRole(role.id);
                                                            setFeedback({ type: '', message: '' });
                                                        }}
                                                        aria-pressed={isSelected}
                                                        className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                                                            isSelected
                                                                ? 'border-[#111111] bg-[#111111] text-white'
                                                                : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111]'
                                                        }`}
                                                    >
                                                        {role.shortLabel}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="space-y-2.5 pt-0.5">
                                        <div>
                                            <label htmlFor="reg-fullname" className="sr-only">
                                                Nama Lengkap
                                            </label>
                                            <input
                                                id="reg-fullname"
                                                type="text"
                                                value={fullName}
                                                onChange={(e) => setFullName(e.target.value)}
                                                placeholder="Nama Lengkap Penanggung Jawab"
                                                className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="reg-email" className="sr-only">
                                                Email
                                            </label>
                                            <input
                                                id="reg-email"
                                                type="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                placeholder="Alamat Email Aktif"
                                                className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                        </div>

                                        <div className="relative">
                                            <label htmlFor="reg-password" className="sr-only">
                                                Password
                                            </label>
                                            <input
                                                id="reg-password"
                                                type={showPassword ? 'text' : 'password'}
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                placeholder={
                                                    isGooglePrefilled
                                                        ? 'Password (opsional untuk akun Google)'
                                                        : 'Buat Password (minimal 4 karakter)'
                                                }
                                                className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] pr-11 pl-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((prev) => !prev)}
                                                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                                className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#595959] hover:text-[#111111]"
                                            >
                                                {showPassword ? (
                                                    <EyeOffIcon className="h-4 w-4" />
                                                ) : (
                                                    <EyeIcon className="h-4 w-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}

                            {step === 2 && selectedRole === 'user' && (
                                <div className="space-y-3.5">
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="Nomor WhatsApp / HP"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="Kota Domisili (contoh: Bandung)"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <div>
                                        <label htmlFor="reg-petfocus" className="mb-1.5 block text-[11px] font-medium text-[#595959]">
                                            Hewan peliharaan utama
                                        </label>
                                        <select
                                            id="reg-petfocus"
                                            value={petFocus}
                                            onChange={(e) => setPetFocus(e.target.value)}
                                            className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                        >
                                            <option value="Kucing">Kucing</option>
                                            <option value="Anjing">Anjing</option>
                                            <option value="Burung">Burung</option>
                                            <option value="Ikan">Ikan</option>
                                            <option value="Hewan Kecil">Hewan Kecil</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {step === 2 && selectedRole === 'seller' && (
                                <div className="space-y-3.5">
                                    <input
                                        type="text"
                                        value={storeName}
                                        onChange={(e) => setStoreName(e.target.value)}
                                        placeholder="Nama Toko Perlengkapan Hewan"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="Kota Lokasi Toko"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <div>
                                        <label htmlFor="reg-cat" className="mb-1.5 block text-[11px] font-medium text-[#595959]">
                                            Fokus kategori utama (non-obat)
                                        </label>
                                        <select
                                            id="reg-cat"
                                            value={mainCategory}
                                            onChange={(e) => setMainCategory(e.target.value)}
                                            className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111]"
                                        >
                                            <option value="Makanan">Makanan Hewan</option>
                                            <option value="Perlengkapan">Perlengkapan &amp; Kandang</option>
                                            <option value="Aksesoris">Aksesoris Hewan</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {step === 2 && selectedRole === 'medicine_seller' && (
                                <div className="space-y-3.5">
                                    <input
                                        type="text"
                                        value={storeName}
                                        onChange={(e) => setStoreName(e.target.value)}
                                        placeholder="Nama Apotek / Klinik Satwa"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={licenseNumber}
                                        onChange={(e) => setLicenseNumber(e.target.value)}
                                        placeholder="Nomor Izin Usaha / Izin Apotek Hewan"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={vetSupervisor}
                                        onChange={(e) => setVetSupervisor(e.target.value)}
                                        placeholder="Dokter Hewan Penanggung Jawab"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="Kota Operasional"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                </div>
                            )}

                            {step === 2 && selectedRole === 'expert' && (
                                <div className="space-y-3.5">
                                    <input
                                        type="text"
                                        value={specialty}
                                        onChange={(e) => setSpecialty(e.target.value)}
                                        placeholder="Spesialisasi (contoh: Dokter Hewan Kulit)"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={licenseNumber}
                                        onChange={(e) => setLicenseNumber(e.target.value)}
                                        placeholder="Nomor STRV / Sertifikat Kompetensi"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={petFocus}
                                        onChange={(e) => setPetFocus(e.target.value)}
                                        placeholder="Fokus Hewan (contoh: Kucing & Anjing)"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                    <input
                                        type="text"
                                        value={bio}
                                        onChange={(e) => setBio(e.target.value)}
                                        placeholder="Ringkasan pengalaman praktik"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                </div>
                            )}

                            {step === 3 && (
                                <div className="space-y-3.5">
                                    {selectedRole === 'expert' && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label htmlFor="reg-chatrate" className="mb-1.5 block text-[11px] text-[#595959]">
                                                    Tarif Chat (Rp)
                                                </label>
                                                <input
                                                    id="reg-chatrate"
                                                    type="number"
                                                    value={chatRate}
                                                    onChange={(e) => setChatRate(e.target.value)}
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="reg-hirerate" className="mb-1.5 block text-[11px] text-[#595959]">
                                                    Tarif Hire (Rp)
                                                </label>
                                                <input
                                                    id="reg-hirerate"
                                                    type="number"
                                                    value={hireRate}
                                                    onChange={(e) => setHireRate(e.target.value)}
                                                    className="min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-3 text-[13px] text-[#111111]"
                                                />
                                            </div>
                                            <input
                                                type="text"
                                                value={schedule}
                                                onChange={(e) => setSchedule(e.target.value)}
                                                placeholder="Jadwal tersedia (mis. Sen-Sab 09.00-18.00)"
                                                className="col-span-2 min-h-[42px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                            />
                                        </div>
                                    )}

                                    {(selectedRole === 'medicine_seller' || selectedRole === 'expert') && (
                                        <label
                                            htmlFor="reg-doc-upload"
                                            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[#CCCCCC] bg-[#F5F5F5] px-4 py-3 text-[12px] hover:border-[#111111]"
                                        >
                                            <span className="flex min-w-0 items-center gap-2 text-[#111111]">
                                                <PaperclipIcon className="h-4 w-4 shrink-0" />
                                                <span className="truncate font-medium">
                                                    {docFileName ||
                                                        (selectedRole === 'medicine_seller'
                                                            ? 'Unggah Izin Apotek & Label Dokter (PDF/JPG)'
                                                            : 'Unggah Sertifikat / STRV Dokter Hewan (PDF/JPG)')}
                                                </span>
                                            </span>
                                            <span className="shrink-0 text-[11px] font-semibold text-[#595959]">Pilih</span>
                                            <input
                                                id="reg-doc-upload"
                                                type="file"
                                                accept=".pdf,image/*"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0] || null;
                                                    if (file && file.size > 5 * 1024 * 1024) {
                                                        setFeedback({
                                                            type: 'error',
                                                            message: 'Ukuran dokumen maksimal 5 MB (PDF/JPG/PNG).',
                                                        });
                                                        return;
                                                    }
                                                    setFeedback({ type: '', message: '' });
                                                    setDocFile(file);
                                                    setDocFileName(file?.name || '');
                                                }}
                                                className="sr-only"
                                            />
                                        </label>
                                    )}

                                    {selectedRole === 'seller' && (
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder="Nomor Telepon Operasional Toko"
                                            className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                        />
                                    )}

                                    {/* Summary Box */}
                                    <div className="rounded-xl bg-[#F5F5F5] p-3.5 text-[12px] text-[#595959]">
                                        <p className="font-semibold text-[#111111]">
                                            {fullName} ({activeRole.shortLabel})
                                        </p>
                                        <p className="mt-0.5 truncate">{email}</p>
                                        {(selectedRole === 'medicine_seller' || selectedRole === 'expert') && (
                                            <p className="mt-1 text-[11px] text-[#111111]">
                                                Status awal akun: Menunggu verifikasi Admin sebelum aktif di katalog.
                                            </p>
                                        )}
                                    </div>

                                    <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-snug text-[#595959]">
                                        <input
                                            type="checkbox"
                                            checked={agreed}
                                            onChange={(e) => setAgreed(e.target.checked)}
                                            className="mt-0.5 h-4 w-4 rounded accent-[#111111]"
                                        />
                                        <span>
                                            {selectedRole === 'seller'
                                                ? 'Saya menyetujui ketentuan Animora dan memahami bahwa penjual umum tidak dapat menjual kategori obat hewan.'
                                                : 'Saya menyatakan data yang diisi benar dan menyetujui ketentuan layanan Animora.'}
                                        </span>
                                    </label>
                                </div>
                            )}

                            {feedback.message && (
                                <p
                                    role="status"
                                    className={`rounded-xl px-3.5 py-2 text-[12px] leading-relaxed ${
                                        feedback.type === 'error'
                                            ? 'bg-[#FEF2F2] font-medium text-[#991B1B]'
                                            : 'bg-[#F5F5F5] text-[#111111]'
                                    }`}
                                >
                                    {feedback.message}
                                </p>
                            )}

                            {/* Action buttons per step */}
                            <div className="flex items-center gap-2.5 pt-1">
                                {step > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFeedback({ type: '', message: '' });
                                            setStep((prev) => prev - 1);
                                        }}
                                        className="min-h-[44px] rounded-xl border border-[#E5E5E5] bg-white px-5 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                    >
                                        Kembali
                                    </button>
                                )}

                                {step < 3 ? (
                                    <button
                                        type="button"
                                        onClick={handleNext}
                                        disabled={isGoogleLoading}
                                        className="min-h-[42px] flex-1 rounded-xl bg-[#111111] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-60"
                                    >
                                        Lanjut ke Tahap {step + 1}
                                    </button>
                                ) : (
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="min-h-[42px] flex-1 rounded-xl bg-[#111111] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-60"
                                    >
                                        {isSubmitting
                                            ? 'Mendaftarkan...'
                                            : `Selesaikan Daftar (${activeRole.shortLabel})`}
                                    </button>
                                )}
                            </div>
                        </form>

                        {step === 1 && (
                            <>
                                <div className="my-2.5 flex items-center gap-3 text-[11px] font-medium text-[#737373]">
                                    <span className="h-px flex-1 bg-[#E5E5E5]" />
                                    <span>atau</span>
                                    <span className="h-px flex-1 bg-[#E5E5E5]" />
                                </div>

                                <button
                                    type="button"
                                    onClick={handleGoogleRegister}
                                    disabled={isSubmitting || isGoogleLoading}
                                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#E5E5E5] bg-white px-4 py-2 text-[13px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#FAFAFA] disabled:opacity-60"
                                >
                                    <GoogleIcon className="h-4 w-4 text-[#111111]" />
                                    <span>
                                        {isGoogleLoading
                                            ? 'Menghubungkan ke Google...'
                                            : `Daftar cepat dengan Google (${activeRole.shortLabel})`}
                                    </span>
                                </button>
                            </>
                        )}

                        <p className="mt-3 text-center text-[13px] text-[#595959]">
                            Sudah memiliki akun?{' '}
                            <button
                                type="button"
                                onClick={() => onNavigatePath('/login')}
                                className="font-semibold text-[#111111] hover:underline underline-offset-2"
                            >
                                Masuk di /login
                            </button>
                        </p>
                    </div>
                </section>
            </div>
        </main>
    );
}
