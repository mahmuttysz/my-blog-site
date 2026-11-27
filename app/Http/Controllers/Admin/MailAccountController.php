<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\MailAccount;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class MailAccountController extends Controller
{
    /**
     * Store a newly created mail account.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255', 'unique:mail_accounts,email'],
            'name' => ['required', 'string', 'max:255'],
            'password' => ['nullable', 'string', 'max:1000'],
            'is_default_sender' => ['boolean'],
            'is_default_notify' => ['boolean'],
            'is_active' => ['boolean'],
        ]);

        if (! empty($validated['is_default_sender'])) {
            MailAccount::where('is_default_sender', true)->update(['is_default_sender' => false]);
        }

        if (! empty($validated['is_default_notify'])) {
            MailAccount::where('is_default_notify', true)->update(['is_default_notify' => false]);
        }

        $account = MailAccount::create($validated);

        ActivityLog::logEvent('mail_account_created', $request, [
            'email' => $account->email,
            'name' => $account->name,
        ]);

        return redirect()->back()->with('success', "'{$account->email}' e-posta hesabı başarıyla eklendi.");
    }

    /**
     * Update an existing mail account.
     */
    public function update(Request $request, MailAccount $account): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255', 'unique:mail_accounts,email,'.$account->id],
            'name' => ['required', 'string', 'max:255'],
            'password' => ['nullable', 'string', 'max:1000'],
            'is_default_sender' => ['boolean'],
            'is_default_notify' => ['boolean'],
            'is_active' => ['boolean'],
        ]);

        if (! empty($validated['is_default_sender'])) {
            MailAccount::where('id', '!=', $account->id)->update(['is_default_sender' => false]);
        }

        if (! empty($validated['is_default_notify'])) {
            MailAccount::where('id', '!=', $account->id)->update(['is_default_notify' => false]);
        }

        // If password field is empty, keep existing password
        if (empty($validated['password'])) {
            unset($validated['password']);
        }

        $account->update($validated);

        ActivityLog::logEvent('mail_account_updated', $request, [
            'email' => $account->email,
            'name' => $account->name,
        ]);

        return redirect()->back()->with('success', "'{$account->email}' e-posta hesabı güncellendi.");
    }

    /**
     * Remove a mail account.
     */
    public function destroy(Request $request, MailAccount $account): RedirectResponse
    {
        if (MailAccount::count() <= 1) {
            return redirect()->back()->withErrors(['error' => 'Sistemde en az bir adet e-posta hesabı bulunmalıdır.']);
        }

        $email = $account->email;
        $wasSender = $account->is_default_sender;
        $wasNotify = $account->is_default_notify;

        $account->delete();

        $fallback = MailAccount::first();
        if ($fallback) {
            if ($wasSender) {
                $fallback->update(['is_default_sender' => true]);
            }
            if ($wasNotify) {
                $fallback->update(['is_default_notify' => true]);
            }
        }

        ActivityLog::logEvent('mail_account_deleted', $request, [
            'email' => $email,
        ]);

        return redirect()->back()->with('success', "'{$email}' e-posta hesabı silindi.");
    }
}
