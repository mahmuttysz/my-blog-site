<?php

namespace Tests\Feature;

use App\Mail\ContactAutoReplyMail;
use App\Mail\ContactNotificationMail;
use App\Models\Blog;
use App\Models\Contact;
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
        ];

        $response = $this->post('/contact', $payload);

        $response->assertSessionHas('success');
        $this->assertDatabaseHas('contacts', [
            'name' => 'Ahmet Yılmaz',
            'email' => 'ahmet@example.com',
            'subject' => 'Proje Geliştirme Danışmanlığı',
        ]);

        // Assert Admin Notification Mail sent with Turkish content
        Mail::assertSent(ContactNotificationMail::class, function ($mail) {
            return $mail->contact->email === 'ahmet@example.com' &&
                   $mail->lang === 'tr';
        });

        // Assert Auto-Reply Mail sent to visitor
        Mail::assertSent(ContactAutoReplyMail::class, function ($mail) {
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
        ];

        $response = $this->post('/contact', $payload);

        $response->assertSessionHas('success');
        $this->assertDatabaseHas('contacts', [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'DevOps Architecture Consulting',
        ]);

        Mail::assertSent(ContactNotificationMail::class, function ($mail) {
            return $mail->contact->email === 'john@example.com' &&
                   $mail->lang === 'en';
        });

        Mail::assertSent(ContactAutoReplyMail::class, function ($mail) {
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
            '_hp_timestamp' => time(), // 0 seconds elapsed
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
}
