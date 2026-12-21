import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Home, UserRound, Briefcase, BookOpen, Mail, Ellipsis, Code, History, ShieldCheck } from 'lucide-react';

const sections = ['hero', 'about', 'skills', 'projects', 'experiences', 'blog', 'contact'];
const primaryItems = [
    { id: 'hero', tr: 'Ana Sayfa', en: 'Home', icon: Home },
    { id: 'about', tr: 'Hakkımda', en: 'About', icon: UserRound },
    { id: 'projects', tr: 'Projeler', en: 'Projects', icon: Briefcase },
    { id: 'articles', tr: 'Blog', en: 'Blog', icon: BookOpen },
    { id: 'contact', tr: 'İletişim', en: 'Contact', icon: Mail },
];
const extraItems = [
    { id: 'skills', tr: 'Yetenekler', en: 'Skills', icon: Code },
    { id: 'experiences', tr: 'Deneyimler', en: 'Experience', icon: History },
    { id: 'blog', tr: 'Son yazılar', en: 'Latest posts', icon: BookOpen },
];

function initialSection(url) {
    const hash = url.split('#')[1];
    return sections.includes(hash) ? hash : 'hero';
}

export default function MobileBottomNavigation({ lang, privacyActive }) {
    const { component, url } = usePage();
    const isHome = component === 'Home';
    const isTr = lang !== 'en';
    const homeUrl = isTr ? '/' : '/?lang=en';
    const [section, setSection] = useState(() => initialSection(url));
    const [open, setOpen] = useState(false);
    const navRef = useRef(null);
    const moreRef = useRef(null);
    const panelId = useId();

    const active = isHome ? section : ['Blogs', 'BlogDetail'].includes(component) ? 'articles' : component === 'Privacy' ? 'privacy' : null;
    const moreItems = privacyActive
        ? [...extraItems, { id: 'privacy', tr: 'Gizlilik', en: 'Privacy', icon: ShieldCheck }]
        : extraItems;
    const moreActive = moreItems.some((item) => item.id === active);

    useEffect(() => {
        if (!isHome) return;
        const mobile = window.matchMedia('(width < 48rem)');
        let frame = 0;
        const update = () => {
            frame = 0;
            if (!mobile.matches) return;
            // Match the existing sticky header and section scroll margins.
            let current = 'hero';
            for (const id of sections) {
                const element = document.getElementById(id);
                if (element && element.getBoundingClientRect().top <= 160) current = id;
            }
            setSection(current);
        };
        const schedule = () => {
            if (mobile.matches && !frame) frame = window.requestAnimationFrame(update);
        };
        schedule();
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        window.addEventListener('hashchange', schedule);
        mobile.addEventListener('change', schedule);
        return () => {
            window.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            window.removeEventListener('hashchange', schedule);
            mobile.removeEventListener('change', schedule);
            if (frame) window.cancelAnimationFrame(frame);
        };
    }, [isHome, url]);

    useEffect(() => {
        if (!open) return;
        const dismiss = (event) => {
            if (!navRef.current?.contains(event.target)) setOpen(false);
        };
        const escape = (event) => {
            if (event.key === 'Escape') {
                setOpen(false);
                moreRef.current?.focus();
            }
        };
        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);

    const renderItem = (item, extra = false) => {
        const { id, icon: Icon } = item;
        const isSection = sections.includes(id);
        const href = id === 'articles' ? (isTr ? '/blog' : '/blog?lang=en')
            : id === 'privacy' ? (isTr ? '/gizlilik' : '/privacy')
                : homeUrl + '#' + id;
        const selected = active === id;
        const ItemLink = isHome && isSection ? 'a' : Link;
        const className = extra
            ? 'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium'
            : 'flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg py-1 text-[10px] leading-tight font-medium text-center';
        return (
            <ItemLink
                key={id}
                href={isHome && isSection ? '#' + id : href}
                aria-current={selected ? (isSection || component === 'BlogDetail' ? 'location' : 'page') : undefined}
                className={className + ' focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-site-accent ' + (selected ? 'bg-site-accent/10 text-site-accent' : 'text-site-muted hover:text-site-text')}
                onClick={() => setOpen(false)}
            >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span>{isTr ? item.tr : item.en}</span>
            </ItemLink>
        );
    };

    return (
        <nav
            ref={navRef}
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }}
            aria-label={isTr ? 'Mobil ana menü' : 'Mobile main navigation'}
            className="public-mobile-navigation fixed inset-x-0 bottom-0 z-40 border-t border-site-border bg-site-card md:hidden"
        >
            <div className="grid h-16 grid-cols-6 gap-0.5 px-1 py-1">
                {primaryItems.map((item) => renderItem(item))}
                <button
                    ref={moreRef}
                    type="button"
                    aria-expanded={open}
                    aria-current={moreActive && !open ? 'true' : undefined}
                    aria-controls={panelId}
                    className={'flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg py-1 text-[10px] leading-tight font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-site-accent ' + (moreActive || open ? 'bg-site-accent/10 text-site-accent' : 'text-site-muted hover:text-site-text')}
                    onClick={() => setOpen((previous) => !previous)}
                >
                    <Ellipsis className="size-5 shrink-0" aria-hidden="true" />
                    <span>{isTr ? 'Diğer' : 'More'}</span>
                </button>
            </div>
            <div
                id={panelId}
                hidden={!open}
                className="public-mobile-navigation-panel absolute bottom-full right-2 mb-2 w-56 overflow-y-auto rounded-xl border border-site-border bg-site-card p-2 shadow-xl"
            >
                {moreItems.map((item) => renderItem(item, true))}
            </div>
        </nav>
    );
}
