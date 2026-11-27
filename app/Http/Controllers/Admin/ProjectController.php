<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    /**
     * Display a listing of the projects.
     */
    public function index(Request $request): Response
    {
        $status = $request->query('status', 'active');

        $projectsQuery = $status === 'trashed'
            ? Project::onlyTrashed()->orderBy('deleted_at', 'desc')
            : Project::orderBy('sort_order')->orderBy('id', 'desc');

        $projects = $projectsQuery->get();
        $trashedCount = Project::onlyTrashed()->count();
        $activeCount = Project::count();

        return Inertia::render('Admin/Projects/Index', [
            'projects' => $projects,
            'status' => $status,
            'activeCount' => $activeCount,
            'trashedCount' => $trashedCount,
        ]);
    }

    /**
     * Store a newly created project in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title_tr' => ['required', 'string', 'max:255'],
            'title_en' => ['required', 'string', 'max:255'],
            'description_tr' => ['required', 'string'],
            'description_en' => ['required', 'string'],
            'github_url' => ['nullable', 'url', 'max:255'],
            'live_url' => ['nullable', 'url', 'max:255'],
            'category' => ['required', 'string', 'max:50'],
            'tags' => ['nullable', 'array'],
            'featured' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (! isset($validated['sort_order'])) {
            $validated['sort_order'] = (Project::max('sort_order') ?? 0) + 1;
        }

        Project::create($validated);

        return redirect()->route('admin.projects.index')
            ->with('success', 'Proje başarıyla eklendi.');
    }

    /**
     * Update the specified project in storage.
     */
    public function update(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate([
            'title_tr' => ['required', 'string', 'max:255'],
            'title_en' => ['required', 'string', 'max:255'],
            'description_tr' => ['required', 'string'],
            'description_en' => ['required', 'string'],
            'github_url' => ['nullable', 'url', 'max:255'],
            'live_url' => ['nullable', 'url', 'max:255'],
            'category' => ['required', 'string', 'max:50'],
            'tags' => ['nullable', 'array'],
            'featured' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $project->update($validated);

        return redirect()->route('admin.projects.index')
            ->with('success', 'Proje başarıyla güncellendi.');
    }

    /**
     * Reorder projects.
     */
    public function reorder(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:projects,id'],
        ]);

        foreach ($validated['ids'] as $index => $id) {
            Project::where('id', $id)->update(['sort_order' => $index + 1]);
        }

        if ($request->wantsJson()) {
            return response()->json(['success' => true]);
        }

        return back()->with('success', 'Proje sıralaması başarıyla güncellendi.');
    }

    /**
     * Remove the specified project from storage (soft delete).
     */
    public function destroy(Project $project): RedirectResponse
    {
        $project->delete();

        return redirect()->route('admin.projects.index')
            ->with('success', 'Proje çöp kutusuna taşındı (silinenler sekmesinden geri yüklenebilir).');
    }

    /**
     * Restore a soft-deleted project.
     */
    public function restore(int $id): RedirectResponse
    {
        $project = Project::onlyTrashed()->findOrFail($id);
        $project->restore();

        return redirect()->back()
            ->with('success', 'Proje başarıyla geri yüklendi.');
    }

    /**
     * Permanently remove a project from storage.
     */
    public function forceDelete(int $id): RedirectResponse
    {
        $project = Project::onlyTrashed()->findOrFail($id);
        $project->forceDelete();

        return redirect()->back()
            ->with('success', 'Proje kalıcı olarak silindi.');
    }
}
