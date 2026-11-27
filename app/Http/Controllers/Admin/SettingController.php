<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    /**
     * Display settings page.
     */
    public function index(): Response
    {
        $profile = SiteSetting::get('profile', []);
        $skills = SiteSetting::get('skills', []);
        $branding = SiteSetting::get('branding', [
            'favicon_url' => '',
            'banner_url' => '',
            'site_title' => 'Mahmut Tüysüz',
            'tagline' => 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
        ]);

        return Inertia::render('Admin/Settings/Index', [
            'profile' => $profile,
            'skills' => $skills,
            'branding' => $branding,
        ]);
    }

    /**
     * Update settings.
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'profile' => ['required', 'array'],
            'profile.name' => ['required', 'string', 'max:100'],
            'profile.title_tr' => ['required', 'string', 'max:200'],
            'profile.title_en' => ['required', 'string', 'max:200'],
            'profile.subtitle_tr' => ['required', 'string'],
            'profile.subtitle_en' => ['required', 'string'],
            'profile.about_tr' => ['required', 'string'],
            'profile.about_en' => ['required', 'string'],
            'profile.email' => ['required', 'email'],
            'profile.github' => ['nullable', 'url'],
            'profile.linkedin' => ['nullable', 'url'],
            'profile.whatsapp' => ['nullable', 'string'],
            'profile.location' => ['nullable', 'string'],
            'profile.experience_years' => ['nullable', 'string'],
            'profile.completed_projects' => ['nullable', 'string'],
            'profile.tech_stack_count' => ['nullable', 'string'],
            'skills' => ['nullable', 'array'],
            'branding' => ['nullable', 'array'],
            'branding.favicon_url' => ['nullable', 'string', 'max:500'],
            'branding.banner_url' => ['nullable', 'string', 'max:500'],
            'branding.site_title' => ['nullable', 'string', 'max:150'],
            'branding.tagline' => ['nullable', 'string', 'max:255'],
            'favicon_file' => ['nullable', 'file', 'mimes:ico,png,jpg,jpeg,svg,webp', 'max:2048'],
            'banner_file' => ['nullable', 'file', 'mimes:jpeg,png,jpg,webp,gif', 'max:5120'],
        ]);

        SiteSetting::updateOrCreate(
            ['key' => 'profile'],
            ['value' => $validated['profile']]
        );

        if (isset($validated['skills'])) {
            SiteSetting::updateOrCreate(
                ['key' => 'skills'],
                ['value' => $validated['skills']]
            );
        }

        $branding = $validated['branding'] ?? SiteSetting::get('branding', []);

        if ($request->hasFile('favicon_file')) {
            $path = $request->file('favicon_file')->store('uploads/branding', 'public');
            $branding['favicon_url'] = Storage::url($path);
        }

        if ($request->hasFile('banner_file')) {
            $path = $request->file('banner_file')->store('uploads/branding', 'public');
            $branding['banner_url'] = Storage::url($path);
        }

        SiteSetting::updateOrCreate(
            ['key' => 'branding'],
            ['value' => $branding]
        );

        return redirect()->route('admin.settings.index')
            ->with('success', 'Site ayarları ve profil başarıyla kaydedildi.');
    }
}
