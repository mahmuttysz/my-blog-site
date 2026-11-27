import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import PasswordField from '../../../Components/PasswordField';
import { formatTurkishDateTime } from '../../../utils/date';
import { Users, Plus, Pencil, Trash2, X, Shield, Loader2 } from 'lucide-react';

export default function UsersIndex({ users = [] }) {
    const { auth, adminPrefix = 'admin' } = usePage().props;
    const [modalOpen, setModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        name: '',
        username: '',
        email: '',
        role: 'editor',
        password: '',
        password_confirmation: '',
    });

    const openCreateModal = () => {
        setEditingUser(null);
        clearErrors();
        reset();
        setData({
            name: '',
            username: '',
            email: '',
            role: 'editor',
            password: '',
            password_confirmation: '',
        });
        setModalOpen(true);
    };

    const openEditModal = (user) => {
        setEditingUser(user);
        clearErrors();
        setData({
            name: user.name || '',
            username: user.username || '',
            email: user.email || '',
            role: user.role || 'editor',
            password: '',
            password_confirmation: '',
        });
        setModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingUser) {
            put(`/${adminPrefix}/users/${editingUser.id}`, {
                onSuccess: () => setModalOpen(false),
            });
        } else {
            post(`/${adminPrefix}/users`, {
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/${adminPrefix}/users/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <AdminLayout title="Kullanıcı Yönetimi">
            <Head title="Kullanıcılar | Yönetim Paneli" />

            <div className="space-y-6 font-sans">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-site-border bg-site-card">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-site-accent/10 text-site-accent">
                            <Users className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-white">Panel Kullanıcıları ({users.length})</h2>
                            <p className="text-xs text-slate-400">Yönetim paneline erişebilecek alt kullanıcıları ve yetkilerini yönetin.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold text-sm hover:bg-site-accent-hover transition-colors self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Yeni Alt Kullanıcı</span>
                    </button>
                </div>

                {/* Mobile & Tablet User Cards */}
                <div className="lg:hidden space-y-3">
                    {users.map((user) => {
                        const isSelf = auth?.user?.id === user.id;
                        return (
                            <div key={user.id} className="p-4 rounded-2xl border border-site-border bg-site-card space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="font-semibold text-white flex flex-wrap items-center gap-2">
                                            <span className="truncate">{user.name}</span>
                                            {isSelf && (
                                                <span className="px-2 py-0.5 text-[11px] rounded-full bg-site-accent/15 text-site-accent font-medium">
                                                    Siz
                                                </span>
                                            )}
                                        </div>
                                        <div className="font-mono text-xs text-slate-400 mt-0.5">@{user.username}</div>
                                        <div className="text-xs text-slate-300 mt-0.5 break-all">{user.email}</div>
                                    </div>
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${
                                        user.role === 'superadmin'
                                            ? 'bg-site-accent/15 text-site-accent border-site-accent/40'
                                            : user.role === 'admin'
                                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                                : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                    }`}>
                                        <Shield className="w-3 h-3" />
                                        {user.role === 'superadmin' ? 'Süper Yönetici' : (user.role === 'admin' ? 'Yönetici' : 'Editör')}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-site-border/60 text-xs text-slate-400">
                                    <span>{formatTurkishDateTime(user.created_at)}</span>
                                    <div className="inline-flex items-center gap-1.5">
                                        {user.role !== 'superadmin' && (
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(user)}
                                                className="p-1.5 rounded-lg border border-site-border text-slate-300 hover:text-site-accent hover:border-site-accent/50 transition-colors"
                                                title="Düzenle"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                        )}
                                        {!isSelf && user.role !== 'superadmin' && (
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(user)}
                                                className="p-1.5 rounded-lg border border-site-border text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/40 transition-colors"
                                                title="Sil"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Users Table (Desktop) */}
                <div className="hidden lg:block border border-site-border rounded-2xl bg-site-card overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-900/80 border-b border-site-border text-xs font-semibold text-slate-400 tracking-wider">
                                <tr>
                                    <th className="py-3.5 px-4">Ad Soyad</th>
                                    <th className="py-3.5 px-4">Kullanıcı Adı</th>
                                    <th className="py-3.5 px-4">E-posta</th>
                                    <th className="py-3.5 px-4">Rol</th>
                                    <th className="py-3.5 px-4">Oluşturulma</th>
                                    <th className="py-3.5 px-4 text-right">İşlemler</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-site-border/60">
                                {users.map((user) => {
                                    const isSelf = auth?.user?.id === user.id;
                                    return (
                                        <tr key={user.id} className="hover:bg-slate-900/40 transition-colors">
                                            <td className="py-3.5 px-4 font-semibold text-white">
                                                {user.name}
                                                {isSelf && (
                                                    <span className="ml-2 px-2 py-0.5 text-[11px] rounded-full bg-site-accent/15 text-site-accent font-medium">
                                                        Siz
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                                                {user.username}
                                            </td>
                                            <td className="py-3.5 px-4 text-slate-300">
                                                {user.email}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                    user.role === 'superadmin'
                                                        ? 'bg-site-accent/15 text-site-accent border-site-accent/40'
                                                        : user.role === 'admin'
                                                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                                            : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                                }`}>
                                                    <Shield className="w-3 h-3" />
                                                    {user.role === 'superadmin' ? 'Süper Yönetici' : (user.role === 'admin' ? 'Yönetici' : 'Editör')}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-xs text-slate-400 whitespace-nowrap">
                                                {formatTurkishDateTime(user.created_at)}
                                            </td>
                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {user.role !== 'superadmin' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(user)}
                                                            className="p-1.5 rounded-lg border border-site-border text-slate-300 hover:text-site-accent hover:border-site-accent/50 transition-colors"
                                                            title="Düzenle"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    {!isSelf && user.role !== 'superadmin' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(user)}
                                                            className="p-1.5 rounded-lg border border-site-border text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/40 transition-colors"
                                                            title="Sil"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Create/Edit User Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                    <div className="bg-site-card border border-site-border rounded-2xl w-full max-w-md p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 mb-4 border-b border-site-border">
                            <h3 className="text-base font-bold text-white">
                                {editingUser ? 'Kullanıcıyı Düzenle' : 'Yeni Alt Kullanıcı Ekle'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="p-1 text-slate-400 hover:text-white rounded-lg"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Ad Soyad *</label>
                                <input
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent"
                                />
                                {errors.name && <p className="text-xs text-rose-400 mt-1">{errors.name}</p>}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">Kullanıcı Adı *</label>
                                    <input
                                        type="text"
                                        required
                                        value={data.username}
                                        onChange={(e) => setData('username', e.target.value)}
                                        className="w-full px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm font-mono focus:outline-none focus:border-site-accent"
                                    />
                                    {errors.username && <p className="text-xs text-rose-400 mt-1">{errors.username}</p>}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">Yetki Rolü *</label>
                                    <select
                                        value={data.role}
                                        onChange={(e) => setData('role', e.target.value)}
                                        className="w-full px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent"
                                    >
                                        <option value="editor">Editör</option>
                                        <option value="admin">Yönetici</option>
                                    </select>
                                    {errors.role && <p className="text-xs text-rose-400 mt-1">{errors.role}</p>}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">E-posta Adresi *</label>
                                <input
                                    type="email"
                                    required
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:outline-none focus:border-site-accent"
                                />
                                {errors.email && <p className="text-xs text-rose-400 mt-1">{errors.email}</p>}
                            </div>

                            <PasswordField
                                label={`Şifre ${editingUser ? '(Değiştirmek için doldurun)' : '*'}`}
                                value={data.password}
                                onChange={(val) => setData('password', val)}
                                onGenerate={(pwd) => setData((prev) => ({
                                    ...prev,
                                    password: pwd,
                                    password_confirmation: pwd,
                                }))}
                                error={errors.password}
                                required={!editingUser}
                                minLength={8}
                                showGenerator
                                showCopy
                            />

                            <PasswordField
                                label={`Şifre (Tekrar) ${editingUser ? '' : '*'}`}
                                value={data.password_confirmation}
                                onChange={(val) => setData('password_confirmation', val)}
                                required={!editingUser || Boolean(data.password)}
                                minLength={8}
                            />

                            <div className="flex justify-end gap-2 pt-3 border-t border-site-border">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="px-4 py-2 rounded-lg border border-site-border text-sm text-slate-300 hover:bg-site-bg transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-site-accent text-slate-950 font-bold text-sm hover:bg-site-accent-hover transition-colors disabled:opacity-50"
                                >
                                    {processing && <Loader2 className="w-4 h-4 animate-spin" />}
                                    <span>{editingUser ? 'Güncelle' : 'Kullanıcı Ekle'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleDelete}
                title="Kullanıcıyı Sil"
                message={`'${deleteTarget?.name}' kullanıcısını silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`}
                confirmText="Evet, Sil"
                variant="danger"
            />
        </AdminLayout>
    );
}
