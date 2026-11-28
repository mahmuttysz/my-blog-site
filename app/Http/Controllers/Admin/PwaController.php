<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Response;

class PwaController extends Controller
{
    /**
     * Serve separate Web App Manifest for Admin Panel PWA installation.
     */
    public function manifest(): Response
    {
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $baseScope = "/{$adminPrefix}/";

        $manifest = [
            'id' => $baseScope,
            'name' => 'MT Admin | Yönetim Paneli',
            'short_name' => 'MT Admin',
            'description' => 'Mahmut Tüysüz Portfolyo ve İçerik Yönetim Paneli',
            'start_url' => "/{$adminPrefix}/dashboard",
            'scope' => $baseScope,
            'display' => 'standalone',
            'orientation' => 'portrait-primary',
            'background_color' => '#0b0f19',
            'theme_color' => '#0284c7',
            'lang' => 'tr',
            'dir' => 'ltr',
            'icons' => [
                [
                    'src' => '/icons/icon-192.png',
                    'sizes' => '192x192',
                    'type' => 'image/png',
                    'purpose' => 'any',
                ],
                [
                    'src' => '/icons/icon-maskable-192.png',
                    'sizes' => '192x192',
                    'type' => 'image/png',
                    'purpose' => 'maskable',
                ],
                [
                    'src' => '/icons/icon-512.png',
                    'sizes' => '512x512',
                    'type' => 'image/png',
                    'purpose' => 'any',
                ],
                [
                    'src' => '/icons/icon-maskable-512.png',
                    'sizes' => '512x512',
                    'type' => 'image/png',
                    'purpose' => 'maskable',
                ],
            ],
            'shortcuts' => [
                [
                    'name' => 'Genel Bakış',
                    'short_name' => 'Panel',
                    'url' => "/{$adminPrefix}/dashboard",
                    'icons' => [['src' => '/icons/icon-192.png', 'sizes' => '192x192']],
                ],
                [
                    'name' => 'Blog Yazıları',
                    'short_name' => 'Blog',
                    'url' => "/{$adminPrefix}/blogs",
                    'icons' => [['src' => '/icons/icon-192.png', 'sizes' => '192x192']],
                ],
                [
                    'name' => 'İletişim Mesajları',
                    'short_name' => 'Mesajlar',
                    'url' => "/{$adminPrefix}/contacts",
                    'icons' => [['src' => '/icons/icon-192.png', 'sizes' => '192x192']],
                ],
            ],
        ];

        return response(json_encode($manifest, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), 200, [
            'Content-Type' => 'application/manifest+json; charset=utf-8',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    /**
     * Serve isolated Service Worker for Admin Panel PWA (never caches authenticated HTML/API responses).
     */
    public function serviceWorker(): Response
    {
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $scope = "/{$adminPrefix}/";

        $script = <<<'JS'
// Isolated Service Worker for Admin Panel PWA (network-only for authenticated routes)
const ADMIN_CACHE_NAME = 'mt-admin-pwa-v1';
const ADMIN_STATIC_ASSETS = [
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/apple-touch-icon.png',
];

const ADMIN_OFFLINE_HTML = `<!DOCTYPE html>
<html lang="tr" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0b0f19">
    <title>Çevrimdışı | MT Admin</title>
    <style>
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0b0f19; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; padding: 1.5rem; text-align: center; }
        .card { max-width: 24rem; padding: 2rem; border-radius: 1rem; background: #111827; border: 1px solid #1e293b; }
        h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
        p { font-size: 0.9rem; color: #94a3b8; margin: 0 0 1.25rem; line-height: 1.5; }
        button { background: #0284c7; color: #fff; border: 0; border-radius: 0.5rem; padding: 0.625rem 1.25rem; font-weight: 600; cursor: pointer; }
    </style>
</head>
<body>
    <div class="card">
        <h1>Bağlantı Yok</h1>
        <p>Yönetim paneli için aktif internet bağlantısı gereklidir.</p>
        <button onclick="window.location.reload()">Tekrar Dene</button>
    </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(ADMIN_CACHE_NAME)
            .then((cache) => cache.addAll(ADMIN_STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys.map((key) => (key !== ADMIN_CACHE_NAME && key.startsWith('mt-admin-') ? caches.delete(key) : Promise.resolve()))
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
    if (url.origin !== self.location.origin) {
        return;
    }

    // Only cache static build/icon assets; never cache authenticated HTML or JSON
    if (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/build/')) {
        event.respondWith(
            caches.match(event.request).then((cached) => {
                if (cached) {
                    return cached;
                }
                return fetch(event.request).then((res) => {
                    if (res && res.status === 200) {
                        const clone = res.clone();
                        caches.open(ADMIN_CACHE_NAME).then((cache) => cache.put(event.request, clone));
                    }
                    return res;
                });
            })
        );
        return;
    }

    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request).catch(
                () =>
                    new Response(ADMIN_OFFLINE_HTML, {
                        status: 503,
                        headers: { 'Content-Type': 'text/html; charset=utf-8' },
                    })
            )
        );
    }
});
JS;

        return response($script, 200, [
            'Content-Type' => 'application/javascript; charset=utf-8',
            'Service-Worker-Allowed' => $scope,
            'Cache-Control' => 'public, max-age=0, must-revalidate',
        ]);
    }
}
