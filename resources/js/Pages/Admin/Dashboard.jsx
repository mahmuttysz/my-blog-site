import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import { formatTurkishDateTime } from '../../utils/date';
import {
    FolderGit2,
    Briefcase,
    BookOpen,
    Mail,
    MessageSquareText,
    Heart,
    Plus,
    ArrowUpRight,
    CheckCircle,
    Clock,
    User,
    CheckCircle2,
    ShieldCheck
} from 'lucide-react';

export default function Dashboard({ stats, recentContacts = [], recentProjects = [], pendingComments = [] }) {
    const { auth, adminPrefix = 'admin' } = usePage().props;
    const isAdminOrAbove = ['superadmin', 'admin'].includes(auth?.user?.role);

    const statCards = isAdminOrAbove
        ? [
            {
                label: 'Toplam Proje',
                value: stats.total_projects,
                href: `/${adminPrefix}/projects`,
                icon: FolderGit2,
                sub: 'Aktif portfolyo projeleri',
            },
            {
                label: 'Blog Yazıları & Beğeniler',
                value: `${stats.total_blogs} Yazı`,
                badge: `${stats.total_likes} Beğeni`,
                href: `/${adminPrefix}/blogs`,
                icon: BookOpen,
                sub: 'Teknik makale & beğeni istatistikleri',
            },
            {
                label: 'Yorumlar (Moderasyon)',
                value: stats.total_comments,
                badge: stats.pending_comments > 0 ? `${stats.pending_comments} onay bekliyor` : 'Hepsi yayında',
                badgeColor: stats.pending_comments > 0 ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
                href: `/${adminPrefix}/comments`,
                icon: MessageSquareText,
                sub: 'Ziyaretçi makale yorumları',
            },
            {
                label: 'Gelen Mesajlar',
                value: stats.total_contacts,
                badge: stats.unread_contacts > 0 ? `${stats.unread_contacts} okunmamış` : null,
                badgeColor: 'bg-site-accent/15 text-site-accent border border-site-accent/30',
                href: `/${adminPrefix}/contacts`,
                icon: Mail,
                sub: 'İletişim formu başvuruları',
            },
            {
                label: 'Güvenlik & Bot Koruması',
                value: `${stats.blocked_bots ?? 0} Bot Engellendi`,
                badge: `${stats.total_visitors ?? 0} Ziyaret`,
                badgeColor: (stats.blocked_bots ?? 0) > 0 ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
                href: `/${adminPrefix}/logs`,
                icon: ShieldCheck,
                sub: 'Ziyaretçi ve bot aktiviteleri',
            },
        ]
        : [
            {
                label: 'Blog Yazıları & Beğeniler',
                value: `${stats.total_blogs} Yazı`,
                badge: `${stats.total_likes} Beğeni`,
                href: `/${adminPrefix}/blogs`,
                icon: BookOpen,
                sub: 'Teknik makale & beğeni istatistikleri',
            },
            {
                label: 'Hesap & Profilim',
                value: auth?.user?.name || 'Editör',
                badge: 'Editör',
                href: `/${adminPrefix}/profile`,
                icon: User,
                sub: 'Profil bilgileri ve şifre yönetimi',
            },
        ];

    const handleQuickApprove = (id) => {
        router.patch(`/${adminPrefix}/comments/${id}/approve`, {}, { preserveScroll: true });
    };

    return (
        <AdminLayout title="Genel Bakış (Dashboard)">
            <Head title="Admin Dashboard | Mahmut Tüysüz" />

            {/* Top Stat Cards */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${isAdminOrAbove ? 'lg:grid-cols-3 xl:grid-cols-5' : ''} gap-4 font-sans`}>
                {statCards.map((card, idx) => {
                    const Icon = card.icon;
                    return (
                        <Link
                            key={idx}
                            href={card.href}
                            className="p-5 rounded-2xl border border-site-border bg-site-card hover:border-site-accent/60 transition-all hover:-translate-y-0.5 group shadow-sm"
                        >
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-sm font-medium text-slate-300 group-hover:text-site-accent transition-colors">
                                    {card.label}
                                </span>
                                <div className="p-2 rounded-lg bg-site-accent/10 text-site-accent group-hover:bg-site-accent group-hover:text-slate-950 transition-colors">
                                    <Icon className="w-4 h-4" />
                                </div>
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                                <div className="text-2xl font-bold text-white tracking-tight">
                                    {card.value}
                                </div>
                                {card.badge && (
                                    <span className={`px-2.5 py-0.5 text-xs rounded-full font-medium ${card.badgeColor || 'bg-site-accent/10 text-site-accent'}`}>
                                        {card.badge}
                                    </span>
                                )}
                            </div>
                            <div className="text-xs text-slate-400 mt-1.5">
                                {card.sub}
                            </div>
                        </Link>
                    );
                })}
            </div>

            {/* Quick Action Bar */}
            <div className="p-4 rounded-xl border border-site-border bg-site-card flex flex-wrap items-center justify-between gap-3 font-sans">
                <div className="text-sm text-slate-300">
                    <span className="text-site-accent font-semibold">Hızlı Eylemler:</span>{' '}
                    {isAdminOrAbove ? 'Yeni içerik ekleyin veya yorumları denetleyin.' : 'Blog yazılarınızı yönetin veya profilinizi güncelleyin.'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {isAdminOrAbove && (
                        <Link
                            href={`/${adminPrefix}/projects`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-xs font-semibold text-slate-200 hover:border-site-accent hover:text-site-accent transition-colors"
                        >
                            <Plus className="w-4 h-4 text-site-accent" />
                            <span>Yeni Proje</span>
                        </Link>
                    )}
                    <Link
                        href={`/${adminPrefix}/blogs`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-xs font-semibold text-slate-200 hover:border-site-accent hover:text-site-accent transition-colors"
                    >
                        <Plus className="w-4 h-4 text-site-accent" />
                        <span>Yeni Yazı</span>
                    </Link>
                    {isAdminOrAbove && (
                        <>
                            <Link
                                href={`/${adminPrefix}/comments`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-xs font-semibold text-slate-200 hover:border-site-accent hover:text-site-accent transition-colors"
                            >
                                <MessageSquareText className="w-4 h-4 text-amber-400" />
                                <span>Yorumları Denetle</span>
                            </Link>
                            <Link
                                href={`/${adminPrefix}/contacts`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-xs font-semibold text-slate-200 hover:border-site-accent hover:text-site-accent transition-colors"
                            >
                                <Mail className="w-4 h-4 text-site-accent" />
                                <span>Gelen Mesajlar</span>
                            </Link>
                        </>
                    )}
                    {!isAdminOrAbove && (
                        <Link
                            href={`/${adminPrefix}/profile`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-xs font-semibold text-slate-200 hover:border-site-accent hover:text-site-accent transition-colors"
                        >
                            <User className="w-4 h-4 text-site-accent" />
                            <span>Profil Ayarları</span>
                        </Link>
                    )}
                </div>
            </div>

            {/* Pending Comments Alert Card (if any) */}
            {isAdminOrAbove && pendingComments.length > 0 && (
                <div className="p-5 rounded-2xl border border-amber-500/40 bg-amber-500/5 space-y-3 font-sans">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-500/20">
                        <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                            <Clock className="w-4 h-4" />
                            <span>Onay Bekleyen Ziyaretçi Yorumları ({pendingComments.length})</span>
                        </div>
                        <Link
                            href={`/${adminPrefix}/comments?status=pending`}
                            className="text-xs font-medium text-amber-400 hover:underline flex items-center gap-1"
                        >
                            <span>Tümünü Yönet</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <div className="space-y-2">
                        {pendingComments.map((comm) => (
                            <div
                                key={comm.id}
                                className="p-3.5 rounded-xl border border-site-border bg-site-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                            >
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-white">{comm.author_name}</span>
                                        {comm.author_email ? (
                                            <span className="text-xs text-slate-400">&lt;{comm.author_email}&gt;</span>
                                        ) : (
                                            <span className="text-xs text-slate-500 italic">(E-posta yok)</span>
                                        )}
                                        {comm.blog && (
                                            <span className="text-xs font-medium text-site-accent">@{comm.blog.title_tr}</span>
                                        )}
                                        <span className="text-slate-500">•</span>
                                        <span className="text-xs text-slate-400">{formatTurkishDateTime(comm.created_at)}</span>
                                    </div>
                                    <p className="text-slate-200 mt-1 leading-relaxed">
                                        "{comm.content}"
                                    </p>
                                </div>
                                <button
                                    onClick={() => handleQuickApprove(comm.id)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition-colors shrink-0 self-end sm:self-center"
                                >
                                    <CheckCircle className="w-4 h-4" />
                                    <span>Hemen Onayla</span>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recent Section Grid */}
            {isAdminOrAbove && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 font-sans">
                {/* Recent Contacts */}
                <div className="p-5 rounded-2xl border border-site-border bg-site-card flex flex-col justify-between shadow-sm">
                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2.5 border-b border-site-border">
                            <h2 className="text-base font-bold text-white flex items-center gap-2">
                                Son Gelen İletişim Mesajları
                            </h2>
                            <Link
                                href={`/${adminPrefix}/contacts`}
                                className="text-xs font-semibold text-site-accent hover:underline flex items-center gap-1"
                            >
                                <span>Tümünü Gör</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        {recentContacts.length === 0 ? (
                            <div className="text-sm text-slate-400 text-center py-8">
                                Henüz gelen bir mesaj bulunmuyor.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {recentContacts.map((c) => (
                                    <div
                                        key={c.id}
                                        className="p-3.5 rounded-xl border border-site-border/70 bg-site-bg/60 flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                                <span className="text-sm font-bold text-white truncate">
                                                    {c.name}
                                                </span>
                                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                                    c.is_read
                                                        ? 'bg-slate-800 text-slate-400'
                                                        : 'bg-site-accent/15 text-site-accent border border-site-accent/30 font-semibold'
                                                }`}>
                                                    {c.is_read ? 'Okundu' : 'Yeni'}
                                                </span>
                                            </div>
                                            <div className="text-xs text-site-accent font-medium truncate mb-1">
                                                {c.subject}
                                            </div>
                                            <div className="text-xs text-slate-300 line-clamp-1 leading-relaxed">
                                                {c.message}
                                            </div>
                                        </div>
                                        <div className="text-xs text-slate-400 shrink-0 pt-0.5 whitespace-nowrap">
                                            {formatTurkishDateTime(c.created_at)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Recent Projects */}
                <div className="p-5 rounded-2xl border border-site-border bg-site-card flex flex-col justify-between shadow-sm">
                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2.5 border-b border-site-border">
                            <h2 className="text-base font-bold text-white flex items-center gap-2">
                                Son Projeler
                            </h2>
                            <Link
                                href={`/${adminPrefix}/projects`}
                                className="text-xs font-semibold text-site-accent hover:underline flex items-center gap-1"
                            >
                                <span>Tümünü Gör</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        <div className="space-y-3">
                            {recentProjects.map((proj) => (
                                <div
                                    key={proj.id}
                                    className="p-3.5 rounded-xl border border-site-border/70 bg-site-bg/60 flex items-center justify-between gap-3"
                                >
                                    <div className="min-w-0">
                                        <div className="text-sm font-bold text-white truncate">
                                            {proj.title_tr}
                                        </div>
                                        <div className="text-xs text-slate-300 line-clamp-1 mt-0.5 leading-relaxed">
                                            {proj.description_tr}
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 text-xs rounded-full bg-slate-900 border border-site-border text-site-accent font-medium shrink-0">
                                        {proj.category}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            )}
        </AdminLayout>
    );
}
