<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SocialLink;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class SocialLinkController extends Controller
{
    /**
     * Display a listing of social links.
     */
    public function index(Request $request): Response
    {
        $status = $request->query('status', 'active');

        $socialsQuery = $status === 'trashed'
            ? SocialLink::onlyTrashed()->orderBy('deleted_at', 'desc')
            : SocialLink::orderBy('sort_order')->orderBy('id', 'asc');

        $socials = $socialsQuery->get();
        $trashedCount = SocialLink::onlyTrashed()->count();
        $activeCount = SocialLink::count();

        return Inertia::render('Admin/Socials/Index', [
            'socials' => $socials,
            'status' => $status,
            'activeCount' => $activeCount,
            'trashedCount' => $trashedCount,
        ]);
    }

    /**
     * Store a newly created social link in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'url' => ['required', 'string', 'max:500'],
            'icon_type' => ['required', 'in:preset,svg,image'],
            'icon_value' => ['nullable', 'string'],
            'icon_file' => ['nullable', 'file', 'mimes:jpeg,png,jpg,webp,svg,gif,ico', 'max:2048'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (! isset($validated['sort_order'])) {
            $validated['sort_order'] = (SocialLink::max('sort_order') ?? 0) + 1;
        }

        if ($request->hasFile('icon_file')) {
            $path = $request->file('icon_file')->store('uploads/socials', 'public');
            $validated['icon_value'] = Storage::url($path);
            $validated['icon_type'] = 'image';
        }
        unset($validated['icon_file']);

        $validated['icon_value'] = SocialLink::sanitizeIconValue(
            $validated['icon_type'] ?? null,
            $validated['icon_value'] ?? null,
        );

        SocialLink::create($validated);

        return redirect()->route('admin.socials.index')
            ->with('success', 'Sosyal medya hesabı başarıyla eklendi.');
    }

    /**
     * Update the specified social link in storage.
     */
    public function update(Request $request, SocialLink $social): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'url' => ['required', 'string', 'max:500'],
            'icon_type' => ['required', 'in:preset,svg,image'],
            'icon_value' => ['nullable', 'string'],
            'icon_file' => ['nullable', 'file', 'mimes:jpeg,png,jpg,webp,svg,gif,ico', 'max:2048'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (! isset($validated['sort_order'])) {
            $validated['sort_order'] = (SocialLink::max('sort_order') ?? 0) + 1;
        }

        if ($request->hasFile('icon_file')) {
            $path = $request->file('icon_file')->store('uploads/socials', 'public');
            $validated['icon_value'] = Storage::url($path);
            $validated['icon_type'] = 'image';
        }
        unset($validated['icon_file']);

        $validated['icon_value'] = SocialLink::sanitizeIconValue(
            $validated['icon_type'] ?? null,
            $validated['icon_value'] ?? null,
        );

        $social->update($validated);

        return redirect()->route('admin.socials.index')
            ->with('success', 'Sosyal medya hesabı başarıyla güncellendi.');
    }

    /**
     * Reorder social links.
     */
    public function reorder(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:social_links,id'],
        ]);

        foreach ($validated['ids'] as $index => $id) {
            SocialLink::where('id', $id)->update(['sort_order' => $index + 1]);
        }

        if ($request->wantsJson()) {
            return response()->json(['success' => true]);
        }

        return back()->with('success', 'Sosyal medya sıralaması başarıyla güncellendi.');
    }

    /**
     * Toggle the active status of a social link.
     */
    public function toggle(SocialLink $social): RedirectResponse
    {
        $social->update([
            'is_active' => ! $social->is_active,
        ]);

        $statusText = $social->is_active ? 'aktif edildi' : 'pasife alındı';

        return redirect()->back()
            ->with('success', "{$social->name} hesabı {$statusText}.");
    }

    /**
     * Remove the specified social link from storage (soft delete).
     */
    public function destroy(SocialLink $social): RedirectResponse
    {
        $social->delete();

        return redirect()->route('admin.socials.index')
            ->with('success', 'Hesap çöp kutusuna taşındı (silinenler sekmesinden geri yüklenebilir).');
    }

    /**
     * Restore a soft-deleted social link.
     */
    public function restore(int $id): RedirectResponse
    {
        $social = SocialLink::onlyTrashed()->findOrFail($id);
        $social->restore();

        return redirect()->back()
            ->with('success', 'Hesap başarıyla geri yüklendi.');
    }

    /**
     * Permanently delete a social link from storage.
     */
    public function forceDelete(int $id): RedirectResponse
    {
        $social = SocialLink::withTrashed()->findOrFail($id);
        $social->forceDelete();

        return redirect()->back()
            ->with('success', 'Hesap kalıcı olarak silindi.');
    }
}
