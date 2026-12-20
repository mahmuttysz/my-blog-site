<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Services\HeroImage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    /**
     * Display settings page.
     */
    public function index(Request $request): Response
    {
        $tab = (string) $request->query('tab', 'profile');
        if (! in_array($tab, ['profile', 'contact', 'stats', 'privacy', 'branding'], true)) {
            $tab = 'profile';
        }

        $profile = SiteSetting::get('profile', []);
        $skills = SiteSetting::get('skills', []);
        $branding = SiteSetting::get('branding', [
            'favicon_url' => '',
            'banner_url' => '',
            'site_title' => 'Mahmut Tüysüz',
            'tagline' => 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
        ]);
        $privacyContent = SiteSetting::get('privacy_content', [
            'tr' => '',
            'en' => '',
        ]);

        return Inertia::render('Admin/Settings/Index', [
            'profile' => $profile,
            'skills' => $skills,
            'branding' => $branding,
            'privacyContent' => is_array($privacyContent) ? $privacyContent : ['tr' => '', 'en' => ''],
            'activeTab' => $tab,
        ]);
    }

    /**
     * Update one settings tab, or the whole form when no tab is named.
     */
    public function update(Request $request): RedirectResponse
    {
        $section = $request->input('section');

        if (is_string($section) && $section !== '') {
            return $this->updateSection($request, $section);
        }

        return $this->updateEverything($request);
    }

    /**
     * Save only the fields that belong to the open tab.
     */
    private function updateSection(Request $request, string $section): RedirectResponse
    {
        if ($section === 'profile') {
            $validated = $request->validate([
                'profile' => ['required', 'array'],
                'profile.name' => ['required', 'string', 'max:100'],
                'profile.title_tr' => ['required', 'string', 'max:200'],
                'profile.title_en' => ['required', 'string', 'max:200'],
                'profile.subtitle_tr' => ['required', 'string'],
                'profile.subtitle_en' => ['required', 'string'],
                'profile.about_tr' => ['required', 'string'],
                'profile.about_en' => ['required', 'string'],
                'profile.location' => ['nullable', 'string', 'max:150'],
            ]);

            $this->mergeProfile($validated['profile']);

            return $this->redirectToTab('profile', 'Profil bilgileri kaydedildi.');
        }

        if ($section === 'contact') {
            $validated = $request->validate([
                'profile' => ['required', 'array'],
                'profile.email' => ['required', 'email', 'max:150'],
            ]);

            $this->mergeProfile([
                'email' => $validated['profile']['email'],
            ]);

            return $this->redirectToTab('contact', 'İletişim bilgisi kaydedildi.');
        }

        if ($section === 'stats') {
            $validated = $request->validate([
                'profile' => ['required', 'array'],
                'profile.experience_years' => ['nullable', 'string', 'max:20'],
                'profile.completed_projects' => ['nullable', 'string', 'max:20'],
                'profile.tech_stack_count' => ['nullable', 'string', 'max:20'],
            ]);

            $this->mergeProfile($validated['profile']);

            return $this->redirectToTab('stats', 'İstatistik rozetleri kaydedildi.');
        }

        if ($section === 'privacy') {
            $validated = $request->validate([
                'privacy_content' => ['required', 'array'],
                'privacy_content.tr' => ['nullable', 'string', 'max:20000'],
                'privacy_content.en' => ['nullable', 'string', 'max:20000'],
                'privacy_content.active' => ['sometimes', 'boolean'],
            ]);

            $this->storePrivacy($validated['privacy_content']);

            return $this->redirectToTab('privacy', 'Gizlilik metni kaydedildi.');
        }

        if ($section === 'branding') {
            $this->saveBranding($request);

            return $this->redirectToTab('branding', 'Site görünümü kaydedildi.');
        }

        throw ValidationException::withMessages([
            'section' => 'Bu ayar sekmesi kaydedilemez.',
        ]);
    }

    /**
     * Update settings sent as one form.
     */
    private function updateEverything(Request $request): RedirectResponse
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
            'privacy_content' => ['sometimes', 'array'],
            'privacy_content.tr' => ['nullable', 'string', 'max:20000'],
            'privacy_content.en' => ['nullable', 'string', 'max:20000'],
            'privacy_content.active' => ['sometimes', 'boolean'],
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

        $this->storeBranding($request, $validated['branding'] ?? SiteSetting::get('branding', []));

        if (array_key_exists('privacy_content', $validated)) {
            $this->storePrivacy($validated['privacy_content']);
        }

        return redirect()->route('admin.settings.index')
            ->with('success', 'Site ayarları ve profil başarıyla kaydedildi.');
    }

    /**
     * Store the privacy notice without dropping a language or the visibility flag that was not sent.
     *
     * @param  array<string, mixed>  $privacy
     */
    private function storePrivacy(array $privacy): void
    {
        $current = SiteSetting::privacyContent();

        SiteSetting::updateOrCreate(
            ['key' => 'privacy_content'],
            ['value' => [
                'tr' => array_key_exists('tr', $privacy) ? (string) $privacy['tr'] : $current['tr'],
                'en' => array_key_exists('en', $privacy) ? (string) $privacy['en'] : $current['en'],
                'active' => array_key_exists('active', $privacy)
                    ? filter_var($privacy['active'], FILTER_VALIDATE_BOOLEAN)
                    : $current['active'],
            ]]
        );
    }

    /**
     * Validate and store the appearance tab on its own.
     */
    private function saveBranding(Request $request): void
    {
        $validated = $request->validate([
            'branding' => ['nullable', 'array'],
            'branding.favicon_url' => ['nullable', 'string', 'max:500'],
            'branding.banner_url' => ['nullable', 'string', 'max:500'],
            'branding.site_title' => ['nullable', 'string', 'max:150'],
            'branding.tagline' => ['nullable', 'string', 'max:255'],
            'favicon_file' => ['nullable', 'file', 'mimes:ico,png,jpg,jpeg,svg,webp', 'max:2048'],
            'banner_file' => ['nullable', 'file', 'mimes:jpeg,png,jpg,webp,gif', 'max:5120'],
        ]);

        $this->storeBranding($request, $validated['branding'] ?? SiteSetting::get('branding', []));
    }

    /**
     * Write branding fields and any uploaded images.
     *
     * @param  array<string, mixed>  $branding
     */
    private function storeBranding(Request $request, array $branding): void
    {
        if ($request->hasFile('favicon_file')) {
            $path = $request->file('favicon_file')->store('uploads/branding', 'public');
            $branding['favicon_url'] = Storage::url($path);
        }

        if ($request->hasFile('banner_file')) {
            $path = $request->file('banner_file')->store('uploads/branding', 'public');
            $branding['banner_url'] = Storage::url($path);
        }

        HeroImage::prepare($branding['banner_url'] ?? '');

        SiteSetting::updateOrCreate(
            ['key' => 'branding'],
            ['value' => $branding]
        );
    }

    /**
     * Merge a profile slice into the stored profile without dropping other tabs.
     *
     * @param  array<string, mixed>  $changes
     */
    private function mergeProfile(array $changes): void
    {
        $current = SiteSetting::get('profile', []);
        if (! is_array($current)) {
            $current = [];
        }

        SiteSetting::updateOrCreate(
            ['key' => 'profile'],
            ['value' => array_merge($current, $changes)]
        );
    }

    /**
     * Return to the settings page on the tab that was just saved.
     */
    private function redirectToTab(string $tab, string $message): RedirectResponse
    {
        return redirect()
            ->route('admin.settings.index', ['tab' => $tab])
            ->with('success', $message);
    }
}
