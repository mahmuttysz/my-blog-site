<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Ensure only the super administrator can manage users.
     */
    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->isSuperAdmin(), 403, 'Bu işlem için süper yönetici yetkisi gereklidir.');
    }

    /**
     * Display a listing of admin/sub-users.
     */
    public function index(Request $request): Response
    {
        $this->authorizeAdmin($request);

        $users = User::orderBy('id')
            ->get(['id', 'name', 'username', 'email', 'role', 'created_at']);

        return Inertia::render('Admin/Users/Index', [
            'users' => $users,
        ]);
    }

    /**
     * Store a newly created sub-user.
     */
    public function store(Request $request): RedirectResponse
    {
        $this->authorizeAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'alpha_dash', 'min:3', 'max:50', 'unique:users,username'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', 'string', 'in:admin,editor'],
            'password' => [
                'required',
                'string',
                'confirmed',
                app()->isProduction() ? Password::min(12) : Password::min(8),
                'not_in:password123',
            ],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'username' => $validated['username'],
            'email' => $validated['email'],
            'role' => $validated['role'],
            'password' => Hash::make($validated['password']),
            'email_verified_at' => now(),
        ]);

        ActivityLog::logEvent('sub_user_created', $request, [
            'user_id' => $user->id,
            'username' => $user->username,
            'role' => $user->role,
        ]);

        return redirect()->route('admin.users.index')
            ->with('success', "'{$user->name}' kullanıcısı başarıyla eklendi.");
    }

    /**
     * Update an existing user.
     */
    public function update(Request $request, User $user): RedirectResponse
    {
        $this->authorizeAdmin($request);

        if ($user->isSuperAdmin() && $request->user()->id !== $user->id) {
            abort(403, 'Süper yönetici hesabı başka bir kullanıcı tarafından düzenlenemez.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'alpha_dash', 'min:3', 'max:50', 'unique:users,username,'.$user->id],
            'email' => ['required', 'email', 'max:255', 'unique:users,email,'.$user->id],
            'role' => ['required', 'string', 'in:admin,editor'],
            'password' => [
                'nullable',
                'string',
                'confirmed',
                app()->isProduction() ? Password::min(12) : Password::min(8),
                'not_in:password123',
            ],
        ]);

        if (! $user->isSuperAdmin() && $user->id === $request->user()->id && $validated['role'] !== 'admin') {
            return back()->withErrors(['role' => 'Kendi yönetici yetkinizi kaldıramazsınız.']);
        }

        $previousRole = $user->role;
        $newRole = $user->isSuperAdmin() ? 'superadmin' : $validated['role'];

        $updateData = [
            'name' => $validated['name'],
            'username' => $validated['username'],
            'email' => $validated['email'],
            'role' => $newRole,
        ];

        if (! empty($validated['password'])) {
            $updateData['password'] = Hash::make($validated['password']);
        }

        $user->update($updateData);

        if ($user->id !== $request->user()->id && ($previousRole !== $newRole || ! empty($validated['password']))) {
            $this->invalidateUserSessions($user->id);
        }

        ActivityLog::logEvent('sub_user_updated', $request, [
            'user_id' => $user->id,
            'username' => $user->username,
            'role' => $user->role,
        ]);

        return redirect()->route('admin.users.index')
            ->with('success', "'{$user->name}' kullanıcısı güncellendi.");
    }

    /**
     * Remove a user.
     */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        $this->authorizeAdmin($request);

        if ($user->isSuperAdmin()) {
            return back()->withErrors(['error' => 'Süper yönetici hesabı silinemez.']);
        }

        if ($user->id === $request->user()->id) {
            return back()->withErrors(['error' => 'Kendi hesabınızı silemezsiniz.']);
        }

        $name = $user->name;
        $userId = $user->id;
        $user->delete();
        $this->invalidateUserSessions($userId);

        ActivityLog::logEvent('sub_user_deleted', $request, [
            'name' => $name,
        ]);

        return redirect()->route('admin.users.index')
            ->with('success', "'{$name}' kullanıcısı silindi.");
    }

    /**
     * Remove all active database sessions for a user.
     */
    private function invalidateUserSessions(int $userId): void
    {
        DB::table(config('session.table', 'sessions'))
            ->where('user_id', $userId)
            ->delete();
    }
}
