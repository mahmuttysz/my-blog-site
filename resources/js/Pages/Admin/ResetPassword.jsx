import React from 'react';
import { Head, useForm, Link, usePage } from '@inertiajs/react';
import { Terminal, Mail, ArrowLeft, Loader2, KeyRound } from 'lucide-react';
import ThemeToggle from '../../Components/ThemeToggle';
import PasswordField from '../../Components/PasswordField';

export default function ResetPassword({ token, email = '' }) {
    const { adminPrefix = 'admin' } = usePage().props;

    const { data, setData, post, processing, errors } = useForm({
        token: token || '',
        email: email || '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post(`/${adminPrefix}/reset-password`);
    };

    return (
        <div className="min-h-screen bg-site-bg text-site-text font-sans flex flex-col justify-center items-center p-4 relative overflow-hidden tech-grid-pattern">
            <Head>
                <title>Şifre Sıfırlama | Mahmut Tüysüz</title>
                <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
            </Head>

            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 radial-glow pointer-events-none" />

            <div className="w-full max-w-md relative z-10">
                <div className="mb-6 flex items-center justify-between">
                    <Link
                        href={`/${adminPrefix}/login`}
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-site-muted hover:text-site-accent transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Giriş Ekranına Dön</span>
                    </Link>
                    <ThemeToggle />
                </div>

                <div className="bg-site-card border border-site-border p-8 rounded-2xl shadow-2xl shadow-cyan-950/20">
                    <div className="text-center mb-6">
                        <div className="inline-flex p-3 rounded-xl bg-site-accent/10 border border-site-accent/30 text-site-accent mb-3">
                            <Terminal className="w-7 h-7" />
                        </div>
                        <h1 className="text-2xl font-bold text-white font-sans">
                            Yeni Şifre Belirle
                        </h1>
                        <p className="text-sm text-slate-400 mt-1 font-sans">
                            Hesabınız için yeni ve güvenli bir şifre oluşturun.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4 font-sans">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                E-posta Adresi
                            </label>
                            <div className="relative">
                                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                                <input
                                    type="email"
                                    required
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent"
                                />
                            </div>
                            {errors.email && (
                                <p className="text-xs text-rose-400 mt-1">{errors.email}</p>
                            )}
                            {errors.token && (
                                <p className="text-xs text-rose-400 mt-1">{errors.token}</p>
                            )}
                        </div>

                        <PasswordField
                            label="Yeni Şifre (En az 8 karakter)"
                            value={data.password}
                            onChange={(val) => setData('password', val)}
                            onGenerate={(pwd) => setData((prev) => ({
                                ...prev,
                                password: pwd,
                                password_confirmation: pwd,
                            }))}
                            error={errors.password}
                            required
                            minLength={8}
                            showIcon
                            showGenerator
                            showCopy
                        />

                        <PasswordField
                            label="Yeni Şifre (Tekrar)"
                            value={data.password_confirmation}
                            onChange={(val) => setData('password_confirmation', val)}
                            required
                            minLength={8}
                            showIcon
                        />

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold text-sm hover:bg-site-accent-hover transition-all disabled:opacity-50"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Kaydediliyor...</span>
                                </>
                            ) : (
                                <>
                                    <KeyRound className="w-4 h-4" />
                                    <span>Şifreyi Güncelle</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
