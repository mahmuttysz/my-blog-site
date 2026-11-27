import React, { useState, useEffect } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import {
    Plus,
    Edit2,
    Trash2,
    ExternalLink,
    X,
    Save,
    Search,
    FolderGit2,
    RotateCcw,
    AlertTriangle,
    GripVertical,
    Check
} from 'lucide-react';
import { GithubIcon } from '../../../Components/Icons';

export default function ProjectsIndex({ projects, status = 'active', activeCount = 0, trashedCount = 0 }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingProject, setEditingProject] = useState(null);

    // Drag and Drop & Optimistic Sorting state
    const [projectList, setProjectList] = useState(projects || []);
    const [draggedIndex, setDraggedIndex] = useState(null);
    const [dragOverIndex, setDragOverIndex] = useState(null);
    const [isReordering, setIsReordering] = useState(false);
    const [reorderSuccess, setReorderSuccess] = useState(false);

    useEffect(() => {
        setProjectList(projects || []);
    }, [projects]);

    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    const { data, setData, post, put, processing, errors, reset } = useForm({
        title_tr: '',
        title_en: '',
        description_tr: '',
        description_en: '',
        github_url: '',
        live_url: '',
        category: 'laravel',
        tags: '',
        featured: true,
    });

    const openCreateModal = () => {
        setEditingProject(null);
        reset();
        setData({
            title_tr: '',
            title_en: '',
            description_tr: '',
            description_en: '',
            github_url: '',
            live_url: '',
            category: 'laravel',
            tags: '',
            featured: true,
        });
        setModalOpen(true);
    };

    const openEditModal = (project) => {
        setEditingProject(project);
        setData({
            title_tr: project.title_tr,
            title_en: project.title_en,
            description_tr: project.description_tr,
            description_en: project.description_en,
            github_url: project.github_url || '',
            live_url: project.live_url || '',
            category: project.category,
            tags: Array.isArray(project.tags) ? project.tags.join(', ') : '',
            featured: project.featured,
        });
        setModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const payload = {
            ...data,
            tags: data.tags ? data.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        };

        if (editingProject) {
            router.put(`/${adminPrefix}/projects/${editingProject.id}`, payload, {
                onSuccess: () => setModalOpen(false),
            });
        } else {
            router.post(`/${adminPrefix}/projects`, payload, {
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = (id, title) => {
        setConfirmState({
            isOpen: true,
            title: 'Projeyi Çöp Kutusuna Taşı',
            message: `"${title}" projesini çöp kutusuna taşımak istediğinize emin misiniz? (Daha sonra geri yüklenebilir)`,
            confirmText: 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/projects/${id}`, {
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleRestore = (id, title) => {
        setConfirmState({
            isOpen: true,
            title: 'Projeyi Geri Yükle',
            message: `"${title}" projesini yayına geri yüklemek istiyor musunuz?`,
            confirmText: 'Geri Yükle',
            type: 'info',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.post(`/${adminPrefix}/projects/${id}/restore`, {}, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleForceDelete = (id, title) => {
        setConfirmState({
            isOpen: true,
            title: 'Kalıcı Olarak Sil',
            message: `"${title}" projesini kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
            confirmText: 'Kalıcı Olarak Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/projects/${id}/force`, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const isTrashedView = status === 'trashed';

    const filtered = projectList.filter(p =>
        p.title_tr.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase())
    );

    const handleDragStart = (e, index) => {
        if (isTrashedView || search) return;
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', index);
    };

    const handleDragOver = (e, index) => {
        if (isTrashedView || search) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverIndex !== index) {
            setDragOverIndex(index);
        }
    };

    const handleDrop = (e, targetIndex) => {
        if (isTrashedView || search) return;
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === targetIndex) {
            setDraggedIndex(null);
            setDragOverIndex(null);
            return;
        }

        const updated = [...projectList];
        const [moved] = updated.splice(draggedIndex, 1);
        updated.splice(targetIndex, 0, moved);

        setProjectList(updated);
        setDraggedIndex(null);
        setDragOverIndex(null);

        setIsReordering(true);
        const ids = updated.map((p) => p.id);
        router.post(`/${adminPrefix}/projects/reorder`, { ids }, {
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
        <AdminLayout title="Proje Yönetimi">
            <Head title="Projeler | Yönetim Paneli" />

            {/* Header / Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Proje veya kategori ara..."
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-site-border bg-site-card text-slate-100 text-sm focus:outline-none focus:border-site-accent font-sans"
                    />
                </div>

                {!isTrashedView && (
                    <button
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm font-sans hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Yeni Proje Ekle</span>
                    </button>
                )}
            </div>

            {/* Status Tabs: Active vs Trashed & Drag-and-Drop Hint */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-site-border pb-3">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => router.get(`/${adminPrefix}/projects`, { status: 'active' }, { preserveState: true })}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all flex items-center gap-2 ${
                            !isTrashedView
                                ? 'bg-site-accent text-slate-950 font-bold'
                                : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        <span>Aktif Projeler</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${!isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                            {activeCount}
                        </span>
                    </button>
                    <button
                        onClick={() => router.get(`/${adminPrefix}/projects`, { status: 'trashed' }, { preserveState: true })}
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
                        <span className="font-semibold text-amber-300">Çöp Kutusundaki Projeler:</span> Bu projeler sitede yayından kaldırılmıştır. İstediğiniz zaman geri yükleyebilir veya kalıcı olarak silebilirsiniz.
                    </div>
                </div>
            )}

            {/* Mobile & Tablet Card List */}
            <div className="lg:hidden space-y-3 font-sans">
                {filtered.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm border border-site-border rounded-xl bg-site-card">
                        {isTrashedView ? 'Çöp kutusunda silinmiş proje bulunmuyor.' : 'Eşleşen proje bulunamadı.'}
                    </div>
                ) : (
                    filtered.map((proj, idx) => (
                        <div key={proj.id} className="p-4 rounded-xl border border-site-border bg-site-card space-y-3">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="font-mono text-xs text-slate-400">
                                            {isTrashedView ? 'Silindi' : `#${idx + 1}`}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-site-border text-site-accent text-xs font-medium">
                                            {proj.category}
                                        </span>
                                    </div>
                                    <h3 className="font-semibold text-white text-base leading-snug">
                                        {proj.title_tr}
                                    </h3>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {proj.github_url && (
                                        <a href={proj.github_url} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors" title="GitHub Deposu">
                                            <GithubIcon className="w-4 h-4" />
                                        </a>
                                    )}
                                    {proj.live_url && (
                                        <a href={proj.live_url} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors" title="Canlı Link">
                                            <ExternalLink className="w-4 h-4" />
                                        </a>
                                    )}
                                </div>
                            </div>

                            {proj.description_tr && (
                                <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                                    {proj.description_tr}
                                </p>
                            )}

                            {proj.tags && proj.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {proj.tags.map((t, tagIdx) => (
                                        <span key={tagIdx} className="px-2 py-0.5 rounded-md bg-site-accent/10 text-site-accent text-xs font-medium">
                                            {t}
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-site-border/60">
                                {isTrashedView ? (
                                    <>
                                        <button
                                            onClick={() => handleRestore(proj.id, proj.title_tr)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                            title="Geri Yükle"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Geri Yükle</span>
                                        </button>
                                        <button
                                            onClick={() => handleForceDelete(proj.id, proj.title_tr)}
                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                            title="Kalıcı Olarak Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            onClick={() => openEditModal(proj)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                            title="Düzenle"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(proj.id, proj.title_tr)}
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

            {/* Projects Table (Desktop) */}
            <div className="hidden lg:block border border-site-border rounded-xl bg-site-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm font-sans">
                        <thead className="bg-slate-900/80 border-b border-site-border text-xs font-semibold text-slate-400 tracking-wider">
                            <tr>
                                <th className="py-3.5 px-4">{isTrashedView ? 'Silinme' : 'Sıra'}</th>
                                <th className="py-3.5 px-4">Proje Başlığı</th>
                                <th className="py-3.5 px-4">Kategori</th>
                                <th className="py-3.5 px-4">Teknolojiler</th>
                                <th className="py-3.5 px-4">Bağlantılar</th>
                                <th className="py-3.5 px-4 text-right">İşlemler</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-site-border/60">
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="p-8 text-center text-slate-400 text-sm">
                                        {isTrashedView ? 'Çöp kutusunda silinmiş proje bulunmuyor.' : 'Eşleşen proje bulunamadı.'}
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((proj, idx) => (
                                    <tr
                                        key={proj.id}
                                        draggable={!isTrashedView && !search}
                                        onDragStart={(e) => handleDragStart(e, idx)}
                                        onDragOver={(e) => handleDragOver(e, idx)}
                                        onDrop={(e) => handleDrop(e, idx)}
                                        onDragEnd={handleDragEnd}
                                        className={`transition-all select-none ${
                                            draggedIndex === idx ? 'opacity-30 bg-site-accent/10 border-2 border-dashed border-site-accent' : ''
                                        } ${
                                            dragOverIndex === idx && draggedIndex !== idx ? 'bg-site-accent/20 border-t-2 border-t-site-accent' : ''
                                        } hover:bg-slate-900/40`}
                                    >
                                        <td className="py-4 px-4 text-slate-400 font-mono text-xs">
                                            <div className="flex items-center gap-2">
                                                {!isTrashedView && !search && (
                                                    <span
                                                        className="cursor-grab active:cursor-grabbing p-1 rounded text-slate-500 hover:text-site-accent hover:bg-slate-800 transition-colors"
                                                        title="Sıralamak için sürükleyip bırakın"
                                                    >
                                                        <GripVertical className="w-4 h-4" />
                                                    </span>
                                                )}
                                                <span>{isTrashedView ? 'Silindi' : `#${idx + 1}`}</span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-4">
                                            <div className="font-semibold text-white text-base leading-snug">
                                                {proj.title_tr}
                                            </div>
                                            <div className="text-xs text-slate-300 truncate max-w-sm mt-1">
                                                {proj.description_tr}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 whitespace-nowrap">
                                            <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-site-border text-site-accent text-xs font-medium">
                                                {proj.category}
                                            </span>
                                        </td>
                                        <td className="py-4 px-4">
                                            <div className="flex flex-wrap gap-1.5 max-w-xs">
                                                {proj.tags && proj.tags.map((t, idx) => (
                                                    <span key={idx} className="px-2 py-0.5 rounded-md bg-site-accent/10 text-site-accent text-xs font-medium">
                                                        {t}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                {proj.github_url && (
                                                    <a href={proj.github_url} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors" title="GitHub Deposu">
                                                        <GithubIcon className="w-4 h-4" />
                                                    </a>
                                                )}
                                                {proj.live_url && (
                                                    <a href={proj.live_url} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors" title="Canlı Link">
                                                        <ExternalLink className="w-4 h-4" />
                                                    </a>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 text-right whitespace-nowrap">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {isTrashedView ? (
                                                    <>
                                                        <button
                                                            onClick={() => handleRestore(proj.id, proj.title_tr)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                                            title="Geri Yükle"
                                                        >
                                                            <RotateCcw className="w-3.5 h-3.5" />
                                                            <span>Geri Yükle</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleForceDelete(proj.id, proj.title_tr)}
                                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                                            title="Kalıcı Olarak Sil"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            onClick={() => openEditModal(proj)}
                                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                            title="Düzenle"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(proj.id, proj.title_tr)}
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

            {/* Modal for Create / Edit */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
                    <div className="bg-site-card border border-site-border w-full max-w-2xl rounded-2xl shadow-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
                        <div className="flex items-center justify-between pb-4 mb-4 border-b border-site-border">
                            <h3 className="font-sans font-bold text-white text-lg">
                                {editingProject ? 'Projeyi Düzenle' : 'Yeni Proje Ekle'}
                            </h3>
                            <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4 font-sans text-sm">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Başlık (TR) *</label>
                                    <input
                                        type="text"
                                        required
                                        value={data.title_tr}
                                        onChange={(e) => setData('title_tr', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Başlık (EN) *</label>
                                    <input
                                        type="text"
                                        required
                                        value={data.title_en}
                                        onChange={(e) => setData('title_en', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Kategori *</label>
                                <select
                                    value={data.category}
                                    onChange={(e) => setData('category', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                >
                                    <option value="laravel">Laravel & PHP</option>
                                    <option value="dotnet">C# / .NET</option>
                                    <option value="nodejs">Node.js</option>
                                    <option value="tools">Araçlar & Modüller</option>
                                    <option value="enterprise">Kurumsal Sistemler</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Açıklama (TR) *</label>
                                <textarea
                                    required
                                    rows={2}
                                    value={data.description_tr}
                                    onChange={(e) => setData('description_tr', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Açıklama (EN) *</label>
                                <textarea
                                    required
                                    rows={2}
                                    value={data.description_en}
                                    onChange={(e) => setData('description_en', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">GitHub Depo URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://github.com/..."
                                        value={data.github_url}
                                        onChange={(e) => setData('github_url', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Canlı Link / Demo URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://..."
                                        value={data.live_url}
                                        onChange={(e) => setData('live_url', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Etiketler / Teknolojiler (Virgülle ayırın)</label>
                                <input
                                    type="text"
                                    placeholder="PHP, Laravel, React, MariaDB"
                                    value={data.tags}
                                    onChange={(e) => setData('tags', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-site-border">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors text-sm"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{editingProject ? 'Güncelle' : 'Kaydet'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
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
