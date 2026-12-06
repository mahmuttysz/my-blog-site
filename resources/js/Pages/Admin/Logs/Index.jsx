import React, { Fragment, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import {
    ShieldAlert,
    ShieldCheck,
    Search,
    Trash2,
    Eye,
    Globe,
    Mail,
    MessageSquare,
    Heart,
    Bot,
    ChevronLeft,
    ChevronRight,
    X,
    Info,
    ExternalLink
} from 'lucide-react';
import { formatSiteDateTimeDetailed } from '../../../utils/date';

export default function LogsIndex({ logs, filter = 'all', search = '', stats = {} }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [selectedLog, setSelectedLog] = useState(null);
    const [searchTerm, setSearchTerm] = useState(search);
    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        requirePassword: false,
        errorMessage: '',
        loading: false,
        onConfirm: null,
    });

    const buildLogsUrl = (nextFilter, nextSearch, page = 1) => {
        const params = new URLSearchParams();
        if (nextFilter && nextFilter !== 'all') {
            params.set('filter', nextFilter);
        }
        const term = (nextSearch || '').trim();
        if (term) {
            params.set('search', term);
        }
        if (page > 1) {
            params.set('page', String(page));
        }
        const qs = params.toString();

        return `/${adminPrefix}/logs${qs ? `?${qs}` : ''}`;
    };

    const handleSearch = (e) => {
        e.preventDefault();
        router.get(buildLogsUrl(filter, searchTerm, 1), {}, { preserveScroll: true, replace: true });
    };

    const clearSearch = () => {
        setSearchTerm('');
        router.get(buildLogsUrl(filter, '', 1), {}, { preserveScroll: true, replace: true });
    };

    const handleDelete = (id) => {
        setConfirmState({
            isOpen: true,
            title: 'Log Kaydını Sil',
            message: 'Bu log kaydını silmek istediğinize emin misiniz?',
            confirmText: 'Evet, Sil',
            type: 'danger',
            requirePassword: false,
            errorMessage: '',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/logs/${id}`, {
                    preserveScroll: true,
                    onSuccess: () => {
                        setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
                        if (selectedLog && selectedLog.id === id) {
                            setSelectedLog(null);
                        }
                    },
                    onError: () => {
                        setConfirmState((prev) => ({ ...prev, loading: false }));
                    },
                });
            },
        });
    };

    const handleClearLogs = (type) => {
        if (type === 'bots') {
            setConfirmState({
                isOpen: true,
                title: 'Bot Kayıtlarını Temizle',
                message: 'Tüm bot ve şüpheli istek kayıtlarını temizlemek istediğinize emin misiniz?',
                confirmText: 'Bot Loglarını Temizle',
                type: 'warning',
                requirePassword: false,
                errorMessage: '',
                loading: false,
                onConfirm: () => {
                    setConfirmState((prev) => ({ ...prev, loading: true }));
                    router.post(`/${adminPrefix}/logs/clear`, { type: 'bots' }, {
                        preserveScroll: true,
                        onSuccess: () => {
                            setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
                        },
                        onError: () => {
                            setConfirmState((prev) => ({ ...prev, loading: false }));
                        },
                    });
                },
            });
        } else {
            setConfirmState({
                isOpen: true,
                title: 'TÜM Sistem Loglarını Temizle',
                message: 'Veritabanındaki tüm sistem, ziyaretçi ve bot log kayıtları kalıcı olarak temizlenecektir. Devam etmek için yönetici şifrenizi girmelisiniz.',
                confirmText: 'Tüm Logları Temizle',
                type: 'danger',
                requirePassword: true,
                errorMessage: '',
                loading: false,
                onConfirm: (password) => {
                    setConfirmState((prev) => ({ ...prev, loading: true, errorMessage: '' }));
                    router.post(`/${adminPrefix}/logs/clear`, { type: 'all', password }, {
                        preserveScroll: true,
                        onSuccess: () => {
                            setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false, errorMessage: '' }));
                        },
                        onError: (errors) => {
                            setConfirmState((prev) => ({
                                ...prev,
                                loading: false,
                                errorMessage: errors.password || 'Yönetici şifresi doğrulanamadı.',
                            }));
                        },
                    });
                },
            });
        }
    };

    const isHttpUrl = (val) => typeof val === 'string' && /^https?:\/\//i.test(val);

    const currentPage = logs.current_page || 1;
    const lastPage = logs.last_page || 1;
    const visiblePages = (() => {
        const start = Math.max(1, currentPage - 2);
        const end = Math.min(lastPage, currentPage + 2);
        const pages = [];
        for (let page = start; page <= end; page += 1) {
            pages.push(page);
        }
        if (pages[0] !== 1) {
            pages.unshift(1);
        }
        if (pages[pages.length - 1] !== lastPage) {
            pages.push(lastPage);
        }

        return pages;
    })();

    const getEventBadge = (log) => {
        if (log.is_bot) {
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Bot Engellendi</span>
                </span>
            );
        }

        switch (log.event_type) {
            case 'contact_submit':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Mail className="w-3.5 h-3.5" />
                        <span>İletişim Formu</span>
                    </span>
                );
            case 'comment_submit':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Yorum Yapıldı</span>
                    </span>
                );
            case 'like_toggle':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-pink-500/15 text-pink-400 border border-pink-500/30">
                        <Heart className="w-3.5 h-3.5" />
                        <span>Beğeni</span>
                    </span>
                );
            case 'blog_view':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-medium text-purple-400 bg-purple-500/15 border border-purple-500/30">
                        <Eye className="w-3.5 h-3.5" />
                        <span>Makale Görüntüleme</span>
                    </span>
                );
            case 'admin_login_success':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Panel Girişi</span>
                    </span>
                );
            case 'admin_login_failed':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Hatalı Giriş Denemesi</span>
                    </span>
                );
            case 'admin_logout':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-medium bg-slate-800 text-slate-300 border border-site-border">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Panel Çıkışı</span>
                    </span>
                );
            case 'http_error':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>HTTP Hata ({log.details?.status_code || '4xx/5xx'})</span>
                    </span>
                );
            case 'logs_pruned':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-medium bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Otomatik Log Temizliği</span>
                    </span>
                );
            case 'mailbox_auto_sync':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Mail className="w-3.5 h-3.5" />
                        <span>Otomatik Mail Eşitleme</span>
                    </span>
                );
            case 'mailbox_auto_sync_failed':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Mail Eşitleme Hatası</span>
                    </span>
                );
            case 'page_view':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-medium text-slate-300 bg-slate-800 border border-site-border">
                        <Globe className="w-3.5 h-3.5" />
                        <span>Sayfa Ziyareti</span>
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-medium text-slate-300 bg-slate-800 border border-site-border">
                        <Globe className="w-3.5 h-3.5" />
                        <span>{log.event_type}</span>
                    </span>
                );
        }
    };

    return (
        <AdminLayout title="Sistem ve Ziyaretçi Logları" fullWidth>
            <Head title="Sistem Logları & Bot Takibi | Admin Paneli" />

            {/* Header & Stats */}
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-site-border">
                    <div>
                        <h1 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                            Sistem & Ziyaretçi Logları
                        </h1>
                        <p className="text-sm text-slate-400 mt-1 font-sans">
                            Ziyaretçi aktiviteleri, form gönderimleri ve otomatik bot engellemeleri.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={() => handleClearLogs('bots')}
                            className="px-3.5 py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-semibold font-sans transition-colors"
                        >
                            Bot Loglarını Temizle
                        </button>
                        <button
                            onClick={() => handleClearLogs('all')}
                            className="px-3.5 py-2 rounded-lg border border-site-border bg-slate-900 text-slate-300 hover:text-white text-xs font-semibold font-sans transition-colors"
                        >
                            Tüm Logları Temizle
                        </button>
                    </div>
                </div>

                {/* Summary Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl border border-site-border bg-site-card">
                        <div className="text-xs font-medium text-slate-400 mb-1 flex items-center justify-between font-sans">
                            <span>Toplam Kayıt</span>
                            <Info className="w-3.5 h-3.5 text-site-accent" />
                        </div>
                        <div className="text-2xl font-bold font-mono text-white">{stats.total_logs ?? 0}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5">
                        <div className="text-xs font-medium text-rose-400 mb-1 flex items-center justify-between font-sans">
                            <span>Engellenen Bot</span>
                            <Bot className="w-3.5 h-3.5 text-rose-400" />
                        </div>
                        <div className="text-2xl font-bold font-mono text-rose-400">{stats.total_bots ?? 0}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-site-border bg-site-card">
                        <div className="text-xs font-medium text-slate-400 mb-1 flex items-center justify-between font-sans">
                            <span>Bugünkü Tekil Ziyaretçi</span>
                            <Globe className="w-3.5 h-3.5 text-emerald-400" />
                        </div>
                        <div className="text-2xl font-bold font-mono text-emerald-400">{stats.today_visitors ?? 0}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-site-border bg-site-card">
                        <div className="text-xs font-medium text-slate-400 mb-1 flex items-center justify-between font-sans">
                            <span>Bugün Yakalanan Bot</span>
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                        <div className="text-2xl font-bold font-mono text-amber-400">{stats.today_bots_blocked ?? 0}</div>
                    </div>
                </div>

                {/* Filters & Search Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border border-site-border bg-site-card">
                    {/* Filter Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-sans">
                        {[
                            { key: 'all', label: 'Tümü' },
                            { key: 'bots', label: 'Engellenen Botlar' },
                            { key: 'visitors', label: 'Gerçek Ziyaretçiler' },
                            { key: 'submissions', label: 'İletişim & Yorumlar' },
                            { key: 'views', label: 'Sayfa Ziyaretleri' },
                        ].map((t) => (
                            <Link
                                key={t.key}
                                href={buildLogsUrl(t.key, search, 1)}
                                preserveScroll
                                replace
                                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                                    filter === t.key
                                        ? 'bg-site-accent text-slate-950 border-site-accent font-bold'
                                        : 'bg-site-bg border-site-border text-slate-300 hover:text-white hover:border-site-accent/40'
                                }`}
                            >
                                {t.label}
                            </Link>
                        ))}
                    </div>

                    {/* Search Form */}
                    <form onSubmit={handleSearch} className="flex items-center gap-2 w-full lg:w-auto">
                        <div className="relative flex-1 lg:flex-initial">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="IP, URL, tarayıcı veya olay ara..."
                                className="pl-9 pr-8 py-1.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-xs font-sans focus:outline-none focus:border-site-accent w-full lg:w-72"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={clearSearch}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                    title="Aramayı temizle"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                        <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded-lg bg-site-accent text-slate-950 font-bold text-xs font-sans hover:bg-site-accent-hover transition-colors"
                        >
                            Filtrele
                        </button>
                    </form>
                </div>

                {/* Logs Table & Mobile Cards */}
                <div className="border border-site-border rounded-xl bg-site-card overflow-hidden">
                    {/* Mobile & Tablet Card List */}
                    <div className="lg:hidden divide-y divide-site-border/60 font-sans">
                        {logs.data.length === 0 ? (
                            <div className="p-8 text-center text-slate-400 text-sm">
                                Kayıtlı sistem logu bulunamadı.
                            </div>
                        ) : (
                            logs.data.map((log) => (
                                <div
                                    key={log.id}
                                    className={`p-4 space-y-2.5 transition-colors ${
                                        log.is_bot ? 'bg-rose-950/15' : ''
                                    }`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        {getEventBadge(log)}
                                        <span className="font-mono font-semibold text-white text-xs break-all">
                                            {log.ip_address || '-'}
                                        </span>
                                    </div>

                                    <div className="font-mono text-xs truncate" title={log.url}>
                                        {isHttpUrl(log.url) ? (
                                            <a
                                                href={log.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-site-accent hover:underline max-w-full min-w-0"
                                            >
                                                <span className="truncate">{log.url}</span>
                                                <ExternalLink className="w-3 h-3 shrink-0" />
                                            </a>
                                        ) : (
                                            <span className="text-slate-300 break-all">{log.url || '-'}</span>
                                        )}
                                    </div>

                                    {log.user_agent && (
                                        <div className="text-xs text-slate-400 line-clamp-1" title={log.user_agent}>
                                            {log.user_agent}
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                        <span className="text-slate-400 text-xs font-mono">
                                            {formatSiteDateTimeDetailed(log.created_at)}
                                        </span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {isHttpUrl(log.url) && (
                                                <a
                                                    href={log.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                    title="Sayfayı Yeni Sekmede Aç"
                                                >
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </a>
                                            )}
                                            <button
                                                onClick={() => setSelectedLog(log)}
                                                className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                title="Detayları İncele"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(log.id)}
                                                className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-rose-400 hover:bg-rose-500/10 transition-colors"
                                                title="Sil"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden lg:block overflow-x-auto">
                        <table className="w-full xl:table-fixed text-left text-sm font-sans">
                            <thead className="bg-slate-900/80 border-b border-site-border text-xs font-semibold text-slate-400 tracking-wider">
                                <tr>
                                    <th className="py-3.5 px-4 xl:w-[185px]">Durum / Olay</th>
                                    <th className="py-3.5 px-4 xl:w-[175px]">IP Adresi</th>
                                    <th className="py-3.5 px-4 xl:w-[20%]">Cihaz &amp; Tarayıcı</th>
                                    <th className="py-3.5 px-4">Hedef URL</th>
                                    <th className="py-3.5 px-4 xl:w-[200px]">Tarih</th>
                                    <th className="py-3.5 px-4 xl:w-[115px] text-right">İşlemler</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-site-border/60">
                                {logs.data.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="p-8 text-center text-slate-400 text-sm">
                                            Kayıtlı sistem logu bulunamadı.
                                        </td>
                                    </tr>
                                ) : (
                                    logs.data.map((log) => (
                                        <tr
                                            key={log.id}
                                            className={`transition-colors ${
                                                log.is_bot
                                                    ? 'bg-rose-950/15 hover:bg-rose-950/25'
                                                    : 'hover:bg-slate-900/40'
                                            }`}
                                        >
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                {getEventBadge(log)}
                                            </td>
                                            <td className="py-3.5 px-4 font-mono font-semibold text-white text-xs truncate" title={log.ip_address || ''}>
                                                <span className="block truncate">{log.ip_address || '-'}</span>
                                            </td>
                                            <td className="py-3.5 px-4 text-slate-300 text-xs truncate" title={log.user_agent || ''}>
                                                {log.user_agent ? (
                                                    <span className="block truncate">{log.user_agent}</span>
                                                ) : (
                                                    <span className="text-slate-500 italic">-</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 font-mono text-xs truncate" title={log.url}>
                                                {isHttpUrl(log.url) ? (
                                                    <a
                                                        href={log.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-site-accent hover:underline max-w-full min-w-0 group"
                                                        title={`${log.url} (Yeni sekmede aç)`}
                                                    >
                                                        <span className="truncate">{log.url}</span>
                                                        <ExternalLink className="w-3 h-3 opacity-60 group-hover:opacity-100 shrink-0" />
                                                    </a>
                                                ) : (
                                                    <span className="block truncate text-slate-300">{log.url || '-'}</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap text-xs font-mono">
                                                {formatSiteDateTimeDetailed(log.created_at)}
                                            </td>
                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {isHttpUrl(log.url) && (
                                                        <a
                                                            href={log.url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                            title="Sayfayı Yeni Sekmede Aç"
                                                        >
                                                            <ExternalLink className="w-3.5 h-3.5" />
                                                        </a>
                                                    )}
                                                    <button
                                                        onClick={() => setSelectedLog(log)}
                                                        className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                                        title="Detayları İncele"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(log.id)}
                                                        className="p-1.5 rounded-lg bg-slate-900 border border-site-border text-rose-400 hover:bg-rose-500/10 transition-colors"
                                                        title="Sil"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    <div className="p-4 border-t border-site-border flex flex-wrap items-center justify-between gap-3 text-xs font-sans">
                        <span className="text-slate-400">
                            {logs.total > 0
                                ? `Toplam ${logs.total} kayıttan ${logs.from}–${logs.to} arası gösteriliyor`
                                : 'Eşleşen kayıt yok'}
                        </span>
                        {lastPage > 1 && (
                            <nav aria-label="Sayfalama" className="flex flex-wrap items-center gap-1.5">
                                {currentPage > 1 ? (
                                    <Link
                                        href={buildLogsUrl(filter, search, currentPage - 1)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border bg-slate-900 border-site-border text-slate-300 hover:border-site-accent hover:text-site-accent text-xs font-medium transition-colors"
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                        Önceki
                                    </Link>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-site-border/40 text-slate-500 opacity-50 cursor-not-allowed">
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                        Önceki
                                    </span>
                                )}
                                {visiblePages.map((pageNum, index) => {
                                    const previous = visiblePages[index - 1];
                                    const pageClass = pageNum === currentPage
                                        ? 'bg-site-accent text-slate-950 font-bold border-site-accent'
                                        : 'bg-slate-900 border-site-border text-slate-300 hover:border-site-accent hover:text-site-accent';

                                    return (
                                        <Fragment key={pageNum}>
                                            {previous && pageNum - previous > 1 && (
                                                <span className="px-1 text-slate-500">…</span>
                                            )}
                                            <Link
                                                href={buildLogsUrl(filter, search, pageNum)}
                                                aria-current={pageNum === currentPage ? 'page' : undefined}
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${pageClass}`}
                                            >
                                                {pageNum}
                                            </Link>
                                        </Fragment>
                                    );
                                })}
                                {currentPage < lastPage ? (
                                    <Link
                                        href={buildLogsUrl(filter, search, currentPage + 1)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border bg-slate-900 border-site-border text-slate-300 hover:border-site-accent hover:text-site-accent text-xs font-medium transition-colors"
                                    >
                                        Sonraki
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </Link>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-site-border/40 text-slate-500 opacity-50 cursor-not-allowed">
                                        Sonraki
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </span>
                                )}
                            </nav>
                        )}
                    </div>
                </div>
            </div>

            {/* Log Detail Modal */}
            {selectedLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
                    <div className="bg-site-card border border-site-border w-full max-w-2xl rounded-2xl shadow-2xl p-4 sm:p-6 font-sans text-sm space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-site-border">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-bold text-white text-base">
                                    Log Kayıt Detayları #{selectedLog.id}
                                </h3>
                                {getEventBadge(selectedLog)}
                            </div>
                            <button
                                onClick={() => setSelectedLog(null)}
                                className="text-slate-400 hover:text-white p-1 rounded-lg"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-site-bg border border-site-border text-sm">
                            <div className="min-w-0">
                                <span className="text-slate-400 block text-xs mb-0.5">IP Adresi</span>
                                <span className="font-bold text-white font-mono text-sm break-all">{selectedLog.ip_address || '-'}</span>
                            </div>
                            <div className="min-w-0">
                                <span className="text-slate-400 block text-xs mb-0.5">HTTP Metodu / Olay</span>
                                <span className="font-bold text-site-accent font-mono text-sm break-all">
                                    {selectedLog.method} · {selectedLog.event_type}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-xs mb-0.5">Kayıt Tarihi</span>
                                <span className="text-white font-medium font-mono text-xs">{formatSiteDateTimeDetailed(selectedLog.created_at)}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-xs mb-0.5">Sınıflandırma</span>
                                <span className={`font-semibold text-xs ${selectedLog.is_bot ? 'text-rose-400' : 'text-emerald-400'}`}>
                                    {selectedLog.is_bot ? 'Bot / Otomatik Tarama' : 'Normal İstek / Sistem'}
                                </span>
                            </div>
                            {selectedLog.user && (
                                <div className="sm:col-span-2">
                                    <span className="text-slate-400 block text-xs mb-0.5">İşlemi Yapan Kullanıcı</span>
                                    <span className="text-white font-medium text-xs">
                                        {selectedLog.user.name} (@{selectedLog.user.username}) · {selectedLog.user.role}
                                    </span>
                                </div>
                            )}
                            <div className="sm:col-span-2">
                                <span className="text-slate-400 block text-xs mb-0.5">
                                    {isHttpUrl(selectedLog.url) ? 'URL (Yeni sekmede açmak için tıklayın)' : 'Hedef / Komut'}
                                </span>
                                {isHttpUrl(selectedLog.url) ? (
                                    <a
                                        href={selectedLog.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-site-accent hover:underline font-mono text-xs break-all"
                                    >
                                        <span>{selectedLog.url}</span>
                                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                    </a>
                                ) : (
                                    <span className="text-slate-200 font-mono text-xs break-all">{selectedLog.url || '-'}</span>
                                )}
                            </div>
                            <div className="sm:col-span-2">
                                <span className="text-slate-400 block text-xs mb-0.5">Referans (Referer)</span>
                                <span className="text-slate-300 font-mono text-xs break-all">
                                    {selectedLog.referer || 'Doğrudan Erişim / Yok'}
                                </span>
                            </div>
                            <div className="sm:col-span-2">
                                <span className="text-slate-400 block text-xs mb-0.5">User Agent</span>
                                <span className="text-slate-300 font-mono text-xs break-all">
                                    {selectedLog.user_agent || '-'}
                                </span>
                            </div>
                        </div>

                        {selectedLog.details && Object.keys(selectedLog.details).length > 0 && (
                            <div>
                                <span className="text-slate-300 block mb-1.5 text-xs font-semibold">
                                    Ekstra Parametreler &amp; Veriler (JSON)
                                </span>
                                <pre className="p-3.5 rounded-xl bg-slate-950 border border-site-border text-emerald-400 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
                                    {JSON.stringify(selectedLog.details, null, 2)}
                                </pre>
                            </div>
                        )}

                        <div className="flex justify-end pt-2">
                            <button
                                onClick={() => setSelectedLog(null)}
                                className="px-4 py-2 rounded-lg bg-slate-900 border border-site-border text-slate-200 hover:text-white hover:bg-slate-800 transition-colors text-sm font-medium"
                            >
                                Kapat
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            <ConfirmModal
                isOpen={confirmState.isOpen}
                onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false, errorMessage: '' }))}
                onConfirm={confirmState.onConfirm}
                title={confirmState.title}
                message={confirmState.message}
                confirmText={confirmState.confirmText}
                type={confirmState.type}
                requirePassword={confirmState.requirePassword}
                errorMessage={confirmState.errorMessage}
                loading={confirmState.loading}
            />
        </AdminLayout>
    );
}
