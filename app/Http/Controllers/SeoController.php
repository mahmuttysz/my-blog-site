<?php

namespace App\Http\Controllers;

use App\Models\Blog;
use App\Models\SiteSetting;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SeoController extends Controller
{
    /**
     * Generate dynamic XML sitemap conforming to sitemaps.org protocol.
     * Compatible with Google Search Console, Yandex Webmaster, Bing, Yahoo.
     */
    public function sitemap(): Response
    {
        $blogs = Blog::where('is_published', true)->orderBy('published_date', 'desc')->get();

        $latestDate = $blogs->first()?->updated_at?->toIso8601String()
            ?? Carbon::now()->toIso8601String();

        $xml = view('seo.sitemap', [
            'blogs' => $blogs,
            'latestDate' => $latestDate,
            'privacyActive' => SiteSetting::privacyContent()['active'],
        ])->render();

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    /**
     * Generate dynamic robots.txt disallowing admin panel and advertising sitemap.
     */
    public function robots(Request $request): Response
    {
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $baseUrl = url('/');
        $host = parse_url($baseUrl, PHP_URL_HOST) ?? 'localhost';

        $lines = [
            '# Robots.txt for Mahmut Tüysüz Portfolio & Blog',
            '# Compatible with Googlebot, Bingbot, YandexBot, Yahoo! Slurp, DuckDuckBot',
            '',
            'User-agent: *',
            "Disallow: /{$adminPrefix}/",
            "Disallow: /{$adminPrefix}",
            'Disallow: /api/',
            'Allow: /',
            'Allow: /blog',
            'Allow: /blog/',
            'Allow: /sitemap.xml',
        ];

        if (SiteSetting::privacyContent()['active']) {
            $lines[] = 'Allow: /gizlilik';
            $lines[] = 'Allow: /privacy';
        } else {
            $lines[] = 'Disallow: /gizlilik';
            $lines[] = 'Disallow: /privacy';
        }

        $lines = [
            ...$lines,
            '',
            '# Yandex host directive',
            "Host: {$host}",
            '',
            '# XML Sitemap',
            "Sitemap: {$baseUrl}/sitemap.xml",
        ];

        return response(implode("\n", $lines), 200, [
            'Content-Type' => 'text/plain; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    /**
     * Serve Web App Manifest for PWA installation.
     */
    public function manifest(): Response
    {
        $manifestPath = public_path('manifest.json');
        $content = file_exists($manifestPath) ? file_get_contents($manifestPath) : '{}';

        return response($content, 200, [
            'Content-Type' => 'application/manifest+json; charset=utf-8',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }

    /**
     * Serve Service Worker for PWA mobile app capabilities.
     */
    public function serviceWorker(): Response
    {
        $swPath = public_path('sw.js');
        $content = file_exists($swPath) ? file_get_contents($swPath) : '';

        return response($content, 200, [
            'Content-Type' => 'application/javascript; charset=utf-8',
            'Service-Worker-Allowed' => '/',
            'Cache-Control' => 'public, max-age=0, must-revalidate',
        ]);
    }
}
