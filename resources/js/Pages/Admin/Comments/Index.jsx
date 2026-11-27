import React, { useState } from 'react';
import { Head, router, Link, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import { formatTurkishDateTime } from '../../../utils/date';
import {
    MessageSquare,
    CheckCircle,
    XCircle,
    Trash2,
    ExternalLink,
    Clock,
    User,
    Calendar,
    AlertCircle,
    RotateCcw,
    AlertTriangle
} from 'lucide-react';

export default function CommentsIndex({ comments, statusFilter = 'all', counts = {} }) {
    const { adminPrefix = 'admin' } = usePage().props;

    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    const handleApprove = (id) => {
        router.patch(`/${adminPrefix}/comments/${id}/approve`, {}, { preserveScroll: true });
    };

    const handleReject = (id) => {
        router.patch(`/${adminPrefix}/comments/${id}/reject`, {}, { preserveScroll: true });
    };

    const handleDelete = (id, author) => {
        setConfirmState({
            isOpen: true,
            title: 'Yorumu Çöp Kutusuna Taşı',
            message: `"${author}" adlı kullanıcının yorumunu çöp kutusuna taşımak istediğinize emin misiniz? (Daha sonra geri yüklenebilir)`,
            confirmText: 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/comments/${id}`, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleRestore = (id, author) => {
        setConfirmState({
            isOpen: true,
            title: 'Yorumu Geri Yükle',
            message: `"${author}" adlı kullanıcının yorumunu geri yüklemek istiyor musunuz?`,
            confirmText: 'Geri Yükle',
            type: 'info',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.post(`/${adminPrefix}/comments/${id}/restore`, {}, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleForceDelete = (id, author) => {
        setConfirmState({
            isOpen: true,
            title: 'Kalıcı Olarak Sil',
            message: `"${author}" adlı kullanıcının yorumunu kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
            confirmText: 'Kalıcı Olarak Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/comments/${id}/force`, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const isTrashedView = statusFilter === 'trashed';

    return (
        <AdminLayout title="Yorum Moderasyonu">
            <Head title="Yorumlar | Yönetim Paneli" />

            {/* Filter Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-site-border font-sans">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => router.get(`/${adminPrefix}/comments?status=all`)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                            statusFilter === 'all'
                                ? 'bg-site-accent/15 border-site-accent text-site-accent font-semibold'
                                : 'bg-site-card border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        Tümü ({counts.all ?? comments.length})
                    </button>
                    <button
                        onClick={() => router.get(`/${adminPrefix}/comments?status=pending`)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors flex items-center gap-2 ${
                            statusFilter === 'pending'
                                ? 'bg-amber-500/15 border-amber-500 text-amber-400 font-semibold'
                                : 'bg-site-card border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        <span>Onay Bekleyenler</span>
                        {(counts.pending ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold text-xs">
                                {counts.pending}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => router.get(`/${adminPrefix}/comments?status=approved`)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                            statusFilter === 'approved'
                                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400 font-semibold'
                                : 'bg-site-card border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        Yayındakiler ({counts.approved ?? 0})
                    </button>
                    <button
                        onClick={() => router.get(`/${adminPrefix}/comments?status=trashed`)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors flex items-center gap-2 ${
                            isTrashedView
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        <span>Çöp Kutusu (Silinenler)</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                            {counts.trashed ?? 0}
                        </span>
                    </button>
                </div>

                <div className="text-xs text-slate-400">
                    Soft Delete aktif: Silinen yorumlar korunur, istendiğinde geri yüklenebilir.
                </div>
            </div>

            {isTrashedView && (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200 font-sans">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-semibold text-amber-300">Çöp Kutusundaki Yorumlar:</span> Bu yorumlar sitede gösterilmez. İstediğiniz zaman yayına geri alabilir veya kalıcı olarak silebilirsiniz.
                    </div>
                </div>
            )}

            {/* Comments List */}
            <div className="space-y-4 font-sans">
                {comments.length === 0 ? (
                    <div className="p-12 text-center text-slate-400 border border-site-border rounded-xl bg-site-card text-sm">
                        Bu kriterde yorum bulunamadı.
                    </div>
                ) : (
                    comments.map((comment) => (
                        <div
                            key={comment.id}
                            className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-start justify-between gap-4 shadow-sm ${
                                !comment.is_approved
                                    ? 'bg-site-card border-amber-500/40 shadow-amber-950/20'
                                    : 'bg-site-card border-site-border'
                            }`}
                        >
                            <div className="space-y-3 min-w-0 max-w-3xl">
                                {/* Header: Author, Email, Date, Status */}
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <div className="flex items-center gap-1.5 font-bold text-sm text-white">
                                        <User className="w-4 h-4 text-site-accent" />
                                        <span>{comment.author_name}</span>
                                    </div>
                                    {comment.author_email ? (
                                        <span className="text-xs text-slate-400">
                                            &lt;{comment.author_email}&gt;
                                        </span>
                                    ) : (
                                        <span className="text-xs text-slate-500 italic">
                                            (E-posta belirtilmedi)
                                        </span>
                                    )}
                                    <span className="text-slate-500">•</span>
                                    <span className="text-xs text-slate-400">
                                        {formatTurkishDateTime(comment.created_at)}
                                    </span>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                            comment.is_approved
                                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                                : 'bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse'
                                        }`}
                                    >
                                        {comment.is_approved ? 'Yayında' : 'Onay Bekliyor'}
                                    </span>
                                </div>

                                {/* Target Article */}
                                {comment.blog && (
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="text-slate-400">İlgili Makale:</span>
                                        <Link
                                            href={`/blog/${comment.blog.slug}`}
                                            target="_blank"
                                            className="text-site-accent hover:underline flex items-center gap-1 font-semibold truncate"
                                        >
                                            <span>{comment.blog.title_tr}</span>
                                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                        </Link>
                                    </div>
                                )}

                                {/* Comment Content */}
                                <div className="p-4 rounded-xl bg-site-bg/90 border border-site-border text-slate-100 text-sm leading-relaxed whitespace-pre-line">
                                    {comment.content}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2 shrink-0 self-end md:self-start pt-1">
                                {isTrashedView ? (
                                    <>
                                        <button
                                            onClick={() => handleRestore(comment.id, comment.author_name)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                            title="Geri Yükle"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Geri Yükle</span>
                                        </button>
                                        <button
                                            onClick={() => handleForceDelete(comment.id, comment.author_name)}
                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                            title="Kalıcı Olarak Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        {!comment.is_approved ? (
                                            <button
                                                onClick={() => handleApprove(comment.id)}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors shadow-md shadow-emerald-500/20"
                                                title="Yorumu Onayla ve Yayınla"
                                            >
                                                <CheckCircle className="w-4 h-4" />
                                                <span>Onayla</span>
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleReject(comment.id)}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 font-semibold text-xs hover:bg-amber-500/20 transition-colors"
                                                title="Onayı Kaldır (Gizle)"
                                            >
                                                <XCircle className="w-4 h-4" />
                                                <span>Onayı Kaldır</span>
                                            </button>
                                        )}

                                        <button
                                            onClick={() => handleDelete(comment.id, comment.author_name)}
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
