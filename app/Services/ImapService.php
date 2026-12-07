<?php

namespace App\Services;

use App\Models\MailAccount;
use App\Models\MailboxAttachment;
use App\Models\MailboxMessage;
use App\Models\MailSetting;
use Carbon\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class ImapService
{
    /**
     * Quote and validate an IMAP string literal to prevent CRLF / quote injection (RFC 3501).
     */
    public static function quoteImapString(string $value): string
    {
        if (str_contains($value, "\r") || str_contains($value, "\n") || str_contains($value, "\0")) {
            throw new \InvalidArgumentException('IMAP parametresi geçersiz kontrol karakteri içeriyor.');
        }

        return '"'.str_replace(['\\', '"'], ['\\\\', '\\"'], $value).'"';
    }

    /**
     * Open an encrypted IMAP stream socket connection for a mail account.
     *
     * @return resource|false
     */
    protected static function connect(MailAccount $account, ?string &$error = null)
    {
        $settings = MailSetting::current();

        if (! $settings->is_active || $settings->mailer !== 'smtp' || empty($settings->host)) {
            $error = 'IMAP senkronizasyonu için E-posta Sunucusu ayarlarından SMTP sürücüsünü ve geçerli bir sunucu adresini etkinleştirin.';

            return false;
        }

        $host = trim((string) $settings->host);
        if (preg_match('/[\r\n\0\/\\\\\s]/', $host)) {
            $error = 'IMAP sunucu adresi geçersiz karakterler içeriyor.';

            return false;
        }

        $verifyPeer = (bool) $settings->verify_peer;
        $requireTls = $settings->encryption !== 'none';
        $isLoopback = in_array(strtolower($host), ['127.0.0.1', 'localhost', '::1'], true);

        if (! $requireTls && app()->isProduction() && ! $isLoopback) {
            $error = 'Yayın ortamında şifresiz (düz metin) IMAP bağlantısına izin verilmez. TLS veya SSL etkinleştirin.';

            return false;
        }

        $context = stream_context_create([
            'ssl' => [
                'verify_peer' => $verifyPeer,
                'verify_peer_name' => $verifyPeer,
                'allow_self_signed' => ! $verifyPeer,
                'SNI_enabled' => true,
                'peer_name' => $host,
            ],
        ]);

        $errno = 0;
        $errstr = '';
        $timeout = 6;
        $fp = false;
        $port = 993;

        if ($requireTls) {
            // 1. Prefer implicit TLS (IMAPS) on port 993
            $fp = @stream_socket_client("ssl://{$host}:{$port}", $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
            if ($fp) {
                stream_set_timeout($fp, 8);
                $greeting = fgets($fp);
                if (! $greeting || ! str_contains($greeting, '* OK')) {
                    fclose($fp);
                    $error = 'IMAP sunucusu geçerli karşılama yanıtı vermedi: '.trim((string) $greeting);

                    return false;
                }
            } else {
                // 2. Fallback to port 143 ONLY if STARTTLS succeeds before sending credentials
                $port = 143;
                $fp = @stream_socket_client("tcp://{$host}:{$port}", $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
                if (! $fp) {
                    $error = "Güvenli IMAP sunucusuna bağlanılamadı ({$host}:993 / STARTTLS 143): {$errstr} ({$errno}).";

                    return false;
                }

                stream_set_timeout($fp, 8);
                $greeting = fgets($fp);
                if (! $greeting || ! str_contains($greeting, '* OK')) {
                    fclose($fp);
                    $error = 'IMAP sunucusu geçerli karşılama yanıtı vermedi: '.trim((string) $greeting);

                    return false;
                }

                fwrite($fp, "A000 STARTTLS\r\n");
                $startTlsRes = '';
                $startTlsOk = false;
                while ($line = fgets($fp)) {
                    $startTlsRes = $line;
                    if (str_starts_with($line, 'A000 OK')) {
                        $startTlsOk = true;
                        break;
                    }
                    if (str_starts_with($line, 'A000 ')) {
                        break;
                    }
                }

                $cryptoMethod = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT
                    | (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT') ? STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT : 0);

                if (! $startTlsOk || @stream_socket_enable_crypto($fp, true, $cryptoMethod) !== true) {
                    fclose($fp);
                    $error = 'IMAP bağlantısı TLS ile şifrelenemedi (STARTTLS başarısız). Kimlik bilgileri gönderilmeden bağlantı kapatıldı: '.trim($startTlsRes);

                    return false;
                }
            }
        } else {
            // Local/loopback explicit non-TLS mode
            $port = 143;
            $fp = @stream_socket_client("tcp://{$host}:{$port}", $errno, $errstr, $timeout);
            if (! $fp) {
                $error = "IMAP sunucusuna bağlanılamadı ({$host}:{$port}): {$errstr} ({$errno}).";

                return false;
            }

            stream_set_timeout($fp, 8);
            $greeting = fgets($fp);
            if (! $greeting || ! str_contains($greeting, '* OK')) {
                fclose($fp);
                $error = 'IMAP sunucusu geçerli karşılama yanıtı vermedi: '.trim((string) $greeting);

                return false;
            }
        }

        // Login with properly quoted/escaped IMAP strings
        $password = (string) ($account->decryptedPassword() ?: config('mail.mailers.smtp.password', ''));
        try {
            $quotedEmail = static::quoteImapString($account->email);
            $quotedPassword = static::quoteImapString($password);
        } catch (\InvalidArgumentException $e) {
            fclose($fp);
            $error = $e->getMessage();

            return false;
        }

        fwrite($fp, "A001 LOGIN {$quotedEmail} {$quotedPassword}\r\n");
        $loginRes = fgets($fp);

        if (! $loginRes || ! str_contains($loginRes, 'A001 OK')) {
            fclose($fp);
            $error = "IMAP kimlik doğrulaması başarısız oldu ({$account->email} e-posta veya şifresi hatalı. Lütfen E-posta Ayarları sayfasından bu hesabın şifresini kontrol ediniz).";

            return false;
        }

        return $fp;
    }

    /**
     * Close the IMAP connection safely.
     *
     * @param  resource  $fp
     */
    protected static function disconnect($fp): void
    {
        if (is_resource($fp)) {
            @fwrite($fp, "A999 LOGOUT\r\n");
            @fclose($fp);
        }
    }

    /**
     * Get dynamic folders list for a mail account from the IMAP server.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function getFolders(MailAccount $account): array
    {
        $defaultFolders = [
            ['id' => 'inbox', 'name' => 'Gelen Kutusu', 'type' => 'inbox', 'remote' => 'INBOX'],
            ['id' => 'sent', 'name' => 'Gönderilenler', 'type' => 'sent', 'remote' => null],
            ['id' => 'starred', 'name' => 'Yıldızlılar', 'type' => 'starred', 'remote' => null],
            ['id' => 'trash', 'name' => 'Çöp Kutusu', 'type' => 'trash', 'remote' => null],
        ];

        try {
            $error = null;
            $fp = static::connect($account, $error);
            if (! $fp) {
                return $defaultFolders;
            }

            fwrite($fp, "A002 LIST \"\" \"*\"\r\n");
            $remoteFolders = [];

            while ($line = fgets($fp)) {
                if (str_starts_with($line, 'A002 ')) {
                    break;
                }

                if (preg_match('/^\*\s+LIST\s+\([^)]*\)\s+"?[^"\s]+"??\s+"?([^"\r\n]+)"?/i', $line, $m)) {
                    $rawName = trim($m[1], '"');
                    $decodedName = mb_convert_encoding($rawName, 'UTF-8', 'UTF7-IMAP');
                    $remoteFolders[] = [
                        'raw' => $rawName,
                        'name' => $decodedName,
                    ];
                }
            }

            static::disconnect($fp);

            if (empty($remoteFolders)) {
                return $defaultFolders;
            }

            $mappedFolders = [];

            foreach ($remoteFolders as $rf) {
                $raw = $rf['raw'];
                $name = $rf['name'];
                $lower = mb_strtolower($name, 'UTF-8');

                $displayName = $name;
                if (str_starts_with($displayName, 'INBOX.') || str_starts_with($displayName, 'INBOX/')) {
                    $displayName = substr($displayName, 6);
                }

                $slug = Str::slug($displayName, '_');
                $id = $slug ? 'folder_'.$slug : 'folder_'.substr(md5($raw), 0, 8);
                $type = 'custom';

                if ($raw === 'INBOX' || $lower === 'inbox' || $lower === 'gelen kutusu') {
                    $id = 'inbox';
                    $type = 'inbox';
                    $name = 'Gelen Kutusu';
                } elseif (str_contains($lower, 'gönderilmi') || str_contains($lower, 'sent') || str_contains($lower, 'giden')) {
                    $id = 'sent';
                    $type = 'sent';
                    $name = 'Gönderilenler';
                } elseif (str_contains($lower, 'silinmi') || str_contains($lower, 'trash') || str_contains($lower, 'çöp')) {
                    $id = 'trash';
                    $type = 'trash';
                    $name = 'Çöp Kutusu';
                } elseif (str_contains($lower, 'taslak') || str_contains($lower, 'draft')) {
                    $id = 'drafts';
                    $type = 'drafts';
                    $name = 'Taslaklar';
                } elseif (str_contains($lower, 'gereksiz') || str_contains($lower, 'junk') || str_contains($lower, 'spam')) {
                    $id = 'spam';
                    $type = 'spam';
                    $name = 'Gereksiz E-posta';
                }

                $mappedFolders[$id] = [
                    'id' => $id,
                    'name' => ($type === 'custom') ? $displayName : $name,
                    'type' => $type,
                    'remote' => $raw,
                    'can_manage' => ($type === 'custom'),
                ];
            }

            // Ensure inbox exists
            if (! isset($mappedFolders['inbox'])) {
                $mappedFolders['inbox'] = ['id' => 'inbox', 'name' => 'Gelen Kutusu', 'type' => 'inbox', 'remote' => 'INBOX', 'can_manage' => false];
            }

            // Build ordered list
            $preferredOrder = ['inbox', 'sent', 'starred', 'drafts', 'spam', 'trash'];
            $orderedResult = [];

            // 1. Inbox
            if (isset($mappedFolders['inbox'])) {
                $mappedFolders['inbox']['can_manage'] = false;
                $orderedResult[] = $mappedFolders['inbox'];
                unset($mappedFolders['inbox']);
            }

            // 2. Sent
            if (isset($mappedFolders['sent'])) {
                $mappedFolders['sent']['can_manage'] = false;
                $orderedResult[] = $mappedFolders['sent'];
                unset($mappedFolders['sent']);
            } else {
                $orderedResult[] = ['id' => 'sent', 'name' => 'Gönderilenler', 'type' => 'sent', 'remote' => null, 'can_manage' => false];
            }

            // 3. Starred (virtual folder)
            $orderedResult[] = ['id' => 'starred', 'name' => 'Yıldızlılar', 'type' => 'starred', 'remote' => null, 'can_manage' => false];

            // 4. Drafts
            if (isset($mappedFolders['drafts'])) {
                $mappedFolders['drafts']['can_manage'] = false;
                $orderedResult[] = $mappedFolders['drafts'];
                unset($mappedFolders['drafts']);
            }

            // 5. Spam
            if (isset($mappedFolders['spam'])) {
                $mappedFolders['spam']['can_manage'] = false;
                $orderedResult[] = $mappedFolders['spam'];
                unset($mappedFolders['spam']);
            }

            // 6. Trash
            if (isset($mappedFolders['trash'])) {
                $mappedFolders['trash']['can_manage'] = false;
                $orderedResult[] = $mappedFolders['trash'];
                unset($mappedFolders['trash']);
            } else {
                $orderedResult[] = ['id' => 'trash', 'name' => 'Çöp Kutusu', 'type' => 'trash', 'remote' => null, 'can_manage' => false];
            }

            // 7. Any other custom folders
            foreach ($mappedFolders as $remainingFolder) {
                $remainingFolder['can_manage'] = ($remainingFolder['type'] === 'custom');
                $orderedResult[] = $remainingFolder;
            }

            return $orderedResult;
        } catch (Throwable $e) {
            return $defaultFolders;
        }
    }

    /**
     * Synchronize messages from IMAP server into mailbox_messages table.
     *
     * @return array{success: bool, message: string, synced_count: int}
     */
    public static function sync(MailAccount $account, string $folder = 'inbox', int $limit = 50): array
    {
        $error = null;
        $fp = static::connect($account, $error);

        if (! $fp) {
            return [
                'success' => false,
                'message' => $error ?: 'IMAP sunucusuna bağlanılamadı.',
                'synced_count' => 0,
            ];
        }

        try {
            // Virtual/unsupported IMAP folders default to INBOX
            if ($folder === 'starred' || $folder === 'all' || empty($folder)) {
                $folder = 'inbox';
            }

            // Find remote folder name using the existing connection (avoid opening a second socket)
            $remoteFolder = 'INBOX';
            if ($folder !== 'inbox') {
                fwrite($fp, "A001L LIST \"\" \"*\"\r\n");
                $remoteList = [];
                while ($line = fgets($fp)) {
                    if (str_starts_with($line, 'A001L ')) {
                        break;
                    }
                    if (preg_match('/^\*\s+LIST\s+\([^)]*\)\s+"?[^"\s]+"??\s+"?([^"\r\n]+)"?/i', $line, $m)) {
                        $rawName = trim($m[1], '"');
                        $decodedName = mb_convert_encoding($rawName, 'UTF-8', 'UTF7-IMAP');
                        $remoteList[$rawName] = $decodedName;
                    }
                }

                foreach ($remoteList as $raw => $decoded) {
                    $lower = mb_strtolower($decoded, 'UTF-8');
                    $lowerRaw = strtolower($raw);

                    if ($folder === 'sent' && (str_contains($lower, 'gönderilmi') || str_contains($lower, 'sent') || str_contains($lower, 'giden') || str_contains($lowerRaw, 'sent'))) {
                        $remoteFolder = $raw;
                        break;
                    } elseif ($folder === 'trash' && (str_contains($lower, 'çöp') || str_contains($lower, 'silinmi') || str_contains($lower, 'trash') || str_contains($lowerRaw, 'trash'))) {
                        $remoteFolder = $raw;
                        break;
                    } elseif ($folder === 'drafts' && (str_contains($lower, 'taslak') || str_contains($lower, 'draft') || str_contains($lowerRaw, 'draft'))) {
                        $remoteFolder = $raw;
                        break;
                    } elseif ($folder === 'spam' && (str_contains($lower, 'spam') || str_contains($lower, 'junk') || str_contains($lower, 'gereksiz'))) {
                        $remoteFolder = $raw;
                        break;
                    } elseif ($folder === 'folder_'.Str::slug($decoded, '_') || $folder === $raw || $folder === $decoded || $decoded === $folder) {
                        $remoteFolder = $raw;
                        break;
                    }
                }
            }

            // Select mailbox folder
            $quotedRemoteFolder = static::quoteImapString($remoteFolder);
            fwrite($fp, "A002 SELECT {$quotedRemoteFolder}\r\n");
            $exists = 0;
            $selectOk = false;
            while ($line = fgets($fp)) {
                if (preg_match('/^\*\s+(\d+)\s+EXISTS/i', $line, $em)) {
                    $exists = (int) $em[1];
                }
                if (str_starts_with($line, 'A002 OK')) {
                    $selectOk = true;
                    break;
                }
                if (str_starts_with($line, 'A002 NO') || str_starts_with($line, 'A002 BAD')) {
                    break;
                }
            }

            // If selected folder doesn't exist on server, fallback to INBOX
            if (! $selectOk && $remoteFolder !== 'INBOX') {
                $remoteFolder = 'INBOX';
                $folder = 'inbox';
                fwrite($fp, "A002B SELECT \"INBOX\"\r\n");
                while ($line = fgets($fp)) {
                    if (preg_match('/^\*\s+(\d+)\s+EXISTS/i', $line, $em)) {
                        $exists = (int) $em[1];
                    }
                    if (str_starts_with($line, 'A002B ')) {
                        break;
                    }
                }
            }

            if ($exists === 0) {
                // If folder has 0 messages on the IMAP server, purge any leftover local messages and their attachment files
                $toPurge = MailboxMessage::where('mail_account_id', $account->id)
                    ->where('folder', $folder)
                    ->whereNotNull('message_uid')
                    ->get();

                foreach ($toPurge as $msg) {
                    $msg->forceDelete();
                }

                static::disconnect($fp);

                return [
                    'success' => true,
                    'message' => 'Klasörde e-posta bulunmuyor veya klasör boş.',
                    'synced_count' => 0,
                ];
            }

            // Search all message numbers
            fwrite($fp, "A003 SEARCH ALL\r\n");
            $msgNums = [];
            while ($line = fgets($fp)) {
                if (preg_match('/^\*\s+SEARCH\s+(.+)$/i', $line, $sm)) {
                    $nums = preg_split('/\s+/', trim($sm[1]));
                    foreach ($nums as $n) {
                        if (is_numeric($n)) {
                            $msgNums[] = (int) $n;
                        }
                    }
                }
                if (str_starts_with($line, 'A003 ')) {
                    break;
                }
            }

            // Take the latest $limit messages
            if (count($msgNums) > $limit) {
                $msgNums = array_slice($msgNums, -$limit);
            }

            $syncedCount = 0;
            $activeServerUids = [];

            foreach ($msgNums as $msgNum) {
                // Fetch UID and FLAGS first
                fwrite($fp, "A004 FETCH {$msgNum} (UID FLAGS)\r\n");
                $uid = null;
                $isRead = false;
                $isStarred = false;

                while ($line = fgets($fp)) {
                    if (preg_match('/UID\s+(\d+)/i', $line, $um)) {
                        $uid = (string) $um[1];
                    }
                    if (str_contains($line, '\Seen')) {
                        $isRead = true;
                    }
                    if (str_contains($line, '\Flagged')) {
                        $isStarred = true;
                    }
                    if (str_starts_with($line, 'A004 ')) {
                        break;
                    }
                }

                if (! $uid) {
                    continue;
                }

                $activeServerUids[] = $uid;

                // Check if already in DB (across all folders for this account)
                $existing = MailboxMessage::where('mail_account_id', $account->id)
                    ->where('message_uid', $uid)
                    ->first();

                if ($existing) {
                    // Update folder, read and starred flags to match current server state
                    $existing->update([
                        'folder' => $folder,
                        'is_read' => $isRead,
                        'is_starred' => $isStarred,
                    ]);

                    continue;
                }

                // Fetch RFC822 for new message
                fwrite($fp, "A005 FETCH {$msgNum} (RFC822)\r\n");
                $rawRFC = '';
                while ($line = fgets($fp)) {
                    if (str_starts_with($line, 'A005 ')) {
                        break;
                    }
                    $rawRFC .= $line;
                }

                $parsed = static::parseEmailMime($rawRFC);

                $message = MailboxMessage::create([
                    'mail_account_id' => $account->id,
                    'folder' => $folder,
                    'message_uid' => $uid,
                    'sender_email' => $parsed['sender_email'] ?: $account->email,
                    'sender_name' => $parsed['sender_name'],
                    'recipient_email' => $parsed['recipient_email'] ?: $account->email,
                    'recipient_name' => $parsed['recipient_name'],
                    'cc' => $parsed['cc'] ?? null,
                    'subject' => $parsed['subject'],
                    'body_html' => $parsed['body_html'],
                    'body_text' => $parsed['body_text'],
                    'is_read' => $isRead,
                    'is_starred' => $isStarred,
                    'received_at' => $parsed['received_at'],
                ]);

                // Store and link attachments
                if (! empty($parsed['attachments'])) {
                    foreach ($parsed['attachments'] as $att) {
                        try {
                            $hash = Str::random(16);
                            $cleanFilename = preg_replace('/[^a-zA-Z0-9_\-\.]/', '_', $att['filename']);
                            $storagePath = "mailbox_attachments/{$account->id}/".date('Y/m')."/{$hash}_{$cleanFilename}";

                            Storage::disk(MailboxAttachment::DISK)->put($storagePath, $att['content']);

                            MailboxAttachment::create([
                                'mailbox_message_id' => $message->id,
                                'filename' => $att['filename'],
                                'file_path' => $storagePath,
                                'content_type' => $att['content_type'],
                                'size' => $att['size'],
                                'is_inline' => $att['is_inline'],
                            ]);
                        } catch (Throwable) {
                            // Continue on attachment write failure
                        }
                    }
                }

                $syncedCount++;
            }

            // Two-Way Sync: Remove local messages in this folder that are no longer on the IMAP server
            if (! empty($activeServerUids)) {
                $staleMessages = MailboxMessage::where('mail_account_id', $account->id)
                    ->where('folder', $folder)
                    ->whereNotNull('message_uid')
                    ->whereNotIn('message_uid', $activeServerUids)
                    ->get();

                foreach ($staleMessages as $sMsg) {
                    $sMsg->forceDelete();
                }
            }

            static::disconnect($fp);

            $msg = $syncedCount > 0
                ? "Sunucudan {$syncedCount} adet yeni e-posta ve klasör bilgileri başarıyla senkronize edildi."
                : 'E-postalarınız güncel, yeni ileti bulunamadı.';

            return [
                'success' => true,
                'message' => $msg,
                'synced_count' => $syncedCount,
            ];
        } catch (Throwable $e) {
            static::disconnect($fp);

            return [
                'success' => false,
                'message' => 'Senkronizasyon sırasında hata oluştu: '.$e->getMessage(),
                'synced_count' => 0,
            ];
        }
    }

    /**
     * Parse a MIME part, supporting nested multiparts (alternative, related, mixed).
     *
     * @param  array<int, array<string, mixed>>  $attachments
     */
    protected static function extractMimeContent(
        string $contentType,
        string $transferEncoding,
        string $contentDisposition,
        string $body,
        ?string &$htmlBody,
        ?string &$textBody,
        array &$attachments,
        int $depth = 0
    ): void {
        if ($depth > 6) {
            return;
        }

        $lowerType = strtolower($contentType);
        $lowerDisp = strtolower($contentDisposition);
        $lowerEnc = strtolower($transferEncoding);

        // Check if this part is a multipart container
        if (str_contains($lowerType, 'multipart/') && preg_match('/boundary="?([^";\r\n]+)"?/i', $contentType, $bm)) {
            $boundary = trim($bm[1], '"\'');
            $sections = explode('--'.$boundary, $body);

            foreach ($sections as $section) {
                $trimmed = trim($section);
                if (empty($trimmed) || $trimmed === '--') {
                    continue;
                }

                // Strip trailing closing boundary dashes if this was the terminating section
                if (str_ends_with($trimmed, '--')) {
                    $trimmed = rtrim(substr($trimmed, 0, -2));
                }

                $subParts = preg_split("/\r?\n\r?\n/", $trimmed, 2);
                $subHeaderRaw = $subParts[0] ?? '';
                $subBodyRaw = $subParts[1] ?? '';

                $subHeaderRaw = preg_replace("/\r?\n[ \t]+/", ' ', (string) $subHeaderRaw);
                $subHeaders = [];
                foreach (explode("\n", (string) $subHeaderRaw) as $shLine) {
                    $cp = strpos($shLine, ':');
                    if ($cp !== false) {
                        $subHeaders[strtolower(trim(substr($shLine, 0, $cp)))] = trim(substr($shLine, $cp + 1));
                    }
                }

                $subType = $subHeaders['content-type'] ?? 'text/plain';
                $subDisp = $subHeaders['content-disposition'] ?? '';
                $subEnc = $subHeaders['content-transfer-encoding'] ?? '';

                static::extractMimeContent($subType, $subEnc, $subDisp, $subBodyRaw, $htmlBody, $textBody, $attachments, $depth + 1);
            }

            return;
        }

        // Check if this part is an attachment
        $isText = str_contains($lowerType, 'text/html') || str_contains($lowerType, 'text/plain');

        if ($isText) {
            // Text or HTML is only treated as an attachment if explicitly marked as attachment
            $isAttachment = str_contains($lowerDisp, 'attachment');
        } else {
            $isAttachment = str_contains($lowerDisp, 'attachment')
                || preg_match('/filename="?([^";\r\n]+)"?/i', $lowerDisp.' '.$lowerType)
                || preg_match('/name="?([^";\r\n]+)"?/i', $lowerType)
                || str_contains($lowerType, 'application/')
                || (str_contains($lowerType, 'image/') && ! str_contains($lowerDisp, 'inline'))
                || str_contains($lowerType, 'audio/')
                || str_contains($lowerType, 'video/');
        }

        // Decode content according to transfer encoding
        $decoded = $body;
        if ($lowerEnc === 'base64') {
            $decoded = (string) base64_decode(preg_replace('/\s+/', '', $body));
        } elseif ($lowerEnc === 'quoted-printable') {
            $decoded = quoted_printable_decode($body);
        }

        // Handle charset conversion for text parts
        if (preg_match('/charset="?([^";\r\n]+)"?/i', $contentType, $cm)) {
            $charset = trim($cm[1], '"\'');
            if (! empty($charset) && ! in_array(strtolower($charset), ['utf-8', 'utf8', 'us-ascii'])) {
                try {
                    $converted = @mb_convert_encoding($decoded, 'UTF-8', $charset);
                    if ($converted !== false) {
                        $decoded = $converted;
                    }
                } catch (Throwable) {
                }
            }
        }

        if ($isAttachment) {
            $filename = 'ek_dosya';
            if (preg_match('/filename="?([^";\r\n]+)"?/i', $contentDisposition.' '.$contentType, $fnm)) {
                $filename = $fnm[1];
            } elseif (preg_match('/name="?([^";\r\n]+)"?/i', $contentType, $fnm)) {
                $filename = $fnm[1];
            }
            $filename = iconv_mime_decode($filename, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
            $filename = basename(trim($filename, '"\''));

            if (! empty($decoded)) {
                $cleanMime = explode(';', $lowerType)[0];
                $attachments[] = [
                    'filename' => $filename ?: 'ek_dosya',
                    'content_type' => trim($cleanMime),
                    'content' => $decoded,
                    'size' => strlen($decoded),
                    'is_inline' => str_contains($lowerDisp, 'inline'),
                ];
            }

            return;
        }

        // Normal text or HTML body
        if (str_contains($lowerType, 'text/html')) {
            if ($htmlBody === null) {
                $htmlBody = $decoded;
            } else {
                $htmlBody .= "\n".$decoded;
            }
        } elseif (str_contains($lowerType, 'text/plain')) {
            if ($textBody === null) {
                $textBody = $decoded;
            } else {
                $textBody .= "\n".$decoded;
            }
        }
    }

    /**
     * Clean and ensure valid UTF-8 string for database storage.
     */
    protected static function sanitizeUtf8(?string $str): ?string
    {
        if ($str === null || $str === '') {
            return null;
        }

        // Convert encoding to strict UTF-8
        $clean = mb_convert_encoding($str, 'UTF-8', 'UTF-8');

        // Filter out non-printable ASCII/binary control characters (except tab, newline, cr)
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string) $clean);

        return $clean;
    }

    /**
     * Parse raw RFC822 email message into structured attributes.
     *
     * @return array{subject: string, sender_email: string, sender_name: ?string, recipient_email: string, recipient_name: ?string, received_at: string, body_text: ?string, body_html: ?string}
     */
    public static function parseEmailMime(string $rawMessage): array
    {
        // Split headers and body
        $parts = preg_split("/\r?\n\r?\n/", $rawMessage, 2);
        $headerRaw = $parts[0] ?? '';
        $bodyRaw = $parts[1] ?? '';

        // Unfold multi-line headers
        $headerRaw = preg_replace("/\r?\n[ \t]+/", ' ', (string) $headerRaw);
        $headerLines = explode("\n", (string) $headerRaw);
        $headers = [];
        foreach ($headerLines as $line) {
            $colonPos = strpos($line, ':');
            if ($colonPos !== false) {
                $key = strtolower(trim(substr($line, 0, $colonPos)));
                $val = trim(substr($line, $colonPos + 1));
                $headers[$key] = $val;
            }
        }

        $subject = isset($headers['subject'])
            ? iconv_mime_decode($headers['subject'], ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8')
            : '(Konu Yok)';

        // Sender parsing
        $fromRaw = $headers['from'] ?? '';
        $fromDecoded = iconv_mime_decode($fromRaw, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
        $senderName = null;
        $senderEmail = $fromDecoded;
        if (preg_match('/^(.*?)\s*<([^>]+)>/', $fromDecoded, $m)) {
            $senderName = trim(trim($m[1]), '"\'');
            $senderEmail = trim($m[2]);
        } elseif (preg_match('/^([^\s@]+@[^\s@]+)\s*\(([^)]+)\)/', $fromDecoded, $m)) {
            $senderEmail = trim($m[1]);
            $senderName = trim($m[2]);
        }

        // Recipient parsing
        $toRaw = $headers['to'] ?? '';
        $toDecoded = iconv_mime_decode($toRaw, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
        $recipientName = null;
        $recipientEmail = $toDecoded;
        if (preg_match('/^(.*?)\s*<([^>]+)>/', $toDecoded, $m)) {
            $recipientName = trim(trim($m[1]), '"\'');
            $recipientEmail = trim($m[2]);
        } elseif (preg_match('/^([^\s@]+@[^\s@]+)\s*\(([^)]+)\)/', $toDecoded, $m)) {
            $recipientEmail = trim($m[1]);
            $recipientName = trim($m[2]);
        }

        // CC parsing
        $ccRaw = $headers['cc'] ?? null;
        $ccDecoded = $ccRaw ? iconv_mime_decode($ccRaw, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8') : null;

        // Date parsing with Carbon safety
        $dateStr = $headers['date'] ?? null;
        $receivedAt = now()->format('Y-m-d H:i:s');

        if ($dateStr) {
            try {
                // Strip comments like "(UTC)" or parentheses from date string
                $cleanDateStr = trim(preg_replace('/\s*\([^)]*\)/', '', (string) $dateStr));
                $parsed = Carbon::parse($cleanDateStr);
                if ($parsed->year >= 1990 && $parsed->year <= 2100) {
                    $receivedAt = $parsed->format('Y-m-d H:i:s');
                }
            } catch (Throwable) {
                $receivedAt = now()->format('Y-m-d H:i:s');
            }
        }

        // Content-Type & Transfer-Encoding
        $contentType = $headers['content-type'] ?? 'text/plain';
        $contentTransferEncoding = strtolower($headers['content-transfer-encoding'] ?? '');

        $htmlBody = null;
        $textBody = null;
        $attachments = [];

        static::extractMimeContent(
            $contentType,
            $contentTransferEncoding,
            $headers['content-disposition'] ?? '',
            $bodyRaw,
            $htmlBody,
            $textBody,
            $attachments
        );

        if (! $textBody && $htmlBody) {
            $textBody = trim(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>', '</div>'], "\n", $htmlBody)));
        }

        if (! $htmlBody && $textBody) {
            $htmlBody = nl2br(htmlspecialchars($textBody));
        }

        if (! $textBody && ! $htmlBody && ! empty($attachments)) {
            $textBody = '(Bu e-posta metin içermiyor, ekli dosyalar ek bölümünde listelenmiştir.)';
            $htmlBody = '<p class="text-site-muted italic">(Bu e-posta metin içermiyor, ekli dosyalar ek bölümünde listelenmiştir.)</p>';
        }

        return [
            'subject' => static::sanitizeUtf8($subject) ?: '(Konu Yok)',
            'sender_email' => static::sanitizeUtf8($senderEmail) ?: '',
            'sender_name' => static::sanitizeUtf8($senderName),
            'recipient_email' => static::sanitizeUtf8($recipientEmail) ?: '',
            'recipient_name' => static::sanitizeUtf8($recipientName),
            'cc' => static::sanitizeUtf8($ccDecoded),
            'received_at' => $receivedAt,
            'body_text' => static::sanitizeUtf8($textBody),
            'body_html' => static::sanitizeUtf8($htmlBody),
            'attachments' => $attachments,
        ];
    }

    /**
     * Synchronize all available remote folders (standard and custom) for a mail account.
     *
     * @return array{success: bool, message: string, synced_count: int, folders_synced: int}
     */
    public static function syncAll(MailAccount $account, int $limitPerFolder = 50): array
    {
        $folders = static::getFolders($account);
        $totalSynced = 0;
        $foldersSynced = 0;
        $errors = [];

        foreach ($folders as $folder) {
            // Skip virtual folders like starred or folders without remote name
            if ($folder['type'] === 'starred' || empty($folder['remote'])) {
                continue;
            }

            $res = static::sync($account, $folder['id'], $limitPerFolder);
            if ($res['success']) {
                $totalSynced += $res['synced_count'];
                $foldersSynced++;
            } else {
                $errors[] = "{$folder['name']}: {$res['message']}";
            }
        }

        if ($foldersSynced === 0 && ! empty($errors)) {
            return [
                'success' => false,
                'message' => 'Klasörler eşitlenirken hata oluştu: '.implode('; ', $errors),
                'synced_count' => 0,
                'folders_synced' => 0,
            ];
        }

        $msg = $totalSynced > 0
            ? "Toplam {$foldersSynced} klasör eşitlendi ve {$totalSynced} adet yeni e-posta alındı."
            : "Toplam {$foldersSynced} klasör kontrol edildi, tüm e-postalar güncel.";

        return [
            'success' => true,
            'message' => $msg,
            'synced_count' => $totalSynced,
            'folders_synced' => $foldersSynced,
        ];
    }

    /**
     * Create a new custom folder on the IMAP server for a mail account.
     *
     * @return array{success: bool, message: string}
     */
    public static function createFolder(MailAccount $account, string $name): array
    {
        $name = trim($name);
        if ($name === '') {
            return ['success' => false, 'message' => 'Klasör adı boş olamaz.'];
        }

        if (mb_strlen($name) > 50) {
            return ['success' => false, 'message' => 'Klasör adı en fazla 50 karakter olabilir.'];
        }

        if (preg_match('/[\r\n"\\\]/', $name)) {
            return ['success' => false, 'message' => 'Klasör adı geçersiz karakterler (" \\ satır sonu) içeremez.'];
        }

        $lower = mb_strtolower($name, 'UTF-8');
        $reserved = ['inbox', 'sent', 'starred', 'trash', 'drafts', 'spam', 'gelen kutusu', 'gönderilenler', 'yıldızlılar', 'çöp kutusu', 'taslaklar', 'gereksiz e-posta'];
        if (in_array($lower, $reserved, true)) {
            return ['success' => false, 'message' => 'Bu isim sistem klasörleri için ayrılmıştır. Lütfen farklı bir isim belirleyiniz.'];
        }

        $error = null;
        $fp = static::connect($account, $error);
        if (! $fp) {
            return ['success' => false, 'message' => $error ?: 'IMAP sunucusuna bağlanılamadı.'];
        }

        try {
            $rawName = mb_convert_encoding($name, 'UTF7-IMAP', 'UTF-8');

            fwrite($fp, 'A010 CREATE '.static::quoteImapString($rawName)."\r\n");
            $res = '';
            while ($l = fgets($fp)) {
                $res .= $l;
                if (str_starts_with($l, 'A010 ')) {
                    break;
                }
            }

            if (! str_contains($res, 'A010 OK')) {
                // Fallback: check if namespace prefix INBOX. is required
                fwrite($fp, 'A010B CREATE '.static::quoteImapString('INBOX.'.$rawName)."\r\n");
                $resB = '';
                while ($l = fgets($fp)) {
                    $resB .= $l;
                    if (str_starts_with($l, 'A010B ')) {
                        break;
                    }
                }

                if (! str_contains($resB, 'A010B OK')) {
                    static::disconnect($fp);
                    $errMsg = trim((string) ($res ?: $resB));

                    return ['success' => false, 'message' => 'Klasör oluşturulamadı: '.$errMsg];
                }
                $rawName = 'INBOX.'.$rawName;
            }

            // Also subscribe to folder so it shows in all IMAP clients
            fwrite($fp, 'A011 SUBSCRIBE '.static::quoteImapString($rawName)."\r\n");
            while ($l = fgets($fp)) {
                if (str_starts_with($l, 'A011 ')) {
                    break;
                }
            }

            static::disconnect($fp);

            return ['success' => true, 'message' => "'{$name}' klasörü sunucuda başarıyla oluşturuldu."];
        } catch (Throwable $e) {
            static::disconnect($fp);

            return ['success' => false, 'message' => 'Klasör oluşturulurken hata: '.$e->getMessage()];
        }
    }

    /**
     * Rename an existing custom folder on the IMAP server.
     *
     * @return array{success: bool, message: string, new_folder_id?: string}
     */
    public static function renameFolder(MailAccount $account, string $folderId, string $newName): array
    {
        $newName = trim($newName);
        if ($newName === '') {
            return ['success' => false, 'message' => 'Yeni klasör adı boş olamaz.'];
        }

        if (mb_strlen($newName) > 50) {
            return ['success' => false, 'message' => 'Klasör adı en fazla 50 karakter olabilir.'];
        }

        if (preg_match('/[\r\n"\\\]/', $newName)) {
            return ['success' => false, 'message' => 'Klasör adı geçersiz karakterler (" \\ satır sonu) içeremez.'];
        }

        $lower = mb_strtolower($newName, 'UTF-8');
        $reserved = ['inbox', 'sent', 'starred', 'trash', 'drafts', 'spam', 'gelen kutusu', 'gönderilenler', 'yıldızlılar', 'çöp kutusu', 'taslaklar', 'gereksiz e-posta'];
        if (in_array($lower, $reserved, true) || in_array($folderId, $reserved, true)) {
            return ['success' => false, 'message' => 'Sistem klasörleri yeniden adlandırılamaz veya bu isim kullanılamaz.'];
        }

        $folders = static::getFolders($account);
        $targetFolder = null;
        foreach ($folders as $f) {
            if ($f['id'] === $folderId) {
                $targetFolder = $f;
                break;
            }
        }

        if (! $targetFolder || $targetFolder['type'] !== 'custom' || empty($targetFolder['remote'])) {
            return ['success' => false, 'message' => 'Klasör bulunamadı veya sistem klasörleri yeniden adlandırılamaz.'];
        }

        $oldRaw = $targetFolder['remote'];
        $newRawName = mb_convert_encoding($newName, 'UTF7-IMAP', 'UTF-8');

        // Preserve parent prefix if old was INBOX. or INBOX/
        if (str_starts_with($oldRaw, 'INBOX.')) {
            $newRaw = 'INBOX.'.$newRawName;
        } elseif (str_starts_with($oldRaw, 'INBOX/')) {
            $newRaw = 'INBOX/'.$newRawName;
        } else {
            $newRaw = $newRawName;
        }

        $error = null;
        $fp = static::connect($account, $error);
        if (! $fp) {
            return ['success' => false, 'message' => $error ?: 'IMAP sunucusuna bağlanılamadı.'];
        }

        try {
            $quotedOldRaw = static::quoteImapString($oldRaw);
            $quotedNewRaw = static::quoteImapString($newRaw);
            fwrite($fp, "A020 RENAME {$quotedOldRaw} {$quotedNewRaw}\r\n");
            $res = '';
            while ($l = fgets($fp)) {
                $res .= $l;
                if (str_starts_with($l, 'A020 ')) {
                    break;
                }
            }

            if (! str_contains($res, 'A020 OK')) {
                static::disconnect($fp);

                return ['success' => false, 'message' => 'Klasör yeniden adlandırılamadı: '.trim((string) $res)];
            }

            // Update subscriptions
            fwrite($fp, "A021 UNSUBSCRIBE {$quotedOldRaw}\r\n");
            while ($l = fgets($fp)) {
                if (str_starts_with($l, 'A021 ')) {
                    break;
                }
            }
            fwrite($fp, "A022 SUBSCRIBE {$quotedNewRaw}\r\n");
            while ($l = fgets($fp)) {
                if (str_starts_with($l, 'A022 ')) {
                    break;
                }
            }

            static::disconnect($fp);

            // Calculate new folder ID and update local messages
            $slug = Str::slug($newName, '_');
            $newFolderId = $slug ? 'folder_'.$slug : 'folder_'.substr(md5($newRaw), 0, 8);

            MailboxMessage::where('mail_account_id', $account->id)
                ->where('folder', $folderId)
                ->update(['folder' => $newFolderId]);

            return [
                'success' => true,
                'message' => "Klasör adı sunucuda '{$newName}' olarak güncellendi.",
                'new_folder_id' => $newFolderId,
            ];
        } catch (Throwable $e) {
            static::disconnect($fp);

            return ['success' => false, 'message' => 'Klasör yeniden adlandırılırken hata: '.$e->getMessage()];
        }
    }

    /**
     * Delete a custom folder from the IMAP server and remove local messages.
     *
     * @return array{success: bool, message: string}
     */
    public static function deleteFolder(MailAccount $account, string $folderId): array
    {
        $reserved = ['inbox', 'sent', 'starred', 'trash', 'drafts', 'spam'];
        if (in_array($folderId, $reserved, true)) {
            return ['success' => false, 'message' => 'Sistem klasörleri silinemez.'];
        }

        $folders = static::getFolders($account);
        $targetFolder = null;
        foreach ($folders as $f) {
            if ($f['id'] === $folderId) {
                $targetFolder = $f;
                break;
            }
        }

        if (! $targetFolder || $targetFolder['type'] !== 'custom' || empty($targetFolder['remote'])) {
            return ['success' => false, 'message' => 'Klasör bulunamadı veya sistem klasörleri silinemez.'];
        }

        $raw = $targetFolder['remote'];

        $error = null;
        $fp = static::connect($account, $error);
        if (! $fp) {
            return ['success' => false, 'message' => $error ?: 'IMAP sunucusuna bağlanılamadı.'];
        }

        try {
            $quotedRaw = static::quoteImapString($raw);
            // Unsubscribe first
            fwrite($fp, "A029 UNSUBSCRIBE {$quotedRaw}\r\n");
            while ($l = fgets($fp)) {
                if (str_starts_with($l, 'A029 ')) {
                    break;
                }
            }

            fwrite($fp, "A030 DELETE {$quotedRaw}\r\n");
            $res = '';
            while ($l = fgets($fp)) {
                $res .= $l;
                if (str_starts_with($l, 'A030 ')) {
                    break;
                }
            }

            if (! str_contains($res, 'A030 OK')) {
                static::disconnect($fp);

                return ['success' => false, 'message' => 'Klasör sunucudan silinemedi: '.trim((string) $res)];
            }

            static::disconnect($fp);

            // Delete local messages in this folder and their physical attachment files
            $folderMessages = MailboxMessage::where('mail_account_id', $account->id)
                ->where('folder', $folderId)
                ->get();

            foreach ($folderMessages as $fMsg) {
                $fMsg->forceDelete();
            }

            return [
                'success' => true,
                'message' => "'{$targetFolder['name']}' klasörü ve içerisindeki e-postalar sunucudan başarıyla silindi.",
            ];
        } catch (Throwable $e) {
            static::disconnect($fp);

            return ['success' => false, 'message' => 'Klasör silinirken hata: '.$e->getMessage()];
        }
    }

    /**
     * Move an email message to a destination folder on the IMAP server and update local database record.
     *
     * @return array{success: bool, message: string}
     */
    public static function moveMessage(MailAccount $account, MailboxMessage $message, string $destinationFolderId): array
    {
        $folders = static::getFolders($account);

        // Find destination folder
        $destinationFolder = null;
        foreach ($folders as $f) {
            if ($f['id'] === $destinationFolderId) {
                $destinationFolder = $f;
                break;
            }
        }

        if (! $destinationFolder || $destinationFolder['type'] === 'starred') {
            return ['success' => false, 'message' => 'Geçersiz hedef klasör seçildi.'];
        }

        $destRemote = $destinationFolder['remote'] ?? ($destinationFolderId === 'inbox' ? 'INBOX' : null);
        $destDisplayName = $destinationFolder['name'] ?? $destinationFolderId;

        // Find source remote folder
        $sourceRemote = 'INBOX';
        foreach ($folders as $f) {
            if ($f['id'] === $message->folder && ! empty($f['remote'])) {
                $sourceRemote = $f['remote'];
                break;
            }
        }

        $newUid = $message->message_uid;

        // If message has message_uid and remote folders are identified, attempt IMAP UID MOVE
        $uid = (string) ($message->message_uid ?? '');
        if ($uid !== '' && ctype_digit($uid) && $destRemote && $sourceRemote !== $destRemote) {
            $error = null;
            $fp = static::connect($account, $error);
            if ($fp) {
                try {
                    $quotedSource = static::quoteImapString($sourceRemote);
                    $quotedDest = static::quoteImapString($destRemote);
                    // Select source folder
                    fwrite($fp, "A002 SELECT {$quotedSource}\r\n");
                    while ($l = fgets($fp)) {
                        if (str_starts_with($l, 'A002 OK') || str_starts_with($l, 'A002 NO') || str_starts_with($l, 'A002 BAD')) {
                            break;
                        }
                    }

                    // Attempt UID MOVE
                    fwrite($fp, "A040 UID MOVE {$uid} {$quotedDest}\r\n");
                    $moveRes = '';
                    while ($l = fgets($fp)) {
                        $moveRes .= $l;
                        if (str_starts_with($l, 'A040 ')) {
                            break;
                        }
                    }

                    if (str_contains($moveRes, 'A040 OK')) {
                        // Extract new UID from COPYUID if reported
                        if (preg_match('/COPYUID\s+\d+\s+\d+\s+(\d+)/i', $moveRes, $cm)) {
                            $newUid = (string) $cm[1];
                        }
                    } else {
                        // Fallback to COPY + STORE \Deleted + EXPUNGE if MOVE failed
                        fwrite($fp, "A041 UID COPY {$uid} {$quotedDest}\r\n");
                        $copyRes = '';
                        while ($l = fgets($fp)) {
                            $copyRes .= $l;
                            if (str_starts_with($l, 'A041 ')) {
                                break;
                            }
                        }
                        if (preg_match('/COPYUID\s+\d+\s+\d+\s+(\d+)/i', $copyRes, $cm)) {
                            $newUid = (string) $cm[1];
                        }

                        fwrite($fp, "A042 UID STORE {$uid} +FLAGS (\\Deleted)\r\n");
                        while ($l = fgets($fp)) {
                            if (str_starts_with($l, 'A042 ')) {
                                break;
                            }
                        }
                        fwrite($fp, "A043 EXPUNGE\r\n");
                        while ($l = fgets($fp)) {
                            if (str_starts_with($l, 'A043 ')) {
                                break;
                            }
                        }
                    }

                    static::disconnect($fp);
                } catch (Throwable) {
                    static::disconnect($fp);
                }
            }
        }

        // Update local database record with new folder and updated message_uid
        $message->update([
            'folder' => $destinationFolderId,
            'message_uid' => $newUid,
        ]);

        return [
            'success' => true,
            'message' => "E-posta '{$destDisplayName}' klasörüne başarıyla taşındı.",
        ];
    }

    /**
     * Permanently delete a message from the IMAP server and database.
     *
     * @return array{success: bool, message: string}
     */
    public static function deleteMessagePermanently(MailAccount $account, MailboxMessage $message): array
    {
        $uid = (string) ($message->message_uid ?? '');
        if ($uid !== '' && ctype_digit($uid)) {
            $folders = static::getFolders($account);
            $remoteFolder = 'INBOX';
            foreach ($folders as $f) {
                if ($f['id'] === $message->folder && ! empty($f['remote'])) {
                    $remoteFolder = $f['remote'];
                    break;
                }
            }

            $error = null;
            $fp = static::connect($account, $error);
            if ($fp) {
                try {
                    fwrite($fp, 'A002 SELECT '.static::quoteImapString($remoteFolder)."\r\n");
                    while ($l = fgets($fp)) {
                        if (str_starts_with($l, 'A002 OK') || str_starts_with($l, 'A002 NO') || str_starts_with($l, 'A002 BAD')) {
                            break;
                        }
                    }

                    // Mark as \Deleted
                    fwrite($fp, "A050 UID STORE {$uid} +FLAGS (\\Deleted)\r\n");
                    while ($l = fgets($fp)) {
                        if (str_starts_with($l, 'A050 ')) {
                            break;
                        }
                    }

                    // Expunge
                    fwrite($fp, "A051 EXPUNGE\r\n");
                    while ($l = fgets($fp)) {
                        if (str_starts_with($l, 'A051 ')) {
                            break;
                        }
                    }

                    static::disconnect($fp);
                } catch (Throwable) {
                    static::disconnect($fp);
                }
            }
        }

        $message->forceDelete();

        return [
            'success' => true,
            'message' => 'E-posta sunucudan ve veritabanından kalıcı olarak silindi.',
        ];
    }

    /**
     * Synchronize message flags (\Seen, \Flagged) to the IMAP server.
     */
    public static function setMessageFlags(MailAccount $account, MailboxMessage $message, ?bool $isRead = null, ?bool $isStarred = null): void
    {
        $uid = (string) ($message->message_uid ?? '');
        if ($uid === '' || ! ctype_digit($uid)) {
            return;
        }

        $folders = static::getFolders($account);
        $remoteFolder = 'INBOX';
        foreach ($folders as $f) {
            if ($f['id'] === $message->folder && ! empty($f['remote'])) {
                $remoteFolder = $f['remote'];
                break;
            }
        }

        $error = null;
        $fp = static::connect($account, $error);
        if (! $fp) {
            return;
        }

        try {
            fwrite($fp, 'A002 SELECT '.static::quoteImapString($remoteFolder)."\r\n");
            while ($l = fgets($fp)) {
                if (str_starts_with($l, 'A002 OK') || str_starts_with($l, 'A002 NO') || str_starts_with($l, 'A002 BAD')) {
                    break;
                }
            }

            if ($isRead !== null) {
                $flagOp = $isRead ? '+FLAGS (\\Seen)' : '-FLAGS (\\Seen)';
                fwrite($fp, "A060 UID STORE {$uid} {$flagOp}\r\n");
                while ($l = fgets($fp)) {
                    if (str_starts_with($l, 'A060 ')) {
                        break;
                    }
                }
            }

            if ($isStarred !== null) {
                $flagOp = $isStarred ? '+FLAGS (\\Flagged)' : '-FLAGS (\\Flagged)';
                fwrite($fp, "A061 UID STORE {$uid} {$flagOp}\r\n");
                while ($l = fgets($fp)) {
                    if (str_starts_with($l, 'A061 ')) {
                        break;
                    }
                }
            }

            static::disconnect($fp);
        } catch (Throwable) {
            static::disconnect($fp);
        }
    }
}
