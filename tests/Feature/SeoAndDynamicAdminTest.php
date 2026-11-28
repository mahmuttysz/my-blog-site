<?php

namespace Tests\Feature;

use App\Models\Blog;
use App\Models\User;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
     * Test robots.txt dynamically serves correct disallow directives and sitemap URL.
     */
    public function test_dynamic_robots_txt_serves_valid_rules(): void
    {
        $response = $this->get('/robots.txt');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'text/plain; charset=utf-8');

        $adminPrefix = config('app.admin_prefix', 'admin');
        $response->assertSee("Disallow: /{$adminPrefix}/");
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
     * Test admin panel prefix is dynamic and customizable via configuration.
     */
    public function test_admin_panel_prefix_can_be_customized(): void
    {
        config(['app.admin_prefix' => 'guvenli-yonetim']);

        // Re-read robots.txt with new config
        $robotsResponse = $this->get('/robots.txt');
        $robotsResponse->assertStatus(200);
        $robotsResponse->assertSee('Disallow: /guvenli-yonetim/');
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
}
