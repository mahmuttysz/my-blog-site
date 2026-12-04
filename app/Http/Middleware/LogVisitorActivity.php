<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LogVisitorActivity
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // Do not log in testing or if response is redirect or error
        if (app()->environment('testing')) {
            return $response;
        }

        // Log public HTTP GET requests or 4xx/5xx error responses (non-static, non-internal)
        $statusCode = $response->getStatusCode();
        if (($request->isMethod('GET') || $statusCode >= 400) && $this->shouldLog($request, $statusCode)) {
            $this->recordVisitorHit($request, $statusCode);
        }

        return $response;
    }

    /**
     * Determine whether the request is a public visitor page view.
     */
    protected function shouldLog(Request $request, int $statusCode = 200): bool
    {
        $path = $request->path();

        // Exclude dynamic admin panel prefix for normal GETs (still log 403/500 errors)
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        if ($statusCode < 400 && ($request->is($adminPrefix.'*') || $request->is('login'))) {
            return false;
        }

        // Exclude internal tools, debuggers and health checks
        if ($request->is('up') || $request->is('_boost*') || $request->is('sanctum*')) {
            return false;
        }

        // Exclude static assets
        if (preg_match('/\.(js|css|ico|png|jpg|jpeg|svg|webp|woff|woff2|ttf|map)$/i', $path)) {
            return false;
        }

        return true;
    }

    /**
     * Record visitor page view.
     */
    protected function recordVisitorHit(Request $request, int $statusCode = 200): void
    {
        $ua = (string) $request->userAgent();
        $isBot = false;

        // Check for common automated scrapers / vulnerability scanners
        if (preg_match('/(sqlmap|nikto|masscan|zgrab|nmap|acunetix|dirbuster)/i', $ua)) {
            $isBot = true;
        }

        $eventType = $isBot ? 'bot_scan' : ($statusCode >= 400 ? 'http_error' : 'page_view');

        try {
            ActivityLog::create([
                'user_id' => $request->user()?->id,
                'ip_address' => ActivityLog::resolveClientIp($request),
                'user_agent' => $ua ?: null,
                'event_type' => $eventType,
                'method' => $request->method(),
                'url' => (string) $request->fullUrl(),
                'referer' => (string) $request->header('referer') ?: null,
                'details' => array_filter([
                    'path' => $request->path(),
                    'status_code' => $statusCode >= 400 ? $statusCode : null,
                ], fn ($v) => $v !== null),
                'is_bot' => $isBot,
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
