<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BlogComment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CommentController extends Controller
{
    /**
     * Display a listing of comments for moderation.
     */
    public function index(Request $request): Response
    {
        $filter = $request->query('status', 'all');

        if ($filter === 'trashed') {
            $comments = BlogComment::onlyTrashed()->with('blog')->orderBy('deleted_at', 'desc')->get();
        } else {
            $query = BlogComment::with('blog')->orderBy('created_at', 'desc');

            if ($filter === 'pending') {
                $query->where('is_approved', false);
            } elseif ($filter === 'approved') {
                $query->where('is_approved', true);
            }

            $comments = $query->get();
        }

        $allCount = BlogComment::count();
        $pendingCount = BlogComment::where('is_approved', false)->count();
        $approvedCount = BlogComment::where('is_approved', true)->count();
        $trashedCount = BlogComment::onlyTrashed()->count();

        return Inertia::render('Admin/Comments/Index', [
            'comments' => $comments,
            'statusFilter' => $filter,
            'counts' => [
                'all' => $allCount,
                'pending' => $pendingCount,
                'approved' => $approvedCount,
                'trashed' => $trashedCount,
            ],
        ]);
    }

    /**
     * Approve a comment so it appears publicly.
     */
    public function approve(BlogComment $comment): RedirectResponse
    {
        $comment->update(['is_approved' => true]);

        return redirect()->route('admin.comments.index')
            ->with('success', 'Yorum onaylandı ve yayına alındı.');
    }

    /**
     * Reject / unapprove a comment.
     */
    public function reject(BlogComment $comment): RedirectResponse
    {
        $comment->update(['is_approved' => false]);

        return redirect()->route('admin.comments.index')
            ->with('success', 'Yorum onayı kaldırıldı.');
    }

    /**
     * Remove a comment to trash (soft delete).
     */
    public function destroy(BlogComment $comment): RedirectResponse
    {
        $comment->delete();

        return redirect()->route('admin.comments.index')
            ->with('success', 'Yorum çöp kutusuna taşındı (silinenler sekmesinden geri yüklenebilir).');
    }

    /**
     * Restore a soft-deleted comment.
     */
    public function restore(int $id): RedirectResponse
    {
        $comment = BlogComment::onlyTrashed()->findOrFail($id);
        $comment->restore();

        return redirect()->back()
            ->with('success', 'Yorum başarıyla geri yüklendi.');
    }

    /**
     * Permanently remove a comment from storage.
     */
    public function forceDelete(int $id): RedirectResponse
    {
        $comment = BlogComment::onlyTrashed()->findOrFail($id);
        $comment->forceDelete();

        return redirect()->back()
            ->with('success', 'Yorum kalıcı olarak silindi.');
    }
}
