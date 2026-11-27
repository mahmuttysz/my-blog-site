import React, { useState, useEffect } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import ImageInput from '../../../Components/ImageInput';
import SocialIcon, { PRESET_PLATFORMS } from '../../../Components/SocialIcon';
import {
    Plus,
    Edit2,
    Trash2,
    X,
    Save,
    ExternalLink,
    RotateCcw,
    AlertTriangle,
    Share2,
    CheckCircle,
    Power,
    Code,
    Sparkles,
    Image as ImageIcon,
    GripVertical,
    Check
} from 'lucide-react';

export default function SocialsIndex({ socials = [], status = 'active', activeCount = 0, trashedCount = 0 }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [modalOpen, setModalOpen] = useState(false);
    const [editingSocial, setEditingSocial] = useState(null);

    // Drag and Drop & Optimistic Sorting state
    const [socialList, setSocialList] = useState(socials || []);
    const [draggedIndex, setDraggedIndex] = useState(null);
    const [dragOverIndex, setDragOverIndex] = useState(null);
    const [isReordering, setIsReordering] = useState(false);
    const [reorderSuccess, setReorderSuccess] = useState(false);

    useEffect(() => {
        setSocialList(socials || []);
    }, [socials]);

    // Confirm Modal State
    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    const { data, setData, reset, processing } = useForm({
        name: '',
        url: '',
        icon_type: 'preset', // 'preset' | 'svg' | 'image'
        icon_value: 'github',
        icon_file: null,
        is_active: true,
    });

    const openCreateModal = () => {
        setEditingSocial(null);
        reset();
        setData({
            name: '',
            url: '',
            icon_type: 'preset',
            icon_value: 'github',
            icon_file: null,
            is_active: true,
        });
        setModalOpen(true);
    };

    const openEditModal = (social) => {
        setEditingSocial(social);
        setData({
            name: social.name,
            url: social.url,
            icon_type: social.icon_type || 'preset',
            icon_value: social.icon_value || '',
            icon_file: null,
            is_active: social.is_active ?? true,
        });
        setModalOpen(true);
    };

    const handleQuickSelectPreset = (platform) => {
        setData((prev) => ({
            ...prev,
            name: platform.name,
            icon_type: 'preset',
            icon_value: platform.id,
            url: prev.url ? prev.url : platform.defaultUrl,
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const payload = { ...data };

        if (editingSocial) {
            router.post(`/${adminPrefix}/socials/${editingSocial.id}`, {
                ...payload,
                _method: 'PUT',
            }, {
                forceFormData: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            router.post(`/${adminPrefix}/socials`, payload, {
                forceFormData: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleToggleStatus = (id) => {
        router.patch(`/${adminPrefix}/socials/${id}/toggle`, {}, {
            preserveScroll: true,
        });
    };

    const handleDelete = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Hesabı Çöp Kutusuna Taşı',
            message: `"${name}" sosyal medya hesabını çöp kutusuna taşımak istediğinize emin misiniz? Sitedeki ikon gizlenecektir.`,
            confirmText: 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/socials/${id}`, {
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleRestore = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Hesabı Geri Yükle',
            message: `"${name}" sosyal medya hesabını geri yüklemek istiyor musunuz?`,
            confirmText: 'Geri Yükle',
            type: 'info',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.post(`/${adminPrefix}/socials/${id}/restore`, {}, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleForceDelete = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Kalıcı Olarak Sil',
            message: `"${name}" sosyal medya bağlantısını kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
            confirmText: 'Kalıcı Olarak Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/socials/${id}/force`, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const isTrashedView = status === 'trashed';

    const handleDragStart = (e, index) => {
        if (isTrashedView) return;
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', index);
    };

    const handleDragOver = (e, index) => {
        if (isTrashedView) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverIndex !== index) {
            setDragOverIndex(index);
        }
    };

    const handleDrop = (e, targetIndex) => {
        if (isTrashedView) return;
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === targetIndex) {
            setDraggedIndex(null);
            setDragOverIndex(null);
            return;
        }

        const updated = [...socialList];
        const [moved] = updated.splice(draggedIndex, 1);
        updated.splice(targetIndex, 0, moved);

        setSocialList(updated);
        setDraggedIndex(null);
        setDragOverIndex(null);

        setIsReordering(true);
        const ids = updated.map((s) => s.id);
        router.post(`/${adminPrefix}/socials/reorder`, { ids }, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                setIsReordering(false);
                setReorderSuccess(true);
                setTimeout(() => setReorderSuccess(false), 2000);
            },
            onError: () => {
                setIsReordering(false);
            },
        });
    };

    const handleDragEnd = () => {
        setDraggedIndex(null);
        setDragOverIndex(null);
    };

    return (
        <AdminLayout title="Sosyal Medya Yönetimi">
            <Head title="Sosyal Medya Bağlantıları | Yönetim Paneli" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <p className="text-sm font-sans text-slate-300">
                        Sitede (Hero, İletişim bölümü ve Footer alanında) ziyaretçilere sunulan dinamik sosyal medya ve profil bağlantıları.
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                        Popüler hazır ikonlar (GitHub, LinkedIn, X, WhatsApp vb.), özel SVG kodları ve resim/dosya yükleme desteklenir.
                    </p>
                </div>
                {!isTrashedView && (
                    <button
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm font-sans hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15 self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Yeni Hesap Ekle</span>
                    </button>
                )}
            </div>

            {/* Status Tabs: Active vs Trashed & Drag-and-Drop Hint */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-site-border pb-3">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => router.get(`/${adminPrefix}/socials`, { status: 'active' }, { preserveState: true })}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all flex items-center gap-2 ${
                            !isTrashedView
                                ? 'bg-site-accent text-slate-950 font-bold'
                                : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        <span>Yayında Olanlar</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${!isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                            {activeCount}
                        </span>
                    </button>
                    <button
                        onClick={() => router.get(`/${adminPrefix}/socials`, { status: 'trashed' }, { preserveState: true })}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all flex items-center gap-2 ${
                            isTrashedView
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        <span>Çöp Kutusu (Silinenler)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                            {trashedCount}
                        </span>
                    </button>
                </div>

                {!isTrashedView && (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                        <GripVertical className="w-4 h-4 text-site-accent shrink-0" />
                        <span>Sıralamayı değiştirmek için satırları sürükleyip bırakabilirsiniz.</span>
                        {isReordering && (
                            <span className="text-site-accent font-semibold animate-pulse ml-2">Kaydediliyor...</span>
                        )}
                        {reorderSuccess && (
                            <span className="text-emerald-400 font-semibold flex items-center gap-1 ml-2">
                                <Check className="w-3.5 h-3.5" /> Kaydedildi
                            </span>
                        )}
                    </div>
                )}
            </div>

            {isTrashedView && (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-semibold text-amber-300">Çöp Kutusundaki Sosyal Hesaplar:</span> Bu bağlantılar sitede gizlenmiştir. İstediğiniz zaman geri yükleyebilir veya kalıcı olarak silebilirsiniz.
                    </div>
                </div>
            )}

            {/* Mobile & Tablet Card List */}
            <div className="lg:hidden space-y-3 font-sans">
                {socialList.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm border border-site-border rounded-xl bg-site-card">
                        {isTrashedView ? 'Çöp kutusunda silinmiş sosyal medya hesabı bulunmuyor.' : 'Henüz sosyal medya hesabı eklenmemiş.'}
                    </div>
                ) : (
                    socialList.map((social, idx) => (
                        <div key={social.id} className="p-4 rounded-xl border border-site-border bg-site-card space-y-3">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-lg bg-site-bg border border-site-border flex items-center justify-center text-site-accent p-2 shrink-0">
                                        <SocialIcon
                                            name={social.name}
                                            iconType={social.icon_type}
                                            iconValue={social.icon_value}
                                            className="w-5 h-5"
                                        />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs text-slate-400">#{idx + 1}</span>
                                            <span className="font-semibold text-white truncate">{social.name}</span>
                                        </div>
                                        <span className="text-xs text-slate-400 block">
                                            {social.icon_type === 'preset' ? `Hazır: ${social.icon_value}` : (social.icon_type === 'svg' ? 'Özel SVG Kodu' : 'Görsel Dosyası')}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => !isTrashedView && handleToggleStatus(social.id)}
                                    disabled={isTrashedView}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all shrink-0 ${
                                        social.is_active
                                            ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25'
                                            : 'bg-slate-800 border border-slate-700 text-slate-400 hover:bg-slate-700/50'
                                    }`}
                                >
                                    <span className={`w-1.5 h-1.5 rounded-full ${social.is_active ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                                    <span>{social.is_active ? 'Aktif' : 'Pasif'}</span>
                                </button>
                            </div>

                            <a
                                href={social.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-site-accent transition-colors break-all"
                            >
                                <span className="truncate">{social.url}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-site-border/60">
                                {isTrashedView ? (
                                    <>
                                        <button
                                            onClick={() => handleRestore(social.id, social.name)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                            title="Geri Yükle"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Geri Yükle</span>
                                        </button>
                                        <button
                                            onClick={() => handleForceDelete(social.id, social.name)}
                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                            title="Kalıcı Olarak Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            onClick={() => openEditModal(social)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                            title="Düzenle"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(social.id, social.name)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-rose-400 hover:bg-rose-500/10 transition-colors"
                                            title="Çöp Kutusuna Taşı"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Socials Table (Desktop) */}
            <div className="hidden lg:block border border-site-border rounded-xl bg-site-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm font-sans">
                        <thead className="bg-slate-900/80 border-b border-site-border text-xs font-semibold text-slate-400 tracking-wider">
                            <tr>
                                <th className="py-3.5 px-4 w-14">Sıra</th>
                                <th className="py-3.5 px-4">Platform & İkon</th>
                                <th className="py-3.5 px-4">Hedef URL</th>
                                <th className="py-3.5 px-4">İkon Tipi</th>
                                <th className="py-3.5 px-4">Durum</th>
                                <th className="py-3.5 px-4 text-right">İşlemler</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-site-border/60">
                            {socialList.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="p-8 text-center text-slate-400 text-sm">
                                        {isTrashedView ? 'Çöp kutusunda silinmiş sosyal medya hesabı bulunmuyor.' : 'Henüz sosyal medya hesabı eklenmemiş.'}
                                    </td>
                                </tr>
                            ) : (
                                socialList.map((social, idx) => (
                                    <tr
                                        key={social.id}
                                        draggable={!isTrashedView}
                                        onDragStart={(e) => handleDragStart(e, idx)}
                                        onDragOver={(e) => handleDragOver(e, idx)}
                                        onDrop={(e) => handleDrop(e, idx)}
                                        onDragEnd={handleDragEnd}
                                        className={`transition-all select-none ${
                                            draggedIndex === idx ? 'opacity-30 bg-site-accent/10 border-2 border-dashed border-site-accent' : ''
                                        } ${
                                            dragOverIndex === idx && draggedIndex !== idx ? 'bg-site-accent/20 border-t-2 border-t-site-accent' : ''
                                        } hover:bg-slate-800/40`}
                                    >
                                        <td className="py-3 px-4 font-mono text-xs text-slate-400">
                                            <div className="flex items-center gap-1.5">
                                                {!isTrashedView && (
                                                    <span
                                                        className="cursor-grab active:cursor-grabbing p-1 rounded text-slate-500 hover:text-site-accent hover:bg-slate-800 transition-colors"
                                                        title="Sıralamak için sürükleyip bırakın"
                                                    >
                                                        <GripVertical className="w-4 h-4" />
                                                    </span>
                                                )}
                                                <span>#{idx + 1}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-site-bg border border-site-border flex items-center justify-center text-site-accent p-2 shrink-0">
                                                    <SocialIcon
                                                        name={social.name}
                                                        iconType={social.icon_type}
                                                        iconValue={social.icon_value}
                                                        className="w-5 h-5"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="font-semibold text-white block">
                                                        {social.name}
                                                    </span>
                                                    <span className="text-xs text-slate-400">
                                                        {social.icon_type === 'preset' ? `Hazır: ${social.icon_value}` : (social.icon_type === 'svg' ? 'Özel SVG Kodu' : 'Görsel Dosyası')}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <a
                                                href={social.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-site-accent transition-colors max-w-xs truncate"
                                            >
                                                <span className="truncate">{social.url}</span>
                                                <ExternalLink className="w-3 h-3 shrink-0" />
                                            </a>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="px-2.5 py-1 rounded-md text-xs font-medium border border-site-border bg-slate-900 text-slate-300 capitalize">
                                                {social.icon_type === 'preset' ? 'Hazır İkon' : (social.icon_type === 'svg' ? 'Özel SVG' : 'Görsel')}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            <button
                                                type="button"
                                                onClick={() => !isTrashedView && handleToggleStatus(social.id)}
                                                disabled={isTrashedView}
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
                                                    social.is_active
                                                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25'
                                                        : 'bg-slate-800 border border-slate-700 text-slate-400 hover:bg-slate-700/50'
                                                }`}
                                            >
                                                <span className={`w-1.5 h-1.5 rounded-full ${social.is_active ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                                                <span>{social.is_active ? 'Aktif' : 'Pasif'}</span>
                                            </button>
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {isTrashedView ? (
                                                    <>
                                                        <button
                                                            onClick={() => handleRestore(social.id, social.name)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                                            title="Geri Yükle"
                                                        >
                                                            <RotateCcw className="w-3.5 h-3.5" />
                                                            <span>Geri Yükle</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleForceDelete(social.id, social.name)}
                                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                                            title="Kalıcı Olarak Sil"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            onClick={() => openEditModal(social)}
                                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                            title="Düzenle"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(social.id, social.name)}
                                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-rose-400 hover:bg-rose-500/10 transition-colors"
                                                            title="Çöp Kutusuna Taşı"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
                    <div className="bg-site-card border border-site-border w-full max-w-2xl rounded-2xl shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
                        <div className="flex items-center justify-between pb-4 mb-4 border-b border-site-border">
                            <h3 className="font-sans font-bold text-white text-lg flex items-center gap-2">
                                <Share2 className="w-5 h-5 text-site-accent" />
                                <span>{editingSocial ? 'Sosyal Medya Hesabını Düzenle' : 'Yeni Sosyal Medya Hesabı Ekle'}</span>
                            </h3>
                            <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4 font-sans text-sm">
                            {/* Quick Select Preset Pills */}
                            <div>
                                <label className="block text-xs font-medium text-slate-300 mb-2 flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5 text-site-accent" />
                                    <span>Hızlı Seçim (Popüler Platformlar):</span>
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {PRESET_PLATFORMS.map((platform) => (
                                        <button
                                            key={platform.id}
                                            type="button"
                                            onClick={() => handleQuickSelectPreset(platform)}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-all ${
                                                data.icon_type === 'preset' && data.icon_value === platform.id
                                                    ? 'bg-site-accent/15 border-site-accent text-site-accent font-semibold'
                                                    : 'border-site-border bg-slate-900/60 text-slate-300 hover:text-white hover:border-slate-600'
                                            }`}
                                        >
                                            <SocialIcon name={platform.name} iconType="preset" iconValue={platform.id} className="w-3.5 h-3.5" />
                                            <span>{platform.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Name & URL */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Platform Adı *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Örn. GitHub, LinkedIn, X, Telegram..."
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Profil / Hesap URL'si *</label>
                                    <input
                                        type="url"
                                        required
                                        placeholder="https://github.com/kullaniciadi"
                                        value={data.url}
                                        onChange={(e) => setData('url', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                    />
                                </div>
                            </div>

                            {/* Icon Type Tabs */}
                            <div className="space-y-3 pt-2">
                                <label className="block text-sm font-medium text-slate-300">
                                    İkon Formatı & Görünümü *
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setData('icon_type', 'preset')}
                                        className={`p-3 rounded-xl border text-center transition-all ${
                                            data.icon_type === 'preset'
                                                ? 'bg-site-accent/10 border-site-accent text-site-accent font-bold'
                                                : 'bg-site-bg border-site-border text-slate-300 hover:text-white'
                                        }`}
                                    >
                                        <Sparkles className="w-4 h-4 mx-auto mb-1" />
                                        <span className="text-xs">Hazır İkon (Preset)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setData('icon_type', 'svg')}
                                        className={`p-3 rounded-xl border text-center transition-all ${
                                            data.icon_type === 'svg'
                                                ? 'bg-site-accent/10 border-site-accent text-site-accent font-bold'
                                                : 'bg-site-bg border-site-border text-slate-300 hover:text-white'
                                        }`}
                                    >
                                        <Code className="w-4 h-4 mx-auto mb-1" />
                                        <span className="text-xs">Özel SVG Kodu</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setData('icon_type', 'image')}
                                        className={`p-3 rounded-xl border text-center transition-all ${
                                            data.icon_type === 'image'
                                                ? 'bg-site-accent/10 border-site-accent text-site-accent font-bold'
                                                : 'bg-site-bg border-site-border text-slate-300 hover:text-white'
                                        }`}
                                    >
                                        <ImageIcon className="w-4 h-4 mx-auto mb-1" />
                                        <span className="text-xs">Resim / Dosya</span>
                                    </button>
                                </div>

                                {/* Dynamic Sub-form based on icon_type */}
                                {data.icon_type === 'preset' && (
                                    <div className="p-4 rounded-xl border border-site-border bg-slate-900/60 space-y-3">
                                        <label className="block text-xs font-semibold text-slate-300">
                                            Hazır İkon Listesinden Seçin:
                                        </label>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            {PRESET_PLATFORMS.map((platform) => (
                                                <button
                                                    key={platform.id}
                                                    type="button"
                                                    onClick={() => setData('icon_value', platform.id)}
                                                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs transition-all text-left ${
                                                        data.icon_value === platform.id
                                                            ? 'border-site-accent bg-site-accent/15 text-white font-semibold'
                                                            : 'border-site-border bg-site-card hover:border-slate-600 text-slate-300'
                                                    }`}
                                                >
                                                    <SocialIcon name={platform.name} iconType="preset" iconValue={platform.id} className="w-4 h-4 shrink-0 text-site-accent" />
                                                    <span className="truncate">{platform.name}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {data.icon_type === 'svg' && (
                                    <div className="p-4 rounded-xl border border-site-border bg-slate-900/60 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="block text-xs font-semibold text-slate-300">
                                                Özel SVG XML Markup Kodu:
                                            </label>
                                            {data.icon_value && (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs text-slate-400">Canlı Önizleme:</span>
                                                    <div className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center p-1 text-site-accent">
                                                        <SocialIcon iconType="svg" iconValue={data.icon_value} className="w-5 h-5" />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                        <textarea
                                            rows={4}
                                            value={data.icon_value}
                                            onChange={(e) => setData('icon_value', e.target.value)}
                                            placeholder='<svg viewBox="0 0 24 24" fill="currentColor">...</svg>'
                                            className="w-full px-3 py-2 rounded-lg border border-site-border bg-site-bg text-slate-100 text-xs font-mono focus:border-site-accent outline-none"
                                        />
                                        <p className="text-[11px] text-slate-400">
                                            İpucu: SVG kodunun <code>viewBox="0 0 24 24"</code> ve <code>fill="currentColor"</code> içermesi temanın rengiyle otomatik uyum sağlamasını garantiler.
                                        </p>
                                    </div>
                                )}

                                {data.icon_type === 'image' && (
                                    <div className="p-4 rounded-xl border border-site-border bg-slate-900/60">
                                        <ImageInput
                                            label="Sosyal Medya İkonu (Resim veya Dosya)"
                                            urlValue={data.icon_value}
                                            fileValue={data.icon_file}
                                            onUrlChange={(url) => setData('icon_value', url)}
                                            onFileChange={(file) => setData('icon_file', file)}
                                            accept="image/*"
                                            helperText="PNG, SVG, JPG, WEBP veya ICO dosyası yükleyebilir ya da harici resim URL'si girebilirsiniz."
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Active Status */}
                            <div className="pt-2">
                                <div className="p-3 rounded-xl border border-site-border bg-slate-900/60 flex items-center justify-between">
                                    <div>
                                        <span className="block text-xs font-semibold text-white">Yayın Durumu</span>
                                        <span className="text-[11px] text-slate-400">
                                            {data.is_active ? 'Sitede (Hero, İletişim, Footer) ziyaretçilere gösterilir.' : 'Pasif olarak gizlenir.'}
                                        </span>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                        <input
                                            type="checkbox"
                                            checked={data.is_active}
                                            onChange={(e) => setData('is_active', e.target.checked)}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                                    </label>
                                </div>
                            </div>

                            {/* Submit & Cancel */}
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-site-border">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white hover:bg-slate-800 text-sm font-medium transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover text-sm transition-colors shadow-lg shadow-site-accent/15"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{editingSocial ? 'Güncelle' : 'Kaydet'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirm Modal */}
            <ConfirmModal
                isOpen={confirmState.isOpen}
                onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
                onConfirm={confirmState.onConfirm}
                title={confirmState.title}
                message={confirmState.message}
                confirmText={confirmState.confirmText}
                type={confirmState.type}
                loading={confirmState.loading}
            />
        </AdminLayout>
    );
}
