<?php

namespace App\Http\Controllers;

use App\Mail\ContactAutoReplyMail;
use App\Mail\ContactNotificationMail;
use App\Models\ActivityLog;
use App\Models\Blog;
use App\Models\Contact;
use App\Models\Experience;
use App\Models\MailAccount;
use App\Models\MailboxMessage;
use App\Models\MailSetting;
use App\Models\Project;
use App\Models\SiteSetting;
use App\Models\SocialLink;
use App\Services\BotProtectionService;
use App\Services\HeroImage;
use App\Services\PublicSeo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class PortfolioController extends Controller
{
    /**
     * Display portfolio homepage.
     */
    public function index(Request $request): Response
    {
        $profile = SiteSetting::get('profile', []);
        $skills = SiteSetting::get('skills', []);
        $projects = Project::orderBy('sort_order')->get();
        $experiences = Experience::chronological()->get();
        $blogs = Blog::where('is_published', true)->chronological()->take(4)->get();
        $socials = SocialLink::active()->orderBy('sort_order')->get();
        $branding = SiteSetting::get('branding', []);

        return $this->renderPublic('Home', [
            'profile' => $profile,
            'skills' => $skills,
            'projects' => $projects,
            'experiences' => $experiences,
            'blogs' => $blogs,
            'socials' => $socials,
            'branding' => $branding,
            'initialLang' => $request->query('lang') === 'en' ? 'en' : 'tr',
            'heroImage' => HeroImage::sources($branding['banner_url'] ?? ''),
        ]);
    }

    /**
     * Display dedicated blog listing page with all published articles (4 per page).
     */
    public function blogs(Request $request): Response
    {
        $profile = SiteSetting::get('profile', []);
        $socials = SocialLink::active()->orderBy('sort_order')->get();
        $branding = SiteSetting::get('branding', []);
        $initialLang = $request->query('lang') === 'en' ? 'en' : 'tr';

        $search = trim((string) $request->query('search', ''));
        $rawTags = $request->query('tags', $request->query('tag', []));
        if (is_string($rawTags)) {
            $rawTags = explode(',', $rawTags);
        }
        $selectedTags = collect(is_array($rawTags) ? $rawTags : [])
            ->map(fn ($t) => trim((string) $t))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $query = Blog::where('is_published', true)->chronological();

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title_tr', 'like', "%{$search}%")
                    ->orWhere('title_en', 'like', "%{$search}%")
                    ->orWhere('summary_tr', 'like', "%{$search}%")
                    ->orWhere('summary_en', 'like', "%{$search}%");
            });
        }

        if (! empty($selectedTags)) {
            $query->where(function ($q) use ($selectedTags) {
                foreach ($selectedTags as $selectedTag) {
                    $q->orWhereJsonContains('tags', $selectedTag);
                }
            });
        }

        $blogs = $query->paginate(4)->withQueryString();

        $allTags = Blog::where('is_published', true)
            ->pluck('tags')
            ->flatten()
            ->filter()
            ->unique()
            ->values();

        return $this->renderPublic('Blogs', [
            'profile' => $profile,
            'blogs' => $blogs,
            'allTags' => $allTags,
            'filters' => [
                'search' => $search,
                'tags' => $selectedTags,
            ],
            'socials' => $socials,
            'branding' => $branding,
            'initialLang' => $initialLang,
        ]);
    }

    /**
     * Display the public privacy notice in Turkish (/gizlilik) or English (/privacy).
     */
    public function privacy(Request $request): Response|RedirectResponse
    {
        $privacy = SiteSetting::privacyContent();
        if (! $privacy['active']) {
            abort(404);
        }

        $isEnglish = $request->routeIs('portfolio.privacy.en');

        if ($isEnglish && $request->query('lang') === 'tr') {
            return redirect()->route('portfolio.privacy');
        }

        if (! $isEnglish && $request->query('lang') === 'en') {
            return redirect()->route('portfolio.privacy.en');
        }

        $stored = SiteSetting::query()->where('key', 'privacy_content')->first();
        $content = trim($isEnglish ? $privacy['en'] : $privacy['tr']);

        return $this->renderPublic('Privacy', [
            'profile' => SiteSetting::get('profile', []),
            'socials' => SocialLink::active()->orderBy('sort_order')->get(),
            'branding' => SiteSetting::get('branding', []),
            'content' => $content,
            'updatedAt' => $stored?->updated_at?->toIso8601String(),
            'initialLang' => $isEnglish ? 'en' : 'tr',
        ]);
    }

    /**
     * Handle contact form submission with bot protection.
     */
    public function contact(Request $request, BotProtectionService $botService): RedirectResponse|JsonResponse
    {
        $botError = $botService->validate($request, 'contact');
        if ($botError) {
            if ($request->wantsJson()) {
                return response()->json([
                    'message' => $botError,
                    'errors' => ['bot' => [$botError]],
                ], 422);
            }

            return back()->withErrors(['bot' => $botError]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150'],
            'subject' => ['required', 'string', 'max:200'],
            'message' => ['required', 'string', 'max:5000'],
            'lang' => ['nullable', 'string', 'in:tr,en'],
        ]);

        $lang = $validated['lang'] ?? $request->input('lang', 'tr');
        if (! in_array($lang, ['tr', 'en'])) {
            $lang = 'tr';
        }

        $contact = Contact::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'subject' => $validated['subject'],
            'message' => $validated['message'],
        ]);

        ActivityLog::logEvent('contact_submit', $request, [
            'name' => $contact->name,
            'email' => $contact->email,
            'subject' => $contact->subject,
            'lang' => $lang,
        ]);

        // Save incoming inquiry to Mailbox inbox
        try {
            $notifyAccount = MailAccount::defaultNotify();
            if ($notifyAccount) {
                MailboxMessage::create([
                    'mail_account_id' => $notifyAccount->id,
                    'contact_id' => $contact->id,
                    'folder' => 'inbox',
                    'sender_email' => $contact->email,
                    'sender_name' => $contact->name,
                    'recipient_email' => $notifyAccount->email,
                    'recipient_name' => $notifyAccount->name,
                    'subject' => "[İletişim Formu] {$contact->subject}",
                    'body_html' => nl2br(e($contact->message)),
                    'body_text' => $contact->message,
                    'is_read' => false,
                    'is_starred' => false,
                    'received_at' => now(),
                ]);
            }
        } catch (Throwable $e) {
            Log::warning('Contact could not be stored in mailbox: '.$e->getMessage());
        }

        // Send email notification to admin & auto-reply to visitor if mail server is active
        try {
            $mailSettings = MailSetting::current();
            if ($mailSettings->is_active) {
                $mailSettings->applyToConfig();

                // 1. Admin Notification
                $notifyEmail = MailAccount::defaultNotify()?->email;
                if (! empty($notifyEmail)) {
                    Mail::to($notifyEmail)->send(
                        (new ContactNotificationMail($contact, $lang))->afterCommit()
                    );
                }

                // 2. Client / Visitor Auto-Reply Confirmation
                if (! empty($contact->email)) {
                    Mail::to($contact->email)->send(
                        (new ContactAutoReplyMail($contact, $lang))->afterCommit()
                    );
                }
            }
        } catch (Throwable $e) {
            Log::warning('Contact email could not be sent: '.$e->getMessage());
        }

        $message = $lang === 'tr'
            ? 'Mesajınız başarıyla iletildi. En kısa sürede sizinle iletişime geçeceğim!'
            : 'Your message has been sent successfully. I will get back to you shortly!';

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $message,
                'contact_id' => $contact->id,
            ]);
        }

        return back()->with('success', $message);
    }

    /**
     * Display a single blog article with approved comments and likes.
     */
    public function blogDetail(Request $request, string $slug): Response
    {
        $blog = Blog::where('is_published', true)
            ->where(function ($q) use ($slug) {
                $q->where('slug', $slug)
                    ->orWhere('slug_en', $slug);
            })
            ->withCount('likes')
            ->with(['approvedComments' => fn ($q) => $q->orderBy('created_at', 'desc')])
            ->firstOrFail();

        $isEnSlug = ! empty($blog->slug_en) && $blog->slug_en !== $blog->slug && $slug === $blog->slug_en;
        $currentLang = $request->query('lang', $isEnSlug ? 'en' : 'tr');
        if (! in_array($currentLang, ['tr', 'en'])) {
            $currentLang = $isEnSlug ? 'en' : 'tr';
        }

        $recentBlogs = Blog::where('is_published', true)
            ->where('id', '!=', $blog->id)
            ->chronological()
            ->take(3)
            ->get();
        $isLiked = $blog->isLikedByIp($request->ip());

        defer(static function () use ($request, $blog, $slug, $currentLang): void {
            try {
                ActivityLog::logEvent('blog_view', $request, [
                    'blog_id' => $blog->id,
                    'slug' => $slug,
                    'title' => $currentLang === 'en' ? ($blog->title_en ?: $blog->title_tr) : $blog->title_tr,
                    'lang' => $currentLang,
                ]);
            } catch (Throwable $e) {
                Log::warning('Blog view could not be logged: '.$e->getMessage());
            }
        });

        return $this->renderPublic('BlogDetail', [
            'blog' => $blog,
            'comments' => $blog->approvedComments,
            'isLiked' => $isLiked,
            'recentBlogs' => $recentBlogs,
            'profile' => SiteSetting::get('profile', []),
            'initialLang' => $currentLang,
        ]);
    }

    /**
     * Store visitor comment for an article (requires admin approval) with bot protection.
     */
    public function storeComment(Request $request, string $slug, BotProtectionService $botService): RedirectResponse|JsonResponse
    {
        $blog = Blog::query()
            ->where('is_published', true)
            ->where(function ($q) use ($slug) {
                $q->where('slug', $slug)
                    ->orWhere('slug_en', $slug);
            })
            ->firstOrFail();

        $botError = $botService->validate($request, 'comment');
        if ($botError) {
            if ($request->wantsJson()) {
                return response()->json([
                    'message' => $botError,
                    'errors' => ['bot' => [$botError]],
                ], 422);
            }

            return back()->withErrors(['bot' => $botError]);
        }

        $validated = $request->validate([
            'author_name' => ['required', 'string', 'max:100'],
            'author_email' => ['nullable', 'email', 'max:150'],
            'content' => ['required', 'string', 'min:3', 'max:2000'],
        ]);

        $comment = $blog->comments()->create([
            ...$validated,
            'is_approved' => false,
        ]);

        ActivityLog::logEvent('comment_submit', $request, [
            'blog_id' => $blog->id,
            'slug' => $blog->slug,
            'author_name' => $comment->author_name,
        ]);

        $message = 'Yorumunuz alındı. Yönetici onayından sonra yayınlanacaktır.';

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $message,
                'comment_id' => $comment->id,
            ]);
        }

        return back()->with('success', $message);
    }

    /**
     * Toggle like for an article.
     */
    public function toggleLike(Request $request, string $slug): JsonResponse|RedirectResponse
    {
        $blog = Blog::query()
            ->where('is_published', true)
            ->where(function ($q) use ($slug) {
                $q->where('slug', $slug)
                    ->orWhere('slug_en', $slug);
            })
            ->firstOrFail();
        $ip = (string) ($request->ip() ?: '127.0.0.1');

        $isLiked = false;

        DB::transaction(function () use ($blog, $ip, &$isLiked) {
            $existing = $blog->likes()->withTrashed()->where('ip_address', $ip)->first();

            if ($existing && ! $existing->trashed()) {
                $existing->delete();
                $isLiked = false;
            } elseif ($existing && $existing->trashed()) {
                $existing->restore();
                $isLiked = true;
            } else {
                $blog->likes()->create(['ip_address' => $ip]);
                $isLiked = true;
            }
        });

        ActivityLog::logEvent('like_toggle', $request, [
            'blog_id' => $blog->id,
            'slug' => $blog->slug,
            'action' => $isLiked ? 'liked' : 'unliked',
        ]);

        $freshCount = $blog->likes()->count();

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'is_liked' => $isLiked,
                'likes_count' => $freshCount,
            ]);
        }

        return back()->with('success', $isLiked ? 'Beğeniniz kaydedildi.' : 'Beğeni kaldırıldı.');
    }

    /**
     * Return JSON API data (useful for headless consumers or tests).
     */
    public function apiData(): JsonResponse
    {
        return response()->json([
            'profile' => SiteSetting::get('profile', []),
            'skills' => SiteSetting::get('skills', []),
            'projects' => Project::orderBy('sort_order')->get(),
            'experiences' => Experience::chronological()->get(),
            'blogs' => Blog::where('is_published', true)->with('approvedComments')->chronological()->get(),
            'socials' => SocialLink::active()->orderBy('sort_order')->get(),
            'branding' => SiteSetting::get('branding', []),
        ]);
    }

    /**
     * Share SEO metadata across HTML and subsequent Inertia navigation.
     *
     * @param  array<string, mixed>  $props
     */
    private function renderPublic(string $component, array $props): Response
    {
        $props['head'] = PublicSeo::head($component, $props);

        return Inertia::render($component, $props);
    }
}
