<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Blog;
use App\Models\BlogComment;
use App\Models\Contact;
use App\Models\Experience;
use App\Models\MailAccount;
use App\Models\MailboxMessage;
use App\Models\MailSetting;
use App\Models\Project;
use App\Models\SiteSetting;
use App\Models\SocialLink;
use App\Models\User;
use App\Notifications\AdminResetPasswordNotification;
use App\Providers\AppServiceProvider;
use App\Services\BotProtectionService;
use Database\Seeders\MailAccountSeeder;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminTest extends TestCase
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
     * Test guest is redirected from admin dashboard to login.
     */
    public function test_unauthenticated_user_cannot_access_admin_dashboard(): void
    {
        $response = $this->get('/admin/dashboard');

        $response->assertRedirect('/admin/login');
    }

    /**
     * Test login page loads for guest.
     */
    public function test_login_page_renders(): void
    {
        $response = $this->get('/admin/login');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page->component('Admin/Login'));
    }

    /**
     * Test successful login.
     */
    public function test_admin_can_login_with_valid_credentials(): void
    {
        $response = $this->post('/admin/login', [
            'email' => 'admin@mahmuttuysuz.net',
            'password' => 'password123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ]);

        $this->assertAuthenticatedAs($this->admin);
        $response->assertRedirect('/admin/dashboard');

        $this->post('/admin/logout');

        $usernameResponse = $this->post('/admin/login', [
            'login' => 'mahmut',
            'password' => 'password123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ]);

        $this->assertAuthenticatedAs($this->admin);
        $usernameResponse->assertRedirect('/admin/dashboard');
    }

    /**
     * Test login failure with invalid password.
     */
    public function test_admin_cannot_login_with_invalid_credentials(): void
    {
        $response = $this->post('/admin/login', [
            'email' => 'admin@mahmuttuysuz.net',
            'password' => 'wrong-password',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors('email');
    }

    /**
     * Test logout.
     */
    public function test_admin_can_logout(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/logout');

        $this->assertGuest();
        $response->assertRedirect('/admin/login');
    }

    /**
     * Test admin dashboard page loads.
     */
    public function test_admin_dashboard_loads(): void
    {
        $response = $this->actingAs($this->admin)->get('/admin/dashboard');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Dashboard')
            ->has('stats')
            ->has('recentContacts')
            ->has('recentProjects')
        );
    }

    /**
     * Test project creation, update, and deletion in admin.
     */
    public function test_admin_can_manage_projects(): void
    {
        // 1. Create
        $response = $this->actingAs($this->admin)->post('/admin/projects', [
            'title_tr' => 'Yeni Test Projesi',
            'title_en' => 'New Test Project',
            'description_tr' => 'Açıklama',
            'description_en' => 'Description',
            'github_url' => 'https://github.com/mahmuttysz/test',
            'live_url' => 'https://test.mahmuttuysuz.net',
            'category' => 'laravel',
            'tags' => ['PHP', 'Laravel'],
            'featured' => true,
            'sort_order' => 10,
        ]);

        $response->assertRedirect('/admin/projects');
        $this->assertDatabaseHas('projects', ['title_tr' => 'Yeni Test Projesi']);

        $project = Project::where('title_tr', 'Yeni Test Projesi')->first();

        // 2. Update
        $response = $this->actingAs($this->admin)->put('/admin/projects/'.$project->id, [
            'title_tr' => 'Güncellenmiş Test Projesi',
            'title_en' => 'Updated Test Project',
            'description_tr' => 'Yeni Açıklama',
            'description_en' => 'New Description',
            'github_url' => 'https://github.com/mahmuttysz/test-updated',
            'category' => 'laravel',
            'tags' => ['Laravel 12'],
            'featured' => true,
            'sort_order' => 10,
        ]);

        $response->assertRedirect('/admin/projects');
        $this->assertDatabaseHas('projects', ['title_tr' => 'Güncellenmiş Test Projesi']);

        // 3. Soft Delete
        $response = $this->actingAs($this->admin)->delete('/admin/projects/'.$project->id);
        $response->assertRedirect('/admin/projects');
        $this->assertSoftDeleted('projects', ['id' => $project->id]);

        // 4. Restore
        $restoreResponse = $this->actingAs($this->admin)->post('/admin/projects/'.$project->id.'/restore');
        $restoreResponse->assertRedirect();
        $this->assertNotSoftDeleted('projects', ['id' => $project->id]);

        // 5. Reorder via drag & drop endpoint
        $allProjects = Project::take(2)->get();
        if ($allProjects->count() >= 2) {
            $p1 = $allProjects[0];
            $p2 = $allProjects[1];
            $reorderResponse = $this->actingAs($this->admin)->post('/admin/projects/reorder', [
                'ids' => [$p2->id, $p1->id],
            ]);
            $reorderResponse->assertRedirect();
            $this->assertEquals(1, $p2->fresh()->sort_order);
            $this->assertEquals(2, $p1->fresh()->sort_order);
        }

        // 5. Force Delete
        $this->actingAs($this->admin)->delete('/admin/projects/'.$project->id);
        $forceResponse = $this->actingAs($this->admin)->delete('/admin/projects/'.$project->id.'/force');
        $forceResponse->assertRedirect();
        $this->assertDatabaseMissing('projects', ['id' => $project->id]);
    }

    /**
     * Test experience creation, soft deletion, restore, and force deletion.
     */
    public function test_admin_can_manage_experiences(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/experiences', [
            'company' => 'Örnek Teknoloji A.Ş.',
            'role_tr' => 'Kıdemli DevOps Danışmanı',
            'role_en' => 'Senior DevOps Consultant',
            'start_date' => '2026-09-01',
            'end_date' => null,
            'description_tr' => 'Bulut mimarileri ve CI/CD süreçleri.',
            'description_en' => 'Cloud architectures and CI/CD pipelines.',
            'technologies' => ['Docker', 'Kubernetes'],
        ]);

        $response->assertRedirect('/admin/experiences');
        $this->assertDatabaseHas('experiences', ['company' => 'Örnek Teknoloji A.Ş.']);
        $exp = Experience::where('company', 'Örnek Teknoloji A.Ş.')->firstOrFail();
        $this->assertStringContainsString('Devam Ediyor', $exp->period_tr);
        $this->assertStringContainsString('Present', $exp->period_en);

        // Soft Delete
        $this->actingAs($this->admin)->delete('/admin/experiences/'.$exp->id)->assertRedirect('/admin/experiences');
        $this->assertSoftDeleted('experiences', ['id' => $exp->id]);

        // Restore
        $this->actingAs($this->admin)->post('/admin/experiences/'.$exp->id.'/restore')->assertRedirect();
        $this->assertNotSoftDeleted('experiences', ['id' => $exp->id]);

        // Force Delete
        $this->actingAs($this->admin)->delete('/admin/experiences/'.$exp->id);
        $this->actingAs($this->admin)->delete('/admin/experiences/'.$exp->id.'/force')->assertRedirect();
        $this->assertDatabaseMissing('experiences', ['id' => $exp->id]);
    }

    /**
     * Test blog creation, soft deletion, foreign key safety, restoration, and force deletion.
     */
    public function test_admin_can_manage_blogs(): void
    {
        // 1. Create Blog without passing read_time (must auto-calculate)
        $response = $this->actingAs($this->admin)->post('/admin/blogs', [
            'title_tr' => 'Laravel 12 ve Inertia React Rehberi',
            'title_en' => 'Guide to Laravel 12 and Inertia React',
            'slug' => 'laravel-12-ve-inertia-react-rehberi',
            'summary_tr' => 'Modern mimari rehberi.',
            'summary_en' => 'Modern architectural guide.',
            'content_tr' => 'Detaylı içerik...',
            'content_en' => 'Detailed body...',
            'published_date' => '2026-11-21',
            'tags' => ['Laravel', 'React'],
        ]);

        $response->assertRedirect('/admin/blogs');
        $blog = Blog::where('slug', 'laravel-12-ve-inertia-react-rehberi')->firstOrFail();
        $this->assertIsInt($blog->read_time);
        $this->assertGreaterThanOrEqual(1, $blog->read_time);

        // Attach related comments and likes (foreign keys)
        $comment = $blog->comments()->create([
            'author_name' => 'Ahmet Yılmaz',
            'author_email' => 'ahmet@example.com',
            'content' => 'Çok başarılı makale.',
            'is_approved' => true,
        ]);
        $like = $blog->likes()->create([
            'ip_address' => '127.0.0.1',
        ]);

        // 2. Soft Delete Blog
        $deleteResponse = $this->actingAs($this->admin)->delete('/admin/blogs/'.$blog->id);
        $deleteResponse->assertRedirect('/admin/blogs');

        // Verify blog is soft-deleted
        $this->assertSoftDeleted('blogs', ['id' => $blog->id]);

        // Foreign keys must NOT fail or be wiped out by soft delete
        $this->assertDatabaseHas('blog_comments', ['id' => $comment->id]);
        $this->assertDatabaseHas('blog_likes', ['id' => $like->id]);

        // Public site cannot view soft deleted blog
        $this->get('/blog/'.$blog->slug)->assertNotFound();

        // 3. Restore Blog
        $restoreResponse = $this->actingAs($this->admin)->post('/admin/blogs/'.$blog->id.'/restore');
        $restoreResponse->assertRedirect();
        $this->assertNotSoftDeleted('blogs', ['id' => $blog->id]);
        $this->get('/blog/'.$blog->slug)->assertOk();

        // 4. Force Delete (permanent)
        $this->actingAs($this->admin)->delete('/admin/blogs/'.$blog->id); // Soft delete again
        $forceResponse = $this->actingAs($this->admin)->delete('/admin/blogs/'.$blog->id.'/force');
        $forceResponse->assertRedirect();

        // Verify permanent removal
        $this->assertDatabaseMissing('blogs', ['id' => $blog->id]);
        $this->assertDatabaseMissing('blog_comments', ['id' => $comment->id]);
        $this->assertDatabaseMissing('blog_likes', ['id' => $like->id]);
    }

    /**
     * Test contact message toggle read and deletion.
     */
    public function test_admin_can_manage_contacts(): void
    {
        $contact = Contact::create([
            'name' => 'Deneme Kullanıcı',
            'email' => 'deneme@example.com',
            'subject' => 'Danışmanlık Talebi',
            'message' => 'Merhaba, görüşmek istiyoruz.',
            'is_read' => false,
        ]);

        // Toggle read
        $response = $this->actingAs($this->admin)->patch('/admin/contacts/'.$contact->id.'/read');
        $response->assertRedirect('/admin/contacts');
        $this->assertTrue($contact->fresh()->is_read);

        // Soft Delete
        $response = $this->actingAs($this->admin)->delete('/admin/contacts/'.$contact->id);
        $response->assertRedirect('/admin/contacts');
        $this->assertSoftDeleted('contacts', ['id' => $contact->id]);

        // Restore
        $this->actingAs($this->admin)->post('/admin/contacts/'.$contact->id.'/restore')->assertRedirect();
        $this->assertNotSoftDeleted('contacts', ['id' => $contact->id]);

        // Force Delete
        $this->actingAs($this->admin)->delete('/admin/contacts/'.$contact->id);
        $this->actingAs($this->admin)->delete('/admin/contacts/'.$contact->id.'/force')->assertRedirect();
        $this->assertDatabaseMissing('contacts', ['id' => $contact->id]);
    }

    /**
     * Test comment moderation (approve, reject, soft delete, restore, force delete).
     */
    public function test_admin_can_moderate_comments(): void
    {
        $blog = Blog::first();
        $comment = BlogComment::create([
            'blog_id' => $blog->id,
            'author_name' => 'Test Yorumcu',
            'author_email' => 'yorumcu@example.com',
            'content' => 'Bu makaleyi çok faydalı buldum!',
            'is_approved' => false,
        ]);

        // 1. View comments list
        $response = $this->actingAs($this->admin)->get('/admin/comments');
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Comments/Index')
            ->has('comments')
        );

        // 2. Approve comment
        $approveResponse = $this->actingAs($this->admin)->patch('/admin/comments/'.$comment->id.'/approve');
        $approveResponse->assertRedirect('/admin/comments');
        $this->assertTrue($comment->fresh()->is_approved);

        // 3. Reject / unapprove comment
        $rejectResponse = $this->actingAs($this->admin)->patch('/admin/comments/'.$comment->id.'/reject');
        $rejectResponse->assertRedirect('/admin/comments');
        $this->assertFalse($comment->fresh()->is_approved);

        // 4. Soft Delete comment
        $deleteResponse = $this->actingAs($this->admin)->delete('/admin/comments/'.$comment->id);
        $deleteResponse->assertRedirect('/admin/comments');
        $this->assertSoftDeleted('blog_comments', ['id' => $comment->id]);

        // 5. Restore comment
        $this->actingAs($this->admin)->post('/admin/comments/'.$comment->id.'/restore')->assertRedirect();
        $this->assertNotSoftDeleted('blog_comments', ['id' => $comment->id]);

        // 6. Force Delete comment
        $this->actingAs($this->admin)->delete('/admin/comments/'.$comment->id);
        $this->actingAs($this->admin)->delete('/admin/comments/'.$comment->id.'/force')->assertRedirect();
        $this->assertDatabaseMissing('blog_comments', ['id' => $comment->id]);
    }

    /**
     * Test admin can view and manage activity logs.
     */
    public function test_admin_can_view_and_manage_activity_logs(): void
    {
        $log = ActivityLog::create([
            'ip_address' => '203.0.113.10',
            'user_agent' => 'Mozilla/5.0 Test Browser',
            'event_type' => 'bot_blocked',
            'method' => 'POST',
            'url' => 'http://localhost/contact',
            'details' => ['reason' => 'honeypot_triggered'],
            'is_bot' => true,
        ]);

        // Verify spoofed proxy headers are ignored when not resolved via trusted proxies
        $proxyRequest = Request::create('/contact', 'POST', [], [], [], [
            'HTTP_CF_CONNECTING_IP' => '198.51.100.42',
            'HTTP_USER_AGENT' => 'CustomAgent/1.0',
        ]);
        $proxyLog = ActivityLog::logEvent('page_view', $proxyRequest);
        $this->assertEquals('127.0.0.1', $proxyLog->ip_address);
        $this->assertEquals('CustomAgent/1.0', $proxyLog->user_agent);
        $proxyLog->delete();

        // View logs
        $response = $this->actingAs($this->admin)->get('/admin/logs');
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Logs/Index')
            ->has('logs')
            ->has('stats')
        );

        // Delete single log
        $deleteResponse = $this->actingAs($this->admin)->delete('/admin/logs/'.$log->id);
        $deleteResponse->assertRedirect();
        $this->assertDatabaseMissing('activity_logs', ['id' => $log->id]);

        // Clear logs: bots without password succeeds
        ActivityLog::create([
            'event_type' => 'bot_blocked',
            'method' => 'POST',
            'url' => 'http://localhost/contact',
            'is_bot' => true,
        ]);
        $clearBotsResponse = $this->actingAs($this->admin)->post('/admin/logs/clear', ['type' => 'bots']);
        $clearBotsResponse->assertRedirect();
        $this->assertDatabaseMissing('activity_logs', ['is_bot' => true]);

        // Clear all logs: fails without password
        ActivityLog::create([
            'event_type' => 'page_view',
            'method' => 'GET',
            'url' => 'http://localhost/',
            'is_bot' => false,
        ]);
        $failResponse = $this->actingAs($this->admin)->post('/admin/logs/clear', ['type' => 'all']);
        $failResponse->assertSessionHasErrors('password');
        $this->assertDatabaseCount('activity_logs', 1);

        // Clear all logs: fails with wrong password
        $failWrongPassword = $this->actingAs($this->admin)->post('/admin/logs/clear', [
            'type' => 'all',
            'password' => 'wrong-pass',
        ]);
        $failWrongPassword->assertSessionHasErrors('password');
        $this->assertDatabaseCount('activity_logs', 1);

        // Clear all logs: succeeds with correct admin password
        $clearResponse = $this->actingAs($this->admin)->post('/admin/logs/clear', [
            'type' => 'all',
            'password' => 'password123',
        ]);
        $clearResponse->assertRedirect();
        $this->assertDatabaseCount('activity_logs', 0);

        // Verify logs:prune removes logs older than 60 days
        $oldLog = ActivityLog::create([
            'ip_address' => '203.0.113.10',
            'event_type' => 'page_view',
            'method' => 'GET',
            'url' => 'http://localhost/',
            'is_bot' => false,
        ]);
        DB::table('activity_logs')
            ->where('id', $oldLog->id)
            ->update(['created_at' => now()->subDays(65)]);

        $this->artisan('logs:prune', ['--days' => 60])->assertSuccessful();
        $this->assertDatabaseMissing('activity_logs', ['id' => $oldLog->id]);
        $this->assertDatabaseHas('activity_logs', ['event_type' => 'logs_pruned']);
    }

    public function test_activity_log_pages_keep_order_and_filters_when_the_page_is_past_the_end(): void
    {
        $this->createTiedActivityLogs(26);

        $firstPage = $this->actingAs($this->admin)->get('/admin/logs');

        $firstPage->assertOk();
        $firstPage->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Logs/Index')
            ->where('logs.current_page', 1)
            ->where('logs.last_page', 2)
            ->where('logs.total', 26)
            ->has('logs.data', 25)
            ->where('logs.data.0.url', 'http://localhost/tie-26')
            ->where('logs.data.24.url', 'http://localhost/tie-2')
        );

        $secondPage = $this->actingAs($this->admin)->get('/admin/logs?page=2');

        $secondPage->assertOk();
        $secondPage->assertInertia(fn (Assert $page) => $page
            ->where('logs.current_page', 2)
            ->has('logs.data', 1)
            ->where('logs.data.0.url', 'http://localhost/tie-1')
        );

        $this->actingAs($this->admin)
            ->get('/admin/logs?filter=views&page=40')
            ->assertRedirectToRoute('admin.logs.index', ['filter' => 'views', 'page' => 2]);
    }

    public function test_activity_log_search_and_filters_return_only_matching_rows(): void
    {
        $this->makeActivityLog([
            'event_type' => 'page_view',
            'url' => 'http://localhost/deal-100%-off',
            'ip_address' => '203.0.113.10',
            'user_agent' => 'Firefox',
            'is_bot' => false,
        ]);
        $this->makeActivityLog([
            'event_type' => 'comment_submit',
            'url' => 'http://localhost/blog/a-post',
            'ip_address' => '203.0.113.11',
            'is_bot' => false,
        ]);
        $this->makeActivityLog([
            'event_type' => 'bot_blocked',
            'url' => 'http://localhost/contact',
            'ip_address' => '198.51.100.8',
            'user_agent' => 'sqlmap',
            'is_bot' => true,
        ]);

        $bots = $this->actingAs($this->admin)->get('/admin/logs?filter=bots');

        $bots->assertOk();
        $bots->assertInertia(fn (Assert $page) => $page
            ->where('filter', 'bots')
            ->where('logs.total', 1)
            ->where('logs.data.0.event_type', 'bot_blocked')
        );

        $visitors = $this->actingAs($this->admin)->get('/admin/logs?filter=visitors');

        $visitors->assertOk();
        $visitors->assertInertia(fn (Assert $page) => $page
            ->where('logs.total', 2)
        );

        $literalPercent = $this->actingAs($this->admin)->get('/admin/logs?search='.urlencode('100%'));

        $literalPercent->assertOk();
        $literalPercent->assertInertia(fn (Assert $page) => $page
            ->where('search', '100%')
            ->where('logs.total', 1)
            ->where('logs.data.0.url', 'http://localhost/deal-100%-off')
        );

        $label = $this->actingAs($this->admin)->get('/admin/logs?search='.urlencode('Yorum'));

        $label->assertOk();
        $label->assertInertia(fn (Assert $page) => $page
            ->where('logs.total', 1)
            ->where('logs.data.0.event_type', 'comment_submit')
        );

        $agentOutsideFilter = $this->actingAs($this->admin)->get('/admin/logs?filter=visitors&search=sqlmap');

        $agentOutsideFilter->assertOk();
        $agentOutsideFilter->assertInertia(fn (Assert $page) => $page
            ->where('logs.total', 0)
        );

        $unknownFilter = $this->actingAs($this->admin)->get('/admin/logs?filter=nope');

        $unknownFilter->assertOk();
        $unknownFilter->assertInertia(fn (Assert $page) => $page
            ->where('filter', 'all')
            ->where('logs.total', 3)
        );
    }

    /**
     * Test blog drafts and cover image support.
     */
    public function test_admin_can_manage_blog_drafts_and_cover_image(): void
    {
        // Create draft blog
        $response = $this->actingAs($this->admin)->post('/admin/blogs', [
            'title_tr' => 'Taslak Makale Testi',
            'title_en' => 'Draft Article Test',
            'slug' => 'taslak-makale-testi',
            'summary_tr' => 'Bu bir taslaktır.',
            'summary_en' => 'This is a draft.',
            'content_tr' => 'Detaylı taslak...',
            'read_time' => 3,
            'published_date' => '2026-11-21',
            'cover_image' => 'https://example.com/cover.jpg',
            'is_published' => false,
        ]);

        $response->assertRedirect('/admin/blogs');
        $blog = Blog::where('slug', 'taslak-makale-testi')->firstOrFail();
        $this->assertFalse($blog->is_published);
        $this->assertEquals('https://example.com/cover.jpg', $blog->cover_image);

        // Visitor cannot access draft blog
        $this->get('/blog/taslak-makale-testi')->assertNotFound();

        // Publish blog
        $updateResponse = $this->actingAs($this->admin)->put('/admin/blogs/'.$blog->id, [
            'title_tr' => 'Taslak Makale Testi',
            'title_en' => 'Draft Article Test',
            'slug' => 'taslak-makale-testi',
            'summary_tr' => 'Bu bir taslaktır.',
            'summary_en' => 'This is a draft.',
            'content_tr' => 'Detaylı taslak...',
            'read_time' => 3,
            'published_date' => '2026-11-21',
            'cover_image' => 'https://example.com/cover.jpg',
            'is_published' => true,
        ]);

        $updateResponse->assertRedirect('/admin/blogs');
        $this->assertTrue($blog->fresh()->is_published);

        // Visitor can now access published blog
        $this->get('/blog/taslak-makale-testi')->assertOk();
    }

    /**
     * Test admin can update site settings including branding and favicon.
     */
    public function test_admin_can_update_settings_and_branding(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/settings', [
            'profile' => [
                'name' => 'Mahmut Tüysüz',
                'title_tr' => 'Kıdemli Yazılım Mimarı',
                'title_en' => 'Senior Software Architect',
                'subtitle_tr' => 'Modern Web ve Cloud',
                'subtitle_en' => 'Modern Web and Cloud',
                'about_tr' => 'Hakkımda Türkçe açıklama.',
                'about_en' => 'About Me English description.',
                'email' => 'contact@mahmuttuysuz.net',
            ],
            'branding' => [
                'favicon_url' => 'https://example.com/favicon.png',
                'site_title' => 'Mahmut Tüysüz Portfolio',
                'tagline' => 'Yazılım ve Mimari',
            ],
        ]);

        $response->assertRedirect('/admin/settings');
        $branding = SiteSetting::get('branding', []);
        $this->assertEquals('https://example.com/favicon.png', $branding['favicon_url']);
    }

    /**
     * Test admin can upload favicon and banner files.
     */
    public function test_admin_can_upload_favicon_and_banner_files(): void
    {
        Storage::fake('public');

        $favicon = UploadedFile::fake()->image('custom_favicon.png', 32, 32);
        $banner = UploadedFile::fake()->image('custom_banner.jpg', 1200, 630);

        $response = $this->actingAs($this->admin)->post('/admin/settings', [
            'profile' => [
                'name' => 'Mahmut Tüysüz',
                'title_tr' => 'Kıdemli Yazılım Mimarı',
                'title_en' => 'Senior Software Architect',
                'subtitle_tr' => 'Modern Web ve Cloud',
                'subtitle_en' => 'Modern Web and Cloud',
                'about_tr' => 'Hakkımda Türkçe açıklama.',
                'about_en' => 'About Me English description.',
                'email' => 'contact@mahmuttuysuz.net',
            ],
            'branding' => [
                'site_title' => 'Mahmut Tüysüz Portfolio',
                'tagline' => 'Yazılım ve Mimari',
            ],
            'favicon_file' => $favicon,
            'banner_file' => $banner,
        ]);

        $response->assertRedirect('/admin/settings');
        $branding = SiteSetting::get('branding', []);
        $this->assertNotEmpty($branding['favicon_url']);
        $this->assertNotEmpty($branding['banner_url']);
        $this->assertStringContainsString('/storage/uploads/branding/', $branding['favicon_url']);
        $this->assertStringContainsString('/storage/uploads/branding/', $branding['banner_url']);
    }

    /**
     * Test the privacy notice is edited from site settings and published on both language URLs.
     */
    public function test_admin_can_edit_privacy_content_for_both_languages(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/settings', [
            'section' => 'privacy',
            'privacy_content' => [
                'tr' => "# Saklanan bilgiler\n\nTürkçe gizlilik kaydı panelden gelir.",
                'en' => "# What is stored\n\nThe English notice comes from the panel.",
            ],
        ]);

        $response->assertRedirect('/admin/settings?tab=privacy');
        $this->assertSame('info@mahmuttuysuz.net', SiteSetting::get('profile', [])['email'] ?? null);

        $stored = SiteSetting::get('privacy_content', []);
        $this->assertSame("# Saklanan bilgiler\n\nTürkçe gizlilik kaydı panelden gelir.", $stored['tr']);
        $this->assertSame("# What is stored\n\nThe English notice comes from the panel.", $stored['en']);

        $this->get('/gizlilik')->assertInertia(fn (Assert $page) => $page
            ->where('initialLang', 'tr')
            ->where('content', $stored['tr'])
        );
        $this->get('/privacy')->assertInertia(fn (Assert $page) => $page
            ->where('initialLang', 'en')
            ->where('content', $stored['en'])
        );
    }

    /**
     * Test a profile-tab save changes only the profile text and leaves the privacy notice.
     */
    public function test_profile_tab_save_does_not_replace_other_settings(): void
    {
        $privacyBefore = SiteSetting::get('privacy_content', []);

        $response = $this->actingAs($this->admin)->post('/admin/settings', [
            'section' => 'profile',
            'profile' => [
                'name' => 'Mahmut Tüysüz',
                'title_tr' => 'Kıdemli Yazılım Mimarı',
                'title_en' => 'Senior Software Architect',
                'subtitle_tr' => 'Yeni spot',
                'subtitle_en' => 'New spot',
                'about_tr' => 'Yeni biyografi',
                'about_en' => 'New biography',
                'location' => 'İzmir',
            ],
        ]);

        $response->assertRedirect('/admin/settings?tab=profile');
        $profile = SiteSetting::get('profile', []);
        $this->assertSame('Yeni biyografi', $profile['about_tr']);
        $this->assertSame('info@mahmuttuysuz.net', $profile['email']);
        $this->assertSame($privacyBefore, SiteSetting::get('privacy_content', []));
    }

    /**
     * Test turning the privacy notice off hides both public URLs.
     */
    public function test_privacy_tab_can_hide_the_public_pages(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/settings', [
            'section' => 'privacy',
            'privacy_content' => [
                'tr' => 'Gizli metin',
                'en' => 'Hidden text',
                'active' => false,
            ],
        ]);

        $response->assertRedirect('/admin/settings?tab=privacy');
        $this->assertFalse(SiteSetting::privacyContent()['active']);
        $this->get('/gizlilik')->assertNotFound();
        $this->get('/privacy')->assertNotFound();
    }

    /**
     * Test admin can upload blog cover image file.
     */
    public function test_admin_can_upload_blog_cover_image_file(): void
    {
        Storage::fake('public');

        $cover = UploadedFile::fake()->image('cover_test.jpg', 800, 600);

        $response = $this->actingAs($this->admin)->post('/admin/blogs', [
            'title_tr' => 'Görsel Yükleme Testi',
            'title_en' => 'Image Upload Test',
            'slug' => 'gorsel-yukleme-testi',
            'summary_tr' => 'Özet metni',
            'summary_en' => 'Summary text',
            'content_tr' => 'İçerik metni',
            'read_time' => 2,
            'published_date' => '2026-11-21',
            'cover_image_file' => $cover,
            'is_published' => true,
        ]);

        $response->assertRedirect('/admin/blogs');
        $blog = Blog::where('slug', 'gorsel-yukleme-testi')->firstOrFail();
        $this->assertNotEmpty($blog->cover_image);
        $this->assertStringContainsString('/storage/uploads/blogs/', $blog->cover_image);

        // Test update with new file via POST with _method=PUT (Inertia convention)
        $newCover = UploadedFile::fake()->image('new_cover.png', 800, 600);
        $updateResponse = $this->actingAs($this->admin)->post('/admin/blogs/'.$blog->id, [
            '_method' => 'PUT',
            'title_tr' => 'Görsel Yükleme Testi Güncellendi',
            'title_en' => 'Image Upload Test Updated',
            'slug' => 'gorsel-yukleme-testi',
            'summary_tr' => 'Özet metni güncellendi',
            'summary_en' => 'Summary text updated',
            'published_date' => '2026-11-21',
            'cover_image_file' => $newCover,
            'is_published' => true,
        ]);

        $updateResponse->assertRedirect('/admin/blogs');
        $this->assertStringContainsString('/storage/uploads/blogs/', $blog->fresh()->cover_image);
    }

    /**
     * Test full lifecycle of dynamic social media accounts.
     */
    public function test_admin_can_manage_social_links(): void
    {
        Storage::fake('public');

        // 1. Index page loads
        $response = $this->actingAs($this->admin)->get('/admin/socials');
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Socials/Index')
            ->has('socials')
            ->has('activeCount')
            ->has('trashedCount')
        );

        // 2. Create Preset Social Link
        $presetResponse = $this->actingAs($this->admin)->post('/admin/socials', [
            'name' => 'Twitter X',
            'url' => 'https://x.com/mahmuttuysuz',
            'icon_type' => 'preset',
            'icon_value' => 'twitter',
            'is_active' => true,
            'sort_order' => 4,
        ]);
        $presetResponse->assertRedirect('/admin/socials');
        $this->assertDatabaseHas('social_links', [
            'name' => 'Twitter X',
            'icon_type' => 'preset',
            'icon_value' => 'twitter',
        ]);

        // 3. Create Custom SVG Social Link
        $svgMarkup = '<svg viewBox="0 0 24 24"><path d="M12 0L24 24H0z"/></svg>';
        $svgResponse = $this->actingAs($this->admin)->post('/admin/socials', [
            'name' => 'Custom SVG Link',
            'url' => 'https://example.com/custom',
            'icon_type' => 'svg',
            'icon_value' => $svgMarkup,
            'is_active' => true,
            'sort_order' => 5,
        ]);
        $svgResponse->assertRedirect('/admin/socials');
        $this->assertDatabaseHas('social_links', [
            'name' => 'Custom SVG Link',
            'icon_type' => 'svg',
        ]);

        // 4. Create Image Upload Social Link
        $iconFile = UploadedFile::fake()->image('custom_icon.png', 64, 64);
        $fileResponse = $this->actingAs($this->admin)->post('/admin/socials', [
            'name' => 'Uploaded Icon Link',
            'url' => 'https://example.com/uploaded',
            'icon_type' => 'image',
            'icon_file' => $iconFile,
            'is_active' => true,
            'sort_order' => 6,
        ]);
        $fileResponse->assertRedirect('/admin/socials');
        $uploadedSocial = SocialLink::where('name', 'Uploaded Icon Link')->firstOrFail();
        $this->assertEquals('image', $uploadedSocial->icon_type);
        $this->assertStringContainsString('/storage/uploads/socials/', $uploadedSocial->icon_value);

        // 5. Update Social Link
        $updateResponse = $this->actingAs($this->admin)->post('/admin/socials/'.$uploadedSocial->id, [
            '_method' => 'PUT',
            'name' => 'Uploaded Icon Link Updated',
            'url' => 'https://example.com/updated',
            'icon_type' => 'preset',
            'icon_value' => 'globe',
            'is_active' => false,
            'sort_order' => 10,
        ]);
        $updateResponse->assertRedirect('/admin/socials');
        $this->assertDatabaseHas('social_links', [
            'id' => $uploadedSocial->id,
            'name' => 'Uploaded Icon Link Updated',
            'is_active' => false,
        ]);

        // 6. Toggle Status
        $toggleResponse = $this->actingAs($this->admin)->patch('/admin/socials/'.$uploadedSocial->id.'/toggle');
        $toggleResponse->assertRedirect();
        $this->assertTrue($uploadedSocial->fresh()->is_active);

        // 7. Soft Delete
        $deleteResponse = $this->actingAs($this->admin)->delete('/admin/socials/'.$uploadedSocial->id);
        $deleteResponse->assertRedirect('/admin/socials');
        $this->assertSoftDeleted('social_links', ['id' => $uploadedSocial->id]);

        // 8. Restore
        $restoreResponse = $this->actingAs($this->admin)->post('/admin/socials/'.$uploadedSocial->id.'/restore');
        $restoreResponse->assertRedirect();
        $this->assertDatabaseHas('social_links', [
            'id' => $uploadedSocial->id,
            'deleted_at' => null,
        ]);

        // 9. Force Delete
        $forceResponse = $this->actingAs($this->admin)->delete('/admin/socials/'.$uploadedSocial->id.'/force');
        $forceResponse->assertRedirect();
        $this->assertDatabaseMissing('social_links', ['id' => $uploadedSocial->id]);

        // 10. Reorder via drag & drop endpoint
        $socials = SocialLink::take(2)->get();
        if ($socials->count() >= 2) {
            $s1 = $socials[0];
            $s2 = $socials[1];
            $reorderSocialResponse = $this->actingAs($this->admin)->post('/admin/socials/reorder', [
                'ids' => [$s2->id, $s1->id],
            ]);
            $reorderSocialResponse->assertRedirect();
            $this->assertEquals(1, $s2->fresh()->sort_order);
            $this->assertEquals(2, $s1->fresh()->sort_order);
        }

        // 11. Home page passes socials to visitors
        $homeResponse = $this->get('/');
        $homeResponse->assertStatus(200);
        $homeResponse->assertInertia(fn (Assert $page) => $page
            ->has('socials')
        );
    }

    /**
     * Test admin can view, update and test mail server settings.
     */
    public function test_admin_can_manage_mail_settings(): void
    {
        // 1. Guest is redirected to login
        $guestResponse = $this->get('/admin/mail-settings');
        $guestResponse->assertRedirect('/admin/login');

        // 2. View mail settings page
        $response = $this->actingAs($this->admin)->get('/admin/mail-settings');
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Mail/Index')
            ->has('settings')
        );

        // 3. Update mail settings
        $updateResponse = $this->actingAs($this->admin)->post('/admin/mail-settings', [
            'mailer' => 'smtp',
            'host' => 'smtp.customdomain.com',
            'port' => 465,
            'encryption' => 'ssl',
            'verify_peer' => false,
            'is_active' => true,
        ]);

        $updateResponse->assertRedirect('/admin/mail-settings');
        $updateResponse->assertSessionHas('success');

        $setting = MailSetting::current();
        $this->assertEquals('smtp.customdomain.com', $setting->host);
        $this->assertEquals(465, $setting->port);
        $this->assertEquals('ssl', $setting->encryption);
        $this->assertFalse($setting->verify_peer);

        // 4. Test sending test email
        Mail::fake();

        $testEmailResponse = $this->actingAs($this->admin)->postJson('/admin/mail-settings/test', [
            'test_email' => 'recipient@example.com',
        ]);

        $testEmailResponse->assertStatus(200);
        $testEmailResponse->assertJson(['success' => true]);
    }

    /**
     * Test admin can create, update, and delete mail accounts.
     */
    public function test_admin_can_manage_mail_accounts(): void
    {
        // 1. Create a new mail account
        $createResponse = $this->actingAs($this->admin)->from('/admin/mail-settings')->post('/admin/mail-accounts', [
            'email' => 'support@mahmuttuysuz.net',
            'name' => 'Destek Ekibi',
            'password' => 'secret_support_pwd',
            'is_default_sender' => true,
            'is_default_notify' => false,
            'is_active' => true,
        ]);

        $createResponse->assertRedirect('/admin/mail-settings');
        $createResponse->assertSessionHas('success');

        $account = MailAccount::where('email', 'support@mahmuttuysuz.net')->first();
        $this->assertNotNull($account);
        $this->assertEquals('Destek Ekibi', $account->name);
        $this->assertTrue($account->is_default_sender);

        // Previous default sender should have been cleared
        $this->assertEquals(1, MailAccount::where('is_default_sender', true)->count());

        // 2. Update mail account
        $updateResponse = $this->actingAs($this->admin)->from('/admin/mail-settings')->put("/admin/mail-accounts/{$account->id}", [
            'email' => 'support@mahmuttuysuz.net',
            'name' => 'Müşteri Desteği',
            'password' => 'new_secret_pwd',
            'is_default_sender' => false,
            'is_default_notify' => true,
            'is_active' => true,
        ]);

        $updateResponse->assertRedirect('/admin/mail-settings');
        $this->assertEquals('Müşteri Desteği', $account->fresh()->name);
        $this->assertTrue($account->fresh()->is_default_notify);

        // 3. Delete mail account
        $deleteResponse = $this->actingAs($this->admin)->from('/admin/mail-settings')->delete("/admin/mail-accounts/{$account->id}");
        $deleteResponse->assertRedirect('/admin/mail-settings');
        $this->assertDatabaseMissing('mail_accounts', ['id' => $account->id]);
    }

    /**
     * Test admin can access mailbox, switch folders, toggle read/star, and send email.
     */
    public function test_admin_can_use_mailbox_system(): void
    {
        // 1. Guest redirected
        $guestResponse = $this->get('/admin/mailbox');
        $guestResponse->assertRedirect('/admin/login');

        // 2. Admin views mailbox index
        $response = $this->actingAs($this->admin)->get('/admin/mailbox');
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Mailbox/Index')
            ->has('accounts')
            ->has('currentAccount')
            ->has('folders')
            ->has('folder')
            ->has('messages')
            ->has('counts')
        );

        // 3. Test mailbox message actions (star, read, trash, restore)
        $account = MailAccount::first();
        $this->assertNotNull($account);

        $message = MailboxMessage::create([
            'mail_account_id' => $account->id,
            'folder' => 'inbox',
            'sender_email' => 'client@example.com',
            'sender_name' => 'Potansiyel Müşteri',
            'recipient_email' => $account->email,
            'recipient_name' => $account->name,
            'subject' => 'Proje Teklifi',
            'body_text' => 'Merhaba, web sitesi projesi için teklif almak istiyoruz.',
            'body_html' => '<p>Merhaba, web sitesi projesi için teklif almak istiyoruz.</p>',
            'is_read' => false,
            'is_starred' => false,
            'received_at' => now(),
        ]);

        // Toggle star
        $starResponse = $this->actingAs($this->admin)->patch("/admin/mailbox/{$message->id}/star");
        $starResponse->assertRedirect();
        $this->assertTrue($message->fresh()->is_starred);

        // Toggle read
        $readResponse = $this->actingAs($this->admin)->patch("/admin/mailbox/{$message->id}/read");
        $readResponse->assertRedirect();
        $this->assertTrue($message->fresh()->is_read);

        // Move to trash
        $trashResponse = $this->actingAs($this->admin)->delete("/admin/mailbox/{$message->id}");
        $trashResponse->assertRedirect();
        $this->assertEquals('trash', $message->fresh()->folder);

        // Restore to inbox
        $restoreResponse = $this->actingAs($this->admin)->post("/admin/mailbox/{$message->id}/restore");
        $restoreResponse->assertRedirect();
        $this->assertEquals('inbox', $message->fresh()->folder);

        // Move to custom or another folder
        $moveResponse = $this->actingAs($this->admin)->patch("/admin/mailbox/{$message->id}/move", [
            'folder' => 'trash',
        ]);
        $moveResponse->assertRedirect();
        $this->assertEquals('trash', $message->fresh()->folder);

        // 4. Send email from mailbox
        Mail::fake();

        $sendResponse = $this->actingAs($this->admin)->post('/admin/mailbox/send', [
            'mail_account_id' => $account->id,
            'to' => 'partner@company.com',
            'subject' => 'İş Birliği Yanıtı',
            'body' => 'Merhaba, teklifiniz tarafımıza ulaştı. Detayları ekte iletiyoruz.',
        ]);

        $sendResponse->assertRedirect();
        $sendResponse->assertSessionHas('success');

        $this->assertDatabaseHas('mailbox_messages', [
            'mail_account_id' => $account->id,
            'folder' => 'sent',
            'recipient_email' => 'partner@company.com',
            'subject' => 'İş Birliği Yanıtı',
        ]);

        // 4b. Send email with attachment from mailbox (stored on private local disk)
        Storage::fake('local');
        Storage::fake('public');
        $attachmentFile = UploadedFile::fake()->create('contract.pdf', 150, 'application/pdf');

        $sendWithAttResponse = $this->actingAs($this->admin)->post('/admin/mailbox/send', [
            'mail_account_id' => $account->id,
            'to' => 'partner@company.com',
            'subject' => 'Sözleşme Ektedir',
            'body' => '<p>Merhaba, <strong>imzalı sözleşme</strong> ektedir.</p>',
            'attachments' => [$attachmentFile],
        ]);

        $sendWithAttResponse->assertRedirect();
        $sendWithAttResponse->assertSessionHas('success');

        $sentMsg = MailboxMessage::where('subject', 'Sözleşme Ektedir')->first();
        $this->assertNotNull($sentMsg);
        $this->assertCount(1, $sentMsg->attachments);
        $attachment = $sentMsg->attachments->first();
        $this->assertEquals('contract.pdf', $attachment->filename);
        $this->assertTrue(Storage::disk('local')->exists($attachment->file_path));
        $this->assertFalse(Storage::disk('public')->exists($attachment->file_path));

        // 4c. Send email to multiple recipients with semicolon/comma, cc and bcc
        $multiSendResponse = $this->actingAs($this->admin)->post('/admin/mailbox/send', [
            'mail_account_id' => $account->id,
            'to' => 'user1@company.com; user2@company.com, user3@company.com',
            'cc' => 'team@company.com; manager@company.com',
            'bcc' => 'archive@company.com',
            'subject' => 'Çoklu Alıcı Testi',
            'body' => '<p>Merhaba ekibimiz,</p><p>Çoklu alıcı testi başarılıdır.</p>',
        ]);

        $multiSendResponse->assertRedirect();
        $multiSendResponse->assertSessionHas('success');

        $multiMsg = MailboxMessage::where('subject', 'Çoklu Alıcı Testi')->first();
        $this->assertNotNull($multiMsg);
        $this->assertEquals('user1@company.com; user2@company.com; user3@company.com', $multiMsg->recipient_email);
        $this->assertEquals('team@company.com; manager@company.com', $multiMsg->cc);
        $this->assertEquals('archive@company.com', $multiMsg->bcc);

        // 4c. Download attachment
        $downloadResponse = $this->actingAs($this->admin)->get("/admin/mailbox/attachments/{$attachment->id}/download");
        $downloadResponse->assertStatus(200);

        // 4d. Preview attachment
        $previewResponse = $this->actingAs($this->admin)->get("/admin/mailbox/attachments/{$attachment->id}/preview");
        $previewResponse->assertStatus(200);

        // 4e. Test permanent delete cleans up physical attachment files and DB records
        $filePath = $attachment->file_path;
        $this->assertTrue(Storage::disk('local')->exists($filePath));
        $permDeleteResponse = $this->actingAs($this->admin)->delete("/admin/mailbox/{$sentMsg->id}?permanent=1");
        $permDeleteResponse->assertRedirect();
        $this->assertFalse(Storage::disk('local')->exists($filePath));
        $this->assertDatabaseMissing('mailbox_messages', ['id' => $sentMsg->id]);
        $this->assertDatabaseMissing('mailbox_attachments', ['id' => $attachment->id]);

        // 4f. Test empty trash endpoint
        $trashMsg = MailboxMessage::create([
            'mail_account_id' => $account->id,
            'folder' => 'trash',
            'sender_email' => 'sender@domain.com',
            'recipient_email' => $account->email,
            'subject' => 'Trash Email',
            'body_text' => 'Trash content',
            'received_at' => now(),
        ]);
        $emptyTrashResponse = $this->actingAs($this->admin)->delete('/admin/mailbox/trash/empty', [
            'account_id' => $account->id,
        ]);
        $emptyTrashResponse->assertRedirect();
        $this->assertDatabaseMissing('mailbox_messages', ['id' => $trashMsg->id]);

        // 4g. Test bulk actions (bulk read, move, delete)
        $bulkMsg1 = MailboxMessage::create([
            'mail_account_id' => $account->id,
            'folder' => 'inbox',
            'sender_email' => 'sender1@domain.com',
            'recipient_email' => $account->email,
            'subject' => 'Bulk Message 1',
            'body_text' => 'Content 1',
            'is_read' => false,
            'received_at' => now(),
        ]);
        $bulkMsg2 = MailboxMessage::create([
            'mail_account_id' => $account->id,
            'folder' => 'inbox',
            'sender_email' => 'sender2@domain.com',
            'recipient_email' => $account->email,
            'subject' => 'Bulk Message 2',
            'body_text' => 'Content 2',
            'is_read' => false,
            'received_at' => now(),
        ]);

        $bulkIds = [$bulkMsg1->id, $bulkMsg2->id];

        // Bulk mark read
        $bulkReadRes = $this->actingAs($this->admin)->post('/admin/mailbox/bulk', [
            'ids' => $bulkIds,
            'action' => 'read',
        ]);
        $bulkReadRes->assertRedirect();
        $this->assertTrue($bulkMsg1->fresh()->is_read);
        $this->assertTrue($bulkMsg2->fresh()->is_read);

        // Bulk move
        $bulkMoveRes = $this->actingAs($this->admin)->post('/admin/mailbox/bulk', [
            'ids' => $bulkIds,
            'action' => 'move',
            'folder' => 'trash',
        ]);
        $bulkMoveRes->assertRedirect();
        $this->assertEquals('trash', $bulkMsg1->fresh()->folder);
        $this->assertEquals('trash', $bulkMsg2->fresh()->folder);

        // Bulk permanent delete
        $bulkDeleteRes = $this->actingAs($this->admin)->post('/admin/mailbox/bulk', [
            'ids' => $bulkIds,
            'action' => 'permanent_delete',
        ]);
        $bulkDeleteRes->assertRedirect();
        $this->assertDatabaseMissing('mailbox_messages', ['id' => $bulkMsg1->id]);
        $this->assertDatabaseMissing('mailbox_messages', ['id' => $bulkMsg2->id]);

        // 5. Test mailbox sync endpoint
        $syncResponse = $this->actingAs($this->admin)->post('/admin/mailbox/sync', [
            'account_id' => $account->id,
            'folder' => 'inbox',
        ]);
        $syncResponse->assertRedirect();

        // 5b. Test mailbox sync all folders endpoint
        $syncAllResponse = $this->actingAs($this->admin)->post('/admin/mailbox/sync', [
            'account_id' => $account->id,
            'all' => true,
        ]);
        $syncAllResponse->assertRedirect();

        // 6. Test folder management validation and protection
        // Reserved name should fail or return error
        $createReservedResponse = $this->actingAs($this->admin)->postJson('/admin/mailbox/folders', [
            'account_id' => $account->id,
            'name' => 'inbox',
        ]);
        $createReservedResponse->assertStatus(422);

        // Rename reserved folder should fail
        $renameReservedResponse = $this->actingAs($this->admin)->putJson('/admin/mailbox/folders', [
            'account_id' => $account->id,
            'folder_id' => 'inbox',
            'new_name' => 'New Inbox',
        ]);
        $renameReservedResponse->assertStatus(422);

        // Delete reserved folder should fail
        $deleteReservedResponse = $this->actingAs($this->admin)->deleteJson('/admin/mailbox/folders', [
            'account_id' => $account->id,
            'folder_id' => 'inbox',
        ]);
        $deleteReservedResponse->assertStatus(422);
    }

    /**
     * Test forgot password and reset password flow end-to-end.
     */
    public function test_admin_can_request_and_reset_password(): void
    {
        Notification::fake();

        $this->get('/admin/forgot-password')->assertStatus(200);

        $response = $this->post('/admin/forgot-password', [
            'email' => $this->admin->email,
        ]);
        $response->assertSessionHas('success');

        $capturedToken = null;
        Notification::assertSentTo(
            $this->admin,
            AdminResetPasswordNotification::class,
            function ($notification) use (&$capturedToken) {
                $mailMessage = $notification->toMail($this->admin);
                $this->assertStringContainsString('Şifremi Sıfırla', $mailMessage->actionText);
                $capturedToken = $notification->token;

                return ! empty($capturedToken);
            }
        );

        $this->get("/admin/reset-password/{$capturedToken}?email={$this->admin->email}")
            ->assertStatus(200);

        $resetResponse = $this->post('/admin/reset-password', [
            'token' => $capturedToken,
            'email' => $this->admin->email,
            'password' => 'newpassword123',
            'password_confirmation' => 'newpassword123',
        ]);

        $resetResponse->assertRedirect('/admin/login');
        $this->assertTrue(Hash::check('newpassword123', $this->admin->fresh()->password));

        // Verify admin can log in with the new password
        $this->post('/admin/login', [
            'login' => $this->admin->username,
            'password' => 'newpassword123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ])->assertRedirect('/admin/dashboard');
        $this->assertAuthenticatedAs($this->admin);
    }

    /**
     * Test authenticated user can update profile info and password.
     */
    public function test_admin_can_update_profile_and_password(): void
    {
        $this->actingAs($this->admin)->get('/admin/profile')->assertStatus(200);

        $updateResponse = $this->actingAs($this->admin)->put('/admin/profile', [
            'name' => 'Mahmut Updated',
            'username' => 'mahmut_dev',
            'email' => 'admin@mahmuttuysuz.net',
        ]);
        $updateResponse->assertSessionHas('success');

        $this->assertEquals('Mahmut Updated', $this->admin->fresh()->name);
        $this->assertEquals('mahmut_dev', $this->admin->fresh()->username);

        $pwdResponse = $this->actingAs($this->admin)->put('/admin/profile/password', [
            'current_password' => 'password123',
            'password' => 'supersecret123',
            'password_confirmation' => 'supersecret123',
        ]);
        $pwdResponse->assertSessionHas('success');
        $this->assertTrue(Hash::check('supersecret123', $this->admin->fresh()->password));
    }

    /**
     * Test admin can manage sub-users and editor role is restricted.
     */
    public function test_admin_can_manage_sub_users(): void
    {
        $this->actingAs($this->admin)->get('/admin/users')->assertStatus(200);

        $createResponse = $this->actingAs($this->admin)->post('/admin/users', [
            'name' => 'Editör Kullanıcı',
            'username' => 'editor1',
            'email' => 'editor1@mahmuttuysuz.net',
            'role' => 'editor',
            'password' => 'editorpass123',
            'password_confirmation' => 'editorpass123',
        ]);
        $createResponse->assertRedirect('/admin/users');

        $editor = User::where('username', 'editor1')->firstOrFail();
        $this->assertEquals('editor', $editor->role);

        // Editor cannot access sub-user management
        $this->flushSession();
        $this->actingAs($editor)->get('/admin/users')->assertStatus(403);
        $this->flushSession();

        // Admin can update sub-user
        $this->actingAs($this->admin)->put("/admin/users/{$editor->id}", [
            'name' => 'Editör Güncel',
            'username' => 'editor1',
            'email' => 'editor1@mahmuttuysuz.net',
            'role' => 'editor',
        ])->assertRedirect('/admin/users');
        $this->assertEquals('Editör Güncel', $editor->fresh()->name);

        // Nobody else can be created as superadmin
        $this->actingAs($this->admin)->post('/admin/users', [
            'name' => 'Fake Super',
            'username' => 'fakesuper',
            'email' => 'fakesuper@mahmuttuysuz.net',
            'role' => 'superadmin',
            'password' => 'editorpass123',
            'password_confirmation' => 'editorpass123',
        ])->assertSessionHasErrors('role');

        // Superadmin cannot be deleted or edited by another admin
        $superAdmin = User::factory()->create(['role' => 'superadmin']);
        $this->actingAs($this->admin)->put("/admin/users/{$superAdmin->id}", [
            'name' => 'Hacked',
            'username' => $superAdmin->username,
            'email' => $superAdmin->email,
            'role' => 'editor',
        ])->assertStatus(403);
        $this->actingAs($this->admin)->delete("/admin/users/{$superAdmin->id}")
            ->assertSessionHasErrors('error');

        // Admin can delete sub-user
        $this->actingAs($this->admin)->delete("/admin/users/{$editor->id}")
            ->assertRedirect('/admin/users');
        $this->assertSoftDeleted('users', ['id' => $editor->id]);
    }

    /**
     * Test role permissions for admin and editor roles.
     */
    public function test_role_permissions_are_enforced(): void
    {
        $regularAdmin = User::factory()->create(['role' => 'admin']);
        $editor = User::factory()->create(['role' => 'editor']);

        // Regular admin: allowed routes
        $this->actingAs($regularAdmin)->get('/admin/dashboard')->assertStatus(200);
        $this->actingAs($regularAdmin)->get('/admin/projects')->assertStatus(200);
        $this->actingAs($regularAdmin)->get('/admin/blogs')->assertStatus(200);
        $this->actingAs($regularAdmin)->get('/admin/contacts')->assertStatus(200);
        $this->actingAs($regularAdmin)->get('/admin/profile')->assertStatus(200);

        // Regular admin: blocked from superadmin-only routes
        $this->actingAs($regularAdmin)->get('/admin/users')->assertStatus(403);
        $this->actingAs($regularAdmin)->get('/admin/mailbox')->assertStatus(403);
        $this->actingAs($regularAdmin)->get('/admin/ai-settings')->assertStatus(403);
        $this->actingAs($regularAdmin)->get('/admin/ai-settings/usage')->assertStatus(403);
        $this->actingAs($regularAdmin)->get('/admin/mail-settings')->assertStatus(403);

        // Editor: allowed routes (Dashboard with blog-only stats, Blogs, Profile)
        $this->actingAs($editor)->get('/admin/dashboard')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->has('stats.total_blogs')
                ->missing('stats.total_projects')
            );
        $this->actingAs($editor)->get('/admin/blogs')->assertStatus(200);
        $this->actingAs($editor)->get('/admin/profile')->assertStatus(200);

        // Editor: blocked from everything else
        $this->actingAs($editor)->get('/admin/projects')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/experiences')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/socials')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/comments')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/contacts')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/logs')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/settings')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/users')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/mailbox')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/ai-settings')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/ai-settings/usage')->assertStatus(403);
        $this->actingAs($editor)->get('/admin/mail-settings')->assertStatus(403);
    }

    /**
     * Test admin login enforces Turnstile when enabled.
     */
    public function test_admin_login_enforces_turnstile_when_enabled(): void
    {
        config([
            'services.turnstile.enabled' => true,
            'services.turnstile.secret_key' => '1x0000000000000000000000000000000AA',
        ]);

        // Missing token should fail
        $this->post('/admin/login', [
            'login' => 'mahmut',
            'password' => 'password123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ])->assertSessionHasErrors('turnstile_token');
        $this->assertGuest();

        // Valid token (dummy test secret passes) should succeed
        $this->post('/admin/login', [
            'login' => 'mahmut',
            'password' => 'password123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
            'turnstile_token' => 'test-token',
        ])->assertRedirect('/admin/dashboard');
        $this->assertAuthenticatedAs($this->admin);
    }

    /**
     * Reseeding must not roll back a changed admin password or edited content.
     */
    public function test_reseeding_does_not_overwrite_admin_password_or_content(): void
    {
        $this->admin->update([
            'password' => Hash::make('rotated-password'),
        ]);

        $project = Project::query()->firstOrFail();
        $project->update(['description_tr' => 'Panelden değiştirilen açıklama']);

        $this->seed(PortfolioSeeder::class);

        $this->assertTrue(Hash::check('rotated-password', $this->admin->fresh()->password));
        $this->assertSame('Panelden değiştirilen açıklama', $project->fresh()->description_tr);
    }

    /**
     * Password reset does not reveal whether an email address exists.
     */
    public function test_unknown_password_reset_email_returns_the_same_success_message(): void
    {
        Notification::fake();

        $response = $this->post('/admin/forgot-password', [
            'email' => 'nobody@example.com',
        ]);

        $response->assertSessionHas('success');
        $response->assertSessionDoesntHaveErrors();
        Notification::assertNothingSent();
    }

    /**
     * Custom SVG icons cannot store script or event-handler markup.
     */
    public function test_social_svg_icon_strips_active_content(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/socials', [
            'name' => 'Unsafe SVG',
            'url' => 'https://example.com/unsafe',
            'icon_type' => 'svg',
            'icon_value' => '<svg onload="alert(1)"><script>alert(1)</script><path d="M0 0"/></svg>',
            'is_active' => true,
            'sort_order' => 9,
        ]);

        $response->assertRedirect('/admin/socials');

        $stored = SocialLink::query()->where('name', 'Unsafe SVG')->firstOrFail();
        $this->assertStringNotContainsString('<script', $stored->icon_value);
        $this->assertStringNotContainsString('onload', $stored->icon_value);
        $this->assertStringContainsString('<path', $stored->icon_value);
    }

    public function test_production_configuration_rejects_missing_security_settings(): void
    {
        $validKey = 'base64:'.base64_encode(random_bytes(32));

        $this->assertNull(AppServiceProvider::productionConfigurationError(
            $validKey,
            'https://mahmuttuysuz.net',
            true,
            'turnstile-secret',
        ));

        $this->assertNotNull(AppServiceProvider::productionConfigurationError(
            AppServiceProvider::LEAKED_APP_KEY,
            'https://mahmuttuysuz.net',
            true,
            'turnstile-secret',
        ));

        $this->assertNotNull(AppServiceProvider::productionConfigurationError(
            $validKey,
            'http://localhost',
            true,
            'turnstile-secret',
        ));

        $this->assertNotNull(AppServiceProvider::productionConfigurationError(
            $validKey,
            'https://mahmuttuysuz.net',
            false,
            '',
        ));
    }

    public function test_docker_env_template_does_not_publish_secrets(): void
    {
        $contents = (string) file_get_contents(base_path('.env.docker'));

        $this->assertMatchesRegularExpression('/^APP_ENV=local$/m', $contents);
        $this->assertMatchesRegularExpression('/^APP_KEY=$/m', $contents);
        $this->assertMatchesRegularExpression('/^DB_PASSWORD=$/m', $contents);
        $this->assertMatchesRegularExpression('/^DB_ROOT_PASSWORD=$/m', $contents);
        $this->assertDoesNotMatchRegularExpression('/^APP_KEY=base64:/m', $contents);
        $this->assertStringNotContainsString(AppServiceProvider::LEAKED_APP_KEY, $contents);
        $this->assertStringNotContainsString('secret123', $contents);
    }

    public function test_seeded_mail_accounts_omit_password_when_mail_password_is_empty(): void
    {
        config(['mail.mailers.smtp.password' => null]);
        MailAccount::query()->delete();

        $this->seed(MailAccountSeeder::class);

        $info = MailAccount::query()->where('email', 'info@mahmuttuysuz.net')->firstOrFail();
        $admin = MailAccount::query()->where('email', 'admin@mahmuttuysuz.net')->firstOrFail();

        $this->assertNull($info->password);
        $this->assertNull($admin->password);
    }

    public function test_seeded_mail_accounts_store_configured_mail_password(): void
    {
        config(['mail.mailers.smtp.password' => 'mailbox-secret-value']);
        MailAccount::query()->delete();

        $this->seed(MailAccountSeeder::class);

        $info = MailAccount::query()->where('email', 'info@mahmuttuysuz.net')->firstOrFail();

        $this->assertSame('mailbox-secret-value', $info->password);
    }

    public function test_production_login_with_the_default_password_requires_a_change(): void
    {
        $this->app->instance('env', 'production');

        $response = $this->withHeader('Sec-Fetch-Site', 'same-origin')->post('/admin/login', [
            'email' => 'admin@mahmuttuysuz.net',
            'password' => 'password123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ]);

        $response->assertRedirect(route('admin.profile.edit'));
        $this->assertTrue($this->admin->fresh()->must_change_password);

        $this->actingAs($this->admin->fresh())
            ->get('/admin/dashboard')
            ->assertRedirect(route('admin.profile.edit'));
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function makeActivityLog(array $overrides = []): ActivityLog
    {
        return ActivityLog::create(array_merge([
            'ip_address' => '203.0.113.10',
            'user_agent' => 'Mozilla/5.0',
            'event_type' => 'page_view',
            'method' => 'GET',
            'url' => 'http://localhost/',
            'is_bot' => false,
        ], $overrides));
    }

    private function createTiedActivityLogs(int $count): void
    {
        $stamp = now()->subHour();

        foreach (range(1, $count) as $number) {
            $log = $this->makeActivityLog([
                'url' => 'http://localhost/tie-'.$number,
                'ip_address' => '203.0.113.'.$number,
            ]);

            ActivityLog::query()->whereKey($log->id)->update([
                'created_at' => $stamp,
                'updated_at' => $stamp,
            ]);
        }
    }
}
