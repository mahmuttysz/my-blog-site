<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\MailAccount;
use App\Models\MailSetting;
use App\Services\ImapService;
use Illuminate\Console\Command;

class SyncMailboxCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'mailbox:sync {--limit=50 : Klasör başına eşitlenecek maksimum mesaj sayısı}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Aktif e-posta hesaplarının IMAP klasörlerini ve iletilerini eşitler';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $settings = MailSetting::current();

        if (! $settings->is_active || $settings->mailer !== 'smtp' || empty($settings->host)) {
            $this->info('SMTP/IMAP aktif değil, otomatik eşitleme atlandı.');

            return self::SUCCESS;
        }

        $accounts = MailAccount::where('is_active', true)->get();

        if ($accounts->isEmpty()) {
            $this->info('Aktif e-posta hesabı bulunamadı.');

            return self::SUCCESS;
        }

        $limit = max(1, (int) $this->option('limit'));
        $results = [];
        $hasFailure = false;

        foreach ($accounts as $account) {
            $result = ImapService::syncAll($account, $limit);
            $success = ! empty($result['success']);

            if ($success) {
                $this->info("{$account->email}: {$result['message']}");
            } else {
                $hasFailure = true;
                $this->warn("{$account->email}: ".($result['message'] ?? 'Eşitleme başarısız.'));
            }

            $results[] = [
                'email' => $account->email,
                'success' => $success,
                'message' => $result['message'] ?? null,
            ];
        }

        ActivityLog::create([
            'event_type' => $hasFailure ? 'mailbox_auto_sync_failed' : 'mailbox_auto_sync',
            'method' => 'CLI',
            'url' => 'artisan://mailbox:sync',
            'details' => [
                'accounts_count' => $accounts->count(),
                'results' => $results,
            ],
            'is_bot' => false,
        ]);

        return self::SUCCESS;
    }
}
