import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ArrowUp, Smartphone } from 'lucide-react';
import SocialIcon from './SocialIcon';
import PwaInstallPrompt from './PwaInstallPrompt';
import CookieConsent from './CookieConsent';
import MobileBottomNavigation from './MobileBottomNavigation';

export default function Footer({ profile, lang, socials = [] }) {
    const { dbHealth, privacyActive = true } = usePage().props;
    const isTr = lang === 'tr';

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <footer className="public-footer border-t border-site-border bg-site-card/90 mt-16">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-center sm:text-left space-y-1.5">
                    <p className="text-sm text-site-text/90 font-medium">
                        &copy; {new Date().getFullYear()} {profile?.name || 'Mahmut Tüysüz'}. {isTr ? 'Tüm hakları saklıdır.' : 'All rights reserved.'}
                    </p>
                    <p className="text-xs sm:text-sm text-site-muted font-mono">
                        PHP Laravel, React, Inertia.js, Tailwind CSS &amp; {dbHealth?.label || 'MariaDB'} {isTr ? 'ile geliştirildi.' : 'powered.'}
                    </p>
                    {privacyActive && (
                        <Link
                            href={isTr ? '/gizlilik' : '/privacy'}
                            prefetch
                            className="inline-flex text-xs font-mono text-site-muted hover:text-site-accent transition-colors"
                        >
                            {isTr ? 'Gizlilik' : 'Privacy'}
                        </Link>
                    )}
                    <CookieConsent lang={lang} />
                </div>

                <div className="flex items-center gap-4">
                    {socials && socials.length > 0 && (
                        <div className="flex items-center gap-2">
                            {socials.map((social) => (
                                <a
                                    key={social.id}
                                    href={social.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={social.name}
                                    title={social.name}
                                    className="p-1.5 rounded-lg border border-site-border bg-site-card text-site-muted hover:text-site-accent hover:border-site-accent/50 transition-all inline-flex items-center justify-center"
                                >
                                    <SocialIcon
                                        name={social.name}
                                        iconType={social.icon_type}
                                        iconValue={social.icon_value}
                                        className="w-4 h-4"
                                    />
                                </a>
                            ))}
                        </div>
                    )}
                    <PwaInstallPrompt
                        lang={lang}
                        renderTrigger={({ canInstall, onInstall }) =>
                            canInstall ? (
                                <button
                                    type="button"
                                    onClick={onInstall}
                                    aria-label={isTr ? 'Uygulamayı Yükle' : 'Install App'}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-site-accent/40 bg-site-accent/10 text-xs font-mono text-site-accent hover:bg-site-accent hover:text-slate-950 transition-colors cursor-pointer"
                                >
                                    <Smartphone className="w-3.5 h-3.5" />
                                    <span>{isTr ? 'Uygulamayı Yükle' : 'Install App'}</span>
                                </button>
                            ) : null
                        }
                    />
                    <button
                        onClick={scrollToTop}
                        aria-label="Scroll to top"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-site-border bg-site-card text-xs font-mono text-site-muted hover:text-site-accent hover:border-site-accent transition-colors"
                    >
                        <span>{isTr ? 'Yukarı' : 'Top'}</span>
                        <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
            <MobileBottomNavigation lang={lang} privacyActive={privacyActive} />
        </footer>
    );
}
