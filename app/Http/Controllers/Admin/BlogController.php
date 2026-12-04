<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Blog;
use App\Services\Ai\AiCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class BlogController extends Controller
{
    /**
     * Display a listing of blogs.
     */
    public function index(Request $request, AiCatalog $catalog): Response
    {
        $status = $request->query('status', 'active');

        $blogsQuery = $status === 'trashed'
            ? Blog::onlyTrashed()->orderBy('deleted_at', 'desc')
            : Blog::chronological();

        $blogs = $blogsQuery->get();
        $trashedCount = Blog::onlyTrashed()->count();
        $activeCount = Blog::count();

        return Inertia::render('Admin/Blogs/Index', [
            'blogs' => $blogs,
            'status' => $status,
            'activeCount' => $activeCount,
            'trashedCount' => $trashedCount,
            'ai' => $catalog->forForms(),
        ]);
    }

    /**
     * Store a newly created blog in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title_tr' => ['required', 'string', 'max:255'],
            'title_en' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:blogs,slug'],
            'slug_en' => ['nullable', 'string', 'max:255', 'unique:blogs,slug_en'],
            'summary_tr' => ['required', 'string'],
            'summary_en' => ['required', 'string'],
            'content_tr' => ['nullable', 'string'],
            'content_en' => ['nullable', 'string'],
            'read_time' => ['nullable', 'integer', 'min:1', 'max:999'],
            'is_published' => ['boolean'],
            'published_date' => ['required', 'date'],
            'cover_image' => ['nullable', 'string', 'max:500'],
            'cover_image_file' => ['nullable', 'file', 'mimes:jpeg,png,jpg,webp,gif', 'max:5120'],
            'tags' => ['nullable', 'array'],
        ]);

        if (empty($validated['slug'])) {
            $validated['slug'] = Str::slug($validated['title_tr']);
        }

        if (empty($validated['slug_en'])) {
            $validated['slug_en'] = Str::slug($validated['title_en']);
        }

        if ($request->hasFile('cover_image_file')) {
            $path = $request->file('cover_image_file')->store('uploads/blogs', 'public');
            $validated['cover_image'] = Storage::url($path);
        }
        unset($validated['cover_image_file']);

        Blog::create($validated);

        return redirect()->route('admin.blogs.index')
            ->with('success', 'Yazı başarıyla eklendi.');
    }

    /**
     * Update the specified blog in storage.
     */
    public function update(Request $request, Blog $blog): RedirectResponse
    {
        $validated = $request->validate([
            'title_tr' => ['required', 'string', 'max:255'],
            'title_en' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:blogs,slug,'.$blog->id],
            'slug_en' => ['nullable', 'string', 'max:255', 'unique:blogs,slug_en,'.$blog->id],
            'summary_tr' => ['required', 'string'],
            'summary_en' => ['required', 'string'],
            'content_tr' => ['nullable', 'string'],
            'content_en' => ['nullable', 'string'],
            'read_time' => ['nullable', 'integer', 'min:1', 'max:999'],
            'is_published' => ['boolean'],
            'published_date' => ['required', 'date'],
            'cover_image' => ['nullable', 'string', 'max:500'],
            'cover_image_file' => ['nullable', 'file', 'mimes:jpeg,png,jpg,webp,gif', 'max:5120'],
            'tags' => ['nullable', 'array'],
        ]);

        if (empty($validated['slug'])) {
            $validated['slug'] = Str::slug($validated['title_tr']);
        }

        if (empty($validated['slug_en'])) {
            $validated['slug_en'] = Str::slug($validated['title_en']);
        }

        if ($request->hasFile('cover_image_file')) {
            $path = $request->file('cover_image_file')->store('uploads/blogs', 'public');
            $validated['cover_image'] = Storage::url($path);
        }
        unset($validated['cover_image_file']);

        $blog->update($validated);

        return redirect()->route('admin.blogs.index')
            ->with('success', 'Yazı başarıyla güncellendi.');
    }

    /**
     * Remove the specified blog from storage (soft delete).
     */
    public function destroy(Blog $blog): RedirectResponse
    {
        $blog->delete();

        return redirect()->route('admin.blogs.index')
            ->with('success', 'Yazı çöp kutusuna taşındı (silinenler sekmesinden geri yüklenebilir).');
    }

    /**
     * Restore a soft-deleted blog.
     */
    public function restore(int $id): RedirectResponse
    {
        $blog = Blog::onlyTrashed()->findOrFail($id);
        $blog->restore();

        return redirect()->back()
            ->with('success', 'Yazı başarıyla geri yüklendi.');
    }

    /**
     * Permanently remove a blog from storage.
     */
    public function forceDelete(int $id): RedirectResponse
    {
        $blog = Blog::onlyTrashed()->findOrFail($id);
        $blog->forceDelete();

        return redirect()->back()
            ->with('success', 'Yazı ve ilişkili veriler kalıcı olarak silindi.');
    }
}
