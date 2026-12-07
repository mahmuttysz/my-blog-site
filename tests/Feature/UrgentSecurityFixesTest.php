<?php

namespace Tests\Feature;

use App\Mail\ContactAutoReplyMail;
use App\Mail\ContactNotificationMail;
use App\Models\Contact;
use App\Models\MailAccount;
use App\Models\MailboxAttachment;
use App\Models\MailboxMessage;
use App\Models\MailSetting;
use App\Models\User;
use App\Services\ImapService;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Contracts\Mail\Factory as MailFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\SendQueuedMailable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class UrgentSecurityFixesTest extends TestCase
{
    use RefreshDatabase;

    protected User $superAdmin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PortfolioSeeder::class);
        $this->superAdmin = User::query()->where('email', 'admin@mahmuttuysuz.net')->firstOrFail();
    }

    public function test_queued_contact_mailables_apply_database_mail_settings_when_worker_runs(): void
    {
        MailSetting::current()->update([
            'mailer' => 'array',
            'host' => 'smtp.production-example.com',
            'port' => 465,
            'encryption' => 'ssl',
            'verify_peer' => true,
            'is_active' => true,
        ]);

        $sender = MailAccount::defaultSender();
        $this->assertNotNull($sender);
        $sender->update([
            'email' => 'mailer@mahmuttuysuz.net',
            'name' => 'Mahmut Mailer',
            'password' => 'smtp-live-secret-2026',
        ]);

        // Simulate an unconfigured queue worker process where MAIL_MAILER defaulted to 'log'
        config([
            'mail.default' => 'log',
            'mail.mailers.smtp.host' => '127.0.0.1',
            'mail.mailers.smtp.username' => null,
            'mail.mailers.smtp.password' => null,
            'mail.from.address' => 'hello@example.com',
        ]);
        app('mail.manager')->mailer('array')->getSymfonyTransport()->flush();

        $contact = Contact::query()->create([
            'name' => 'Ziyaretçi Test',
            'email' => 'visitor@example.com',
            'subject' => 'Kuyruk SMTP Testi',
            'message' => 'Kuyruk işçisi dinamik ayarları kullanmalı.',
        ]);

        $notification = (new ContactNotificationMail($contact, 'tr'))->to('admin@mahmuttuysuz.net');
        $autoReply = (new ContactAutoReplyMail($contact, 'tr'))->to('visitor@example.com');

        (new SendQueuedMailable($notification))->handle(app(MailFactory::class));
        (new SendQueuedMailable($autoReply))->handle(app(MailFactory::class));

        $this->assertSame('array', config('mail.default'));
        $this->assertSame('smtp.production-example.com', config('mail.mailers.smtp.host'));
        $this->assertSame('mailer@mahmuttuysuz.net', config('mail.mailers.smtp.username'));
        $this->assertSame('smtp-live-secret-2026', config('mail.mailers.smtp.password'));
        $this->assertSame('mailer@mahmuttuysuz.net', config('mail.from.address'));

        $sentMessages = app('mail.manager')->mailer('array')->getSymfonyTransport()->messages();
        $this->assertCount(2, $sentMessages);
    }

    public function test_queued_contact_mailables_skip_delivery_when_mail_service_is_disabled(): void
    {
        MailSetting::current()->update([
            'mailer' => 'array',
            'is_active' => false,
        ]);
        app('mail.manager')->mailer('array')->getSymfonyTransport()->flush();

        $contact = Contact::query()->create([
            'name' => 'Pasif Test',
            'email' => 'disabled@example.com',
            'subject' => 'Pasif Sunucu',
            'message' => 'Gönderim kapalıyken çıkmalı.',
        ]);

        $notification = (new ContactNotificationMail($contact, 'tr'))->to('admin@mahmuttuysuz.net');
        (new SendQueuedMailable($notification))->handle(app(MailFactory::class));

        $sentMessages = app('mail.manager')->mailer('array')->getSymfonyTransport()->messages();
        $this->assertCount(0, $sentMessages);
    }

    public function test_mail_accounts_never_expose_plaintext_passwords_in_inertia_responses(): void
    {
        $account = MailAccount::query()->firstOrFail();
        $account->update(['password' => 'TopSecretImapPass!99']);

        $mailSettingsResponse = $this->actingAs($this->superAdmin)->get('/admin/mail-settings');
        $mailSettingsResponse->assertOk();
        $mailSettingsResponse->assertDontSee('TopSecretImapPass!99');
        $mailSettingsResponse->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Mail/Index')
            ->where('accounts.0.has_password', true)
            ->missing('accounts.0.password')
        );

        $mailboxResponse = $this->actingAs($this->superAdmin)->get('/admin/mailbox');
        $mailboxResponse->assertOk();
        $mailboxResponse->assertDontSee('TopSecretImapPass!99');
        $mailboxResponse->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Mailbox/Index')
            ->where('accounts.0.has_password', true)
            ->missing('accounts.0.password')
            ->missing('currentAccount.password')
        );
    }

    public function test_mail_account_gracefully_handles_undecryptable_legacy_password(): void
    {
        $account = MailAccount::query()->firstOrFail();
        DB::table('mail_accounts')
            ->where('id', $account->id)
            ->update(['password' => 'not-a-valid-ciphertext']);

        $fresh = $account->fresh();
        $this->assertNull($fresh->decryptedPassword());
        $this->assertFalse($fresh->has_password);

        $this->actingAs($this->superAdmin)
            ->get('/admin/mail-settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('accounts.0.has_password', false)
                ->missing('accounts.0.password')
            );
    }

    #[TestWith(['exploit.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'])]
    #[TestWith(['phish.html', 'text/html', '<!DOCTYPE html><script>alert(1)</script>'])]
    #[TestWith(['spoofed.png', 'image/png', '<html><body><script>alert(1)</script></body></html>'])]
    public function test_active_mailbox_attachments_are_forced_to_download_and_never_rendered_inline(
        string $filename,
        string $claimedMime,
        string $payload,
    ): void {
        Storage::fake('local');

        $account = MailAccount::query()->firstOrFail();
        $message = MailboxMessage::query()->create([
            'mail_account_id' => $account->id,
            'folder' => 'inbox',
            'sender_email' => 'attacker@example.com',
            'recipient_email' => $account->email,
            'subject' => 'Zararlı Ek Testi',
            'body_text' => 'Ekteki dosyaya bakın',
            'received_at' => now(),
        ]);

        $storagePath = "mailbox_attachments/{$account->id}/2026/12/test_{$filename}";
        Storage::disk('local')->put($storagePath, $payload);

        $attachment = MailboxAttachment::query()->create([
            'mailbox_message_id' => $message->id,
            'filename' => $filename,
            'file_path' => $storagePath,
            'content_type' => $claimedMime,
            'size' => strlen($payload),
            'is_inline' => false,
        ]);

        if (str_ends_with($filename, '.svg')) {
            $this->assertFalse($attachment->is_image);
        }
        $this->assertArrayNotHasKey('file_path', $attachment->toArray());

        $response = $this->actingAs($this->superAdmin)
            ->get("/admin/mailbox/attachments/{$attachment->id}/preview");

        $response->assertOk();
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $response->assertHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        $this->assertStringStartsWith('application/octet-stream', (string) $response->headers->get('Content-Type'));
        $this->assertStringStartsWith('attachment;', (string) $response->headers->get('Content-Disposition'));
    }

    public function test_safe_raster_image_attachment_previews_inline_with_sandbox_headers(): void
    {
        Storage::fake('local');

        $account = MailAccount::query()->firstOrFail();
        $message = MailboxMessage::query()->create([
            'mail_account_id' => $account->id,
            'folder' => 'inbox',
            'sender_email' => 'client@example.com',
            'recipient_email' => $account->email,
            'subject' => 'Görsel Eki',
            'body_text' => 'PNG görseli',
            'received_at' => now(),
        ]);

        // Minimal valid 1x1 PNG binary
        $pngBytes = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            true
        );
        $storagePath = "mailbox_attachments/{$account->id}/2026/12/photo.png";
        Storage::disk('local')->put($storagePath, (string) $pngBytes);

        $attachment = MailboxAttachment::query()->create([
            'mailbox_message_id' => $message->id,
            'filename' => 'photo.png',
            'file_path' => $storagePath,
            'content_type' => 'image/png',
            'size' => strlen((string) $pngBytes),
            'is_inline' => false,
        ]);

        $this->assertTrue($attachment->is_image);

        $response = $this->actingAs($this->superAdmin)
            ->get("/admin/mailbox/attachments/{$attachment->id}/preview");

        $response->assertOk();
        $response->assertHeader('Content-Type', 'image/png');
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringStartsWith('inline;', (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('sandbox', (string) $response->headers->get('Content-Security-Policy'));
    }

    public function test_migration_moves_legacy_public_mailbox_attachments_to_private_disk(): void
    {
        Storage::fake('public');
        Storage::fake('local');

        $account = MailAccount::query()->firstOrFail();
        $message = MailboxMessage::query()->create([
            'mail_account_id' => $account->id,
            'folder' => 'inbox',
            'sender_email' => 'legacy@example.com',
            'recipient_email' => $account->email,
            'subject' => 'Eski Ek',
            'body_text' => 'Eski public disk kaydı',
            'received_at' => now(),
        ]);

        $legacyPath = "mailbox_attachments/{$account->id}/2026/11/legacy_invoice.pdf";
        Storage::disk('public')->put($legacyPath, '%PDF-1.4 legacy content');

        $attachment = MailboxAttachment::query()->create([
            'mailbox_message_id' => $message->id,
            'filename' => 'legacy_invoice.pdf',
            'file_path' => $legacyPath,
            'content_type' => 'application/pdf',
            'size' => 23,
            'is_inline' => false,
        ]);

        $migration = require database_path('migrations/2026_12_07_222606_move_mailbox_attachments_to_private_disk.php');
        $migration->up();

        $this->assertTrue(Storage::disk('local')->exists($legacyPath));
        $this->assertFalse(Storage::disk('public')->exists($legacyPath));
        $this->assertSame('local', $attachment->resolvedDisk());
    }

    public function test_imap_quote_helper_escapes_special_chars_and_rejects_control_chars(): void
    {
        $this->assertSame(
            '"My\"Pass\\\\Word!2026"',
            ImapService::quoteImapString('My"Pass\Word!2026')
        );

        $this->expectException(InvalidArgumentException::class);
        ImapService::quoteImapString("bad\r\nA002 LOGOUT");
    }

    public function test_imap_refuses_unencrypted_remote_connection_in_production(): void
    {
        $this->app->instance('env', 'production');

        MailSetting::current()->update([
            'mailer' => 'smtp',
            'host' => 'mail.external-provider.test',
            'port' => 587,
            'encryption' => 'none',
            'is_active' => true,
        ]);

        $account = MailAccount::query()->firstOrFail();
        $account->update(['password' => 'ProdMailSecret!123']);

        $result = ImapService::sync($account, 'inbox', 5);

        $this->assertFalse($result['success']);
        $this->assertStringContainsString('Yayın ortamında şifresiz', $result['message']);
    }
}
