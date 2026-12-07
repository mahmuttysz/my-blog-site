import React from 'react';
import { Head, useForm, Link, usePage } from '@inertiajs/react';
import { Terminal, User, ArrowLeft, Loader2, KeyRound, Smartphone } from 'lucide-react';
import ThemeToggle from '../../Components/ThemeToggle';
import PasswordField from '../../Components/PasswordField';
import TurnstileWidget from '../../Components/TurnstileWidget';
import PwaInstallPrompt from '../../Components/PwaInstallPrompt';

export default function Login({ isLocal = false }) {
    const { adminPrefix = 'admin', flash, hpTimestamp = '' } = usePage().props;

    const { data, setData, post, processing, errors } = useForm({
        login: '',
        password: '',
        remember: true,
        _hp_field: '',
        _hp_timestamp: hpTimestamp,
        turnstile_token: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post(`/${adminPrefix}/login`);
    };

    const handleFillDemo = () => {
        setData((prev) => ({
            ...prev,
            login: 'mahmut',
            password: 'password123',
            remember: true,
        }));
    };

    return (
        <div className="min-h-screen bg-site-bg text-site-text font-sans flex flex-col justify-center items-center p-4 relative overflow-hidden tech-grid-pattern">
            <Head>
                <title>Yönetici Girişi | Mahmut Tüysüz</title>
                <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
                <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet" />
                <meta name="bingbot" content="noindex, nofollow, noarchive, nosnippet" />
                <meta name="yandex" content="noindex, nofollow, noarchive, nosnippet" />
            </Head>

            {/* Ambient Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 radial-glow pointer-events-none" />

            <div className="w-full max-w-md relative z-10">
                {/* Back Link & Theme Toggle */}
                <div className="mb-6 flex items-center justify-between">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-site-muted hover:text-site-accent transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Portfolyoya Dön</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <PwaInstallPrompt
                            lang="tr"
                            storageKey="admin_pwa_install_dismissed_at"
                            appName="MT Admin"
                            title="Yönetim Panelini Yükle"
                            description="Admin panelini ayrı bir mobil uygulama olarak ana ekranınıza ekleyin. Giriş yaparak kullanabilirsiniz."
                            renderTrigger={({ canInstall, onInstall }) =>
                                canInstall ? (
                                    <button
                                        type="button"
                                        onClick={onInstall}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-site-accent/40 bg-site-accent/10 text-xs font-mono text-site-accent hover:bg-site-accent hover:text-slate-950 transition-colors cursor-pointer"
                                    >
                                        <Smartphone className="w-3.5 h-3.5" />
                                        <span>Uygulamayı Yükle</span>
                                    </button>
                                ) : null
                            }
                        />
                        <ThemeToggle />
                    </div>
                </div>

                {/* Card Container */}
                <div className="bg-site-card border border-site-border p-8 rounded-2xl shadow-2xl shadow-cyan-950/20">
                    {/* Header */}
                    <div className="text-center mb-8">
                        <div className="inline-flex p-3 rounded-xl bg-site-accent/10 border border-site-accent/30 text-site-accent mb-3">
                            <Terminal className="w-7 h-7" />
                        </div>
                        <h1 className="text-2xl font-bold text-white font-sans">
                            Yönetici Girişi
                        </h1>
                        <p className="text-sm text-slate-400 mt-1 font-sans">
                            Portfolyo ve içerik yönetim paneli
                        </p>
                    </div>

                    {/* Flash Success */}
                    {flash?.success && (
                        <div className="mb-5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium">
                            {flash.success}
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="space-y-4 font-sans">
                        {/* Username or Email */}
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                Kullanıcı Adı veya E-posta
                            </label>
                            <div className="relative">
                                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                                <input
                                    type="text"
                                    required
                                    autoComplete="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    value={data.login}
                                    onChange={(e) => setData('login', e.target.value)}
                                    placeholder="Kullanıcı adı veya e-posta"
                                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent focus:ring-1 focus:ring-site-accent font-sans transition-all"
                                />
                            </div>
                            {(errors.login || errors.email) && (
                                <p className="text-xs text-rose-400 mt-1">{errors.login || errors.email}</p>
                            )}
                        </div>

                        {/* Password */}
                        <PasswordField
                            label="Şifre"
                            value={data.password}
                            onChange={(val) => setData('password', val)}
                            error={errors.password}
                            required
                            autoComplete="current-password"
                            showIcon
                        />

                        {/* Remember Me & Forgot Password */}
                        <div className="flex items-center justify-between text-sm pt-1">
                            <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                    className="rounded border-site-border bg-site-bg text-site-accent focus:ring-site-accent"
                                />
                                <span>Beni Hatırla</span>
                            </label>
                            <Link
                                href={`/${adminPrefix}/forgot-password`}
                                className="text-xs font-medium text-site-accent hover:underline"
                            >
                                Şifremi Unuttum
                            </Link>
                        </div>

                        {/* Turnstile Verification (if enabled) */}
                        <div>
                            <TurnstileWidget
                                onVerify={(token) => setData('turnstile_token', token)}
                            />
                            {(errors.turnstile_token || errors.bot) && (
                                <p className="text-xs text-rose-400 mt-1">{errors.turnstile_token || errors.bot}</p>
                            )}
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold text-sm hover:bg-site-accent-hover hover:shadow-lg hover:shadow-site-accent/20 transition-all duration-200 disabled:opacity-50 mt-2"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Giriş Yapılıyor...</span>
                                </>
                            ) : (
                                <>
                                    <KeyRound className="w-4 h-4" />
                                    <span>Panele Giriş Yap</span>
                                </>
                            )}
                        </button>
                    </form>

                    {/* Demo Credentials Box (Development Only) */}
                    {isLocal && (
                        <div className="mt-6 pt-5 border-t border-site-border/60">
                            <div className="bg-slate-900/80 border border-site-border rounded-xl p-3.5 text-xs text-slate-300 font-sans">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="font-semibold text-site-accent">Varsayılan Yönetici:</span>
                                    <button
                                        type="button"
                                        onClick={handleFillDemo}
                                        className="text-xs font-semibold text-site-accent hover:underline"
                                    >
                                        Otomatik Doldur
                                    </button>
                                </div>
                                <div className="space-y-0.5 text-slate-300">
                                    <div>Kullanıcı Adı: <span className="text-white font-mono font-medium">mahmut</span></div>
                                    <div>E-posta: <span className="text-white font-mono font-medium">admin@mahmuttuysuz.net</span></div>
                                    <div>Şifre: <span className="text-white font-mono font-medium">password123</span></div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
