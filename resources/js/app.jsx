import './bootstrap';
import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/react';
import { initializeAnalytics } from './utils/analytics';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

createInertiaApp({
    title: (title) => title ? (title.includes(' | ') ? title : `${title} | Mahmut Tüysüz`) : 'Mahmut Tüysüz | Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
    serverHead: true,
    resolve: (name) => resolvePageComponent(`./Pages/${name}.jsx`, import.meta.glob('./Pages/**/*.jsx')),
    setup({ el, App, props }) {
        initializeAnalytics(router, props.initialPage);
        const setPageLanguage = (page) => {
            document.documentElement.lang = page.props.initialLang === 'en' ? 'en' : 'tr';
        };
        setPageLanguage(props.initialPage);
        router.on('navigate', (event) => setPageLanguage(event.detail.page));
        const root = createRoot(el);
        root.render(<App {...props} />);
    },
    progress: {
        delay: 300,
        color: '#38bdf8',
        showSpinner: false,
    },
});

// Register PWA Service Worker for Mobile & Desktop App Installation
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        const swMeta = document.querySelector('meta[name="pwa-sw"]');
        const swUrl = swMeta?.getAttribute('content') || '/sw.js';
        const swScope = swMeta?.getAttribute('data-scope') || '/';
        navigator.serviceWorker.register(swUrl, { scope: swScope }).catch(() => {});
    });
}
