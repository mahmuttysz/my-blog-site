import './bootstrap';
import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = window.document.getElementsByTagName('title')[0]?.innerText || 'Mahmut Tüysüz';

createInertiaApp({
    title: (title) => title ? `${title} | Mahmut Tüysüz` : 'Mahmut Tüysüz | Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
    resolve: (name) => resolvePageComponent(`./Pages/${name}.jsx`, import.meta.glob('./Pages/**/*.jsx')),
    setup({ el, App, props }) {
        const root = createRoot(el);
        root.render(<App {...props} />);
    },
    progress: {
        color: '#38bdf8',
        showSpinner: true,
    },
});

// Register PWA Service Worker for Mobile & Desktop App Installation
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
