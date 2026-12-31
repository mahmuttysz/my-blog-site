<?php

use App\Http\Controllers\Admin\ActivityLogController;
use App\Http\Controllers\Admin\AiChatController;
use App\Http\Controllers\Admin\AiConversationController;
use App\Http\Controllers\Admin\AiSettingController;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\BlogController;
use App\Http\Controllers\Admin\BlogGenerationController;
use App\Http\Controllers\Admin\CommentController;
use App\Http\Controllers\Admin\ContactController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\ExperienceController;
use App\Http\Controllers\Admin\MailAccountController;
use App\Http\Controllers\Admin\MailboxController;
use App\Http\Controllers\Admin\MailSettingController;
use App\Http\Controllers\Admin\ProfileController;
use App\Http\Controllers\Admin\ProjectController;
use App\Http\Controllers\Admin\PwaController as AdminPwaController;
use App\Http\Controllers\Admin\SettingController;
use App\Http\Controllers\Admin\SocialLinkController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\SeoController;
use Illuminate\Support\Facades\Route;

// SEO & Search Engine Crawlers (Google, Yandex, Bing, Yahoo)
Route::get('/robots.txt', [SeoController::class, 'robots'])->name('seo.robots');
Route::get('/sitemap.xml', [SeoController::class, 'sitemap'])->name('seo.sitemap');
Route::get('/manifest.json', [SeoController::class, 'manifest'])->name('pwa.manifest');
Route::get('/sw.js', [SeoController::class, 'serviceWorker'])->name('pwa.sw');

// Public Portfolio Routes
Route::get('/', [PortfolioController::class, 'index'])->name('portfolio.home');
Route::post('/contact', [PortfolioController::class, 'contact'])->middleware('throttle:5,1')->name('portfolio.contact');
Route::get('/blog', [PortfolioController::class, 'blogs'])->name('portfolio.blogs');
Route::get('/gizlilik', [PortfolioController::class, 'privacy'])->name('portfolio.privacy');
Route::get('/privacy', [PortfolioController::class, 'privacy'])->name('portfolio.privacy.en');
Route::get('/blog/{slug}', [PortfolioController::class, 'blogDetail'])->name('portfolio.blog');
Route::post('/blog/{slug}/comment', [PortfolioController::class, 'storeComment'])->middleware('throttle:5,1')->name('portfolio.blog.comment');
Route::post('/blog/{slug}/like', [PortfolioController::class, 'toggleLike'])->middleware('throttle:20,1')->name('portfolio.blog.like');

// Public API routes
Route::get('/api/portfolio', [PortfolioController::class, 'apiData'])->name('portfolio.api');
Route::post('/api/contact', [PortfolioController::class, 'contact'])->middleware('throttle:5,1')->name('portfolio.api.contact');
Route::post('/api/blog/{slug}/comment', [PortfolioController::class, 'storeComment'])->middleware('throttle:5,1')->name('portfolio.api.blog.comment');
Route::post('/api/blog/{slug}/like', [PortfolioController::class, 'toggleLike'])->middleware('throttle:20,1')->name('portfolio.api.blog.like');

// Dynamic Admin Prefix
$adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');

// Admin Auth Routes & Admin PWA (Protected with noindex header)
Route::middleware(['admin.noindex'])->group(function () use ($adminPrefix) {
    Route::get("/{$adminPrefix}/manifest.json", [AdminPwaController::class, 'manifest'])->name('admin.pwa.manifest');
    Route::get("/{$adminPrefix}/sw.js", [AdminPwaController::class, 'serviceWorker'])->name('admin.pwa.sw');

    Route::get("/{$adminPrefix}/login", [AuthController::class, 'showLogin'])->name('login');
    Route::post("/{$adminPrefix}/login", [AuthController::class, 'login'])->middleware('throttle:admin-login')->name('admin.login.submit');
    Route::post("/{$adminPrefix}/logout", [AuthController::class, 'logout'])->name('admin.logout');

    // Password Reset Routes
    Route::get("/{$adminPrefix}/forgot-password", [AuthController::class, 'showForgotPassword'])->name('password.request');
    Route::post("/{$adminPrefix}/forgot-password", [AuthController::class, 'sendResetLink'])->middleware('throttle:admin-password-reset')->name('password.email');
    Route::get("/{$adminPrefix}/reset-password/{token}", [AuthController::class, 'showResetPassword'])->name('password.reset');
    Route::post("/{$adminPrefix}/reset-password", [AuthController::class, 'resetPassword'])->middleware('throttle:admin-password-reset')->name('password.update');
});

