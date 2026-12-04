<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="dark scroll-smooth">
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
        $isBlog = isset($pageData['blog']);
        $isBlogIndex = ($page['component'] ?? '') === 'Blogs';
        $isPrivacy = ($page['component'] ?? '') === 'Privacy';
        $blog = $isBlog ? $pageData['blog'] : null;
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $isAdmin = request()->is($adminPrefix . '*') || str_starts_with($page['component'] ?? '', 'Admin/');
        $siteUrl = url('/');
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
        $banner = !empty($branding['banner_url']) ? $branding['banner_url'] : asset('images/banner.jpg');
    @endphp

    @if ($isAdmin)
        <title>Yönetim Paneli | {{ config('app.name', 'Mahmut Tüysüz') }}</title>
        <!-- Disallow Search Engines from Admin Pages -->
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
        <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet">
        <meta name="bingbot" content="noindex, nofollow, noarchive, nosnippet">
        <meta name="yandex" content="noindex, nofollow, noarchive, nosnippet">
    @elseif ($isBlog && $blog)
        @php
            $isEn = request()->query('lang') === 'en' || (isset($blog['slug_en']) && request()->segment(2) === $blog['slug_en']);
            $trSlug = $blog['slug'] ?? '';
            $enSlug = !empty($blog['slug_en']) ? $blog['slug_en'] : $trSlug;

            $blogTitle = ($isEn ? ($blog['title_en'] ?? $blog['title_tr'] ?? '') : ($blog['title_tr'] ?? '')) . ' | Mahmut Tüysüz';
            $blogDesc = ($isEn ? ($blog['summary_en'] ?? $blog['summary_tr'] ?? '') : ($blog['summary_tr'] ?? ''));
            $blogDesc = \Illuminate\Support\Str::limit(strip_tags($blogDesc), 160);

            $trCanonical = url('/blog/' . $trSlug);
            $enCanonical = url('/blog/' . $enSlug);
            $blogCanonical = $isEn ? $enCanonical : $trCanonical;
            $blogTags = is_array($blog['tags'] ?? null) ? implode(', ', $blog['tags']) : ($blog['tags'] ?? '');
            $blogContent = $isEn ? ($blog['content_en'] ?? $blog['content_tr'] ?? '') : ($blog['content_tr'] ?? '');
            $blogArticleBody = \Illuminate\Support\Str::limit(trim(preg_replace('/\s+/u', ' ', strip_tags($blogContent))), 5000, '');
            $blogCoverUrl = !empty($blog['cover_image'])
                ? (str_starts_with($blog['cover_image'], 'http://') || str_starts_with($blog['cover_image'], 'https://')
                    ? $blog['cover_image']
                    : url($blog['cover_image']))
                : null;
            $blogSchema = [
                '@context' => 'https://schema.org',
                '@type' => 'BlogPosting',
                'inLanguage' => $isEn ? 'en-US' : 'tr-TR',
                'mainEntityOfPage' => [
                    '@type' => 'WebPage',
                    '@id' => $blogCanonical,
                ],
                'headline' => $isEn ? ($blog['title_en'] ?? $blog['title_tr'] ?? '') : ($blog['title_tr'] ?? ''),
                'description' => $blogDesc,
                'articleBody' => $blogArticleBody,
                'datePublished' => $blog['published_date'] ?? '',
                'dateModified' => $blog['updated_at'] ?? $blog['published_date'] ?? '',
                'author' => [
                    '@type' => 'Person',
                    'name' => 'Mahmut Tüysüz',
                    'jobTitle' => $isEn ? 'Senior Software Development & DevOps Specialist' : 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
                    'url' => $siteUrl,
                ],
                'publisher' => [
                    '@type' => 'Person',
                    'name' => 'Mahmut Tüysüz',
                ],
                'keywords' => $blogTags,
            ];

            if (!empty($blogCoverUrl)) {
                $blogSchema['image'] = $blogCoverUrl;
            }
        @endphp
        <title inertia>{{ $blogTitle }}</title>
        <meta name="description" content="{{ $blogDesc }}">
        <meta name="author" content="Mahmut Tüysüz">
        <meta name="keywords" content="{{ $blogTags }}">
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
        <meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
        <meta name="bingbot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
        <meta name="yandex" content="index, follow">
        <link rel="canonical" href="{{ $blogCanonical }}">
        <link rel="alternate" hreflang="tr" href="{{ $trCanonical }}">
        <link rel="alternate" hreflang="en" href="{{ $enCanonical }}">
        <link rel="alternate" hreflang="x-default" href="{{ $trCanonical }}">

        <!-- Open Graph (Facebook, LinkedIn, WhatsApp) -->
        <meta property="og:type" content="article">
        <meta property="og:site_name" content="Mahmut Tüysüz">
        <meta property="og:title" content="{{ $blogTitle }}">
        <meta property="og:description" content="{{ $blogDesc }}">
        <meta property="og:url" content="{{ $blogCanonical }}">
        <meta property="og:locale" content="{{ $isEn ? 'en_US' : 'tr_TR' }}">
        <meta property="og:locale:alternate" content="{{ $isEn ? 'tr_TR' : 'en_US' }}">
        <meta property="article:published_time" content="{{ $blog['published_date'] ?? '' }}">
        <meta property="article:author" content="Mahmut Tüysüz">
        <meta property="article:section" content="Technology">

        <!-- Twitter Card -->
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $blogTitle }}">
        <meta name="twitter:description" content="{{ $blogDesc }}">
        @if (!empty($blogCoverUrl))
            <meta property="og:image" content="{{ $blogCoverUrl }}">
            <meta name="twitter:image" content="{{ $blogCoverUrl }}">
        @endif

        <!-- Schema.org JSON-LD for Google, Yandex, Bing -->
        <script type="application/ld+json">
        {!! json_encode($blogSchema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) !!}
        </script>
    @elseif ($isBlogIndex)
        @php
            $isEn = request()->query('lang') === 'en';
            $currentPage = max(1, (int) request()->query('page', 1));
            $blogIndexTitle = $isEn ? 'Blog | Mahmut Tüysüz' : 'Blog & Teknik Yazılar | Mahmut Tüysüz';
            $blogIndexDesc = $isEn
                ? 'Technical articles on software engineering, DevOps, Laravel, React, Docker, and cloud architectures.'
                : 'Yazılım geliştirme, DevOps, Laravel, React, Docker ve bulut mimarileri üzerine teknik makaleler.';
            $blogIndexTrUrl = url('/blog');
            $blogIndexEnUrl = url('/blog?lang=en');
            $blogIndexCanonical = $currentPage > 1
                ? url('/blog?' . http_build_query(array_filter(['lang' => $isEn ? 'en' : null, 'page' => $currentPage])))
                : ($isEn ? $blogIndexEnUrl : $blogIndexTrUrl);
            $blogIndexSchema = [
                '@context' => 'https://schema.org',
                '@type' => 'CollectionPage',
                'inLanguage' => $isEn ? 'en-US' : 'tr-TR',
                'name' => $blogIndexTitle,
                'description' => $blogIndexDesc,
                'url' => $blogIndexCanonical,
                'isPartOf' => [
                    '@type' => 'WebSite',
                    '@id' => $siteUrl . '/#website',
                    'url' => $siteUrl,
                    'name' => 'Mahmut Tüysüz',
                ],
            ];
        @endphp
        <title inertia>{{ $blogIndexTitle }}</title>
        <meta name="description" content="{{ $blogIndexDesc }}">
        <meta name="author" content="Mahmut Tüysüz">
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
        <meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
        <meta name="bingbot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
        <meta name="yandex" content="index, follow">
        <link rel="canonical" href="{{ $blogIndexCanonical }}">
        <link rel="alternate" hreflang="tr" href="{{ $blogIndexTrUrl }}">
        <link rel="alternate" hreflang="en" href="{{ $blogIndexEnUrl }}">
        <link rel="alternate" hreflang="x-default" href="{{ $blogIndexTrUrl }}">

        <!-- Open Graph -->
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="Mahmut Tüysüz">
        <meta property="og:title" content="{{ $blogIndexTitle }}">
        <meta property="og:description" content="{{ $blogIndexDesc }}">
        <meta property="og:url" content="{{ $blogIndexCanonical }}">
        <meta property="og:locale" content="{{ $isEn ? 'en_US' : 'tr_TR' }}">
        <meta property="og:image" content="{{ $banner }}">

        <!-- Twitter Card -->
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $blogIndexTitle }}">
        <meta name="twitter:description" content="{{ $blogIndexDesc }}">
        <meta name="twitter:image" content="{{ $banner }}">

        <!-- Schema.org JSON-LD -->
        <script type="application/ld+json">
        {!! json_encode($blogIndexSchema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) !!}
        </script>
    @elseif ($isPrivacy)
        @php
            $isEn = request()->is('privacy');
            $profile = is_array($pageData['profile'] ?? null) ? $pageData['profile'] : [];
            $ownerName = $profile['name'] ?? 'Mahmut Tüysüz';
            $privacyTitle = $isEn ? 'Privacy | '.$ownerName : 'Gizlilik | '.$ownerName;
            $privacyDesc = $isEn
                ? 'What this site stores, how long it keeps it, and how to ask for deletion.'
                : 'Bu sitede hangi bilgilerin tutulduğu, ne kadar saklandığı ve silinmesini nasıl isteyeceğiniz.';
            $privacyTrUrl = url('/gizlilik');
            $privacyEnUrl = url('/privacy');
            $privacyCanonical = $isEn ? $privacyEnUrl : $privacyTrUrl;
        @endphp
        <title inertia>{{ $privacyTitle }}</title>
        <meta name="description" content="{{ $privacyDesc }}">
        <meta name="author" content="{{ $ownerName }}">
        <meta name="robots" content="index, follow">
        <link rel="canonical" href="{{ $privacyCanonical }}">
        <link rel="alternate" hreflang="tr" href="{{ $privacyTrUrl }}">
        <link rel="alternate" hreflang="en" href="{{ $privacyEnUrl }}">
        <link rel="alternate" hreflang="x-default" href="{{ $privacyTrUrl }}">
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="{{ $ownerName }}">
        <meta property="og:title" content="{{ $privacyTitle }}">
        <meta property="og:description" content="{{ $privacyDesc }}">
        <meta property="og:url" content="{{ $privacyCanonical }}">
        <meta property="og:locale" content="{{ $isEn ? 'en_US' : 'tr_TR' }}">
    @else
        @php
            $siteSchema = [
                '@context' => 'https://schema.org',
                '@graph' => [
                    [
                        '@type' => 'Person',
                        '@id' => $siteUrl . '/#person',
                        'name' => 'Mahmut Tüysüz',
                        'jobTitle' => 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
                        'url' => $siteUrl,
                        'sameAs' => [
                            'https://github.com/mahmuttuysuz',
                            'https://linkedin.com/in/mahmuttuysuz',
                        ],
                    ],
                    [
                        '@type' => 'WebSite',
                        '@id' => $siteUrl . '/#website',
                        'url' => $siteUrl,
                        'name' => 'Mahmut Tüysüz | Kişisel Portfolyo & Teknik Blog',
                    ],
                ],
            ];
        @endphp
        <title inertia>{{ config('app.name', 'Mahmut Tüysüz | Kıdemli Yazılım Geliştirme & DevOps Uzmanı') }}</title>
        <meta name="description" content="10+ yıllık deneyimimle Kıdemli Yazılım Geliştirme & DevOps Uzmanı olarak ölçeklenebilir sistemler, modern web teknolojileri ve güçlü altyapılar geliştiriyorum.">
        <meta name="author" content="Mahmut Tüysüz">
        <meta name="keywords" content="Mahmut Tüysüz, Kıdemli Yazılım Geliştirici, DevOps Uzmanı, Senior Software Engineer, Cloud Architect, Full Stack Developer, Laravel, PHP, React, Docker, Kubernetes, CI/CD">
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
        <meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
        <meta name="bingbot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
        <meta name="yandex" content="index, follow">
        <link rel="canonical" href="{{ $siteUrl }}">
        <link rel="alternate" hreflang="tr" href="{{ $siteUrl }}/?lang=tr">
        <link rel="alternate" hreflang="en" href="{{ $siteUrl }}/?lang=en">
        <link rel="alternate" hreflang="x-default" href="{{ $siteUrl }}">

        <!-- Open Graph -->
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="Mahmut Tüysüz">
        <meta property="og:title" content="Mahmut Tüysüz | Kıdemli Yazılım Geliştirme & DevOps Uzmanı">
        <meta property="og:description" content="10+ yıllık deneyimimle Kıdemli Yazılım Geliştirme & DevOps Uzmanı olarak ölçeklenebilir sistemler, modern web teknolojileri ve güçlü altyapılar geliştiriyorum.">
        <meta property="og:url" content="{{ $siteUrl }}">
        <meta property="og:locale" content="tr_TR">
        <meta property="og:image" content="{{ $banner }}">

        <!-- Twitter Card -->
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="Mahmut Tüysüz | Kıdemli Yazılım Geliştirme & DevOps Uzmanı">
        <meta name="twitter:description" content="10+ yıllık deneyimimle Kıdemli Yazılım Geliştirme & DevOps Uzmanı olarak ölçeklenebilir sistemler, modern web teknolojileri ve güçlü altyapılar geliştiriyorum.">
        <meta name="twitter:image" content="{{ $banner }}">

        <!-- Schema.org JSON-LD -->
        <script type="application/ld+json">
        {!! json_encode($siteSchema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) !!}
        </script>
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

    <!-- Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Inter:wght@300;400;500;600;700;800&subset=latin,latin-ext&display=swap" rel="stylesheet">

    <!-- Vite & Inertia -->
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    @inertiaHead
</head>
<body class="bg-site-bg text-site-text font-sans antialiased min-h-screen flex flex-col selection:bg-site-accent/20 selection:text-site-accent">
    @inertia
</body>
</html>
