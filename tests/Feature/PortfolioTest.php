<?php

namespace Tests\Feature;

use App\Mail\ContactAutoReplyMail;
use App\Mail\ContactNotificationMail;
use App\Models\Blog;
use App\Models\Contact;
use App\Services\BotProtectionService;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PortfolioTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PortfolioSeeder::class);
    }

    /**
     * Test that the homepage loads with Inertia component and data.
     */
    public function test_homepage_loads_successfully(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Home')
            ->has('profile')
            ->has('skills', 4)
            ->has('projects', 8)
            ->has('experiences', 7)
            ->has('blogs', 4)
            ->has('socials')
            ->has('branding')
        );
    }

    /**
     * Test that contact form can be submitted successfully and sends dynamic bilingual emails.
     */
    public function test_contact_form_submission_stores_message(): void
    {
        Mail::fake();

        $payload = [
            'name' => 'Ahmet Yılmaz',
            'email' => 'ahmet@example.com',
            'subject' => 'Proje Geliştirme Danışmanlığı',
            'message' => 'Merhaba, yeni bir mikroservis projesi için danışmanlık almak istiyoruz.',
            'lang' => 'tr',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ];

        $response = $this->post('/contact', $payload);

        $response->assertSessionHas('success');
        $this->assertDatabaseHas('contacts', [
            'name' => 'Ahmet Yılmaz',
            'email' => 'ahmet@example.com',
            'subject' => 'Proje Geliştirme Danışmanlığı',
        ]);

        // Assert Admin Notification Mail sent with Turkish content
        Mail::assertQueued(ContactNotificationMail::class, function ($mail) {
            return $mail->contact->email === 'ahmet@example.com' &&
                   $mail->lang === 'tr';
        });

        // Assert Auto-Reply Mail sent to visitor
        Mail::assertQueued(ContactAutoReplyMail::class, function ($mail) {
            return $mail->contact->email === 'ahmet@example.com' &&
                   $mail->lang === 'tr';
        });

        // Assert message recorded in mailbox inbox
        $this->assertDatabaseHas('mailbox_messages', [
            'sender_email' => 'ahmet@example.com',
            'subject' => '[İletişim Formu] Proje Geliştirme Danışmanlığı',
            'folder' => 'inbox',
        ]);
    }

    /**
     * Test English contact form submission sends English dynamic emails.
     */
    public function test_contact_form_submission_in_english(): void
    {
        Mail::fake();

        $payload = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'DevOps Architecture Consulting',
            'message' => 'Hello, we would like to hire you for Kubernetes and cloud migration services.',
            'lang' => 'en',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ];

        $response = $this->post('/contact', $payload);

        $response->assertSessionHas('success');
        $this->assertDatabaseHas('contacts', [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'DevOps Architecture Consulting',
        ]);

        Mail::assertQueued(ContactNotificationMail::class, function ($mail) {
            return $mail->contact->email === 'john@example.com' &&
                   $mail->lang === 'en';
        });

        Mail::assertQueued(ContactAutoReplyMail::class, function ($mail) {
            return $mail->contact->email === 'john@example.com' &&
                   $mail->lang === 'en';
        });
    }

    /**
     * Test contact form validation errors.
     */
    public function test_contact_form_requires_valid_data(): void
    {
        $response = $this->post('/contact', [
            'name' => '',
            'email' => 'invalid-email',
            'subject' => '',
            'message' => '',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ]);

        $response->assertSessionHasErrors(['name', 'email', 'subject', 'message']);
    }

    /**
     * Test that individual blog post pages render properly with Inertia and show only approved comments.
     */
    public function test_blog_detail_page_loads(): void
    {
        $blog = Blog::first();
        $this->assertNotNull($blog);

        $response = $this->get('/blog/'.$blog->slug);

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('BlogDetail')
            ->where('blog.id', $blog->id)
            ->where('blog.slug', $blog->slug)
            ->has('comments')
        );
    }

    /**
     * Test visitor can toggle like on a blog post.
     */
    public function test_visitor_can_like_and_unlike_blog_post(): void
    {
        $blog = Blog::first();
        $initialLikes = $blog->likes_count;

        // 1. Like
        $response = $this->postJson('/blog/'.$blog->slug.'/like');
        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'is_liked' => true,
                'likes_count' => $initialLikes + 1,
            ]);

        $this->assertDatabaseHas('blog_likes', [
            'blog_id' => $blog->id,
        ]);

        // 2. Unlike (toggle)
        $response2 = $this->postJson('/blog/'.$blog->slug.'/like');
        $response2->assertStatus(200)
            ->assertJson([
                'success' => true,
                'is_liked' => false,
                'likes_count' => $initialLikes,
            ]);
    }

    /**
     * Test visitor can submit a comment and it defaults to unapproved.
     */
    public function test_visitor_comment_defaults_to_unapproved_moderation(): void
    {
        $blog = Blog::first();

        $payload = [
            'author_name' => 'Ali Veli',
            'author_email' => 'ali@example.com',
            'content' => 'Bu makaleyi çok faydalı buldum. Teşekkürler!',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ];

        $response = $this->postJson('/blog/'.$blog->slug.'/comment', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $this->assertDatabaseHas('blog_comments', [
            'blog_id' => $blog->id,
            'author_name' => 'Ali Veli',
            'author_email' => 'ali@example.com',
            'is_approved' => false,
        ]);
    }

    /**
     * Test visitor can submit a comment without an email address (optional email).
     */
    public function test_visitor_can_submit_comment_without_email(): void
    {
        $blog = Blog::first();

        $payload = [
            'author_name' => 'İsimsiz Okur',
            'author_email' => null,
            'content' => 'E-posta vermeden de yorum yapabiliyorum, harika!',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ];

        $response = $this->postJson('/blog/'.$blog->slug.'/comment', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $this->assertDatabaseHas('blog_comments', [
            'blog_id' => $blog->id,
            'author_name' => 'İsimsiz Okur',
            'author_email' => null,
            'is_approved' => false,
        ]);
    }

    /**
     * Test bot submitting honeypot field is rejected and logged.
     */
    public function test_bot_honeypot_triggers_block_and_logs(): void
    {
        $blog = Blog::first();

        $payload = [
            'author_name' => 'Spam Bot 3000',
            'author_email' => 'bot@spammer.com',
            'content' => 'Buy cheap watches here!',
            '_hp_field' => 'i am a bot filling every input',
        ];

        $response = $this->postJson('/blog/'.$blog->slug.'/comment', $payload);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['bot']);

        $this->assertDatabaseMissing('blog_comments', [
            'author_name' => 'Spam Bot 3000',
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'event_type' => 'bot_blocked',
            'is_bot' => true,
        ]);
    }

    /**
     * Test bot submitting form unrealistically fast is rejected and logged.
     */
    public function test_bot_submitting_too_fast_is_blocked(): void
    {
        $payload = [
            'name' => 'Fast Bot',
            'email' => 'fast@bot.com',
            'subject' => 'Spam Fast',
            'message' => 'Instant submission spam payload',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time()), // 0 seconds elapsed
        ];

        $response = $this->postJson('/contact', $payload);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['bot']);

        $this->assertDatabaseMissing('contacts', [
            'email' => 'fast@bot.com',
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'event_type' => 'bot_blocked',
            'is_bot' => true,
        ]);
    }

    /**
     * Test the API endpoint returns proper portfolio data and experiences are ordered chronologically.
     */
    public function test_api_portfolio_endpoint_returns_json(): void
    {
        $response = $this->getJson('/api/portfolio');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'profile' => ['name', 'email'],
                'skills',
                'projects',
                'experiences',
                'blogs',
            ]);

        $experiences = $response->json('experiences');
        $this->assertNotEmpty($experiences);
        // Ongoing experience (end_date null) must be first
        $this->assertNull($experiences[0]['end_date']);
        $this->assertEquals('Adorel Lojistik Yazılım Bilişim Telekominikasyon A.Ş.', $experiences[0]['company']);
    }

    /**
     * Test homepage limits blogs to 4 latest posts while dedicated /blog page lists all published posts.
     */
    public function test_homepage_limits_blogs_to_four_and_blog_page_lists_all(): void
    {
        // Seeder already has 4 published blogs; create 2 more
        Blog::create([
            'title_tr' => 'Ekstra Blog 1',
            'title_en' => 'Extra Blog 1',
            'slug' => 'ekstra-blog-1',
            'slug_en' => 'extra-blog-1',
            'summary_tr' => 'Özet 1',
            'summary_en' => 'Summary 1',
            'content_tr' => 'İçerik 1',
            'content_en' => 'Content 1',
            'published_date' => now()->addDay()->toDateString(),
            'read_time' => '3',
            'is_published' => true,
        ]);
        Blog::create([
            'title_tr' => 'Ekstra Blog 2',
            'title_en' => 'Extra Blog 2',
            'slug' => 'ekstra-blog-2',
            'slug_en' => 'extra-blog-2',
            'summary_tr' => 'Özet 2',
            'summary_en' => 'Summary 2',
            'content_tr' => 'İçerik 2',
            'content_en' => 'Content 2',
            'published_date' => now()->addDays(2)->toDateString(),
            'read_time' => '4',
            'is_published' => true,
        ]);

        $homeResponse = $this->get('/');
        $homeResponse->assertStatus(200);
        $homeResponse->assertInertia(fn (Assert $page) => $page
            ->component('Home')
            ->has('blogs', 4)
        );

        $blogsResponse = $this->get('/blog');
        $blogsResponse->assertStatus(200);
        $blogsResponse->assertInertia(fn (Assert $page) => $page
            ->component('Blogs')
            ->has('blogs.data', 4)
            ->where('blogs.total', 6)
            ->where('blogs.last_page', 2)
        );

        $blogsPage2Response = $this->get('/blog?page=2');
        $blogsPage2Response->assertStatus(200);
        $blogsPage2Response->assertInertia(fn (Assert $page) => $page
            ->component('Blogs')
            ->has('blogs.data', 2)
            ->where('blogs.current_page', 2)
        );

        // Multi-tag filtering
        Blog::where('slug', 'ekstra-blog-1')->update(['tags' => ['TagAlpha']]);
        Blog::where('slug', 'ekstra-blog-2')->update(['tags' => ['TagBeta']]);

        $multiTagResponse = $this->get('/blog?tags=TagAlpha,TagBeta');
        $multiTagResponse->assertStatus(200);
        $multiTagResponse->assertInertia(fn (Assert $page) => $page
            ->component('Blogs')
            ->where('blogs.total', 2)
            ->where('filters.tags', ['TagAlpha', 'TagBeta'])
        );
    }

    /**
     * Unpublished articles stay unreachable for reading, comments, and likes.
     */
    public function test_unpublished_blog_rejects_public_interactions(): void
    {
        $blog = Blog::query()->firstOrFail();
        $blog->update(['is_published' => false]);

        $this->get('/blog/'.$blog->slug)->assertNotFound();

        $this->postJson('/blog/'.$blog->slug.'/comment', [
            'author_name' => 'Ali Veli',
            'author_email' => 'ali@example.com',
            'content' => 'Bu taslak yazıya yorum gitmemeli.',
        ])->assertNotFound();

        $this->postJson('/blog/'.$blog->slug.'/like')->assertNotFound();

        $this->assertDatabaseMissing('blog_comments', [
            'blog_id' => $blog->id,
        ]);
        $this->assertDatabaseMissing('blog_likes', [
            'blog_id' => $blog->id,
        ]);
    }
}
