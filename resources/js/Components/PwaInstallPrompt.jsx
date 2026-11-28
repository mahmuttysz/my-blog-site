import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';

const DISMISS_STORAGE_KEY = 'pwa_install_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isStandaloneMode() {
    if (typeof window === 'undefined') {
        return false;
    }
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
    );
}

function isIosSafariBrowser() {
    if (typeof window === 'undefined') {
        return false;
    }
    const ua = window.navigator.userAgent || '';
    const isIos = /iphone|ipad|ipod/i.test(ua);
    const isOtherIosBrowser = /crios|fxios|edgios|opios/i.test(ua);
    return isIos && !isOtherIosBrowser;
}

function isDismissedRecently(storageKey) {
    try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) {
            return false;
        }
        const timestamp = Number(raw);
        return Number.isFinite(timestamp) && Date.now() - timestamp < DISMISS_TTL_MS;
    } catch {
        return false;
    }
}

export default function PwaInstallPrompt({
    lang = 'tr',
    renderTrigger = null,
    storageKey = DISMISS_STORAGE_KEY,
    title = null,
    description = null,
    appName = 'Mahmut Tüysüz',
}) {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [isIosSafari, setIsIosSafari] = useState(false);
    const [isStandalone, setIsStandalone] = useState(true);
    const [showBanner, setShowBanner] = useState(false);
    const [showIosGuide, setShowIosGuide] = useState(false);

    const isTr = lang === 'tr';

    useEffect(() => {
        const standalone = isStandaloneMode();
        setIsStandalone(standalone);
        if (standalone) {
            return;
        }

        const ios = isIosSafariBrowser();
        setIsIosSafari(ios);
        if (ios && !isDismissedRecently(storageKey)) {
            setShowBanner(true);
        }

        const handleBeforeInstallPrompt = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
            if (!isDismissedRecently(storageKey)) {
                setShowBanner(true);
            }
        };

        const handleAppInstalled = () => {
            setDeferredPrompt(null);
            setShowBanner(false);
            setShowIosGuide(false);
            setIsStandalone(true);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, [storageKey]);

    const handleInstallClick = async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            setDeferredPrompt(null);
            if (outcome === 'accepted') {
                setShowBanner(false);
            }
            return;
        }

        if (isIosSafari) {
            setShowIosGuide((prev) => !prev);
        }
    };

    const handleDismiss = () => {
        setShowBanner(false);
        setShowIosGuide(false);
        try {
            localStorage.setItem(storageKey, String(Date.now()));
        } catch {
            // Ignore storage errors in private mode
        }
    };

    const canInstall = !isStandalone && (Boolean(deferredPrompt) || isIosSafari);

    return (
        <>
            {renderTrigger ? renderTrigger({ canInstall, onInstall: handleInstallClick }) : null}

            {canInstall && showBanner && (
                <div
                    role="dialog"
                    aria-label={title || (isTr ? 'Uygulamayı Yükle' : 'Install App')}
                    className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-96 z-50 rounded-2xl border border-site-border bg-site-card/95 backdrop-blur-lg shadow-2xl p-4"
                >
                    <div className="flex items-start gap-3">
                        <img
                            src="/icons/icon-192.png"
                            alt={appName}
                            className="w-11 h-11 rounded-xl border border-site-border shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-site-text truncate flex items-center gap-1.5">
                                    <Smartphone className="w-4 h-4 text-site-accent shrink-0" />
                                    <span>{title || (isTr ? 'Mobil Uygulama Olarak Yükle' : 'Install as Mobile App')}</span>
                                </h3>
                                <button
                                    type="button"
                                    onClick={handleDismiss}
                                    aria-label={isTr ? 'Kapat' : 'Close'}
                                    className="p-1 rounded-lg text-site-muted hover:text-site-text hover:bg-site-border/40 transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <p className="text-xs text-site-muted mt-1 leading-relaxed">
                                {description || (isTr
                                    ? 'Ana ekranınıza ekleyerek hızlı erişim ve tam ekran uygulama deneyimi elde edin.'
                                    : 'Add to your home screen for quick access and a full-screen app experience.')}
                            </p>

                            {deferredPrompt && (
                                <button
                                    type="button"
                                    onClick={handleInstallClick}
                                    className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-site-accent text-slate-950 font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>{isTr ? 'Uygulamayı Yükle' : 'Install App'}</span>
                                </button>
                            )}

                            {!deferredPrompt && isIosSafari && (
                                <div className="mt-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setShowIosGuide((prev) => !prev)}
                                        className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-site-accent text-slate-950 font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>{isTr ? 'Nasıl Yüklenir?' : 'How to Install?'}</span>
                                    </button>
                                    {showIosGuide && (
                                        <ol className="mt-2.5 space-y-1.5 text-xs text-site-muted bg-site-bg/70 border border-site-border rounded-lg p-2.5">
                                            <li className="flex items-center gap-2">
                                                <Share className="w-3.5 h-3.5 text-site-accent shrink-0" />
                                                <span>
                                                    {isTr
                                                        ? '1. Alt menüden Paylaş simgesine dokunun.'
                                                        : '1. Tap the Share icon in Safari.'}
                                                </span>
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <PlusSquare className="w-3.5 h-3.5 text-site-accent shrink-0" />
                                                <span>
                                                    {isTr
                                                        ? '2. "Ana Ekrana Ekle" seçeneğini seçin.'
                                                        : '2. Select "Add to Home Screen".'}
                                                </span>
                                            </li>
                                        </ol>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
