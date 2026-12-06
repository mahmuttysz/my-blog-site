<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    private const FILTERS = ['all', 'bots', 'visitors', 'submissions', 'views'];

    /**
     * Visible Turkish labels, so the search box matches the text on the row.
     *
     * @var array<string, string>
     */
    private const EVENT_LABELS = [
        'page_view' => 'sayfa ziyareti',
        'blog_view' => 'makale görüntüleme',
        'contact_submit' => 'iletişim formu',
        'comment_submit' => 'yorum',
        'like_toggle' => 'beğeni',
        'bot_blocked' => 'bot engellendi',
        'bot_scan' => 'bot taraması',
        'admin_login_success' => 'panel girişi',
        'admin_login_failed' => 'hatalı giriş',
        'admin_logout' => 'panel çıkışı',
        'http_error' => 'http hata',
        'logs_pruned' => 'otomatik log temizliği',
        'mailbox_auto_sync' => 'otomatik mail eşitleme',
        'mailbox_auto_sync_failed' => 'mail eşitleme hatası',
    ];

    /**
     * Display activity and visitor logs.
     */
    public function index(Request $request): Response|RedirectResponse
    {
        $filter = $request->query('filter', 'all');
        $filter = is_string($filter) && in_array($filter, self::FILTERS, true) ? $filter : 'all';

        $search = $request->query('search', '');
        $search = is_string($search) ? trim($search) : '';
        if (mb_strlen($search) > 200) {
            $search = mb_substr($search, 0, 200);
        }

        $query = ActivityLog::with('user:id,name,username,role');

        match ($filter) {
            'bots' => $query->bots(),
            'visitors' => $query->visitors(),
            'submissions' => $query->whereIn('event_type', ['contact_submit', 'comment_submit', 'like_toggle']),
            'views' => $query->whereIn('event_type', ['page_view', 'blog_view']),
            default => $query,
        };

        if ($search !== '') {
            $this->applySearch($query, $search);
        }

        $logs = $query->latest()->orderByDesc('id')->paginate(25)->withQueryString();

        if ($request->integer('page') > $logs->lastPage()) {
            return redirect()->route('admin.logs.index', array_filter([
                'filter' => $filter !== 'all' ? $filter : null,
                'search' => $search !== '' ? $search : null,
                'page' => $logs->lastPage() > 1 ? $logs->lastPage() : null,
            ]));
        }

        // Stats summary
        $stats = [
            'total_logs' => ActivityLog::count(),
            'total_bots' => ActivityLog::where('is_bot', true)->count(),
            'today_visitors' => ActivityLog::where('is_bot', false)
                ->whereDate('created_at', today())
                ->distinct('ip_address')
                ->count('ip_address'),
            'today_bots_blocked' => ActivityLog::where('is_bot', true)
                ->whereDate('created_at', today())
                ->count(),
        ];

        return Inertia::render('Admin/Logs/Index', [
            'logs' => $logs,
            'filter' => $filter,
            'search' => $search,
            'stats' => $stats,
        ]);
    }

    /**
     * Match the search text against the columns and the labels shown in the table.
     */
    private function applySearch(Builder $query, string $search): void
    {
        $pattern = '%'.addcslashes($search, '%_\\').'%';
        $columns = ['ip_address', 'url', 'event_type', 'user_agent'];
        $eventTypes = $this->eventTypesMatchingLabel($search);

        $query->where(function (Builder $inner) use ($pattern, $columns, $eventTypes): void {
            foreach ($columns as $index => $column) {
                $method = $index === 0 ? 'whereRaw' : 'orWhereRaw';
                $inner->{$method}($column.' LIKE ? ESCAPE ?', [$pattern, '\\']);
            }

            if ($eventTypes !== []) {
                $inner->orWhereIn('event_type', $eventTypes);
            }
        });
    }

    /**
     * Event types whose on-screen label contains the search text.
     *
     * @return list<string>
     */
    private function eventTypesMatchingLabel(string $search): array
    {
        if (mb_strlen($search) < 3) {
            return [];
        }

        $matches = [];

        foreach (self::EVENT_LABELS as $eventType => $label) {
            if (mb_stripos($label, $search, 0, 'UTF-8') !== false) {
                $matches[] = $eventType;
            }
        }

        return $matches;
    }

    /**
     * Delete a single activity log entry.
     */
    public function destroy(ActivityLog $log): RedirectResponse
    {
        $log->delete();

        return back()->with('success', 'Log kaydı başarıyla silindi.');
    }

    /**
     * Clear all or specific logs.
     */
    public function clear(Request $request): RedirectResponse
    {
        $type = $request->input('type', 'all');

        if ($type === 'bots') {
            ActivityLog::where('is_bot', true)->delete();
            $message = 'Tüm bot log kayıtları temizlendi.';
        } else {
            $request->validate([
                'password' => ['required', 'string'],
            ], [
                'password.required' => 'Tüm sistem loglarını temizlemek için yönetici şifrenizi girmelisiniz.',
            ]);

            if (! Hash::check($request->password, (string) $request->user()?->password)) {
                return back()->withErrors([
                    'password' => 'Yönetici şifresi hatalı! Tüm logları silmek için doğru şifre girmelisiniz.',
                ]);
            }

            ActivityLog::truncate();
            $message = 'Tüm sistem log kayıtları temizlendi.';
        }

        return back()->with('success', $message);
    }
}
