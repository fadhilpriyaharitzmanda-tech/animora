import React, { useEffect, useState } from 'react';
import { consumeGoogleOAuthFromUrl, loginAccount, startGoogleOAuth } from '../services/api';
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, GoogleIcon } from './Icons';
import { LoginRoleVisual } from './LoginVisuals';

const PORTAL_ROLES = [
    {
        id: 'user',
        shortLabel: 'User',
        titleLead: 'Rawat & lengkapi',
        titleHighlight: 'kebutuhan hewan.',
        subtitle:
            'Masuk untuk berbelanja makanan, perlengkapan, obat berlabel dokter, cek foto penyakit lewat Mora AI, dan konsultasi pakar.',
        placeholderEmail: 'user@animora.id',
        demoEmail: 'user@animora.id',
        demoPassword: 'password',
    },
    {
        id: 'seller',
        shortLabel: 'Penjual',
        titleLead: 'Kelola toko &',
        titleHighlight: 'pesanan produk.',
        subtitle:
            'Masuk ke dasbor penjual makanan, kandang, mainan, dan aksesoris hewan peliharaan Anda.',
        placeholderEmail: 'seller@animora.id',
        demoEmail: 'seller@animora.id',
        demoPassword: 'password',
    },
    {
        id: 'medicine_seller',
        shortLabel: 'Penjual Obat',
        titleLead: 'Salurkan obat hewan',
        titleHighlight: 'label dokter.',
        subtitle:
            'Portal khusus penjual obat terverifikasi Admin untuk mengelola obat berlabel dokter, dosis, dan pesanan pelanggan.',
        placeholderEmail: 'apotek@animora.id',
        demoEmail: 'apotek@animora.id',
        demoPassword: 'password',
    },
    {
        id: 'expert',
        shortLabel: 'Ahli Pakar',
        titleLead: 'Dampingi pemilik via',
        titleHighlight: 'konsultasi ahli.',
        subtitle:
            'Masuk untuk membalas chat konsultasi, meninjau lampiran foto Mora AI, dan menerima permintaan hire.',
        placeholderEmail: 'pakar@animora.id',
        demoEmail: 'pakar@animora.id',
        demoPassword: 'password',
    },
];

const ADMIN_ROLE = {
    id: 'admin',
    shortLabel: 'Admin',
    titleLead: 'Kendalikan verifikasi',
    titleHighlight: 'platform Animora.',
    subtitle:
        'Portal terpisah khusus Administrator untuk memverifikasi penjual obat berlabel dokter, sertifikasi ahli pakar, dan moderasi katalog.',
    placeholderEmail: 'admin@animora.id',
    demoEmail: 'admin@animora.id',
    demoPassword: 'password',
};

