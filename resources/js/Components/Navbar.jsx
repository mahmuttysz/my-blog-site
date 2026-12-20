import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Menu, X, Terminal } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

export default function Navbar({ lang, setLang }) {
    const [mobileOpen, setMobileOpen] = useState(false);

    const navItems = [
        { href: '#about', tr: 'Hakkımda', en: 'About' },
        { href: '#skills', tr: 'Yetenekler', en: 'Skills' },
        { href: '#projects', tr: 'Projeler', en: 'Projects' },
        { href: '#experiences', tr: 'Deneyimler', en: 'Experience' },
        { href: '#blog', tr: 'Blog', en: 'Blog' },
        { href: '#contact', tr: 'İletişim', en: 'Contact' },
    ];

    const handleScroll = (e, href) => {
        e.preventDefault();
        setMobileOpen(false);
        const element = document.querySelector(href);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
            return;
        }
        router.visit(`${lang === 'en' ? '/?lang=en' : '/'}${href === '#hero' ? '' : href}`);
    };

    return (
        <header className="sticky top-0 z-50 backdrop-blur-md bg-site-bg/90 border-b border-site-border">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                {/* Logo */}
                <a 
                    href="#hero" 
                    onClick={(e) => handleScroll(e, '#hero')}
                    className="flex items-center gap-2 text-site-text font-mono text-sm sm:text-base font-bold tracking-tight hover:text-site-accent transition-colors min-w-0"
                >
                    <span className="p-1.5 rounded-lg bg-site-accent/10 border border-site-accent/30 text-site-accent shrink-0">
                        <Terminal className="w-4 h-4" />
                    </span>
                    <span className="truncate">mahmuttuysuz<span className="text-site-accent">.net</span></span>
                </a>

                {/* Desktop Nav */}
                <nav className="hidden md:flex items-center gap-6">
                    {navItems.map((item) => (
                        <a
                            key={item.href}
                            href={item.href}
                            onClick={(e) => handleScroll(e, item.href)}
                            className="text-sm font-medium text-site-muted hover:text-site-accent transition-colors"
                        >
                            {lang === 'tr' ? item.tr : item.en}
                        </a>
                    ))}
                </nav>

                {/* Right Actions: Lang Switcher, Theme Toggle & CTA */}
                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                    {/* Theme Toggle Button */}
                    <ThemeToggle />

                    {/* Language Switcher */}
                    <div className="flex items-center border border-site-border bg-site-card rounded-md p-0.5 text-xs font-semibold">
                        <button
                            onClick={() => setLang('tr')}
                            className={`px-2.5 py-1 rounded transition-colors ${
                                lang === 'tr'
                                    ? 'bg-site-accent text-slate-950 font-bold'
                                    : 'text-site-muted hover:text-site-text'
                            }`}
                        >
                            TR
                        </button>
                        <button
                            onClick={() => setLang('en')}
                            className={`px-2.5 py-1 rounded transition-colors ${
                                lang === 'en'
                                    ? 'bg-site-accent text-slate-950 font-bold'
                                    : 'text-site-muted hover:text-site-text'
                            }`}
                        >
                            EN
                        </button>
                    </div>

                    {/* Mobile Menu Toggle */}
                    <button
                        onClick={() => setMobileOpen(!mobileOpen)}
                        aria-label="Toggle menu"
                        className="md:hidden p-2 rounded-md border border-site-border text-site-muted hover:text-site-text"
                    >
                        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile Dropdown */}
            {mobileOpen && (
                <div className="md:hidden border-b border-site-border bg-site-card/95 backdrop-blur-lg px-4 py-4 space-y-3">
                    {navItems.map((item) => (
                        <a
                            key={item.href}
                            href={item.href}
                            onClick={(e) => handleScroll(e, item.href)}
                            className="block text-sm font-medium text-site-muted hover:text-site-accent py-1.5 transition-colors"
                        >
                            {lang === 'tr' ? item.tr : item.en}
                        </a>
                    ))}
                    <div className="pt-2 border-t border-site-border flex items-center justify-between">
                        <span className="text-xs text-site-muted">Görünüm Teması</span>
                        <ThemeToggle showLabel />
                    </div>
                </div>
            )}
        </header>
    );
}
