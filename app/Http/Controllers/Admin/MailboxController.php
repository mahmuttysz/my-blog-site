<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\MailAccount;
use App\Models\MailboxAttachment;
use App\Models\MailboxMessage;
use App\Models\MailSetting;
use App\Services\ImapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class MailboxController extends Controller
{
    /**
     * Display the mailbox index with accounts, folders, and messages.
     */
    public function index(Request $request): Response
    {
        $accounts = MailAccount::withCount(['messages as unread_count' => function ($q) {
            $q->where('folder', 'inbox')->where('is_read', false);
        }])->orderBy('id')->get();

        $accountId = $request->input('account_id');
        $currentAccount = null;

        if ($accountId) {
            $currentAccount = $accounts->firstWhere('id', (int) $accountId);
        }

        if (! $currentAccount) {
            $currentAccount = $accounts->firstWhere('is_default_sender', true) ?? $accounts->first();
        }

        $search = trim((string) $request->input('search', ''));
        $selectedMessageId = $request->input('message_id');

        $messages = collect();
        $selectedMessage = null;
        $folders = [];
        $counts = [
            'inbox_unread' => 0,
            'inbox_total' => 0,
            'sent_total' => 0,
            'starred_total' => 0,
            'trash_total' => 0,
        ];

        if ($currentAccount) {
            // Get dynamic folders from IMAP or fallback
            $rawFolders = ImapService::getFolders($currentAccount);
            foreach ($rawFolders as $f) {
                $fId = $f['id'];
                if ($fId === 'starred') {
                    $total = $currentAccount->messages()->where('is_starred', true)->count();
                    $unread = $currentAccount->messages()->where('is_starred', true)->where('is_read', false)->count();
                } else {
                    $total = $currentAccount->messages()->where('folder', $fId)->count();
                    $unread = $currentAccount->messages()->where('folder', $fId)->where('is_read', false)->count();
                }
                $f['total'] = $total;
                $f['unread'] = $unread;
                $folders[] = $f;
            }

            // Determine active folder
            $folder = $request->input('folder', 'inbox');
            $validFolderIds = array_column($folders, 'id');
            if (! in_array($folder, $validFolderIds)) {
                $folder = 'inbox';
            }

            // Calculate folder counts for backwards compatibility
            $counts['inbox_unread'] = $currentAccount->messages()->where('folder', 'inbox')->where('is_read', false)->count();
            $counts['inbox_total'] = $currentAccount->messages()->where('folder', 'inbox')->count();
            $counts['sent_total'] = $currentAccount->messages()->where('folder', 'sent')->count();
            $counts['starred_total'] = $currentAccount->messages()->where('is_starred', true)->count();
            $counts['trash_total'] = $currentAccount->messages()->where('folder', 'trash')->count();

            // Query messages for current folder
            $query = $currentAccount->messages();

            if ($folder === 'starred') {
                $query->where('is_starred', true);
            } else {
                $query->where('folder', $folder);
            }

            if (! empty($search)) {
                $query->where(function ($q) use ($search) {
                    $q->where('subject', 'like', "%{$search}%")
                        ->orWhere('sender_email', 'like', "%{$search}%")
                        ->orWhere('sender_name', 'like', "%{$search}%")
                        ->orWhere('body_text', 'like', "%{$search}%");
                });
            }

            $messages = $query->with('attachments')->orderByDesc('received_at')->orderByDesc('id')->get();

            // Selected message logic
            if ($selectedMessageId) {
                $selectedMessage = $currentAccount->messages()->with('attachments')->find((int) $selectedMessageId);
                if ($selectedMessage && ! $selectedMessage->is_read && $selectedMessage->folder === 'inbox') {
                    $selectedMessage->update(['is_read' => true]);
                    $counts['inbox_unread'] = max(0, $counts['inbox_unread'] - 1);
                }
            } elseif ($messages->isNotEmpty()) {
                $selectedMessage = $messages->first();
                if ($selectedMessage && ! $selectedMessage->is_read && $selectedMessage->folder === 'inbox') {
                    $selectedMessage->update(['is_read' => true]);
                    $counts['inbox_unread'] = max(0, $counts['inbox_unread'] - 1);
                }
            }
        } else {
            $folder = 'inbox';
        }

        return Inertia::render('Admin/Mailbox/Index', [
            'accounts' => $accounts,
            'currentAccount' => $currentAccount,
            'folders' => $folders,
            'folder' => $folder,
            'search' => $search,
            'counts' => $counts,
            'messages' => $messages,
            'selectedMessage' => $selectedMessage,
        ]);
    }

    /**
     * Synchronize mailbox folders and messages from the IMAP mail server.
     */
    public function sync(Request $request): RedirectResponse|JsonResponse
    {
        $accountId = $request->input('account_id');
        $rawFolder = $request->input('folder');
        $folder = is_string($rawFolder) && ! empty(trim($rawFolder)) ? trim($rawFolder) : 'inbox';
        if ($folder === 'starred' || $folder === 'all') {
            $folder = 'inbox';
        }
        $syncAll = $request->boolean('all') || $rawFolder === 'all';

        $account = $accountId ? MailAccount::find($accountId) : MailAccount::first();

        if (! $account) {
            $errorMsg = 'Geçerli bir e-posta hesabı bulunamadı.';
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => $errorMsg], 422);
            }

            return redirect()->back()->withErrors(['sync' => $errorMsg]);
        }

        if ($syncAll) {
            $result = ImapService::syncAll($account, 50);
        } else {
            $result = ImapService::sync($account, $folder, 50);
        }

        ActivityLog::logEvent('mailbox_sync', $request, [
            'account' => $account->email,
            'folder' => $syncAll ? 'all' : $folder,
            'synced' => $result['synced_count'],
            'success' => $result['success'],
        ]);

        if ($request->wantsJson()) {
            return response()->json($result, $result['success'] ? 200 : 422);
        }

        if (! $result['success']) {
            return redirect()->back()->with('error', $result['message']);
        }

        return redirect()->back()->with('success', $result['message']);
    }

    /**
     * Create a new custom IMAP folder for the account.
     */
    public function createFolder(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'account_id' => ['required', 'exists:mail_accounts,id'],
            'name' => ['required', 'string', 'min:1', 'max:50'],
        ]);

        $account = MailAccount::findOrFail($validated['account_id']);
        $result = ImapService::createFolder($account, $validated['name']);

        ActivityLog::logEvent('mailbox_folder_create', $request, [
            'account' => $account->email,
            'folder_name' => $validated['name'],
            'success' => $result['success'],
        ]);

        if ($request->wantsJson()) {
            return response()->json($result, $result['success'] ? 200 : 422);
        }

        if (! $result['success']) {
            return redirect()->back()->with('error', $result['message']);
        }

        return redirect()->back()->with('success', $result['message']);
    }

    /**
     * Rename an existing custom IMAP folder for the account.
     */
    public function renameFolder(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'account_id' => ['required', 'exists:mail_accounts,id'],
            'folder_id' => ['required', 'string', 'max:100'],
            'new_name' => ['required', 'string', 'min:1', 'max:50'],
        ]);

        $account = MailAccount::findOrFail($validated['account_id']);
        $result = ImapService::renameFolder($account, $validated['folder_id'], $validated['new_name']);

        ActivityLog::logEvent('mailbox_folder_rename', $request, [
            'account' => $account->email,
            'folder_id' => $validated['folder_id'],
            'new_name' => $validated['new_name'],
            'success' => $result['success'],
        ]);

        if ($request->wantsJson()) {
            return response()->json($result, $result['success'] ? 200 : 422);
        }

        if (! $result['success']) {
            return redirect()->back()->with('error', $result['message']);
        }

        return redirect()->back()->with('success', $result['message']);
    }

    /**
     * Delete a custom IMAP folder from the account and remove its local messages.
     */
    public function deleteFolder(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'account_id' => ['required', 'exists:mail_accounts,id'],
            'folder_id' => ['required', 'string', 'max:100'],
        ]);

        $account = MailAccount::findOrFail($validated['account_id']);
        $result = ImapService::deleteFolder($account, $validated['folder_id']);

        ActivityLog::logEvent('mailbox_folder_delete', $request, [
            'account' => $account->email,
            'folder_id' => $validated['folder_id'],
            'success' => $result['success'],
        ]);

        if ($request->wantsJson()) {
            return response()->json($result, $result['success'] ? 200 : 422);
        }

        if (! $result['success']) {
            return redirect()->back()->with('error', $result['message']);
        }

        return redirect()->back()->with('success', $result['message']);
    }

    /**
     * Parse and validate a delimited string of email addresses (supports semicolon, comma, newline).
     *
     * @return array{valid: array<int, string>, invalid: array<int, string>}
     */
    protected function parseEmailAddressesWithValidation(?string $input): array
    {
        if (empty($input)) {
            return ['valid' => [], 'invalid' => []];
        }

        $parts = preg_split('/[;,\n\r]+/', $input);
        $valid = [];
        $invalid = [];

        foreach ($parts as $part) {
            $trimmed = trim($part);
            if (empty($trimmed)) {
                continue;
            }

            $email = $trimmed;
            if (preg_match('/<([^>]+)>/', $trimmed, $m)) {
                $email = trim($m[1]);
            }

            if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $valid[] = strtolower($email);
            } else {
                $invalid[] = $trimmed;
            }
        }

        return [
            'valid' => array_values(array_unique($valid)),
            'invalid' => array_values(array_unique($invalid)),
        ];
    }

    /**
     * Send an email and store it in Sent folder, along with optional file attachments.
     */
    public function send(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'mail_account_id' => ['required', 'exists:mail_accounts,id'],
            'to' => ['required', 'string'],
            'cc' => ['nullable', 'string'],
            'bcc' => ['nullable', 'string'],
            'subject' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string'],
            'attachments' => ['nullable', 'array'],
            'attachments.*' => ['file', 'max:20480'],
        ]);

        // 1. Validate "to" recipients (separated by semicolon or comma)
        $toParsed = $this->parseEmailAddressesWithValidation($validated['to'] ?? '');
        if (! empty($toParsed['invalid'])) {
            $errorMsg = 'Geçersiz alıcı (Kime) e-posta adresi tespit edildi: '.implode(', ', $toParsed['invalid']);
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => $errorMsg], 422);
            }

            return redirect()->back()->withErrors(['to' => $errorMsg]);
        }
        if (empty($toParsed['valid'])) {
            $errorMsg = 'En az bir geçerli alıcı (Kime) e-posta adresi girmelisiniz.';
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => $errorMsg], 422);
            }

            return redirect()->back()->withErrors(['to' => $errorMsg]);
        }
        $toAddresses = $toParsed['valid'];

        // 2. Validate "cc" recipients if provided
        $ccParsed = $this->parseEmailAddressesWithValidation($validated['cc'] ?? null);
        if (! empty($ccParsed['invalid'])) {
            $errorMsg = 'Geçersiz CC (Bilgi) e-posta adresi tespit edildi: '.implode(', ', $ccParsed['invalid']);
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => $errorMsg], 422);
            }

            return redirect()->back()->withErrors(['to' => $errorMsg]);
        }
        $ccAddresses = $ccParsed['valid'];

        // 3. Validate "bcc" recipients if provided
        $bccParsed = $this->parseEmailAddressesWithValidation($validated['bcc'] ?? null);
        if (! empty($bccParsed['invalid'])) {
            $errorMsg = 'Geçersiz BCC (Gizli) e-posta adresi tespit edildi: '.implode(', ', $bccParsed['invalid']);
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => $errorMsg], 422);
            }

            return redirect()->back()->withErrors(['to' => $errorMsg]);
        }
        $bccAddresses = $bccParsed['valid'];

        $account = MailAccount::findOrFail($validated['mail_account_id']);
        $settings = MailSetting::current();

        /** @var array<UploadedFile> $uploadedFiles */
        $uploadedFiles = $request->file('attachments', []);
        if (! is_array($uploadedFiles)) {
            $uploadedFiles = $uploadedFiles ? [$uploadedFiles] : [];
        }

        try {
            // Apply SMTP settings with the specific account's credentials
            $scheme = null;
            if ($settings->encryption === 'ssl' || (int) $settings->port === 465) {
                $scheme = 'smtps';
            }

            config([
                'mail.default' => $settings->mailer ?: 'smtp',
                'mail.mailers.smtp.transport' => 'smtp',
                'mail.mailers.smtp.host' => $settings->host,
                'mail.mailers.smtp.port' => (int) $settings->port,
                'mail.mailers.smtp.scheme' => $scheme,
                'mail.mailers.smtp.encryption' => ($settings->encryption === 'none' || empty($settings->encryption)) ? null : $settings->encryption,
                'mail.mailers.smtp.username' => $account->email,
                'mail.mailers.smtp.password' => $account->decryptedPassword() ?: config('mail.mailers.smtp.password'),
                'mail.mailers.smtp.verify_peer' => (bool) $settings->verify_peer,
                'mail.mailers.smtp.auto_tls' => $settings->encryption !== 'none',
                'mail.from.address' => $account->email,
                'mail.from.name' => $account->name,
            ]);

            Mail::purge('smtp');

            $rawBody = $validated['body'];
            $isHtml = strip_tags($rawBody) !== $rawBody;
            $htmlContent = $isHtml ? $rawBody : nl2br(e($rawBody));
            $textContent = trim(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>', '</div>'], "\n", $rawBody)));
            $subject = $validated['subject'];

            // Send via SMTP using Laravel Mail
            Mail::html($htmlContent, function ($message) use ($toAddresses, $ccAddresses, $bccAddresses, $subject, $account, $uploadedFiles, $textContent) {
                $message->to($toAddresses)
                    ->subject($subject)
                    ->from($account->email, $account->name)
                    ->text($textContent ?: '(İleti metni bulunmuyor)');

                if (! empty($ccAddresses)) {
                    $message->cc($ccAddresses);
                }

                if (! empty($bccAddresses)) {
                    $message->bcc($bccAddresses);
                }

                foreach ($uploadedFiles as $file) {
                    if ($file && $file->isValid()) {
                        $message->attach($file->getRealPath(), [
                            'as' => $file->getClientOriginalName(),
                            'mime' => $file->getClientMimeType() ?: 'application/octet-stream',
                        ]);
                    }
                }
            });

            // Save sent message to mailbox_messages
            $recipientStr = implode('; ', $toAddresses);
            $ccStr = ! empty($ccAddresses) ? implode('; ', $ccAddresses) : null;
            $bccStr = ! empty($bccAddresses) ? implode('; ', $bccAddresses) : null;

            $sentMessage = MailboxMessage::create([
                'mail_account_id' => $account->id,
                'folder' => 'sent',
                'sender_email' => $account->email,
                'sender_name' => $account->name,
                'recipient_email' => Str::limit($recipientStr, 250, '...'),
                'recipient_name' => count($toAddresses) > 1
                    ? (explode('@', $toAddresses[0])[0].' (+'.(count($toAddresses) - 1).')')
                    : explode('@', $toAddresses[0])[0],
                'cc' => $ccStr,
                'bcc' => $bccStr,
                'subject' => $subject,
                'body_html' => $htmlContent,
                'body_text' => $textContent,
                'is_read' => true,
                'is_starred' => false,
                'received_at' => now(),
            ]);

            // Save attachments to storage and DB
            foreach ($uploadedFiles as $file) {
                if ($file && $file->isValid()) {
                    $origName = $file->getClientOriginalName();
                    $cleanName = preg_replace('/[^a-zA-Z0-9_\-\.]/', '_', $origName);
                    $hash = Str::random(16);
                    $dir = "mailbox_attachments/{$account->id}/".date('Y/m');
                    $storagePath = "{$dir}/{$hash}_{$cleanName}";

                    Storage::disk(MailboxAttachment::DISK)->put($storagePath, file_get_contents($file->getRealPath()));

                    MailboxAttachment::create([
                        'mailbox_message_id' => $sentMessage->id,
                        'filename' => $origName,
                        'file_path' => $storagePath,
                        'content_type' => $file->getClientMimeType() ?: 'application/octet-stream',
                        'size' => $file->getSize() ?: 0,
                        'is_inline' => false,
                    ]);
                }
            }

            ActivityLog::logEvent('mailbox_email_sent', $request, [
                'from' => $account->email,
                'to' => $recipientStr,
                'cc' => $ccStr,
                'bcc' => $bccStr,
                'subject' => $subject,
                'attachments_count' => count($uploadedFiles),
            ]);

            $successMsg = 'E-posta başarıyla gönderildi ve Gönderilenler klasörüne kaydedildi.';

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => true,
                    'message' => $successMsg,
                    'message_id' => $sentMessage->id,
                ]);
            }

            return redirect()->back()->with('success', $successMsg);
        } catch (Throwable $e) {
            $errorMsg = 'E-posta gönderilemedi: '.$e->getMessage();

            ActivityLog::logEvent('mailbox_email_failed', $request, [
                'from' => $account->email,
                'to' => $validated['to'],
                'error' => $e->getMessage(),
            ]);

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => $errorMsg,
                ], 422);
            }

            return redirect()->back()->withErrors(['to' => $errorMsg]);
        }
    }

    /**
     * Download an attachment file from private storage.
     */
    public function downloadAttachment(MailboxAttachment $attachment): StreamedResponse
    {
        $disk = $attachment->resolvedDisk();
        if ($disk === null) {
            abort(404, 'Ek dosyası sunucuda bulunamadı.');
        }

        $safeName = $this->sanitizeAttachmentFilename($attachment->filename);

        return Storage::disk($disk)->download(
            $attachment->file_path,
            $safeName,
            [
                'Content-Type' => 'application/octet-stream',
                'X-Content-Type-Options' => 'nosniff',
                'Content-Security-Policy' => "default-src 'none'; sandbox",
            ]
        );
    }

    /**
     * Preview an attachment inline only when its detected MIME type cannot execute active script content.
     */
    public function previewAttachment(MailboxAttachment $attachment): StreamedResponse
    {
        $disk = $attachment->resolvedDisk();
        if ($disk === null) {
            abort(404, 'Ek dosyası sunucuda bulunamadı.');
        }

        $safeName = $this->sanitizeAttachmentFilename($attachment->filename);
        $detectedMime = strtolower((string) (Storage::disk($disk)->mimeType($attachment->file_path) ?: $attachment->content_type));
        $ext = strtolower(pathinfo($safeName, PATHINFO_EXTENSION));
        $blockedExtensions = ['svg', 'svgz', 'html', 'htm', 'xhtml', 'xml', 'js', 'mjs', 'php', 'phtml'];
        $safeInlineMimes = [...MailboxAttachment::SAFE_INLINE_IMAGE_MIMES, 'application/pdf'];

        if (! in_array($detectedMime, $safeInlineMimes, true) || in_array($ext, $blockedExtensions, true)) {
            return Storage::disk($disk)->download(
                $attachment->file_path,
                $safeName,
                [
                    'Content-Type' => 'application/octet-stream',
                    'X-Content-Type-Options' => 'nosniff',
                    'Content-Security-Policy' => "default-src 'none'; sandbox",
                ]
            );
        }

        $csp = $detectedMime === 'application/pdf'
            ? "default-src 'none'; object-src 'self'; frame-ancestors 'self'"
            : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";

        return Storage::disk($disk)->response(
            $attachment->file_path,
            $safeName,
            [
                'Content-Type' => $detectedMime,
                'X-Content-Type-Options' => 'nosniff',
                'Content-Security-Policy' => $csp,
            ]
        );
    }

    /**
     * Strip control characters and path separators from an untrusted attachment filename.
     */
    private function sanitizeAttachmentFilename(?string $filename): string
    {
        $clean = preg_replace('/[\x00-\x1F\x7F]+/', '', basename((string) $filename)) ?? '';
        $clean = str_replace(['"', '\\', '/'], '_', trim($clean));

        return $clean !== '' ? $clean : 'ek_dosya';
    }

    /**
     * Toggle starred status of a message.
     */
    /**
     * Toggle starred status of a message.
     */
    public function toggleStar(Request $request, MailboxMessage $message): RedirectResponse
    {
        $newStatus = ! $message->is_starred;
        $account = $message->account ?? MailAccount::first();

        if ($account) {
            ImapService::setMessageFlags($account, $message, isStarred: $newStatus);
        }

        $message->update([
            'is_starred' => $newStatus,
        ]);

        return redirect()->back();
    }

    /**
     * Toggle read status of a message.
     */
    public function toggleRead(Request $request, MailboxMessage $message): RedirectResponse
    {
        $newStatus = ! $message->is_read;
        $account = $message->account ?? MailAccount::first();

        if ($account) {
            ImapService::setMessageFlags($account, $message, isRead: $newStatus);
        }

        $message->update([
            'is_read' => $newStatus,
        ]);

        return redirect()->back();
    }

    /**
     * Move message to a destination folder (standard or custom).
     */
    public function move(Request $request, MailboxMessage $message): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'folder' => ['required', 'string', 'max:100'],
        ]);

        $destinationFolder = $validated['folder'];
        $account = $message->account ?? MailAccount::first();

        $result = $account
            ? ImapService::moveMessage($account, $message, $destinationFolder)
            : ['success' => false, 'message' => 'Geçerli bir hesap bulunamadı.'];

        ActivityLog::logEvent('mailbox_message_move', $request, [
            'message_id' => $message->id,
            'subject' => $message->subject,
            'from_folder' => $message->folder,
            'to_folder' => $destinationFolder,
            'success' => $result['success'],
        ]);

        if ($request->wantsJson()) {
            return response()->json($result, $result['success'] ? 200 : 422);
        }

        if (! $result['success']) {
            return redirect()->back()->with('error', $result['message']);
        }

        return redirect()->back()->with('success', $result['message']);
    }

    /**
     * Move message to trash on the IMAP server or permanently delete if requested / already in trash.
     */
    public function destroy(Request $request, MailboxMessage $message): RedirectResponse
    {
        $account = $message->account ?? MailAccount::first();
        $isPermanent = $request->boolean('permanent') || $message->folder === 'trash';

        if ($isPermanent) {
            if ($account) {
                ImapService::deleteMessagePermanently($account, $message);
            } else {
                $message->forceDelete();
            }
            $msg = 'E-posta ve tüm ek dosyaları sunucudan ve veritabanından kalıcı olarak silindi.';
        } else {
            if ($account) {
                ImapService::moveMessage($account, $message, 'trash');
            } else {
                $message->update(['folder' => 'trash']);
            }
            $msg = 'E-posta sunucuda çöp kutusuna taşındı.';
        }

        return redirect()->back()->with('success', $msg);
    }

    /**
     * Permanently empty trash folder for an account (purging from IMAP and storage).
     */
    public function emptyTrash(Request $request): RedirectResponse
    {
        $accountId = $request->input('account_id');
        $account = $accountId ? MailAccount::find($accountId) : MailAccount::first();

        if (! $account) {
            return redirect()->back()->with('error', 'Geçerli bir e-posta hesabı bulunamadı.');
        }

        $trashMessages = $account->messages()->where('folder', 'trash')->get();
        $count = $trashMessages->count();

        foreach ($trashMessages as $msg) {
            if ($msg->message_uid) {
                ImapService::deleteMessagePermanently($account, $msg);
            } else {
                $msg->forceDelete();
            }
        }

        ActivityLog::logEvent('mailbox_trash_empty', $request, [
            'account' => $account->email,
            'count' => $count,
        ]);

        return redirect()->back()->with('success', "Çöp kutusundaki {$count} adet e-posta ve tüm ek dosyaları sunucudan ve sistemden kalıcı olarak temizlendi.");
    }

    /**
     * Restore message from trash back to inbox on the IMAP server.
     */
    public function restore(Request $request, MailboxMessage $message): RedirectResponse
    {
        $account = $message->account ?? MailAccount::first();

        if ($account) {
            ImapService::moveMessage($account, $message, 'inbox');
        } else {
            $message->update(['folder' => 'inbox']);
        }

        return redirect()->back()->with('success', 'E-posta sunucuda gelen kutusuna geri yüklendi.');
    }

    /**
     * Perform bulk operations (move, delete, permanent_delete, read, unread, star, unstar, restore) on multiple messages.
     */
    public function bulkAction(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'exists:mailbox_messages,id'],
            'action' => ['required', 'string', 'in:move,delete,permanent_delete,restore,read,unread,star,unstar'],
            'folder' => ['required_if:action,move', 'nullable', 'string', 'max:100'],
        ]);

        $ids = $validated['ids'];
        $action = $validated['action'];
        $targetFolder = $validated['folder'] ?? null;

        $messages = MailboxMessage::with('account')->whereIn('id', $ids)->get();
        $count = $messages->count();

        if ($count === 0) {
            $msg = 'İşlem yapılacak e-posta bulunamadı.';
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => $msg], 422);
            }

            return redirect()->back()->with('error', $msg);
        }

        foreach ($messages as $msg) {
            $account = $msg->account ?? MailAccount::first();

            switch ($action) {
                case 'move':
                    if ($targetFolder && $targetFolder !== $msg->folder && $targetFolder !== 'starred') {
                        if ($account) {
                            ImapService::moveMessage($account, $msg, $targetFolder);
                        } else {
                            $msg->update(['folder' => $targetFolder]);
                        }
                    }
                    break;

                case 'restore':
                    if ($msg->folder === 'trash') {
                        if ($account) {
                            ImapService::moveMessage($account, $msg, 'inbox');
                        } else {
                            $msg->update(['folder' => 'inbox']);
                        }
                    }
                    break;

                case 'delete':
                    if ($msg->folder === 'trash') {
                        if ($account) {
                            ImapService::deleteMessagePermanently($account, $msg);
                        } else {
                            $msg->forceDelete();
                        }
                    } else {
                        if ($account) {
                            ImapService::moveMessage($account, $msg, 'trash');
                        } else {
                            $msg->update(['folder' => 'trash']);
                        }
                    }
                    break;

                case 'permanent_delete':
                    if ($account) {
                        ImapService::deleteMessagePermanently($account, $msg);
                    } else {
                        $msg->forceDelete();
                    }
                    break;

                case 'read':
                    $msg->update(['is_read' => true]);
                    if ($account && $msg->message_uid) {
                        ImapService::setMessageFlags($account, $msg, isRead: true);
                    }
                    break;

                case 'unread':
                    $msg->update(['is_read' => false]);
                    if ($account && $msg->message_uid) {
                        ImapService::setMessageFlags($account, $msg, isRead: false);
                    }
                    break;

                case 'star':
                    $msg->update(['is_starred' => true]);
                    if ($account && $msg->message_uid) {
                        ImapService::setMessageFlags($account, $msg, isStarred: true);
                    }
                    break;

                case 'unstar':
                    $msg->update(['is_starred' => false]);
                    if ($account && $msg->message_uid) {
                        ImapService::setMessageFlags($account, $msg, isStarred: false);
                    }
                    break;
            }
        }

        $messagesMap = [
            'move' => "Seçilen {$count} adet e-posta başarıyla taşındı.",
            'restore' => "Seçilen {$count} adet e-posta gelen kutusuna geri yüklendi.",
            'delete' => "Seçilen {$count} adet e-posta çöp kutusuna taşındı veya silindi.",
            'permanent_delete' => "Seçilen {$count} adet e-posta ve dosya ekleri kalıcı olarak silindi.",
            'read' => "Seçilen {$count} adet e-posta okundu olarak işaretlendi.",
            'unread' => "Seçilen {$count} adet e-posta okunmadı olarak işaretlendi.",
            'star' => "Seçilen {$count} adet e-posta yıldızlandı.",
            'unstar' => "Seçilen {$count} adet e-postadan yıldız kaldırıldı.",
        ];

        $successMsg = $messagesMap[$action] ?? "Seçilen {$count} adet e-posta güncellendi.";

        ActivityLog::logEvent('mailbox_bulk_action', $request, [
            'action' => $action,
            'count' => $count,
            'folder' => $targetFolder,
        ]);

        if ($request->wantsJson()) {
            return response()->json(['success' => true, 'message' => $successMsg]);
        }

        return redirect()->back()->with('success', $successMsg);
    }
}