// Protected Admin Panel Routes (Protected with auth and noindex header)
Route::middleware(['auth', 'auth.session', 'admin.noindex', 'password.changed'])->prefix($adminPrefix)->name('admin.')->group(function () {
    Route::get('/', fn () => redirect()->route('admin.dashboard'));
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Current User Profile & Password (All authenticated roles)
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password');

    // Blogs CRUD & Soft Delete Management (SuperAdmin, Admin, Editor)
    Route::post('/blogs/generate/topic', [BlogGenerationController::class, 'topic'])->middleware('throttle:8,1')->name('blogs.generate.topic');
    Route::post('/blogs/generate/article', [BlogGenerationController::class, 'article'])->middleware('throttle:8,1')->name('blogs.generate.article');
    Route::post('/blogs/generate/cover', [BlogGenerationController::class, 'cover'])->middleware('throttle:8,1')->name('blogs.generate.cover');
    Route::post('/blogs/{id}/restore', [BlogController::class, 'restore'])->name('blogs.restore');
    Route::delete('/blogs/{id}/force', [BlogController::class, 'forceDelete'])->name('blogs.force');
    Route::resource('blogs', BlogController::class)->except(['create', 'show', 'edit']);

    // Admin & SuperAdmin Routes (Blocked for Editor)
    Route::middleware('role:superadmin,admin')->group(function () {
        // Projects CRUD & Soft Delete Management
        Route::post('/projects/reorder', [ProjectController::class, 'reorder'])->name('projects.reorder');
        Route::post('/projects/{id}/restore', [ProjectController::class, 'restore'])->name('projects.restore');
        Route::delete('/projects/{id}/force', [ProjectController::class, 'forceDelete'])->name('projects.force');
        Route::resource('projects', ProjectController::class)->except(['create', 'show', 'edit']);

        // Experiences CRUD & Soft Delete Management
        Route::post('/experiences/{id}/restore', [ExperienceController::class, 'restore'])->name('experiences.restore');
        Route::delete('/experiences/{id}/force', [ExperienceController::class, 'forceDelete'])->name('experiences.force');
        Route::resource('experiences', ExperienceController::class)->except(['create', 'show', 'edit']);

        // Social Media Accounts CRUD & Soft Delete Management
        Route::post('/socials/reorder', [SocialLinkController::class, 'reorder'])->name('socials.reorder');
        Route::post('/socials/{id}/restore', [SocialLinkController::class, 'restore'])->name('socials.restore');
        Route::delete('/socials/{id}/force', [SocialLinkController::class, 'forceDelete'])->name('socials.force');
        Route::patch('/socials/{social}/toggle', [SocialLinkController::class, 'toggle'])->name('socials.toggle');
        Route::resource('socials', SocialLinkController::class)->except(['create', 'show', 'edit']);

        // Comments Moderation & Soft Delete Management
        Route::get('/comments', [CommentController::class, 'index'])->name('comments.index');
        Route::patch('/comments/{comment}/approve', [CommentController::class, 'approve'])->name('comments.approve');
        Route::patch('/comments/{comment}/reject', [CommentController::class, 'reject'])->name('comments.reject');
        Route::post('/comments/{id}/restore', [CommentController::class, 'restore'])->name('comments.restore');
        Route::delete('/comments/{id}/force', [CommentController::class, 'forceDelete'])->name('comments.force');
        Route::delete('/comments/{comment}', [CommentController::class, 'destroy'])->name('comments.destroy');

        // Contacts & Soft Delete Management
        Route::get('/contacts', [ContactController::class, 'index'])->name('contacts.index');
        Route::patch('/contacts/{contact}/read', [ContactController::class, 'toggleRead'])->name('contacts.read');
        Route::post('/contacts/{id}/restore', [ContactController::class, 'restore'])->name('contacts.restore');
        Route::delete('/contacts/{id}/force', [ContactController::class, 'forceDelete'])->name('contacts.force');
        Route::delete('/contacts/{contact}', [ContactController::class, 'destroy'])->name('contacts.destroy');

        // Settings
        Route::get('/settings', [SettingController::class, 'index'])->name('settings.index');
        Route::post('/settings', [SettingController::class, 'update'])->name('settings.update');

        // System & Visitor Activity Logs
        Route::get('/logs', [ActivityLogController::class, 'index'])->name('logs.index');
        Route::delete('/logs/{log}', [ActivityLogController::class, 'destroy'])->name('logs.destroy');
        Route::post('/logs/clear', [ActivityLogController::class, 'clear'])->name('logs.clear');
    });

    // SuperAdmin-Only Routes (Mail Server, Mailbox, Sub-Users)
    Route::middleware('role:superadmin')->group(function () {
        Route::get('/ai-chat/models', [AiChatController::class, 'models'])->name('ai-chat.models');
        Route::get('/ai-chat/conversations', [AiConversationController::class, 'index'])->name('ai-chat.conversations.index');
        Route::post('/ai-chat/conversations', [AiConversationController::class, 'store'])->name('ai-chat.conversations.store');
        Route::get('/ai-chat/conversations/{conversation}', [AiConversationController::class, 'show'])->whereNumber('conversation')->name('ai-chat.conversations.show');
        Route::post('/ai-chat/conversations/{conversation}/archive', [AiConversationController::class, 'archive'])->whereNumber('conversation')->name('ai-chat.conversations.archive');
        Route::post('/ai-chat/conversations/{conversation}/restore', [AiConversationController::class, 'restore'])->whereNumber('conversation')->name('ai-chat.conversations.restore');
        Route::post('/ai-chat', [AiChatController::class, 'store'])->middleware('throttle:20,1')->name('ai-chat.store');

        Route::get('/ai-settings', [AiSettingController::class, 'index'])->name('ai-settings.index');
        Route::post('/ai-settings', [AiSettingController::class, 'store'])->name('ai-settings.store');
        Route::get('/ai-settings/usage', [AiSettingController::class, 'usage'])->middleware('throttle:20,1')->name('ai-settings.usage');
        Route::get('/ai-settings/spending', [AiSettingController::class, 'spending'])->middleware('throttle:20,1')->name('ai-settings.spending');
        Route::post('/ai-settings/models/discover', [AiSettingController::class, 'discoverModels'])->middleware('throttle:20,1')->name('ai-settings.models.discover');
        Route::put('/ai-settings/{provider}', [AiSettingController::class, 'update'])->name('ai-settings.update');
        Route::delete('/ai-settings/{provider}', [AiSettingController::class, 'destroy'])->name('ai-settings.destroy');
        Route::post('/ai-settings/formats', [AiSettingController::class, 'storeFormat'])->name('ai-settings.formats.store');
        Route::put('/ai-settings/formats/{format}', [AiSettingController::class, 'updateFormat'])->name('ai-settings.formats.update');
        Route::delete('/ai-settings/formats/{format}', [AiSettingController::class, 'destroyFormat'])->name('ai-settings.formats.destroy');

        // Mail Server Settings & Test
        Route::get('/mail-settings', [MailSettingController::class, 'index'])->name('mail-settings.index');
        Route::post('/mail-settings', [MailSettingController::class, 'update'])->name('mail-settings.update');
        Route::post('/mail-settings/test', [MailSettingController::class, 'sendTestMail'])->name('mail-settings.test');

        // Mail Accounts Management
        Route::post('/mail-accounts', [MailAccountController::class, 'store'])->name('mail-accounts.store');
        Route::put('/mail-accounts/{account}', [MailAccountController::class, 'update'])->name('mail-accounts.update');
        Route::delete('/mail-accounts/{account}', [MailAccountController::class, 'destroy'])->name('mail-accounts.destroy');

        // Mailbox (Webmail & Inbox)
        Route::get('/mailbox', [MailboxController::class, 'index'])->name('mailbox.index');
        Route::post('/mailbox/sync', [MailboxController::class, 'sync'])->name('mailbox.sync');
        Route::post('/mailbox/folders', [MailboxController::class, 'createFolder'])->name('mailbox.folders.create');
        Route::put('/mailbox/folders', [MailboxController::class, 'renameFolder'])->name('mailbox.folders.rename');
        Route::delete('/mailbox/folders', [MailboxController::class, 'deleteFolder'])->name('mailbox.folders.delete');
        Route::post('/mailbox/send', [MailboxController::class, 'send'])->name('mailbox.send');
        Route::get('/mailbox/attachments/{attachment}/download', [MailboxController::class, 'downloadAttachment'])->name('mailbox.attachments.download');
        Route::get('/mailbox/attachments/{attachment}/preview', [MailboxController::class, 'previewAttachment'])->name('mailbox.attachments.preview');
        Route::patch('/mailbox/{message}/star', [MailboxController::class, 'toggleStar'])->name('mailbox.star');
        Route::patch('/mailbox/{message}/read', [MailboxController::class, 'toggleRead'])->name('mailbox.read');
        Route::patch('/mailbox/{message}/move', [MailboxController::class, 'move'])->name('mailbox.move');
        Route::delete('/mailbox/trash/empty', [MailboxController::class, 'emptyTrash'])->name('mailbox.trash.empty');
        Route::delete('/mailbox/{message}', [MailboxController::class, 'destroy'])->name('mailbox.destroy');
        Route::post('/mailbox/{message}/restore', [MailboxController::class, 'restore'])->name('mailbox.restore');
        Route::post('/mailbox/bulk', [MailboxController::class, 'bulkAction'])->name('mailbox.bulk');

        // Sub-Users Management
        Route::get('/users', [UserController::class, 'index'])->name('users.index');
        Route::post('/users', [UserController::class, 'store'])->name('users.store');
        Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update');
        Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');
    });
});
