<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    /**
     * Display activity and visitor logs.
     */
    public function index(Request $request): Response
    {
        $filter = $request->query('filter', 'all');
        $search = $request->query('search', '');

        $query = ActivityLog::with('user:id,name,username,role');

        // Apply filters
        if ($filter === 'bots') {
            $query->where('is_bot', true);
        } elseif ($filter === 'visitors') {
            $query->where('is_bot', false);
        } elseif ($filter === 'submissions') {
            $query->whereIn('event_type', ['contact_submit', 'comment_submit', 'like_toggle']);
        } elseif ($filter === 'views') {
            $query->whereIn('event_type', ['page_view', 'blog_view']);
        }

        // Apply search by IP, URL, or event_type
        if (! empty($search)) {
            $query->where(function ($q) use ($search) {
                $q->where('ip_address', 'like', "%{$search}%")
                    ->orWhere('url', 'like', "%{$search}%")
                    ->orWhere('event_type', 'like', "%{$search}%");
            });
        }

        $logs = $query->orderByDesc('created_at')->paginate(25)->withQueryString();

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
