<?php

namespace App\Services;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class BotProtectionService
{
    /**
     * Generate an HMAC-signed timestamp token for bot speed checks.
     */
    public static function generateTimestampToken(?int $timestamp = null): string
    {
        $ts = $timestamp ?? time();
        $signature = hash_hmac('sha256', (string) $ts, (string) config('app.key'));

        return "{$ts}.{$signature}";
    }

    /**
     * Parse and verify an HMAC-signed timestamp token.
     */
    private function parseVerifiedTimestamp(mixed $rawToken): ?int
    {
        if (! is_string($rawToken) || ! str_contains($rawToken, '.')) {
            return null;
        }

        [$tsPart, $sigPart] = explode('.', $rawToken, 2);
        if ($tsPart === '' || $sigPart === '' || ! ctype_digit($tsPart)) {
            return null;
        }

        $expectedSignature = hash_hmac('sha256', $tsPart, (string) config('app.key'));
        if (! hash_equals($expectedSignature, $sigPart)) {
            return null;
        }

        return (int) $tsPart;
    }

    /**
     * Validate incoming request against automated bots and security rules.
     *
     * @return string|null Returns null if legitimate, or error message if bot detected.
     */
    public function validate(Request $request, string $formContext = 'form'): ?string
    {
        $ip = (string) $request->ip();

        // 1. Honeypot check (hidden field should always be empty)
        $honeypot = $request->input('_hp_field');
        if (! empty($honeypot)) {
            ActivityLog::logBot(
                reason: 'honeypot_triggered',
                request: $request,
                extra: ['context' => $formContext, 'honeypot_value' => $honeypot]
            );

            return 'Güvenlik doğrulaması başarısız oldu.';
        }

        // 2. Submission speed check (requires a valid HMAC-signed timestamp token)
        $rawTimestamp = $request->input('_hp_timestamp');
        $timestamp = $this->parseVerifiedTimestamp($rawTimestamp);

        if ($timestamp === null) {
            ActivityLog::logBot(
                reason: empty($rawTimestamp) ? 'missing_submission_time' : 'invalid_submission_time',
                request: $request,
                extra: ['context' => $formContext]
            );

            return 'Güvenlik doğrulaması başarısız oldu. Lütfen sayfayı yenileyip tekrar deneyin.';
        }

        $elapsed = time() - $timestamp;

        if ($elapsed < 1) {
            ActivityLog::logBot(
                reason: 'submitted_too_fast',
                request: $request,
                extra: ['context' => $formContext, 'elapsed_seconds' => $elapsed]
            );

            return 'Form çok hızlı gönderildi. Lütfen bir süre bekleyip tekrar deneyin.';
        }

        // Reject if token is older than 2 hours (stale replay)
        if ($elapsed > 7200) {
            ActivityLog::logBot(
                reason: 'stale_submission_time',
                request: $request,
                extra: ['context' => $formContext, 'elapsed_seconds' => $elapsed]
            );

            return 'Form oturum süresi doldu. Lütfen sayfayı yenileyip tekrar deneyin.';
        }

        // 3. Cloudflare Turnstile verification (if enabled)
        $turnstileEnabled = (bool) config('services.turnstile.enabled', false);
        $turnstileSecret = config('services.turnstile.secret_key');

        if ($turnstileEnabled && ! empty($turnstileSecret)) {
            $turnstileToken = $request->input('cf-turnstile-response') ?? $request->input('turnstile_token');

            if (empty($turnstileToken)) {
                ActivityLog::logBot(
                    reason: 'turnstile_token_missing',
                    request: $request,
                    extra: ['context' => $formContext]
                );

                return 'Lütfen güvenlik doğrulamasını (Turnstile) tamamlayın.';
            }

            // Always pass with Cloudflare's dummy test secret
            if ($turnstileSecret === '1x0000000000000000000000000000000AA') {
                return null;
            }

            try {
                $response = Http::asForm()->timeout(5)->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', [
                    'secret' => $turnstileSecret,
                    'response' => $turnstileToken,
                    'remoteip' => $ip,
                ]);

                if (! $response->successful() || ! $response->json('success')) {
                    ActivityLog::logBot(
                        reason: 'turnstile_failed',
                        request: $request,
                        extra: [
                            'context' => $formContext,
                            'turnstile_errors' => $response->json('error-codes', []),
                        ]
                    );

                    return 'Güvenlik doğrulaması onaylanamadı. Lütfen tekrar deneyin.';
                }
            } catch (\Throwable $e) {
                report($e);

                if ($formContext === 'admin_login') {
                    ActivityLog::logBot(
                        reason: 'turnstile_network_error',
                        request: $request,
                        extra: ['context' => $formContext]
                    );

                    return 'Güvenlik doğrulama servisine şu anda ulaşılamıyor. Lütfen tekrar deneyin.';
                }
            }
        }

        return null;
    }
}
