<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Experience;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ExperienceController extends Controller
{
    /**
     * Display a listing of experiences.
     */
    public function index(Request $request): Response
    {
        $status = $request->query('status', 'active');

        $experiencesQuery = $status === 'trashed'
            ? Experience::onlyTrashed()->orderBy('deleted_at', 'desc')
            : Experience::chronological();

        $experiences = $experiencesQuery->get();
        $trashedCount = Experience::onlyTrashed()->count();
        $activeCount = Experience::count();

        return Inertia::render('Admin/Experiences/Index', [
            'experiences' => $experiences,
            'status' => $status,
            'activeCount' => $activeCount,
            'trashedCount' => $trashedCount,
        ]);
    }

    /**
     * Store a newly created experience in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'role_tr' => ['required', 'string', 'max:255'],
            'role_en' => ['required', 'string', 'max:255'],
            'company' => ['required', 'string', 'max:255'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'description_tr' => ['required', 'string'],
            'description_en' => ['required', 'string'],
            'technologies' => ['nullable', 'array'],
        ]);

        Experience::create($validated);

        return redirect()->route('admin.experiences.index')
            ->with('success', 'Deneyim başarıyla eklendi.');
    }

    /**
     * Update the specified experience in storage.
     */
    public function update(Request $request, Experience $experience): RedirectResponse
    {
        $validated = $request->validate([
            'role_tr' => ['required', 'string', 'max:255'],
            'role_en' => ['required', 'string', 'max:255'],
            'company' => ['required', 'string', 'max:255'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'description_tr' => ['required', 'string'],
            'description_en' => ['required', 'string'],
            'technologies' => ['nullable', 'array'],
        ]);

        $experience->update($validated);

        return redirect()->route('admin.experiences.index')
            ->with('success', 'Deneyim başarıyla güncellendi.');
    }

    /**
     * Remove the specified experience from storage (soft delete).
     */
    public function destroy(Experience $experience): RedirectResponse
    {
        $experience->delete();

        return redirect()->route('admin.experiences.index')
            ->with('success', 'Deneyim çöp kutusuna taşındı (silinenler sekmesinden geri yüklenebilir).');
    }

    /**
     * Restore a soft-deleted experience.
     */
    public function restore(int $id): RedirectResponse
    {
        $experience = Experience::onlyTrashed()->findOrFail($id);
        $experience->restore();

        return redirect()->back()
            ->with('success', 'Deneyim başarıyla geri yüklendi.');
    }

    /**
     * Permanently remove an experience from storage.
     */
    public function forceDelete(int $id): RedirectResponse
    {
        $experience = Experience::onlyTrashed()->findOrFail($id);
        $experience->forceDelete();

        return redirect()->back()
            ->with('success', 'Deneyim kalıcı olarak silindi.');
    }
}
