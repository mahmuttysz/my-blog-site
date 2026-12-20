<?php

namespace Tests\Feature;

use App\Models\Blog;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\HeroImage;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SeoAndDynamicAdminTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PortfolioSeeder::class);
        $this->admin = User::where('email', 'admin@mahmuttuysuz.net')->first();
    }

    /**
     * Test robots.txt serves public crawl rules without disclosing the admin prefix.
     */
    public function test_dynamic_robots_txt_serves_valid_rules(): void
    {
        $response = $this->get('/robots.txt');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'text/plain; charset=utf-8');

        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $response->assertDontSee($adminPrefix, false);
        $response->assertDontSee('Disallow: /'.$adminPrefix, false);
        $response->assertSee('Disallow: /api/');
        $response->assertSee('Allow: /blog/');
        $response->assertSee('Sitemap:');
        $response->assertSee('/sitemap.xml');
    }

    /**
     * Test sitemap.xml dynamically generates valid XML listing all articles and excluding admin.
     */
    public function test_dynamic_sitemap_xml_lists_all_published_articles_and_excludes_admin(): void
    {
        $blog = Blog::first();

        $response = $this->get('/sitemap.xml');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/xml; charset=utf-8');

        // Check XML tags
        $response->assertSee('<urlset', false);
        $response->assertSee('<loc>', false);
        $response->assertSee('/blog/'.$blog->slug, false);
        $response->assertSee('hreflang="tr"', false);
        $response->assertSee('hreflang="en"', false);

        // Crucial requirement: Admin panel links must NEVER appear in sitemap
        $adminPrefix = config('app.admin_prefix', 'admin');
        $response->assertDontSee('/'.$adminPrefix.'/', false);
        $response->assertDontSee('/'.$adminPrefix.'<', false);
    }

    /**
     * Test admin panel routes include X-Robots-Tag noindex header to prevent indexing.
     */
    public function test_admin_routes_return_x_robots_tag_noindex_header(): void
    {
        // 1. Guest login page
        $loginResponse = $this->get(route('login'));
        $loginResponse->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');

        // 2. Authenticated admin dashboard
        $dashboardResponse = $this->actingAs($this->admin)->get(route('admin.dashboard'));
        $dashboardResponse->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');

        // 3. Authenticated admin blogs
        $blogsResponse = $this->actingAs($this->admin)->get(route('admin.blogs.index'));
        $blogsResponse->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    }

    /**
     * Test public article pages render complete SEO tags, canonical, and OpenGraph data.
     */
    public function test_public_blog_page_renders_complete_seo_tags(): void
    {
        $blog = Blog::first();

        $response = $this->get('/blog/'.$blog->slug);

        $response->assertStatus(200);

        // Pre-rendered server-side tags for crawlers that do not run JavaScript
        $response->assertSee('name="robots" content="index, follow', false);
        $response->assertSee('name="googlebot" content="index, follow', false);
        $response->assertSee('name="yandex" content="index, follow', false);
        $response->assertSee('rel="canonical" href="'.url('/blog/'.$blog->slug).'"', false);
        $response->assertSee('property="og:type" content="article"', false);
        $response->assertSee('schema.org', false);
        $response->assertSee('BlogPosting', false);
    }

    /**
     * Public crawl targets omit the admin prefix. A miss under that prefix stays noindex.
     */
    public function test_public_pages_hide_admin_prefix_and_unknown_admin_urls_stay_unindexed(): void
    {
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');

        $home = $this->get('/');
        $home->assertOk();
        $home->assertDontSee('adminPrefix', false);
        $home->assertDontSee('/'.$adminPrefix, false);
        $home->assertHeaderMissing('X-Robots-Tag');

        $blog = $this->get('/blog');
        $blog->assertOk();
        $blog->assertDontSee('adminPrefix', false);
        $blog->assertSee('name="robots" content="index, follow', false);

        $sitemap = $this->get('/sitemap.xml');
        $sitemap->assertOk();
        $sitemap->assertDontSee($adminPrefix, false);

        $missing = $this->get('/'.$adminPrefix.'/does-not-exist');
        $missing->assertNotFound();
        $missing->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    }

    /**
     * A changed admin prefix must stay out of robots.txt as well.
     */
    public function test_robots_txt_hides_a_custom_admin_prefix(): void
    {
        config(['app.admin_prefix' => 'guvenli-yonetim']);

        $robotsResponse = $this->get('/robots.txt');
        $robotsResponse->assertStatus(200);
        $robotsResponse->assertDontSee('guvenli-yonetim', false);
    }

    /**
     * Test blog can be accessed via English slug and renders English SEO canonical.
     */
    public function test_blog_can_be_accessed_via_english_slug_with_bilingual_seo(): void
    {
        $blog = Blog::first();
        $this->assertNotEmpty($blog->slug_en);

        $response = $this->get('/blog/'.$blog->slug_en);
        $response->assertStatus(200);

        // English canonical and hreflang
        $response->assertSee('rel="canonical" href="'.url('/blog/'.$blog->slug_en).'"', false);
        $response->assertSee('rel="alternate" hreflang="tr" href="'.url('/blog/'.$blog->slug).'"', false);
        $response->assertSee('rel="alternate" hreflang="en" href="'.url('/blog/'.$blog->slug_en).'"', false);
        $response->assertSee($blog->title_en, false);
    }

    /**
     * Test PWA manifest and service worker are publicly accessible and valid.
     */
    public function test_pwa_manifest_and_service_worker_accessible(): void
    {
        // 1. Web App Manifest
        $manifestResponse = $this->get('/manifest.json');
        $manifestResponse->assertStatus(200);
        $manifest = json_decode($manifestResponse->getContent(), true);
        $this->assertIsArray($manifest);
        $this->assertEquals('standalone', $manifest['display']);
        $this->assertEquals('/', $manifest['id']);
        $this->assertEquals('/', $manifest['start_url']);
        $this->assertNotEmpty($manifest['icons']);

        // 2. Service Worker
        $swResponse = $this->get('/sw.js');
        $swResponse->assertStatus(200);
        $swResponse->assertHeader('Service-Worker-Allowed', '/');
    }

    /**
     * Test Admin Panel has an isolated PWA manifest and service worker scoped to the dynamic admin prefix.
     */
    public function test_admin_pwa_manifest_and_service_worker_are_isolated(): void
    {
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');

        // 1. Admin Manifest (accessible on admin prefix, noindex protected)
        $manifestResponse = $this->get("/{$adminPrefix}/manifest.json");
        $manifestResponse->assertStatus(200);
        $manifestResponse->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
        $manifest = json_decode($manifestResponse->getContent(), true);
        $this->assertIsArray($manifest);
        $this->assertEquals('standalone', $manifest['display']);
        $this->assertEquals("/{$adminPrefix}/", $manifest['id']);
        $this->assertEquals("/{$adminPrefix}/", $manifest['scope']);
        $this->assertEquals("/{$adminPrefix}/dashboard", $manifest['start_url']);

        // 2. Admin Service Worker (scoped to admin prefix, noindex protected)
        $swResponse = $this->get("/{$adminPrefix}/sw.js");
        $swResponse->assertStatus(200);
        $swResponse->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
        $swResponse->assertHeader('Service-Worker-Allowed', "/{$adminPrefix}/");

        // 3. Login page references admin manifest & SW, while public home references root manifest & SW
        $loginResponse = $this->get("/{$adminPrefix}/login");
        $loginResponse->assertStatus(200);
        $loginResponse->assertSee("href=\"/{$adminPrefix}/manifest.json\"", false);
        $loginResponse->assertSee("content=\"/{$adminPrefix}/sw.js\"", false);

        $homeResponse = $this->get('/');
        $homeResponse->assertStatus(200);
        $homeResponse->assertSee('href="/manifest.json"', false);
        $homeResponse->assertSee('content="/sw.js"', false);
        $homeResponse->assertDontSee("/{$adminPrefix}/manifest.json", false);
        $homeResponse->assertDontSee("/{$adminPrefix}/sw.js", false);
        $homeResponse->assertDontSee('adminPrefix', false);
        $homeResponse->assertDontSee('/'.$adminPrefix, false);
    }

    /**
     * Test public /blog index page renders dedicated server-side SEO tags and is included in sitemap/robots.
     */
    public function test_public_blog_index_page_is_seo_indexable(): void
    {
        $response = $this->get('/blog');
        $response->assertStatus(200);
        $response->assertSee('name="robots" content="index, follow', false);
        $response->assertSee('rel="canonical" href="'.url('/blog').'"', false);
        $response->assertSee('rel="alternate" hreflang="tr" href="'.url('/blog').'"', false);
        $response->assertSee('rel="alternate" hreflang="en" href="'.url('/blog?lang=en').'"', false);
        $response->assertSee('CollectionPage', false);

        $sitemapResponse = $this->get('/sitemap.xml');
        $sitemapResponse->assertStatus(200);
        $sitemapResponse->assertSee('<loc>'.url('/blog').'</loc>', false);

        $robotsResponse = $this->get('/robots.txt');
        $robotsResponse->assertStatus(200);
        $robotsResponse->assertSee('Allow: /blog');
    }

    /**
     * Test the public privacy notice is indexable in both languages and listed in the sitemap.
     */
    public function test_privacy_page_is_public_and_listed_in_the_sitemap(): void
    {
        $response = $this->get('/gizlilik');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Privacy')
            ->where('initialLang', 'tr')
            ->where('profile.email', 'info@mahmuttuysuz.net')
            ->where('content', fn (string $content) => str_contains($content, '60 günden eski ziyaret kayıtları'))
        );
        $response->assertSee('Gizlilik | Mahmut Tüysüz', false);
        $response->assertSee('rel="canonical" href="'.url('/gizlilik').'"', false);

        $english = $this->get('/privacy');
        $english->assertOk();
        $english->assertInertia(fn (Assert $page) => $page
            ->component('Privacy')
            ->where('initialLang', 'en')
            ->where('content', fn (string $content) => str_contains($content, 'Visit logs older than 60 days'))
        );
        $english->assertSee('Privacy | Mahmut Tüysüz', false);
        $english->assertSee('rel="canonical" href="'.url('/privacy').'"', false);

        $this->get('/gizlilik?lang=en')->assertRedirect('/privacy');

        $sitemap = $this->get('/sitemap.xml');
        $sitemap->assertOk();
        $sitemap->assertSee('<loc>'.url('/gizlilik').'</loc>', false);
        $sitemap->assertSee('<loc>'.url('/privacy').'</loc>', false);

        $robots = $this->get('/robots.txt');
        $robots->assertOk();
        $robots->assertSee('Allow: /gizlilik');
        $robots->assertSee('Allow: /privacy');
    }

    /**
     * Test a hidden privacy notice removes both language pages, links, and sitemap entries.
     */
    public function test_inactive_privacy_notice_is_hidden_in_both_languages(): void
    {
        $current = SiteSetting::privacyContent();
        SiteSetting::updateOrCreate(
            ['key' => 'privacy_content'],
            ['value' => [
                'tr' => $current['tr'],
                'en' => $current['en'],
                'active' => false,
            ]]
        );

        $this->get('/gizlilik')->assertNotFound();
        $this->get('/privacy')->assertNotFound();
        $this->get('/gizlilik?lang=en')->assertNotFound();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('privacyActive', false)
        );

        $sitemap = $this->get('/sitemap.xml');
        $sitemap->assertOk();
        $sitemap->assertDontSee('<loc>'.url('/gizlilik').'</loc>', false);
        $sitemap->assertDontSee('<loc>'.url('/privacy').'</loc>', false);

        $robots = $this->get('/robots.txt');
        $robots->assertOk();
        $robots->assertSee('Disallow: /gizlilik');
        $robots->assertSee('Disallow: /privacy');
        $robots->assertDontSee('Allow: /gizlilik');
    }

    public function test_english_home_has_self_canonical_and_same_inertia_head(): void
    {
        $response = $this->get('/?lang=en');

        $response->assertOk();
        $response->assertSee('<html lang="en"', false);
        $response->assertSee('rel="canonical" href="'.url('/?lang=en').'"', false);
        $response->assertSee('rel="alternate" hreflang="tr" href="'.url('/').'"', false);
        $response->assertInertia(fn (Assert $page) => $page->where('initialLang', 'en'));

        $inertia = $this->get('/?lang=en', [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => Inertia::getVersion(),
        ]);
        $inertia->assertOk()->assertJsonPath('props.initialLang', 'en');
        $this->assertContains('<link rel="canonical" href="'.url('/?lang=en').'" data-inertia="canonical">', $inertia->json('props.head'));
    }

    public function test_paginated_english_blog_has_reciprocal_page_alternates(): void
    {
        $response = $this->get('/blog?lang=en&page=2');

        $response->assertOk();
        $response->assertSee('rel="canonical" href="'.e(url('/blog?lang=en&page=2')).'"', false);
        $response->assertSee('rel="alternate" hreflang="tr" href="'.url('/blog?page=2').'"', false);
        $response->assertSee('rel="alternate" hreflang="en" href="'.e(url('/blog?lang=en&page=2')).'"', false);
    }

    public function test_article_with_shared_slug_has_distinct_english_canonical(): void
    {
        $blog = Blog::firstOrFail();
        $blog->update(['slug_en' => $blog->slug]);

        $response = $this->get('/blog/'.$blog->slug.'?lang=en');

        $response->assertOk();
        $response->assertSee('rel="canonical" href="'.url('/blog/'.$blog->slug.'?lang=en').'"', false);
        $response->assertSee('rel="alternate" hreflang="tr" href="'.url('/blog/'.$blog->slug).'"', false);
        $response->assertInertia(fn (Assert $page) => $page->where('initialLang', 'en'));
    }

    public function test_home_preloads_the_original_banner_when_derivatives_are_unavailable(): void
    {
        $url = 'https://example.com/banner.jpg';
        SiteSetting::updateOrCreate(['key' => 'branding'], ['value' => ['banner_url' => $url]]);

        $response = $this->get('/');

        $response->assertOk();
        $response->assertSee('rel="preload" as="image" href="'.$url.'" fetchpriority="high"', false);
        $response->assertInertia(fn (Assert $page) => $page->where('heroImage.src', $url)->where('heroImage.srcSet', ''));
        $this->get('/blog')->assertDontSee('rel="preload" as="image"', false);
    }

    public function test_local_banner_is_optimized_without_removing_the_original(): void
    {
        if (! function_exists('imagewebp')) {
            $this->markTestSkipped('GD WebP support is required.');
        }

        Storage::fake('public');
        $disk = Storage::disk('public');
        $path = $disk->putFileAs('uploads/branding', UploadedFile::fake()->image('banner.jpg', 1400, 800), 'banner.jpg');
        $url = '/storage/'.$path;
        SiteSetting::updateOrCreate(['key' => 'branding'], ['value' => ['banner_url' => $url]]);

        HeroImage::prepare($url);
        $sources = HeroImage::sources($url);

        $disk->assertExists($path);
        $this->assertStringContainsString(' 768w', $sources['srcSet']);
        $this->assertStringContainsString(' 1280w', $sources['srcSet']);
        $this->assertStringContainsString(' 1400w', $sources['srcSet']);
        $this->assertStringEndsWith('.webp', $sources['src']);

        $response = $this->get('/');
        $response->assertOk();
        $response->assertSee('imagesrcset="'.e($sources['srcSet']).'" imagesizes="100vw"', false);
        $response->assertInertia(fn (Assert $page) => $page->where('heroImage.srcSet', $sources['srcSet']));
    }
}
