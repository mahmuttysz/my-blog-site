<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\User;
use App\Services\BotProtectionService;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class PhaseOneSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PortfolioSeeder::class);
        $this->admin = User::where('email', 'admin@mahmuttuysuz.net')->firstOrFail();
    }

    public function test_activity_log_ignores_spoofed_proxy_headers_from_untrusted_ip(): void
    {
        $request = Request::create('/contact', 'POST', [], [], [], [
            'REMOTE_ADDR' => '198.51.100.99',
            'HTTP_CF_CONNECTING_IP' => '203.0.113.5',
            'HTTP_TRUE_CLIENT_IP' => '203.0.113.6',
            'HTTP_X_FORWARDED_FOR' => '203.0.113.7',
            'HTTP_X_REAL_IP' => '203.0.113.8',
        ]);

        $this->assertSame('198.51.100.99', ActivityLog::resolveClientIp($request));
    }

    public function test_bot_protection_requires_valid_hmac_signed_timestamp(): void
    {
        $basePayload = [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'subject' => 'Subject',
            'message' => 'Test message body',
        ];

        // 1. Missing _hp_timestamp
        $this->postJson('/contact', $basePayload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['bot']);

        // 2. Plain unsigned integer timestamp (bypass attempt)
        $this->postJson('/contact', [
            ...$basePayload,
            '_hp_timestamp' => (string) (time() - 10),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['bot']);

        // 3. Tampered signature
        $this->postJson('/contact', [
            ...$basePayload,
            '_hp_timestamp' => (time() - 10).'.'.str_repeat('a', 64),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['bot']);
    }

    public function test_bot_protection_fails_closed_on_turnstile_network_error_for_admin_login(): void
    {
        config([
            'services.turnstile.enabled' => true,
            'services.turnstile.secret_key' => 'real-secret-key-for-test',
        ]);

        Http::fake(function (): void {
            throw new ConnectionException('Cloudflare unreachable');
        });

        // Admin login must fail closed when Turnstile verification errors out
        $this->post('/admin/login', [
            'login' => 'mahmut',
            'password' => 'password123',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
            'turnstile_token' => 'some-token',
        ])->assertSessionHasErrors(['turnstile_token', 'bot']);

        $this->assertGuest();
        $this->assertDatabaseHas('activity_logs', [
            'event_type' => 'bot_blocked',
            'is_bot' => true,
        ]);

        // Public contact form continues to fail open during external Turnstile network outage
        $this->post('/contact', [
            'name' => 'Legit Visitor',
            'email' => 'visitor@example.com',
            'subject' => 'Hello',
            'message' => 'Valid message during Turnstile outage.',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
            'turnstile_token' => 'some-token',
        ])->assertSessionHas('success');
    }

    public function test_admin_login_rate_limiter_throttles_by_identifier_and_ip(): void
    {
        $key = 'mahmut|127.0.0.1';
        RateLimiter::clear($key);

        for ($i = 0; $i < 5; $i++) {
            $this->post('/admin/login', [
                'login' => 'mahmut',
                'password' => 'wrong-password',
                '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
            ])->assertSessionHasErrors('login');
        }

        // 6th attempt for the same identifier + IP is throttled
        $this->post('/admin/login', [
            'login' => 'mahmut',
            'password' => 'wrong-password',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ])->assertStatus(429);

        // Different identifier from the same IP is not blocked by mahmut's bucket
        $this->post('/admin/login', [
            'login' => 'anotheruser',
            'password' => 'wrong-password',
            '_hp_timestamp' => BotProtectionService::generateTimestampToken(time() - 5),
        ])->assertSessionHasErrors('login');
    }

    public function test_password_reset_rate_limiter_throttles_by_email_and_ip(): void
    {
        Notification::fake();

        for ($i = 0; $i < 5; $i++) {
            $this->post('/admin/forgot-password', [
                'email' => 'nobody@example.com',
            ])->assertSessionHas('success');
        }

        $this->post('/admin/forgot-password', [
            'email' => 'nobody@example.com',
        ])->assertStatus(429);
    }

    public function test_sub_user_password_requires_12_chars_in_production_and_invalidates_sessions(): void
    {
        $this->app->instance('env', 'production');

        // 8-char password is rejected in production
        $this->actingAs($this->admin)
            ->withHeader('Sec-Fetch-Site', 'same-origin')
            ->post('/admin/users', [
                'name' => 'Editor Prod',
                'username' => 'editor_prod',
                'email' => 'editor_prod@mahmuttuysuz.net',
                'role' => 'editor',
                'password' => 'short123',
                'password_confirmation' => 'short123',
            ])->assertSessionHasErrors('password');

        // 12-char password succeeds
        $this->actingAs($this->admin)
            ->withHeader('Sec-Fetch-Site', 'same-origin')
            ->post('/admin/users', [
                'name' => 'Editor Prod',
                'username' => 'editor_prod',
                'email' => 'editor_prod@mahmuttuysuz.net',
                'role' => 'editor',
                'password' => 'StrongPass1234',
                'password_confirmation' => 'StrongPass1234',
            ])->assertRedirect('/admin/users');

        $subUser = User::where('username', 'editor_prod')->firstOrFail();

        // Simulate an active session in the sessions table
        DB::table('sessions')->insert([
            'id' => 'sub-user-session-1',
            'user_id' => $subUser->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'TestBrowser',
            'payload' => 'test',
            'last_activity' => time(),
        ]);

        // Changing role invalidates active sessions
        $this->actingAs($this->admin)
            ->withHeader('Sec-Fetch-Site', 'same-origin')
            ->put("/admin/users/{$subUser->id}", [
                'name' => 'Editor Prod',
                'username' => 'editor_prod',
                'email' => 'editor_prod@mahmuttuysuz.net',
                'role' => 'admin',
            ])->assertRedirect('/admin/users');

        $this->assertDatabaseMissing('sessions', ['id' => 'sub-user-session-1']);

        // Simulate another active session, then delete user
        DB::table('sessions')->insert([
            'id' => 'sub-user-session-2',
            'user_id' => $subUser->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'TestBrowser',
            'payload' => 'test',
            'last_activity' => time(),
        ]);

        $this->actingAs($this->admin)
            ->withHeader('Sec-Fetch-Site', 'same-origin')
            ->delete("/admin/users/{$subUser->id}")
            ->assertRedirect('/admin/users');

        $this->assertDatabaseMissing('sessions', ['id' => 'sub-user-session-2']);
    }

    public function test_updating_own_password_invalidates_other_sessions_and_session_encrypt_is_enabled(): void
    {
        $this->assertTrue((bool) config('session.encrypt'));

        DB::table('sessions')->insert([
            'id' => 'other-device-session',
            'user_id' => $this->admin->id,
            'ip_address' => '198.51.100.10',
            'user_agent' => 'OtherDevice',
            'payload' => 'test',
            'last_activity' => time(),
        ]);

        $this->actingAs($this->admin)->put('/admin/profile/password', [
            'current_password' => 'password123',
            'password' => 'NewStrongPassword123',
            'password_confirmation' => 'NewStrongPassword123',
        ])->assertSessionHas('success');

        $this->assertDatabaseMissing('sessions', ['id' => 'other-device-session']);
        $this->assertAuthenticatedAs($this->admin);
    }
}
