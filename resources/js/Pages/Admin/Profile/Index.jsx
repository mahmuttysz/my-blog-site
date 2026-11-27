import React from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import PasswordField from '../../../Components/PasswordField';
import { User, Lock, Save, Loader2, Shield } from 'lucide-react';

export default function ProfileIndex({ profileUser }) {
    const { adminPrefix = 'admin' } = usePage().props;

    const profileForm = useForm({
        name: profileUser?.name || '',
        username: profileUser?.username || '',
        email: profileUser?.email || '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const handleProfileSubmit = (e) => {
        e.preventDefault();
        profileForm.put(`/${adminPrefix}/profile`, {
            preserveScroll: true,
        });
    };

    const handlePasswordSubmit = (e) => {
        e.preventDefault();
        passwordForm.put(`/${adminPrefix}/profile/password`, {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
        });
    };

    return (
        <AdminLayout title="Profil & Hesap Ayarları">
            <Head title="Profil Ayarları | Yönetim Paneli" />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 font-sans">
                {/* Profile Info Card */}
                <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-site-border">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-lg bg-site-accent/10 text-site-accent">
                                <User className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-white">Hesap Bilgileri</h2>
                                <p className="text-xs text-slate-400">Ad, kullanıcı adı ve e-posta adresinizi güncelleyin.</p>
                            </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-site-accent/15 text-site-accent border border-site-accent/30">
                            <Shield className="w-3.5 h-3.5" />
                            {profileUser?.role === 'superadmin' ? 'Süper Yönetici' : (profileUser?.role === 'admin' ? 'Yönetici' : 'Editör')}
                        </span>
                    </div>

                    <form onSubmit={handleProfileSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                Ad Soyad
                            </label>
                            <input
                                type="text"
                                required
                                value={profileForm.data.name}
                                onChange={(e) => profileForm.setData('name', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent"
                            />
                            {profileForm.errors.name && (
                                <p className="text-xs text-rose-400 mt-1">{profileForm.errors.name}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                Kullanıcı Adı
                            </label>
                            <input
                                type="text"
                                required
                                value={profileForm.data.username}
                                onChange={(e) => profileForm.setData('username', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm font-mono focus:outline-none focus:border-site-accent"
                            />
                            {profileForm.errors.username && (
                                <p className="text-xs text-rose-400 mt-1">{profileForm.errors.username}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                E-posta Adresi
                            </label>
                            <input
                                type="email"
                                required
                                value={profileForm.data.email}
                                onChange={(e) => profileForm.setData('email', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent"
                            />
                            {profileForm.errors.email && (
                                <p className="text-xs text-rose-400 mt-1">{profileForm.errors.email}</p>
                            )}
                        </div>

                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={profileForm.processing}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold text-sm hover:bg-site-accent-hover transition-colors disabled:opacity-50"
                            >
                                {profileForm.processing ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Save className="w-4 h-4" />
                                )}
                                <span>Bilgileri Güncelle</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Change Password Card */}
                <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card">
                    <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-site-border">
                        <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
                            <Lock className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-white">Şifre Değiştir</h2>
                            <p className="text-xs text-slate-400">Güvenliğiniz için en az 8 karakterli güçlü bir şifre kullanın.</p>
                        </div>
                    </div>

                    <form onSubmit={handlePasswordSubmit} className="space-y-4">
                        <PasswordField
                            label="Mevcut Şifre"
                            value={passwordForm.data.current_password}
                            onChange={(val) => passwordForm.setData('current_password', val)}
                            error={passwordForm.errors.current_password}
                            required
                            autoComplete="current-password"
                        />

                        <PasswordField
                            label="Yeni Şifre"
                            value={passwordForm.data.password}
                            onChange={(val) => passwordForm.setData('password', val)}
                            onGenerate={(pwd) => passwordForm.setData((prev) => ({
                                ...prev,
                                password: pwd,
                                password_confirmation: pwd,
                            }))}
                            error={passwordForm.errors.password}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            showGenerator
                            showCopy
                        />

                        <PasswordField
                            label="Yeni Şifre (Tekrar)"
                            value={passwordForm.data.password_confirmation}
                            onChange={(val) => passwordForm.setData('password_confirmation', val)}
                            required
                            minLength={8}
                            autoComplete="new-password"
                        />

                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={passwordForm.processing}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 transition-colors disabled:opacity-50"
                            >
                                {passwordForm.processing ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Lock className="w-4 h-4" />
                                )}
                                <span>Şifreyi Güncelle</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AdminLayout>
    );
}
