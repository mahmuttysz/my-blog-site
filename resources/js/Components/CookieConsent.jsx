import React, { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { getAnalyticsConsent, setAnalyticsConsent } from '../utils/analytics';

export default function CookieConsent({ lang }) {
    const { analytics } = usePage().props;
    const [consent, setConsent] = useState(getAnalyticsConsent);
    const [open, setOpen] = useState(false);
    const isTr = lang !== 'en';

    useEffect(() => {
        const update = () => { setConsent(getAnalyticsConsent()); setOpen(false); };
        window.addEventListener('portfolio:analytics-consent', update);
        return () => window.removeEventListener('portfolio:analytics-consent', update);
    }, []);

    if (!analytics?.enabled) return null;

    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className="ml-3 text-xs font-mono text-site-muted hover:text-site-accent">
                {isTr ? 'Çerez tercihleri' : 'Cookie preferences'}
            </button>
            {(!consent || open) && (
                <aside aria-label={isTr ? 'Çerez tercihleri' : 'Cookie preferences'}
                    className="fixed top-4 left-4 right-4 sm:top-auto sm:bottom-6 sm:right-auto sm:w-96 z-[60] rounded-2xl border border-site-border bg-site-card p-4 shadow-2xl text-left">
                    <h2 className="font-semibold text-site-text">{isTr ? 'Çerez tercihleri' : 'Cookie preferences'}</h2>
                    <p className="mt-2 text-sm text-site-muted">
                        {isTr ? 'Zorunlu çerezler sitenin çalışması içindir. İzin verirseniz Google Analytics ile ziyaret ve içerik etkileşimlerini ölçeriz. Reddetmeniz siteyi kullanmanızı engellemez.' : 'Essential cookies support site functionality. With your permission, Google Analytics measures visits and content interactions. You can decline and still use the site.'}
                    </p>
                    <Link href={isTr ? '/gizlilik' : '/privacy'} className="mt-2 inline-block text-sm text-site-accent underline">
                        {isTr ? 'Gizlilik politikası' : 'Privacy notice'}
                    </Link>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setAnalyticsConsent('denied')} className="rounded-lg border border-site-border bg-site-bg px-3 py-2 text-sm font-semibold text-site-text">
                            {isTr ? 'Reddet' : 'Decline'}
                        </button>
                        <button type="button" onClick={() => setAnalyticsConsent('granted')} className="rounded-lg border border-site-border bg-site-bg px-3 py-2 text-sm font-semibold text-site-text">
                            {isTr ? 'Kabul et' : 'Accept'}
                        </button>
                    </div>
                </aside>
            )}
        </>
    );
}
