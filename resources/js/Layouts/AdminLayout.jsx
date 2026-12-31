import React, { useState, useEffect } from 'react';
import { Link, usePage, router, Head } from '@inertiajs/react';
import {
    LayoutDashboard,
    FolderGit2,
    Briefcase,
    BookOpen,
    Mail,
    MessageSquareText,
    Settings,
    LogOut,
    ExternalLink,
    Menu,
    X,
    Terminal,
    CheckCircle2,
    AlertCircle,
    ShieldCheck,
    User,
    Share2,
    Server,
    Sparkles,
    Inbox,
    Users,
    Smartphone,
} from 'lucide-react';
import ThemeToggle from '../Components/ThemeToggle';
import PwaInstallPrompt from '../Components/PwaInstallPrompt';
import AdminAiChat from '../Components/AdminAiChat';

export default function AdminLayout({ children, title, fullWidth = false, noScroll = false }) {
    const page = usePage();
    const { auth, unreadContactsCount, unreadMailboxCount, pendingCommentsCount, blockedBotsCount, flash, adminPrefix = 'admin', dbHealth } = page.props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [dismissedFlash, setDismissedFlash] = useState({});
    const [isNavigating, setIsNavigating] = useState(false);

    // Reset dismissed state on every new Inertia response (even if flash message text is identical)
    useEffect(() => {
        setDismissedFlash({});
    }, [flash]);

    useEffect(() => {
        const removeStart = router.on('start', (event) => {
            if (!event.detail?.visit?.prefetch) {
                setIsNavigating(true);
            }
        });
        const stopNavigating = () => setIsNavigating(false);
        const removeFinish = router.on('finish', stopNavigating);
        const removeCancel = router.on('cancel', stopNavigating);
        const removeError = router.on('error', stopNavigating);

        return () => {
            removeStart();
            removeFinish();
            removeCancel();
            removeError();
        };
    }, []);

    const dismissAlert = (type) => {
        setDismissedFlash((prev) => ({ ...prev, [type]: true }));
    };

    const currentUrl = (page.url || window.location.pathname).split('?')[0];

    const role = auth?.user?.role || 'editor';
    const isSuperAdmin = role === 'superadmin';
    const isAdminOrAbove = isSuperAdmin || role === 'admin';

    const navItems = [
        { href: `/${adminPrefix}/dashboard`, label: 'Genel Bakış', icon: LayoutDashboard },
        ...(isAdminOrAbove ? [
            { href: `/${adminPrefix}/projects`, label: 'Projeler', icon: FolderGit2 },
            { href: `/${adminPrefix}/experiences`, label: 'Deneyimler', icon: Briefcase },
        ] : []),
        { href: `/${adminPrefix}/blogs`, label: 'Blog Yazıları', icon: BookOpen },
        ...(isAdminOrAbove ? [
            { href: `/${adminPrefix}/socials`, label: 'Sosyal Medya', icon: Share2 },
            {
                href: `/${adminPrefix}/comments`,
                label: 'Yorumlar & Onay',
                icon: MessageSquareText,
                badge: pendingCommentsCount > 0 ? `${pendingCommentsCount} onay bekliyor` : null,
                badgeColor: 'bg-amber-500/20 text-amber-400 border border-amber-500/40',
            },
            {
                href: `/${adminPrefix}/contacts`,
                label: 'İletişim Mesajları',
                icon: Mail,
                badge: unreadContactsCount > 0 ? `${unreadContactsCount} yeni` : null,
                badgeColor: 'bg-site-accent/20 text-site-accent border border-site-accent/40',
            },
        ] : []),
        ...(isSuperAdmin ? [
            {
                href: `/${adminPrefix}/mailbox`,
                label: 'Gelen Kutusu (Mailbox)',
                icon: Inbox,
                badge: unreadMailboxCount > 0 ? `${unreadMailboxCount} yeni` : null,
                badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
            },
        ] : []),
        ...(isAdminOrAbove ? [
            {
                href: `/${adminPrefix}/logs`,
                label: 'Sistem Logları',
                icon: ShieldCheck,
                badge: blockedBotsCount > 0 ? `${blockedBotsCount} bot` : null,
                badgeColor: 'bg-rose-500/20 text-rose-400 border border-rose-500/40',
            },
        ] : []),
        ...(isSuperAdmin ? [
            { href: `/${adminPrefix}/ai-settings`, label: 'AI Ayarları', icon: Sparkles },
            { href: `/${adminPrefix}/mail-settings`, label: 'E-posta Sunucusu', icon: Server },
            { href: `/${adminPrefix}/users`, label: 'Kullanıcılar', icon: Users },
        ] : []),
        ...(isAdminOrAbove ? [
            { href: `/${adminPrefix}/settings`, label: 'Site & Profil Ayarları', icon: Settings },
        ] : []),
    ];

    const handleLogout = () => {
        router.post(`/${adminPrefix}/logout`);
    };

    return (
        <div className={`min-h-screen ${noScroll ? 'md:h-screen md:overflow-hidden' : ''} bg-site-bg text-site-text font-sans flex flex-col md:flex-row antialiased`}>
            <Head>
                <title>{title ? `${title} | Yönetim Paneli` : 'Yönetim Paneli | Mahmut Tüysüz'}</title>
                <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
                <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet" />
                <meta name="bingbot" content="noindex, nofollow, noarchive, nosnippet" />
                <meta name="yandex" content="noindex, nofollow, noarchive, nosnippet" />
            </Head>

            {/* Mobile Header */}
            <div className="md:hidden flex items-center justify-between p-4 bg-site-card border-b border-site-border">
                <Link href={`/${adminPrefix}/dashboard`} className="flex items-center gap-2 font-mono font-bold text-site-text">
                    <span className="p-1 rounded bg-site-accent/10 border border-site-accent/30 text-site-accent">
                        <Terminal className="w-4 h-4" />
                    </span>
                    <span>MT Admin</span>
                </Link>
                <div className="flex items-center gap-2">
                    <ThemeToggle />
                    <button
                        onClick={() => setMobileOpen(!mobileOpen)}
                        aria-label="Toggle menu"
                        className="p-1.5 rounded-lg border border-site-border text-site-muted hover:text-site-text"
                    >
                        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Sidebar */}
            <aside
                className={`fixed md:sticky top-0 left-0 z-40 h-dvh w-64 lg:w-72 bg-site-card border-r border-site-border flex flex-col transition-transform duration-200 md:translate-x-0 ${
                    mobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                {/* Sidebar Top: Logo */}
                <div className="h-16 flex items-center gap-3 px-6 border-b border-site-border font-sans shrink-0">
                    <span className="p-2 rounded-lg bg-site-accent/15 border border-site-accent/30 text-site-accent">
                        <Terminal className="w-5 h-5" />
                    </span>
                    <div>
                        <div className="text-sm font-bold text-white leading-tight">
                            Mahmut Tüysüz
                        </div>
                        <div className="text-xs font-semibold text-site-accent tracking-wider font-sans">
                            YÖNETİM PANELİ
                        </div>
                    </div>
                </div>

                {/* Nav Items (Scrollable on short/mobile screens) */}
                <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-1.5 font-sans">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentUrl.startsWith(item.href);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                prefetch
                                cacheFor="30s"
                                onClick={() => setMobileOpen(false)}
                                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.98] ${
                                    isActive
                                        ? 'bg-site-accent text-slate-950 font-semibold shadow-md shadow-site-accent/20'
                                        : 'text-slate-300 hover:text-white hover:bg-slate-850/80'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span className="leading-snug break-words">{item.label}</span>
                                </div>
                                {item.badge && (
                                    <span
                                        className={`px-2 py-0.5 text-xs rounded-full font-medium whitespace-nowrap shrink-0 ${
                                            isActive
                                                ? 'bg-slate-950 text-site-accent font-bold'
                                                : item.badgeColor
                                        }`}
                                    >
                                        {item.badge}
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                {/* Sidebar Bottom: User & Live Site & Logout */}
                <div className="p-4 border-t border-site-border space-y-2.5 bg-slate-950/40 font-sans shrink-0">
                    <PwaInstallPrompt
                        lang="tr"
                        storageKey="admin_pwa_install_dismissed_at"
                        appName="MT Admin"
                        title="Yönetim Panelini Yükle"
                        description="Admin panelini ayrı bir mobil uygulama olarak ana ekranınıza ekleyin."
                        renderTrigger={({ canInstall, onInstall }) =>
                            canInstall ? (
                                <button
                                    type="button"
                                    onClick={onInstall}
                                    className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-site-accent bg-site-accent/10 border border-site-accent/30 hover:bg-site-accent hover:text-slate-950 transition-all cursor-pointer"
                                >
                                    <Smartphone className="w-3.5 h-3.5" />
                                    <span>Admin Uygulamasını Yükle</span>
                                </button>
                            ) : null
                        }
                    />
                    <a
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-site-accent hover:bg-site-card transition-colors"
                    >
                        <span>Siteyi Görüntüle</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <Link
                        href={`/${adminPrefix}/profile`}
                        prefetch
                        cacheFor="30s"
                        className="block px-3.5 py-2.5 rounded-lg bg-site-bg border border-site-border/80 hover:border-site-accent/60 transition-all duration-150 active:scale-[0.99] group"
                    >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                            <div className="flex items-center gap-2 min-w-0">
                                <User className="w-4 h-4 text-site-accent shrink-0" />
                                <span className="text-sm font-semibold text-white group-hover:text-site-accent truncate transition-colors">
                                    {auth?.user?.name || 'Admin'}
                                </span>
                            </div>
                            <span className="text-[11px] font-mono text-site-accent">Profil</span>
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                            {auth?.user?.username ? `@${auth.user.username} · ` : ''}{auth?.user?.email || 'admin@mahmuttuysuz.net'}
                        </div>
                    </Link>

                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-all"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Güvenli Çıkış</span>
                    </button>
                </div>
            </aside>

            {/* Backdrop for mobile */}
            {mobileOpen && (
                <div
                    onClick={() => setMobileOpen(false)}
                    className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
                />
            )}

            {/* Main Area */}
            <div className={`flex-1 flex flex-col min-w-0 font-sans ${noScroll ? 'md:h-screen md:overflow-hidden' : ''}`}>
                {/* Top Bar */}
                <header className="relative min-h-14 sm:h-16 px-4 sm:px-6 py-2.5 sm:py-0 border-b border-site-border bg-site-card/50 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 overflow-hidden">
                    {isNavigating && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-site-accent/20">
                            <div className="h-full w-1/3 bg-site-accent animate-progressSlide" />
                        </div>
                    )}
                    <h1 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
                        {title || 'Yönetim Paneli'}
                    </h1>
                    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                        <div className="hidden md:flex items-center gap-3">
                            <ThemeToggle />
                            <div className="h-4 w-px bg-site-border" />
                        </div>
                        <div className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    dbHealth?.connected !== false
                                        ? 'bg-emerald-400 animate-pulse'
                                        : 'bg-rose-500'
                                }`}
                            />
                            <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                                {dbHealth?.label || 'Veritabanı'}{' '}
                                {dbHealth?.connected !== false ? 'Bağlı' : 'Bağlantı Hatası'}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <main className={`flex-1 w-full mx-auto p-3 sm:p-5 transition-opacity duration-150 ${isNavigating ? 'opacity-75' : 'opacity-100'} ${fullWidth ? 'max-w-[1700px]' : 'max-w-7xl'} ${noScroll ? 'md:flex md:flex-col md:min-h-0 md:overflow-hidden space-y-3' : 'space-y-4'}`}>
                    {/* Flash messages */}
                    {flash?.success && !dismissedFlash.success && (
                        <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between gap-3 shadow-sm animate-fadeIn">
                            <div className="flex items-center gap-3 min-w-0">
                                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                                <span className="font-medium break-words">{flash.success}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => dismissAlert('success')}
                                className="p-1.5 rounded-lg text-emerald-400 hover:text-white hover:bg-emerald-500/20 transition-colors shrink-0"
                                title="Bildirimi Kapat"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {flash?.warning && !dismissedFlash.warning && (
                        <div className="p-3.5 sm:p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-sm flex items-center justify-between gap-3 shadow-sm animate-fadeIn">
                            <div className="flex items-center gap-3 min-w-0">
                                <AlertCircle className="w-5 h-5 shrink-0 text-amber-400" />
                                <span className="font-medium break-words">{flash.warning}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => dismissAlert('warning')}
                                className="p-1.5 rounded-lg text-amber-400 hover:text-white hover:bg-amber-500/20 transition-colors shrink-0"
                                title="Bildirimi Kapat"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {flash?.error && !dismissedFlash.error && (
                        <div className="p-3.5 sm:p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm flex items-center justify-between gap-3 shadow-sm animate-fadeIn">
                            <div className="flex items-center gap-3 min-w-0">
                                <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
                                <span className="font-medium break-words">{flash.error}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => dismissAlert('error')}
                                className="p-1.5 rounded-lg text-rose-400 hover:text-white hover:bg-rose-500/20 transition-colors shrink-0"
                                title="Bildirimi Kapat"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    <div key={currentUrl} className={`animate-fadeIn ${noScroll ? 'md:flex md:flex-col md:flex-1 md:min-h-0 space-y-3' : 'space-y-4'}`}>
                        {children}
                    </div>
                </main>

                {/* Admin Footer */}
                <footer className="shrink-0 border-t border-site-border bg-site-card/60 backdrop-blur-md px-4 sm:px-6 py-2.5 sm:py-3 text-xs text-site-muted transition-colors">
                    <div className={`mx-auto w-full ${fullWidth ? 'max-w-[1700px]' : 'max-w-7xl'} flex flex-col sm:flex-row items-center justify-between gap-2.5`}>
                        {/* Left: Branding & Status */}
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1">
                            <span className="font-medium text-slate-300">
                                © {new Date().getFullYear()} <span className="text-white font-semibold">Mahmut Tüysüz</span>
                            </span>
                            <span className="text-site-border/80">•</span>
                            <span className="text-site-muted">Yönetim Paneli</span>
                            <span className="hidden md:inline text-site-border/80">•</span>
                            <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                Sistem Çevrimiçi
                            </span>
                        </div>

                        {/* Right: Quick Links & Info */}
                        <div className="flex items-center gap-3 text-xs">
                            <a
                                href="/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-slate-400 hover:text-site-accent transition-colors"
                            >
                                <span>Siteyi Görüntüle</span>
                                <ExternalLink className="w-3 h-3" />
                            </a>
                            <span className="text-site-border/80">•</span>
                            <Link
                                href={`/${adminPrefix}/mail-settings`}
                                prefetch
                                cacheFor="30s"
                                className="text-slate-400 hover:text-site-accent transition-colors hidden sm:inline"
                            >
                                E-posta Ayarları
                            </Link>
                            <span className="text-site-border/80 hidden sm:inline">•</span>
                            <Link
                                href={`/${adminPrefix}/logs`}
                                prefetch
                                cacheFor="30s"
                                className="text-slate-400 hover:text-site-accent transition-colors"
                            >
                                Sistem Logları
                            </Link>
                            <span className="text-site-border/80">•</span>
                            <span className="text-[10px] font-mono text-site-muted bg-site-bg px-1.5 py-0.5 rounded border border-site-border">
                                v1.0.0
                            </span>
                        </div>
                    </div>
                </footer>
            </div>

            {isSuperAdmin && <AdminAiChat adminPrefix={adminPrefix} />}
        </div>
    );
}