export default function LoginPage({ isAdminRoute = false, routeNotice = '', onNavigatePath, onLoginSuccess }) {
    const [selectedRole, setSelectedRole] = useState('user');
    const [email, setEmail] = useState(() => (isAdminRoute ? ADMIN_ROLE.demoEmail : PORTAL_ROLES[0].demoEmail));
    const [password, setPassword] = useState(() =>
        isAdminRoute ? ADMIN_ROLE.demoPassword : PORTAL_ROLES[0].demoPassword
    );
    const [adminPin, setAdminPin] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const [feedback, setFeedback] = useState(() =>
        routeNotice ? { type: 'info', message: routeNotice } : { type: '', message: '' }
    );

    useEffect(() => {
        const target = isAdminRoute
            ? ADMIN_ROLE
            : PORTAL_ROLES.find((r) => r.id === selectedRole) || PORTAL_ROLES[0];
        setEmail(target.demoEmail);
        setPassword(target.demoPassword);
        if (isAdminRoute) {
            setFeedback({ type: '', message: '' });
        }
    }, [isAdminRoute]);

    useEffect(() => {
        if (isAdminRoute) {
            setFeedback({ type: '', message: '' });
            return;
        }
        if (routeNotice) {
            setFeedback({ type: 'info', message: routeNotice });
        } else {
            setFeedback((prev) => (prev.type === 'info' ? { type: '', message: '' } : prev));
        }
    }, [routeNotice, isAdminRoute]);

    useEffect(() => {
        if (isAdminRoute) return;
        const oauthResult = consumeGoogleOAuthFromUrl();
        if (!oauthResult.handled) return;

        if (oauthResult.ok && oauthResult.user) {
            onLoginSuccess(oauthResult.user);
            return;
        }

        if (oauthResult.error) {
            setFeedback({
                type: 'error',
                message: oauthResult.error,
            });
        }
    }, [isAdminRoute, onLoginSuccess]);

    const activeRole = isAdminRoute
        ? ADMIN_ROLE
        : PORTAL_ROLES.find((r) => r.id === selectedRole) || PORTAL_ROLES[0];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!email.trim() || !password.trim()) {
            setFeedback({
                type: 'error',
                message: 'Mohon isi alamat email dan kata sandi terlebih dahulu.',
            });
            return;
        }

        setIsSubmitting(true);
        setFeedback({ type: '', message: '' });

        const result = await loginAccount({
            role: activeRole.id,
            email: email.trim(),
            password,
            isAdmin: isAdminRoute,
            adminPin: adminPin.trim(),
        });

        setIsSubmitting(false);

        if (!result.ok) {
            setFeedback({
                type: 'error',
                message: result.message || 'Gagal masuk. Periksa kembali data akun Anda.',
            });
            return;
        }

        onLoginSuccess(
            {
                ...result.data,
                name: result.data.name || email.split('@')[0],
                email: result.data.email || email.trim(),
                role: result.data.role || activeRole.id,
                roleLabel: result.data.roleLabel || activeRole.shortLabel,
                source: result.source,
            },
            result.workspace || null
        );
    };

    const handleGoogleLogin = async () => {
        if (isAdminRoute) return;
        setIsGoogleLoading(true);
        setFeedback({ type: '', message: '' });

        const res = await startGoogleOAuth({
            role: activeRole.id,
            mode: 'login',
        });

        if (!res.ok) {
            setIsGoogleLoading(false);
            setFeedback({
                type: 'error',
                message: res.message || 'Gagal memulai login Google.',
            });
        }
    };

    return (
        <main className="flex min-h-[100dvh] w-full items-center justify-center bg-[#FAFAFA] px-4 py-4 sm:px-6 lg:h-[100dvh] lg:overflow-hidden">
            <div className="grid w-full max-w-[1060px] grid-cols-1 gap-5 rounded-[28px] border border-[#E5E5E5] bg-white p-4 sm:p-5 lg:h-[min(650px,calc(100dvh-2rem))] lg:grid-cols-12 lg:gap-7 lg:p-6">
                {/* Left Visual Panel (hidden on mobile so mobile focuses directly on full form) */}
                <section
                    className={`hidden flex-col justify-between overflow-hidden rounded-[22px] px-7 pt-7 lg:col-span-6 lg:flex lg:px-8 lg:pt-8 ${
                        isAdminRoute ? 'bg-[#111111] text-white' : 'bg-[#EAECEF] text-[#111111]'
                    }`}
                >
                    <div>
                        <button
                            type="button"
                            onClick={() => onNavigatePath('/')}
                            className={`mb-5 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                                isAdminRoute
                                    ? 'border-white/25 text-white hover:border-white'
                                    : 'border-[#D4D4D8] bg-white text-[#111111] hover:border-[#111111]'
                            }`}
                        >
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span>Kembali ke Beranda</span>
                        </button>

                        <h1
                            className={`text-[clamp(1.75rem,1.3rem+1.3vw,2.45rem)] font-bold leading-[1.12] tracking-tight ${
                                isAdminRoute ? 'text-white' : 'text-[#111111]'
                            }`}
                        >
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
                                        stroke={isAdminRoute ? '#FFFFFF' : '#111111'}
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                    />
                                </svg>
                            </span>
                        </h1>

                        <p
                            className={`mt-3 max-w-md text-[14px] leading-relaxed ${
                                isAdminRoute ? 'text-[#D4D4D4]' : 'text-[#595959]'
                            }`}
                        >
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

                {/* Right Form Panel */}
                <section className="flex flex-col justify-center px-2 py-2 sm:px-4 lg:col-span-6 lg:overflow-y-auto lg:px-5">
                    <div className="mx-auto w-full max-w-[400px]">
                        <div className="mb-4 flex items-center justify-between lg:hidden">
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

                        <div className="mt-3 text-center">
                            <h2 className="text-[22px] font-bold tracking-tight text-[#111111]">
                                {isAdminRoute ? 'Login Administrator' : 'Selamat Datang'}
                            </h2>
                            <p className="mt-0.5 text-[13px] text-[#595959]">
                                {isAdminRoute
                                    ? 'URL khusus admin (/admin/login) terpisah dari portal pengguna'
                                    : `Silakan masuk sebagai ${activeRole.shortLabel}`}
                            </p>
                        </div>

                        {!isAdminRoute && (
                            <div className="mt-3">
                                <p className="mb-1.5 text-[12px] font-medium text-[#595959]">Pilih jenis akun:</p>
                                <div className="grid grid-cols-2 gap-2">
                                    {PORTAL_ROLES.map((role) => {
                                        const isSelected = selectedRole === role.id;
                                        return (
                                            <button
                                                key={role.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedRole(role.id);
                                                    setEmail(role.demoEmail);
                                                    setPassword(role.demoPassword);
                                                    setFeedback({ type: '', message: '' });
                                                }}
                                                aria-pressed={isSelected}
                                                className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                                                    isSelected
                                                        ? 'border-[#111111] bg-[#111111] text-white'
                                                        : 'border-[#E5E5E5] bg-white text-[#595959] hover:border-[#111111] hover:text-[#111111]'
                                                }`}
                                            >
                                                {role.shortLabel}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
                            <div>
                                <label htmlFor="login-email" className="sr-only">
                                    Alamat Email
                                </label>
                                <input
                                    id="login-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder={activeRole.placeholderEmail}
                                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                />
                            </div>

                            <div className="relative">
                                <label htmlFor="login-password" className="sr-only">
                                    Kata Sandi
                                </label>
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Password"
                                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] pr-11 pl-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                    className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#595959] hover:text-[#111111]"
                                >
                                    {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                                </button>
                            </div>

                            {isAdminRoute && (
                                <div>
                                    <label htmlFor="admin-pin" className="sr-only">
                                        Kode Keamanan Admin
                                    </label>
                                    <input
                                        id="admin-pin"
                                        type="password"
                                        value={adminPin}
                                        onChange={(e) => setAdminPin(e.target.value)}
                                        placeholder="Kode Otorisasi Admin (opsional di pratinjau)"
                                        className="min-h-[44px] w-full rounded-xl bg-[#F5F5F5] px-4 text-[13px] text-[#111111] placeholder:text-[#737373]"
                                    />
                                </div>
                            )}

                            <div className="flex items-center justify-between text-[12px]">
                                <span className="text-[#595959]">
                                    {isAdminRoute
                                        ? 'Akun pokok pengelola platform'
                                        : selectedRole === 'medicine_seller' || selectedRole === 'expert'
                                          ? 'Wajib terverifikasi Admin'
                                          : ''}
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setFeedback({
                                            type: 'info',
                                            message:
                                                'Reset password lewat email belum aktif karena SMTP belum dikonfigurasi. Gunakan Masuk dengan Google jika email tertaut, atau hubungi Admin Animora.',
                                        })
                                    }
                                    className="font-medium text-[#595959] hover:text-[#111111]"
                                >
                                    Lupa password?
                                </button>
                            </div>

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

                            <button
                                type="submit"
                                disabled={isSubmitting || isGoogleLoading}
                                className="min-h-[42px] w-full rounded-xl bg-[#111111] px-5 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-60"
                            >
                                {isSubmitting
                                    ? 'Memproses...'
                                    : isAdminRoute
                                      ? 'Masuk ke Portal Admin'
                                      : `Login sebagai ${activeRole.shortLabel}`}
                            </button>
                        </form>

                        {!isAdminRoute && (
                            <>
                                <div className="my-2.5 flex items-center gap-3 text-[11px] font-medium text-[#737373]">
                                    <span className="h-px flex-1 bg-[#E5E5E5]" />
                                    <span>atau</span>
                                    <span className="h-px flex-1 bg-[#E5E5E5]" />
                                </div>

                                <button
                                    type="button"
                                    onClick={handleGoogleLogin}
                                    disabled={isSubmitting || isGoogleLoading}
                                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#E5E5E5] bg-white px-4 py-2 text-[13px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#FAFAFA] disabled:opacity-60"
                                >
                                    <GoogleIcon className="h-4 w-4 text-[#111111]" />
                                    <span>
                                        {isGoogleLoading
                                            ? 'Menghubungkan ke Google...'
                                            : `Masuk dengan Google (${activeRole.shortLabel})`}
                                    </span>
                                </button>

                                <p className="mt-3 text-center text-[13px] text-[#595959]">
                                    Belum punya akun?{' '}
                                    <button
                                        type="button"
                                        onClick={() => onNavigatePath('/register')}
                                        className="font-semibold text-[#111111] hover:underline underline-offset-2"
                                    >
                                        Daftar di /register
                                    </button>
                                </p>

                                <div className="mt-2.5 border-t border-[#E5E5E5] pt-2.5 text-center">
                                    <button
                                        type="button"
                                        onClick={() => onNavigatePath('/admin/login')}
                                        className="text-[12px] font-medium text-[#595959] hover:text-[#111111] hover:underline underline-offset-4"
                                    >
                                        Login sebagai Admin? Buka /admin/login
                                    </button>
                                </div>
                            </>
                        )}

                        {isAdminRoute && (
                            <div className="mt-5 space-y-2 border-t border-[#E5E5E5] pt-4 text-center">
                                <button
                                    type="button"
                                    onClick={() => onNavigatePath('/login')}
                                    className="block w-full text-[13px] font-semibold text-[#111111] hover:underline underline-offset-4"
                                >
                                    Bukan Admin? Kembali ke Portal Login (/login)
                                </button>
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </main>
    );
}
