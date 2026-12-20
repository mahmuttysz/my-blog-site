import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';

export default function TurnstileWidget({ onVerify, onError, deferUntilVisible = false }) {
    const { turnstile } = usePage().props;
    const containerRef = useRef(null);
    const widgetIdRef = useRef(null);
    const [visible, setVisible] = useState(!deferUntilVisible);

    const isEnabled = turnstile?.enabled && !!turnstile?.site_key;

    useEffect(() => {
        if (!isEnabled || visible || !containerRef.current) return;
        if (!('IntersectionObserver' in window)) {
            setVisible(true);
            return;
        }
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setVisible(true);
                observer.disconnect();
            }
        }, { rootMargin: '300px' });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, [isEnabled, visible]);

    useEffect(() => {
        if (!isEnabled || !visible || !containerRef.current) return;

        let cancelled = false;
        const scriptId = 'cf-turnstile-script';
        let script = document.getElementById(scriptId);
        let pollTimer = null;

        const renderWidget = () => {
            if (cancelled || !window.turnstile || !containerRef.current || widgetIdRef.current !== null) {
                return;
            }

            try {
                const isDark = document.documentElement.classList.contains('dark');
                widgetIdRef.current = window.turnstile.render(containerRef.current, {
                    sitekey: turnstile.site_key,
                    theme: isDark ? 'dark' : 'light',
                    size: 'flexible',
                    callback: (token) => {
                        if (onVerify) onVerify(token);
                    },
                    'error-callback': () => {
                        if (onError) onError();
                    },
                    'expired-callback': () => {
                        if (onVerify) onVerify('');
                    },
                });
            } catch (e) {
                console.error('Turnstile render error:', e);
            }
        };

        if (!script) {
            script = document.createElement('script');
            script.id = scriptId;
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.async = true;
            script.defer = true;
            script.addEventListener('load', renderWidget);
            document.head.appendChild(script);
        } else if (window.turnstile) {
            renderWidget();
        } else {
            script.addEventListener('load', renderWidget);
            pollTimer = setInterval(() => {
                if (window.turnstile) {
                    clearInterval(pollTimer);
                    renderWidget();
                }
            }, 150);
        }

        return () => {
            cancelled = true;
            if (pollTimer) clearInterval(pollTimer);
            if (script) script.removeEventListener('load', renderWidget);
            if (widgetIdRef.current !== null && window.turnstile) {
                try {
                    window.turnstile.remove(widgetIdRef.current);
                } catch (e) {}
                widgetIdRef.current = null;
            }
        };
    }, [isEnabled, visible, turnstile?.site_key]);

    if (!isEnabled) {
        return null;
    }

    return (
        <div className="pt-2">
            <div ref={containerRef} className={`cf-turnstile my-2${deferUntilVisible ? ' min-h-[65px]' : ''}`} />
        </div>
    );
}
