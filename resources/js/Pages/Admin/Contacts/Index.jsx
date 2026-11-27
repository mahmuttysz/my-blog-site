import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import { formatTurkishDateTime } from '../../../utils/date';
import { Mail, Trash2, CheckCircle2, Eye, X, MessageSquare, Calendar, Globe, RotateCcw, AlertTriangle } from 'lucide-react';

export default function ContactsIndex({ contacts, status = 'active', activeCount = 0, trashedCount = 0 }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [selectedMessage, setSelectedMessage] = useState(null);
    const [filter, setFilter] = useState('all');

    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    const toggleRead = (contact) => {
        router.patch(`/${adminPrefix}/contacts/${contact.id}/read`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                if (selectedMessage && selectedMessage.id === contact.id) {
                    setSelectedMessage({ ...selectedMessage, is_read: !selectedMessage.is_read });
                }
            },
        });
    };

    const handleDelete = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Mesajı Çöp Kutusuna Taşı',
            message: `"${name}" adlı kişiden gelen mesajı çöp kutusuna taşımak istediğinize emin misiniz? (Daha sonra geri yüklenebilir)`,
            confirmText: 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/contacts/${id}`, {
                    preserveScroll: true,
                    onSuccess: () => {
                        setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
                        setSelectedMessage(null);
                    },
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleRestore = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Mesajı Geri Yükle',
            message: `"${name}" adlı kişiden gelen mesajı geri yüklemek istiyor musunuz?`,
            confirmText: 'Geri Yükle',
            type: 'info',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.post(`/${adminPrefix}/contacts/${id}/restore`, {}, {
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
            message: `"${name}" adlı kişiden gelen mesajı kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
            confirmText: 'Kalıcı Olarak Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/contacts/${id}/force`, {
                    preserveScroll: true,
                    onSuccess: () => {
                        setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
                        setSelectedMessage(null);
                    },
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const isTrashedView = status === 'trashed';

    const filtered = contacts.filter((c) => {
        if (isTrashedView) return true;
        if (filter === 'unread') return !c.is_read;
        if (filter === 'read') return c.is_read;
        return true;
    });

    return (
        <AdminLayout title="Gelen Mesajlar">
            <Head title="İletişim Mesajları | Yönetim Paneli" />

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-site-border font-sans">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => {
                            if (isTrashedView) {
                                router.get(`/${adminPrefix}/contacts?status=active`);
                            } else {
                                setFilter('all');
                            }
                        }}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                            !isTrashedView && filter === 'all'
                                ? 'bg-site-accent/15 border-site-accent text-site-accent font-semibold'
                                : 'bg-site-card border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        Tümü ({activeCount || contacts.length})
                    </button>
                    {!isTrashedView && (
                        <>
                            <button
                                onClick={() => setFilter('unread')}
                                className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                                    filter === 'unread'
                                        ? 'bg-site-accent/15 border-site-accent text-site-accent font-semibold'
                                        : 'bg-site-card border-site-border text-slate-300 hover:text-white'
                                }`}
                            >
                                Okunmamış ({contacts.filter(c => !c.is_read).length})
                            </button>
                            <button
                                onClick={() => setFilter('read')}
                                className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                                    filter === 'read'
                                        ? 'bg-site-accent/15 border-site-accent text-site-accent font-semibold'
                                        : 'bg-site-card border-site-border text-slate-300 hover:text-white'
                                }`}
                            >
                                Okunmuş ({contacts.filter(c => c.is_read).length})
                            </button>
                        </>
                    )}
                    <button
                        onClick={() => router.get(`/${adminPrefix}/contacts?status=trashed`)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors flex items-center gap-2 ${
                            isTrashedView
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                        }`}
                    >
                        <span>Çöp Kutusu (Silinenler)</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                            {trashedCount}
                        </span>
                    </button>
                </div>

                <div className="text-xs text-slate-400">
                    Soft Delete aktif: Silinen mesajlar korunur, istendiğinde geri yüklenebilir.
                </div>
            </div>

            {isTrashedView && (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200 font-sans">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-semibold text-amber-300">Çöp Kutusundaki Mesajlar:</span> Bu mesajlar silinmiştir. İstediğiniz zaman gelen kutusuna geri alabilir veya kalıcı olarak silebilirsiniz.
                    </div>
                </div>
            )}

            {/* List */}
            <div className="space-y-3 font-sans">
                {filtered.length === 0 ? (
                    <div className="p-12 text-center text-slate-400 border border-site-border rounded-xl bg-site-card text-sm">
                        Bu filtreye uygun mesaj bulunamadı.
                    </div>
                ) : (
                    filtered.map((item) => (
                        <div
                            key={item.id}
                            className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
                                !item.is_read
                                    ? 'bg-site-card border-site-accent/40 shadow-cyan-950/20'
                                    : 'bg-site-card/60 border-site-border opacity-90'
                            }`}
                        >
                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-white">
                                        {item.name}
                                    </span>
                                    <span className="text-xs text-slate-400 break-all">
                                        &lt;{item.email}&gt;
                                    </span>
                                    {!item.is_read && (
                                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-site-accent/20 text-site-accent border border-site-accent/40">
                                            YENİ
                                        </span>
                                    )}
                                </div>

                                <div className="text-sm font-semibold text-site-accent">
                                    {item.subject}
                                </div>

                                <p className="text-sm text-slate-300 line-clamp-1 leading-relaxed">
                                    {item.message}
                                </p>

                                <div className="text-xs text-slate-400 pt-1">
                                    Gönderim: {formatTurkishDateTime(item.created_at)}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                {isTrashedView ? (
                                    <>
                                        <button
                                            onClick={() => handleRestore(item.id, item.name)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                            title="Geri Yükle"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Geri Yükle</span>
                                        </button>
                                        <button
                                            onClick={() => handleForceDelete(item.id, item.name)}
                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                            title="Kalıcı Olarak Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            onClick={() => setSelectedMessage(item)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-300 hover:text-site-accent transition-colors"
                                            title="Mesajı Oku"
                                        >
                                            <Eye className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => toggleRead(item)}
                                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                                                item.is_read
                                                    ? 'bg-slate-900 border-site-border text-slate-300 hover:text-white'
                                                    : 'bg-site-accent/15 border-site-accent text-site-accent font-bold'
                                            }`}
                                        >
                                            {item.is_read ? 'Okunmadı Yap' : 'Okundu Yap'}
                                        </button>
                                        <button
                                            onClick={() => handleDelete(item.id, item.name)}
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

            {/* Message Detail Modal */}
            {selectedMessage && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                    <div className="bg-site-card border border-site-border w-full max-w-xl rounded-2xl shadow-2xl p-4 sm:p-6 font-sans max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-site-border">
                            <div className="min-w-0">
                                <h3 className="font-bold text-white text-base break-words">
                                    {selectedMessage.subject}
                                </h3>
                                <div className="text-xs text-slate-400 mt-0.5 break-all">
                                    {selectedMessage.name} ({selectedMessage.email})
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedMessage(null)}
                                className="text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-site-bg border border-site-border/80 text-slate-100 text-sm leading-relaxed whitespace-pre-line">
                                {selectedMessage.message}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-2 border-t border-site-border/60">
                                <div>Tarih: {formatTurkishDateTime(selectedMessage.created_at)}</div>
                                <div className="flex items-center gap-2">
                                    <a
                                        href={`mailto:${selectedMessage.email}?subject=Re: ${encodeURIComponent(selectedMessage.subject)}`}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors"
                                    >
                                        <Mail className="w-3.5 h-3.5" />
                                        <span>E-posta ile Yanıtla</span>
                                    </a>
                                    <button
                                        onClick={() => toggleRead(selectedMessage)}
                                        className="px-3 py-1.5 rounded-lg border border-site-border text-slate-300 hover:text-white text-xs"
                                    >
                                        {selectedMessage.is_read ? 'Okunmadı İşaretle' : 'Okundu İşaretle'}
                                    </button>
                                </div>
                            </div>
                        </div>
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
