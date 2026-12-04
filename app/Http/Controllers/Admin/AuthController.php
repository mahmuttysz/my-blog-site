<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\MailSetting;
use App\Services\BotProtectionService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AuthController extends Controller
{
    /**
     * Show admin login view.
     */
    public function showLogin(): Response|RedirectResponse
    {
        if (Auth::check()) {
            return redirect()->route('admin.dashboard');
        }

        return Inertia::render('Admin/Login', [
            'isLocal' => app()->isLocal(),
        ]);
    }

    /**
     * Handle admin login request.
     */
    public function login(Request $request, BotProtectionService $botService): RedirectResponse
    {
        $botError = $botService->validate($request, 'admin_login');
        if ($botError) {
            throw ValidationException::withMessages([
                'turnstile_token' => $botError,
                'bot' => $botError,
            ]);
        }

        $validated = $request->validate([
            'login' => ['required_without:email', 'nullable', 'string'],
            'email' => ['required_without:login', 'nullable', 'string'],
            'password' => ['required', 'string'],
        ]);

        $identifier = trim((string) ($validated['login'] ?? $validated['email'] ?? ''));
        $field = filter_var($identifier, FILTER_VALIDATE_EMAIL) ? 'email' : 'username';
        $remember = (bool) $request->boolean('remember');

        if (! Auth::attempt([$field => $identifier, 'password' => $validated['password']], $remember)) {
            ActivityLog::logEvent('admin_login_failed', $request, [
                'identifier' => $identifier,
                'field' => $field,
            ]);

            $message = 'Girdiğiniz kimlik bilgileri kayıtlarımızla eşleşmiyor.';

            throw ValidationException::withMessages([
                'login' => $message,
                'email' => $message,
            ]);
        }

        $request->session()->regenerate();
        $request->session()->forget('url.intended');

        ActivityLog::logEvent('admin_login_success', $request, [
            'username' => $request->user()?->username,
            'role' => $request->user()?->role,
        ]);

        if (app()->isProduction() && $validated['password'] === 'password123') {
            $request->user()?->forceFill(['must_change_password' => true])->save();

            return redirect()->route('admin.profile.edit')
                ->with('error', 'Yayın ortamında varsayılan yönetici şifresi kullanılamaz. Önce şifrenizi değiştirin.');
        }

        return redirect()->route('admin.dashboard')
            ->with('success', 'Yönetici paneline başarıyla giriş yapıldı.');
    }

    /**
     * Handle admin logout request.
     */
    public function logout(Request $request): RedirectResponse
    {
        if ($request->user()) {
            ActivityLog::logEvent('admin_logout', $request, [
                'username' => $request->user()->username,
            ]);
        }

        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login')
            ->with('success', 'Güvenli çıkış yapıldı.');
    }

    /**
     * Show forgot password form.
     */
    public function showForgotPassword(): Response|RedirectResponse
    {
        if (Auth::check()) {
            return redirect()->route('admin.dashboard');
        }

        return Inertia::render('Admin/ForgotPassword');
    }

    /**
     * Send password reset link email.
     */
    public function sendResetLink(Request $request): RedirectResponse
    {
        $request->validate([
            'email' => ['required', 'email'],
        ]);

        $mailSettings = MailSetting::current();
        if ($mailSettings->is_active) {
            $mailSettings->applyToConfig();
        }

        try {
            $status = Password::sendResetLink($request->only('email'));
        } catch (Throwable $e) {
            Log::error('Password reset email failed: '.$e->getMessage());

            throw ValidationException::withMessages([
                'email' => 'Şifre sıfırlama e-postası gönderilemedi. Lütfen e-posta sunucu ayarlarını kontrol edin.',
            ]);
        }

        if ($status === Password::RESET_THROTTLED) {
            throw ValidationException::withMessages([
                'email' => 'Çok fazla istek gönderdiniz. Lütfen bir dakika bekleyip tekrar deneyin.',
            ]);
        }

        return back()->with('success', 'Eğer bu e-posta adresi kayıtlıysa, şifre sıfırlama bağlantısı gönderildi.');
    }

    /**
     * Show reset password form.
     */
    public function showResetPassword(Request $request, string $token): Response
    {
        return Inertia::render('Admin/ResetPassword', [
            'token' => $token,
            'email' => (string) $request->query('email', ''),
        ]);
    }

    /**
     * Reset the user's password.
     */
    public function resetPassword(Request $request): RedirectResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:12', 'confirmed', 'not_in:password123'],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function ($user, string $password): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'must_change_password' => false,
                ])->setRememberToken(Str::random(60));

                $user->save();

                event(new PasswordReset($user));
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return redirect()->route('login')
                ->with('success', 'Şifreniz başarıyla sıfırlandı. Yeni şifrenizle giriş yapabilirsiniz.');
        }

        throw ValidationException::withMessages([
            'email' => 'Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.',
        ]);
    }
}
