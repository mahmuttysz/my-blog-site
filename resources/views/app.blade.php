<!DOCTYPE html>
<html lang="{{ $page['props']['initialLang'] ?? str_replace('_', '-', app()->getLocale()) }}" class="dark scroll-smooth">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0b0f19" media="(prefers-color-scheme: dark)">
    <meta name="theme-color" content="#f8fafc" media="(prefers-color-scheme: light)">

    <!-- Theme Initialization to prevent FOUC -->
    <script>
        (function() {
            try {
                var theme = localStorage.getItem('theme');
                if (theme === 'light') {
                    document.documentElement.classList.remove('dark');
                } else {
                    document.documentElement.classList.add('dark');
                }
            } catch (e) {}
        })();
    </script>

    @php
        $pageData = $page['props'] ?? [];
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $isAdmin = request()->is($adminPrefix . '*') || str_starts_with($page['component'] ?? '', 'Admin/');
        $branding = \App\Models\SiteSetting::get('branding', []);
        $rawFavicon = !empty($branding['favicon_url']) ? $branding['favicon_url'] : '/icons/icon-192.png';
        $favicon = (str_starts_with($rawFavicon, 'http://') || str_starts_with($rawFavicon, 'https://') || str_starts_with($rawFavicon, '/'))
            ? $rawFavicon
            : '/' . ltrim($rawFavicon, '/');
        $faviconExt = strtolower(pathinfo(parse_url($favicon, PHP_URL_PATH) ?? '', PATHINFO_EXTENSION));
        $faviconType = match ($faviconExt) {
            'svg' => 'image/svg+xml',
            'png' => 'image/png',
            'webp' => 'image/webp',
            'jpg', 'jpeg' => 'image/jpeg',
            default => 'image/x-icon',
        };
    @endphp

    @if ($isAdmin)
        <title>Yönetim Paneli | {{ config('app.name', 'Mahmut Tüysüz') }}</title>
        <!-- Disallow Search Engines from Admin Pages -->
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
        <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet">
        <meta name="bingbot" content="noindex, nofollow, noarchive, nosnippet">
        <meta name="yandex" content="noindex, nofollow, noarchive, nosnippet">
    @elseif (isset($pageData['head']))
        @foreach ($pageData['head'] as $element)
            {!! $element !!}
        @endforeach
    @else
        <title data-inertia="">{{ config('app.name', 'Mahmut Tüysüz') }}</title>
    @endif

    @if (($page['component'] ?? '') === 'Home' && !empty($pageData['heroImage']['src']))
        <link rel="preload" as="image" href="{{ $pageData['heroImage']['src'] }}" fetchpriority="high"@if (!empty($pageData['heroImage']['srcSet'])) imagesrcset="{{ $pageData['heroImage']['srcSet'] }}" imagesizes="100vw"@endif>
    @endif

    <!-- PWA & Mobile App Capabilities -->
    @if ($isAdmin)
        <link rel="manifest" href="/{{ $adminPrefix }}/manifest.json">
        <meta name="pwa-sw" content="/{{ $adminPrefix }}/sw.js" data-scope="/{{ $adminPrefix }}/">
        <meta name="apple-mobile-web-app-title" content="MT Admin">
        <meta name="application-name" content="MT Admin">
    @else
        <link rel="manifest" href="/manifest.json">
        <meta name="pwa-sw" content="/sw.js" data-scope="/">
        <meta name="apple-mobile-web-app-title" content="Mahmut Tüysüz">
        <meta name="application-name" content="Mahmut Tüysüz">
    @endif
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">

    <!-- Favicon & PWA Icons -->
    <link rel="icon" type="{{ $faviconType }}" href="{{ $favicon }}">
    <link rel="shortcut icon" href="{{ $favicon }}">
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">

    <!-- Vite & Inertia -->
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    @inertiaHead
</head>
<body class="bg-site-bg text-site-text font-sans antialiased min-h-screen flex flex-col selection:bg-site-accent/20 selection:text-site-accent">
    @inertia
</body>
</html>
