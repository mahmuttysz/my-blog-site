// Service Worker for Mahmut Tüysüz Portfolio & Blog PWA
const CACHE_NAME = 'mt-pwa-v2';
const PRECACHE_ASSETS = [
    '/',
    '/manifest.json',
    '/favicon.ico',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/apple-touch-icon.png',
];

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="tr" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0b0f19">
    <title>Çevrimdışı | Mahmut Tüysüz</title>
    <style>
        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #0b0f19;
            color: #e2e8f0;
            font-family: system-ui, -apple-system, sans-serif;
            padding: 1.5rem;
            text-align: center;
        }
        .card {
            max-width: 24rem;
            padding: 2rem;
            border-radius: 1rem;
            background: #111827;
            border: 1px solid #1e293b;
        }
        h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
        p { font-size: 0.9rem; color: #94a3b8; margin: 0 0 1.25rem; line-height: 1.5; }
        button {
            background: #0284c7;
            color: #fff;
            border: 0;
            border-radius: 0.5rem;
            padding: 0.625rem 1.25rem;
            font-weight: 600;
            cursor: pointer;
        }
    </style>
</head>
<body>
    <div class="card">
        <h1>İnternet Bağlantısı Yok</h1>
        <p>Şu anda çevrimdışısınız. Bağlantınız geri geldiğinde sayfayı yenileyebilirsiniz.</p>
        <button onclick="window.location.reload()">Tekrar Dene</button>
    </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(PRECACHE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys.map((key) => {
                        if (key !== CACHE_NAME) {
                            return caches.delete(key);
                        }
                        return Promise.resolve();
                    })
                )
            )
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') {
        return;
    }

    const url = new URL(event.request.url);

    // Only handle same-origin HTTP(S) requests
    if (url.origin !== self.location.origin) {
        return;
    }

    // Bypass Inertia XHR, JSON, admin, API, and Livewire requests
    if (
        event.request.headers.get('X-Inertia') ||
        event.request.headers.get('Accept')?.includes('application/json') ||
        url.pathname.startsWith('/admin') ||
        url.pathname.startsWith('/api') ||
        url.pathname.startsWith('/livewire') ||
        url.pathname.startsWith('/sanctum')
    ) {
        return;
    }

    // Static assets: Cache-first, fall back to network
    const isStaticAsset =
        url.pathname.startsWith('/icons/') ||
        url.pathname.startsWith('/build/') ||
        url.pathname.startsWith('/storage/') ||
        /\.(png|jpg|jpeg|webp|svg|ico|woff2?|css|js)$/i.test(url.pathname);

    if (isStaticAsset) {
        event.respondWith(
            caches.match(event.request).then((cachedResponse) => {
                if (cachedResponse) {
                    return cachedResponse;
                }
                return fetch(event.request).then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseToCache = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(event.request, responseToCache);
                        });
                    }
                    return networkResponse;
                });
            })
        );
        return;
    }

    // Navigation and HTML requests: Network-first, fall back to cache or offline page
    event.respondWith(
        fetch(event.request)
            .then((networkResponse) => {
                if (
                    networkResponse &&
                    networkResponse.status === 200 &&
                    networkResponse.headers.get('Content-Type')?.includes('text/html')
                ) {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                }
                return networkResponse;
            })
            .catch(async () => {
                const cachedResponse = await caches.match(event.request);
                if (cachedResponse) {
                    return cachedResponse;
                }
                const homeCached = await caches.match('/');
                if (homeCached) {
                    return homeCached;
                }
                return new Response(OFFLINE_HTML, {
                    status: 503,
                    headers: { 'Content-Type': 'text/html; charset=utf-8' },
                });
            })
    );
});
