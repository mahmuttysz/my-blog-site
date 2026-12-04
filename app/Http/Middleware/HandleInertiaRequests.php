<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use App\Models\BlogComment;
use App\Models\Contact;
use App\Models\MailboxMessage;
use App\Models\SiteSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Middleware;
use Throwable;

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
        $isAdminRequest = $request->is($adminPrefix) || $request->is($adminPrefix.'/*');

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
            'adminPrefix' => $isAdminRequest ? $adminPrefix : null,
            'privacyActive' => fn () => SiteSetting::privacyContent()['active'],
            'dbHealth' => function () {
                $driver = DB::connection()->getDriverName();
                $label = match ($driver) {
                    'mariadb' => 'MariaDB',
                    'mysql' => 'MySQL',
                    'sqlite' => 'SQLite',
                    'pgsql' => 'PostgreSQL',
                    'sqlsrv' => 'SQL Server',
                    default => strtoupper($driver),
                };

                try {
                    DB::connection()->getPdo();
                    DB::select('SELECT 1');
                    $connected = true;
                } catch (Throwable) {
                    $connected = false;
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
