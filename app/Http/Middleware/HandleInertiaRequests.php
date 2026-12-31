<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use App\Models\BlogComment;
use App\Models\Contact;
use App\Models\MailboxMessage;
use App\Models\SiteSetting;
use App\Services\BotProtectionService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Middleware;
use Symfony\Component\HttpFoundation\Response;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Drop shared props from the previous request before resolving this one.
     */
    public function handle(Request $request, Closure $next): Response
    {
        Inertia::flushShared();

        return parent::handle($request, $next);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');
        $isAdminRequest = PreventSearchEngineIndexing::isAdminPath($request);

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'email' => $user->email,
                    'role' => $user->role ?? 'admin',
                ] : null,
            ],
            'turnstile' => [
                'enabled' => (bool) config('services.turnstile.enabled', false),
                'site_key' => (string) config('services.turnstile.site_key'),
            ],
            'hpTimestamp' => fn () => BotProtectionService::generateTimestampToken(),
            ...($isAdminRequest ? ['adminPrefix' => $adminPrefix] : []),
            'privacyActive' => fn () => SiteSetting::privacyContent()['active'],
            'analytics' => function () use ($request, $user, $isAdminRequest): array {
                $id = (string) config('services.analytics.measurement_id');
                $configured = app()->isProduction()
                    && filter_var(config('services.analytics.enabled'), FILTER_VALIDATE_BOOLEAN)
                    && preg_match('/^G-[A-Z0-9]+$/D', $id) === 1
                    && SiteSetting::privacyContent()['active'];
                $enabled = $configured && ! $user && ! $isAdminRequest
                    && $request->routeIs('portfolio.home', 'portfolio.blogs', 'portfolio.blog', 'portfolio.privacy', 'portfolio.privacy.en');

                return [
                    'enabled' => $enabled,
                    'measurementId' => $enabled ? $id : null,
                    'notice' => $configured && ! $isAdminRequest,
                ];
            },
            'dbHealth' => function () use ($isAdminRequest) {
                $driver = DB::connection()->getDriverName();
                $label = match ($driver) {
                    'mariadb' => 'MariaDB',
                    'mysql' => 'MySQL',
                    'sqlite' => 'SQLite',
                    'pgsql' => 'PostgreSQL',
                    'sqlsrv' => 'SQL Server',
                    default => strtoupper($driver),
                };

                if (! $isAdminRequest) {
                    return [
                        'driver' => $driver,
                        'label' => $label,
                        'connected' => true,
                    ];
                }

                try {
                    DB::connection()->getPdo();
                    DB::select('SELECT 1');
                    $connected = true;
                } catch (\Throwable $e) {
                    $connected = false;
                    \Log::error('Database connection error: '.$e->getMessage());
                }

                return [
                    'driver' => $driver,
                    'label' => $label,
                    'connected' => $connected,
                ];
            },
            'branding' => fn () => SiteSetting::get('branding', [
                'favicon_url' => '',
                'site_title' => 'Mahmut Tüysüz',
                'tagline' => 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
            ]),
            'unreadContactsCount' => ($user && $user->isAdmin()) ? Contact::where('is_read', false)->count() : 0,
            'unreadMailboxCount' => ($user && $user->isSuperAdmin()) ? MailboxMessage::where('folder', 'inbox')->where('is_read', false)->count() : 0,
            'pendingCommentsCount' => ($user && $user->isAdmin()) ? BlogComment::where('is_approved', false)->count() : 0,
            'blockedBotsCount' => ($user && $user->isAdmin()) ? ActivityLog::where('is_bot', true)->count() : 0,
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
                'info' => fn () => $request->session()->get('info'),
            ],
        ];
    }
}
