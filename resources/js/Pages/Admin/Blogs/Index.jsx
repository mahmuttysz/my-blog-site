import React, { useState } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { formatSiteDate } from '../../../utils/date';
import DatePicker from '../../../Components/DatePicker';
import ConfirmModal from '../../../Components/ConfirmModal';
import ImageInput from '../../../Components/ImageInput';
import CoverProviderField, { defaultModelIdentifier } from './CoverProviderField';
import GenerateWizard from './GenerateWizard';
import {
    Plus,
    Edit2,
    Trash2,
    X,
    Save,
    Calendar,
    ExternalLink,
    RotateCcw,
    AlertTriangle,
    Image,
    CheckCircle,
    Clock,
    FileText,
    Sparkles
} from 'lucide-react';

const calculateEstimatedReadTime = (content, summary) => {
    const text = `${content || ''} ${summary || ''}`.trim();
    if (!text) return 1;
    const words = text.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
};

export default function BlogsIndex({ blogs, status = 'active', activeCount = 0, trashedCount = 0, ai = { text: null, images: [] } }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const imageProviders = ai.images || [];
    const [modalOpen, setModalOpen] = useState(false);
    const [wizardOpen, setWizardOpen] = useState(false);
    const [wizardSaving, setWizardSaving] = useState(false);
    const [wizardError, setWizardError] = useState('');
    const [coverBusy, setCoverBusy] = useState(false);
    const [coverError, setCoverError] = useState('');
    const [coverModel, setCoverModel] = useState('');
    const [coverProvider, setCoverProvider] = useState(imageProviders[0]?.slug || '');
    const [coverModelChoice, setCoverModelChoice] = useState(defaultModelIdentifier(imageProviders[0]?.models));
    const [coverInputKey, setCoverInputKey] = useState(0);
    const [editingBlog, setEditingBlog] = useState(null);

    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    const { data, setData, post, put, processing, reset } = useForm({
        title_tr: '',
        title_en: '',
        slug: '',
        summary_tr: '',
        summary_en: '',
        content_tr: '',
        content_en: '',
        published_date: new Date().toISOString().split('T')[0],
        cover_image: '',
        cover_image_file: null,
        is_published: true,
        tags: '',
    });

    const draftForm = (draft) => ({
        title_tr: draft.title_tr || '',
        title_en: draft.title_en || '',
        slug: '',
        slug_en: '',
        summary_tr: draft.summary_tr || '',
        summary_en: draft.summary_en || '',
        content_tr: draft.content_tr || '',
        content_en: draft.content_en || '',
        published_date: new Date().toISOString().split('T')[0],
        cover_image: draft.cover_image || '',
        cover_image_file: null,
        is_published: false,
        tags: Array.isArray(draft.tags) ? draft.tags.join(', ') : '',
    });

    const resetCoverStatus = () => {
        setCoverBusy(false);
        setCoverError('');
        setCoverModel('');
    };

    const generateCover = async () => {
        const title = (data.title_tr || data.title_en || '').trim();

        if (title === '') {
            setCoverError('Görsel için önce bir başlık yazın.');
            return;
        }

        if (coverProvider === '' || coverModelChoice === '') {
            setCoverError('Görsel servisi kapalı. AI Ayarları sayfasından bir servis açın.');
            return;
        }

        setCoverBusy(true);
        setCoverError('');

        try {
            const response = await window.axios.post(`/${adminPrefix}/blogs/generate/cover`, {
                title,
                summary: data.summary_tr || data.summary_en || '',
                content: data.content_tr || data.content_en || '',
                provider: coverProvider,
                model: coverModelChoice,
            });
            setData('cover_image', response.data.cover_image || '');
            setData('cover_image_file', null);
            setCoverModel(response.data.model || '');
            setCoverInputKey((key) => key + 1);
        } catch (error) {
            const status = error?.response?.status;
            const payload = error?.response?.data;
            if (status === 419) {
                setCoverError('Oturum süresi doldu. Sayfayı yenileyip tekrar deneyin.');
            } else if (typeof payload?.message === 'string' && payload.message !== '' && !payload?.errors) {
                setCoverError(payload.message);
            } else {
                const first = payload?.errors ? Object.values(payload.errors)[0] : null;
                setCoverError(Array.isArray(first) && first[0] ? first[0] : 'Görsel üretilemedi. Tekrar deneyin.');
            }
        } finally {
            setCoverBusy(false);
        }
    };

    const useGeneratedDraft = (draft) => {
        setEditingBlog(null);
        resetCoverStatus();
        setData(draftForm(draft));
        setWizardOpen(false);
        setModalOpen(true);
    };

    const saveGeneratedDraft = (draft) => {
        const form = draftForm(draft);
        setWizardSaving(true);
        setWizardError('');
        router.post(`/${adminPrefix}/blogs`, {
            ...form,
            tags: form.tags ? form.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
        }, {
            forceFormData: true,
            onSuccess: () => {
                setWizardOpen(false);
                setWizardSaving(false);
            },
            onError: (errors) => {
                const first = Object.values(errors)[0];
                const message = Array.isArray(first) ? first[0] : first;
                setWizardError(typeof message === 'string' && message !== '' ? message : 'Taslak kaydedilemedi.');
                setWizardSaving(false);
            },
        });
    };

    const openCreateModal = () => {
        setEditingBlog(null);
        resetCoverStatus();
        reset();
        setData({
            title_tr: '',
            title_en: '',
            slug: '',
            slug_en: '',
            summary_tr: '',
            summary_en: '',
            content_tr: '',
            content_en: '',
            published_date: new Date().toISOString().split('T')[0],
            cover_image: '',
            cover_image_file: null,
            is_published: true,
            tags: '',
        });
        setModalOpen(true);
    };

    const openEditModal = (blog) => {
        setEditingBlog(blog);
        resetCoverStatus();
        setData({
            title_tr: blog.title_tr,
            title_en: blog.title_en,
            slug: blog.slug,
            slug_en: blog.slug_en || '',
            summary_tr: blog.summary_tr,
            summary_en: blog.summary_en,
            content_tr: blog.content_tr || '',
            content_en: blog.content_en || '',
            published_date: blog.published_date,
            cover_image: blog.cover_image || '',
            cover_image_file: null,
            is_published: blog.is_published ?? true,
            tags: Array.isArray(blog.tags) ? blog.tags.join(', ') : '',
        });
        setModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const payload = {
            ...data,
            read_time: calculateEstimatedReadTime(data.content_tr, data.summary_tr),
            tags: data.tags ? data.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
        };

        if (editingBlog) {
            router.post(`/${adminPrefix}/blogs/${editingBlog.id}`, {
                ...payload,
                _method: 'PUT',
            }, {
                forceFormData: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            router.post(`/${adminPrefix}/blogs`, payload, {
                forceFormData: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = (id, title) => {
        setConfirmState({
            isOpen: true,
            title: 'Yazıyı Çöp Kutusuna Taşı',
            message: `"${title}" yazısını çöp kutusuna taşımak istediğinize emin misiniz? Siteden gizlenecek fakat ilişkili yorum ve beğeniler korunacaktır.`,
            confirmText: 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/blogs/${id}`, {
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleRestore = (id, title) => {
        setConfirmState({
            isOpen: true,
            title: 'Yazıyı Yayına Geri Yükle',
            message: `"${title}" yazısını yayına geri yüklemek istiyor musunuz?`,
            confirmText: 'Geri Yükle',
            type: 'info',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.post(`/${adminPrefix}/blogs/${id}/restore`, {}, {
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
            message: `"${title}" yazısını ve ilişkili tüm veri kayıtlarını kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
            confirmText: 'Kalıcı Olarak Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/blogs/${id}/force`, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const isTrashedView = status === 'trashed';

    return (
        <AdminLayout title="Blog & Makale Yönetimi">
            <Head title="Blog Yazıları | Yönetim Paneli" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <p className="text-sm font-sans text-slate-300">
                        Sitede yayınlanan teknik makaleler, rehberler ve mimari notlar.
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                        Kapak fotoğrafları, SEO uyumluluğu, taslak/yayın yönetimi ve güvenli çöp kutusu desteklenir.
                    </p>
                </div>
                {!isTrashedView && (
                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={() => {
                                setWizardError('');
                                setWizardOpen(true);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-site-border bg-site-card text-slate-100 font-semibold text-sm font-sans hover:text-white hover:border-site-accent transition-colors"
                        >
                            <Sparkles className="w-4 h-4 text-site-accent" />
                            <span>Otomatik Yazı</span>
                        </button>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm font-sans hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Yeni Yazı Ekle</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Status Tabs: Active vs Trashed */}
            <div className="flex flex-wrap items-center gap-2 border-b border-site-border pb-3">
                <button
                    onClick={() => router.get(`/${adminPrefix}/blogs`, { status: 'active' }, { preserveState: true })}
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
                    onClick={() => router.get(`/${adminPrefix}/blogs`, { status: 'trashed' }, { preserveState: true })}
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

            {isTrashedView && (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-semibold text-amber-300">Çöp Kutusundaki Yazılar:</span> Bu yazılar sitede ve arama motorlarında yayından kaldırılmıştır. Yorumları ve beğenileri veritabanında eksiksiz korunmaktadır. İstediğiniz zaman geri yükleyebilir veya kalıcı olarak silebilirsiniz.
                    </div>
                </div>
            )}

            {/* Mobile & Tablet Card List */}
            <div className="lg:hidden space-y-3 font-sans">
                {blogs.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm border border-site-border rounded-xl bg-site-card">
                        {isTrashedView ? 'Çöp kutusunda silinmiş blog yazısı bulunmuyor.' : 'Henüz blog yazısı eklenmemiş.'}
                    </div>
                ) : (
                    blogs.map((blog) => (
                        <div key={blog.id} className="p-4 rounded-xl border border-site-border bg-site-card space-y-3">
                            <div className="flex items-start gap-3">
                                {blog.cover_image ? (
                                    <img
                                        src={blog.cover_image}
                                        alt={blog.title_tr}
                                        className="w-14 h-14 rounded-lg object-cover border border-slate-700 shrink-0 bg-slate-950"
                                        onError={(e) => {
                                            e.target.style.display = 'none';
                                        }}
                                    />
                                ) : (
                                    <div className="w-14 h-14 rounded-lg bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-500 shrink-0">
                                        <FileText className="w-5 h-5" />
                                    </div>
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-white text-base leading-snug line-clamp-2">
                                        {blog.title_tr}
                                    </div>
                                    <div className="text-xs text-site-accent font-mono mt-1 truncate">
                                        /blog/{blog.slug}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                    {blog.is_published ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                            <CheckCircle className="w-3.5 h-3.5" />
                                            <span>Yayında</span>
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                            <Clock className="w-3.5 h-3.5" />
                                            <span>Taslak</span>
                                        </span>
                                    )}
                                    <span className="text-slate-400">{blog.read_time} dakika</span>
                                </div>
                                <span className="text-slate-400">
                                    {formatSiteDate(isTrashedView ? blog.deleted_at : blog.published_date)}
                                </span>
                            </div>

                            {blog.tags && blog.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {blog.tags.map((t, idx) => (
                                        <span key={idx} className="px-2 py-0.5 rounded-md bg-site-accent/10 text-site-accent text-xs font-medium">
                                            #{t}
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-site-border/60">
                                {isTrashedView ? (
                                    <>
                                        <button
                                            onClick={() => handleRestore(blog.id, blog.title_tr)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                            title="Yayına Geri Yükle"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Geri Yükle</span>
                                        </button>
                                        <button
                                            onClick={() => handleForceDelete(blog.id, blog.title_tr)}
                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                            title="Kalıcı Olarak Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        {blog.is_published && (
                                            <a
                                                href={`/blog/${blog.slug}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                title="Sitede İncele"
                                            >
                                                <ExternalLink className="w-4 h-4" />
                                            </a>
                                        )}
                                        <button
                                            onClick={() => openEditModal(blog)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                            title="Düzenle"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(blog.id, blog.title_tr)}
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

            {/* Blogs Table (Desktop) */}
            <div className="hidden lg:block border border-site-border rounded-xl bg-site-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm font-sans">
                        <thead className="bg-slate-900/80 border-b border-site-border text-xs font-semibold text-slate-400 tracking-wider">
                            <tr>
                                <th className="py-3.5 px-4">{isTrashedView ? 'Silinme Tarihi' : 'Yayın Tarihi'}</th>
                                <th className="py-3.5 px-4">Yazı & Kapak</th>
                                <th className="py-3.5 px-4">Durum</th>
                                <th className="py-3.5 px-4">Okuma Süresi</th>
                                <th className="py-3.5 px-4">Etiketler</th>
                                <th className="py-3.5 px-4 text-right">İşlemler</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-site-border/60">
                            {blogs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="p-8 text-center text-slate-400 text-sm">
                                        {isTrashedView ? 'Çöp kutusunda silinmiş blog yazısı bulunmuyor.' : 'Henüz blog yazısı eklenmemiş.'}
                                    </td>
                                </tr>
                            ) : (
                                blogs.map((blog) => (
                                    <tr key={blog.id} className="hover:bg-slate-900/40 transition-colors">
                                        <td className="py-4 px-4 text-slate-300 whitespace-nowrap text-sm">
                                            {formatSiteDate(isTrashedView ? blog.deleted_at : blog.published_date)}
                                        </td>
                                        <td className="py-4 px-4">
                                            <div className="flex items-center gap-3">
                                                {blog.cover_image ? (
                                                    <img
                                                        src={blog.cover_image}
                                                        alt={blog.title_tr}
                                                        className="w-12 h-12 rounded-lg object-cover border border-slate-700 shrink-0 bg-slate-950"
                                                        onError={(e) => {
                                                            e.target.style.display = 'none';
                                                        }}
                                                    />
                                                ) : (
                                                    <div className="w-12 h-12 rounded-lg bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-500 shrink-0">
                                                        <FileText className="w-5 h-5" />
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-semibold text-white text-base leading-snug line-clamp-1">
                                                        {blog.title_tr}
                                                    </div>
                                                    <div className="text-xs text-site-accent font-mono mt-1">
                                                        /blog/{blog.slug}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 whitespace-nowrap">
                                            {blog.is_published ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                                    <CheckCircle className="w-3.5 h-3.5" />
                                                    <span>Yayında</span>
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                                    <Clock className="w-3.5 h-3.5" />
                                                    <span>Taslak</span>
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-4 px-4 text-slate-300 whitespace-nowrap text-sm">
                                            {blog.read_time} dakika
                                        </td>
                                        <td className="py-4 px-4">
                                            <div className="flex flex-wrap gap-1.5 max-w-xs">
                                                {blog.tags && blog.tags.map((t, idx) => (
                                                    <span key={idx} className="px-2 py-0.5 rounded-md bg-site-accent/10 text-site-accent text-xs font-medium">
                                                        #{t}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 text-right whitespace-nowrap">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {isTrashedView ? (
                                                    <>
                                                        <button
                                                            onClick={() => handleRestore(blog.id, blog.title_tr)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                                            title="Yayına Geri Yükle"
                                                        >
                                                            <RotateCcw className="w-3.5 h-3.5" />
                                                            <span>Geri Yükle</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleForceDelete(blog.id, blog.title_tr)}
                                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                                            title="Kalıcı Olarak Sil"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        {blog.is_published && (
                                                            <a
                                                                href={`/blog/${blog.slug}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                                title="Sitede İncele"
                                                            >
                                                                <ExternalLink className="w-4 h-4" />
                                                            </a>
                                                        )}
                                                        <button
                                                            onClick={() => openEditModal(blog)}
                                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                            title="Düzenle"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(blog.id, blog.title_tr)}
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
                    <div className="bg-site-card border border-site-border w-full max-w-3xl rounded-2xl shadow-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
                        <div className="flex items-center justify-between pb-4 mb-4 border-b border-site-border">
                            <h3 className="font-sans font-bold text-white text-lg">
                                {editingBlog ? 'Yazıyı Düzenle' : 'Yeni Yazı Ekle'}
                            </h3>
                            <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4 font-sans text-sm">
                            {/* Publishing / Draft Status Toggle */}
                            <div className="p-3.5 rounded-xl border border-site-border bg-slate-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                                <div>
                                    <span className="block text-sm font-semibold text-white">Yayınlanma Durumu</span>
                                    <span className="text-xs text-slate-400">
                                        {data.is_published
                                            ? 'Yazı ziyaretçilere açık ve arama motorları tarafından indekslenebilir.'
                                            : 'Yazı taslak olarak kaydedilecek; sitede ve sitemap’te gizli kalacaktır.'}
                                    </span>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                    <input
                                        type="checkbox"
                                        checked={data.is_published}
                                        onChange={(e) => setData('is_published', e.target.checked)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                                    <span className={`ml-2 text-xs font-semibold ${data.is_published ? 'text-emerald-400' : 'text-amber-400'}`}>
                                        {data.is_published ? 'Yayında' : 'Taslak'}
                                    </span>
                                </label>
                            </div>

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

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                        Slug (TR) <span className="text-xs text-slate-400 font-normal">(Boşsa TR başlıktan üretilir)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={data.slug}
                                        onChange={(e) => setData('slug', e.target.value)}
                                        placeholder="devops-102-ci-cd-surecleri"
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                        Slug (EN) <span className="text-xs text-slate-400 font-normal">(Boşsa EN başlıktan üretilir)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={data.slug_en}
                                        onChange={(e) => setData('slug_en', e.target.value)}
                                        placeholder="devops-102-cicd-pipelines"
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Yayın Tarihi *</label>
                                {/* Sleek Custom Dark DatePicker */}
                                <DatePicker
                                    value={data.published_date}
                                    onChange={(dateStr) => setData('published_date', dateStr)}
                                    required
                                />
                            </div>

                            {/* Auto Calculated Reading Time Info Box */}
                            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-site-border bg-slate-900/60 text-xs">
                                <div className="flex items-center gap-2 text-slate-300">
                                    <Clock className="w-4 h-4 text-site-accent" />
                                    <span className="font-medium">Tahmini Okuma Süresi:</span>
                                    <span className="font-bold text-site-accent text-sm">
                                        {calculateEstimatedReadTime(data.content_tr, data.summary_tr)}
                                    </span>
                                </div>
                                <span className="text-[11px] text-slate-400 font-mono">
                                    ~{((data.content_tr || '') + ' ' + (data.summary_tr || '')).trim().split(/\s+/).filter(Boolean).length} kelime (Otomatik hesaplanır)
                                </span>
                            </div>

                            {/* Cover Image Input with Switch (File or URL) and Live Preview */}
                            <ImageInput
                                key={coverInputKey}
                                label="Blog Kapak Görseli"
                                urlValue={data.cover_image}
                                fileValue={data.cover_image_file}
                                onUrlChange={(url) => setData('cover_image', url)}
                                onFileChange={(file) => setData('cover_image_file', file)}
                                accept="image/*"
                                helperText="Arama motorları (Google, Yandex), sosyal paylaşımlar (LinkedIn, Twitter) ve blog listesinde bu görsel görüntülenir."
                            />

                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <CoverProviderField
                                    providers={imageProviders}
                                    provider={coverProvider}
                                    model={coverModelChoice}
                                    disabled={coverBusy || processing}
                                    onProviderChange={(slug) => {
                                        const next = imageProviders.find((item) => item.slug === slug);
                                        setCoverProvider(slug);
                                        setCoverModelChoice(defaultModelIdentifier(next?.models));
                                    }}
                                    onModelChange={setCoverModelChoice}
                                />
                                <button
                                    type="button"
                                    onClick={generateCover}
                                    disabled={coverBusy || processing}
                                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-site-border bg-slate-900 text-slate-100 text-sm font-medium hover:border-site-accent disabled:opacity-50"
                                >
                                    <Sparkles className="w-4 h-4 text-site-accent" />
                                    <span>{coverBusy ? 'Görsel üretiliyor…' : 'Yazıya göre görsel üret'}</span>
                                </button>
                            </div>
                            {coverModel && (
                                <p className="text-xs text-slate-400 font-mono">{coverModel}</p>
                            )}
                            {coverError && (
                                <p className="text-xs text-rose-300">{coverError}</p>
                            )}
                            <p className="text-xs text-slate-400">Başlık, özet ve yazı metnine göre kapak üretir. Listede yalnızca AI Ayarları’nda açık olan servis ve modeller vardır.</p>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Özet (TR) *</label>
                                <textarea
                                    required
                                    rows={2}
                                    value={data.summary_tr}
                                    onChange={(e) => setData('summary_tr', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Özet (EN) *</label>
                                <textarea
                                    required
                                    rows={2}
                                    value={data.summary_en}
                                    onChange={(e) => setData('summary_en', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Tam İçerik (TR - Markdown/Metin)</label>
                                <textarea
                                    rows={5}
                                    value={data.content_tr}
                                    onChange={(e) => setData('content_tr', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Tam İçerik (EN - Markdown/Metin)</label>
                                <textarea
                                    rows={5}
                                    value={data.content_en}
                                    onChange={(e) => setData('content_en', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Etiketler (Virgülle ayırın)</label>
                                <input
                                    type="text"
                                    placeholder="DevOps, CI/CD, Docker, GitHub Actions"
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
                                    <span>{editingBlog ? 'Güncelle' : 'Kaydet'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <GenerateWizard
                open={wizardOpen}
                adminPrefix={adminPrefix}
                ai={ai}
                saving={wizardSaving}
                saveError={wizardError}
                onClose={() => setWizardOpen(false)}
                onEdit={useGeneratedDraft}
                onSave={saveGeneratedDraft}
            />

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
