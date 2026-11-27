<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ContactController extends Controller
{
    /**
     * Display a listing of received contact messages.
     */
    public function index(Request $request): Response
    {
        $status = $request->query('status', 'active');

        $contactsQuery = $status === 'trashed'
            ? Contact::onlyTrashed()->orderBy('deleted_at', 'desc')
            : Contact::orderBy('is_read', 'asc')->orderBy('created_at', 'desc');

        $contacts = $contactsQuery->get();
        $trashedCount = Contact::onlyTrashed()->count();
        $activeCount = Contact::count();

        return Inertia::render('Admin/Contacts/Index', [
            'contacts' => $contacts,
            'status' => $status,
            'activeCount' => $activeCount,
            'trashedCount' => $trashedCount,
        ]);
    }

    /**
     * Toggle read status of a message.
     */
    public function toggleRead(Contact $contact): RedirectResponse
    {
        $contact->update([
            'is_read' => ! $contact->is_read,
        ]);

        $statusText = $contact->is_read ? 'okundu' : 'okunmadı';

        return redirect()->route('admin.contacts.index')
            ->with('success', "Mesaj durumu '{$statusText}' olarak güncellendi.");
    }

    /**
     * Remove the specified contact from storage (soft delete).
     */
    public function destroy(Contact $contact): RedirectResponse
    {
        $contact->delete();

        return redirect()->route('admin.contacts.index')
            ->with('success', 'Mesaj çöp kutusuna taşındı (silinenler sekmesinden geri yüklenebilir).');
    }

    /**
     * Restore a soft-deleted contact.
     */
    public function restore(int $id): RedirectResponse
    {
        $contact = Contact::onlyTrashed()->findOrFail($id);
        $contact->restore();

        return redirect()->back()
            ->with('success', 'Mesaj başarıyla geri yüklendi.');
    }

    /**
     * Permanently remove a contact from storage.
     */
    public function forceDelete(int $id): RedirectResponse
    {
        $contact = Contact::onlyTrashed()->findOrFail($id);
        $contact->forceDelete();

        return redirect()->back()
            ->with('success', 'Mesaj kalıcı olarak silindi.');
    }
}
