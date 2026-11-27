<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\MailAccount;
use App\Models\MailSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class MailSettingController extends Controller
{
    /**
     * Display the mail settings page.
     */
    public function index(): Response
    {
        $settings = MailSetting::current();
        $accounts = MailAccount::orderBy('id')->get();
        $defaultSender = MailAccount::defaultSender();
        $defaultNotify = MailAccount::defaultNotify();

        return Inertia::render('Admin/Mail/Index', [
            'settings' => array_merge($settings->toArray(), [
                'from_address' => $defaultSender?->email ?? config('mail.from.address'),
                'from_name' => $defaultSender?->name ?? config('mail.from.name'),
                'notify_email' => $defaultNotify?->email ?? '',
                'username' => $defaultSender?->email ?? '',
            ]),
            'accounts' => $accounts,
        ]);
    }

    /**
     * Update mail settings.
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'mailer' => ['required', 'string', 'in:smtp,sendmail,log'],
            'host' => ['nullable', 'string', 'max:255'],
            'port' => ['required', 'integer', 'min:1', 'max:65535'],
            'encryption' => ['required', 'string', 'in:tls,ssl,none'],
            'from_address' => ['nullable', 'email', 'max:255'],
            'notify_email' => ['nullable', 'email', 'max:255'],
            'verify_peer' => ['boolean'],
            'is_active' => ['boolean'],
        ]);

        if (! empty($validated['from_address'])) {
            $senderAccount = MailAccount::where('email', $validated['from_address'])->first();
            if ($senderAccount) {
                MailAccount::where('id', '!=', $senderAccount->id)->update(['is_default_sender' => false]);
                $senderAccount->update(['is_default_sender' => true]);
            }
        }

        if (! empty($validated['notify_email'])) {
            $notifyAccount = MailAccount::where('email', $validated['notify_email'])->first();
            if ($notifyAccount) {
                MailAccount::where('id', '!=', $notifyAccount->id)->update(['is_default_notify' => false]);
                $notifyAccount->update(['is_default_notify' => true]);
            }
        }

        $settings = MailSetting::current();
        $settings->update([
            'mailer' => $validated['mailer'],
            'host' => $validated['host'] ?? null,
            'port' => $validated['port'],
            'encryption' => $validated['encryption'],
            'verify_peer' => $validated['verify_peer'] ?? false,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        ActivityLog::logEvent('mail_settings_updated', $request, [
            'mailer' => $settings->mailer,
            'host' => $settings->host,
            'port' => $settings->port,
            'from_address' => MailAccount::defaultSender()?->email,
            'notify_email' => MailAccount::defaultNotify()?->email,
        ]);

        return redirect()->route('admin.mail-settings.index')
            ->with('success', 'E-posta sunucu ayarları başarıyla kaydedildi.');
    }

    /**
     * Send a test email to verify SMTP configuration.
     */
    public function sendTestMail(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'test_email' => ['required', 'email'],
        ]);

        $settings = MailSetting::current();
        $sender = MailAccount::defaultSender();
        $fromAddress = $sender?->email ?: config('mail.from.address');
        $fromName = $sender?->name ?: config('mail.from.name');

        try {
            // Apply settings to runtime configuration
            $settings->applyToConfig();

            $recipient = $validated['test_email'];
            $subject = 'Portfolyo SMTP Test E-postası';
            $currentTime = now()->format('d.m.Y H:i:s');

            $htmlContent = "
                <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; padding: 24px; border-radius: 12px; border: 1px solid #1e293b;'>
                    <h2 style='color: #38bdf8; margin-top: 0;'>SMTP Sunucu Bağlantı Testi Başarılı!</h2>
                    <p style='color: #94a3b8; font-size: 15px; line-height: 1.6;'>
                        Bu e-posta, <strong>{$fromName}</strong> portfolyo web siteniz üzerinden gönderilen SMTP yapılandırma test mesajıdır.
                    </p>
                    <div style='background: #1e293b; padding: 16px; border-radius: 8px; margin: 20px 0; font-family: monospace; font-size: 13px; color: #cbd5e1;'>
                        <div><strong>Sürücü (Mailer):</strong> {$settings->mailer}</div>
                        <div><strong>Sunucu (Host):</strong> {$settings->host}</div>
                        <div><strong>Port:</strong> {$settings->port}</div>
                        <div><strong>Şifreleme:</strong> {$settings->encryption}</div>
                        <div><strong>Gönderen:</strong> {$fromAddress} ({$fromName})</div>
                        <div><strong>Tarih:</strong> {$currentTime}</div>
                    </div>
                    <p style='color: #10b981; font-weight: bold;'>
                        ✓ E-posta sunucunuz sağlıklı şekilde çalışmaktadır.
                    </p>
                </div>
            ";

            Mail::html($htmlContent, function ($message) use ($recipient, $subject, $fromAddress, $fromName) {
                $message->to($recipient)
                    ->subject($subject);

                if (! empty($fromAddress)) {
                    $message->from($fromAddress, $fromName ?: config('app.name'));
                }
            });

            ActivityLog::logEvent('mail_test_sent', $request, [
                'recipient' => $recipient,
                'status' => 'success',
            ]);

            $successMsg = "Test e-postası ({$recipient}) adresine başarıyla gönderildi! SMTP bağlantınız sorunsuz çalışıyor.";

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => true,
                    'message' => $successMsg,
                ]);
            }

            return back()->with('success', $successMsg);
        } catch (Throwable $e) {
            $errorMsg = 'Test e-postası gönderilemedi: '.$e->getMessage();

            ActivityLog::logEvent('mail_test_failed', $request, [
                'recipient' => $validated['test_email'],
                'error' => $e->getMessage(),
            ]);

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => $errorMsg,
                ], 422);
            }

            return back()->withErrors(['test_email' => $errorMsg]);
        }
    }
}
