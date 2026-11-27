<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Blog;
use App\Models\BlogComment;
use App\Models\BlogLike;
use App\Models\Contact;
use App\Models\Experience;
use App\Models\Project;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Display the admin dashboard.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        if ($user && ! $user->isAdmin()) {
            return Inertia::render('Admin/Dashboard', [
                'stats' => [
                    'total_blogs' => Blog::count(),
                    'total_likes' => BlogLike::whereHas('blog')->count(),
                ],
                'recentContacts' => [],
                'recentProjects' => [],
                'pendingComments' => [],
            ]);
        }

        $stats = [
            'total_projects' => Project::count(),
            'total_experiences' => Experience::count(),
            'total_blogs' => Blog::count(),
            'total_contacts' => Contact::count(),
            'unread_contacts' => Contact::where('is_read', false)->count(),
            'total_comments' => BlogComment::count(),
            'pending_comments' => BlogComment::where('is_approved', false)->count(),
            'total_likes' => BlogLike::whereHas('blog')->count(),
            'total_visitors' => ActivityLog::where('is_bot', false)->count(),
            'blocked_bots' => ActivityLog::where('is_bot', true)->count(),
        ];

        $recentContacts = Contact::orderBy('created_at', 'desc')->take(5)->get();
        $recentProjects = Project::orderBy('created_at', 'desc')->take(5)->get();
        $pendingComments = BlogComment::with('blog')->where('is_approved', false)->orderBy('created_at', 'desc')->take(5)->get();

        return Inertia::render('Admin/Dashboard', [
            'stats' => $stats,
            'recentContacts' => $recentContacts,
            'recentProjects' => $recentProjects,
            'pendingComments' => $pendingComments,
        ]);
    }
}
