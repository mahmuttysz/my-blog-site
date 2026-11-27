<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use Illuminate\Console\Command;

class PruneActivityLogsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'logs:prune {--days=60 : Kaç günden eski logların silineceği}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Belirtilen günden eski sistem ve ziyaretçi loglarını temizler';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $days = max(1, (int) $this->option('days'));
        $cutoff = now()->subDays($days);

        $deletedCount = ActivityLog::where('created_at', '<', $cutoff)->delete();

        if ($deletedCount > 0) {
            ActivityLog::create([
                'event_type' => 'logs_pruned',
                'method' => 'CLI',
                'url' => 'artisan://logs:prune',
                'details' => [
                    'days' => $days,
                    'deleted_count' => $deletedCount,
                ],
                'is_bot' => false,
            ]);
        }

        $this->info("{$days} günden eski {$deletedCount} log kaydı temizlendi.");

        return self::SUCCESS;
    }
}
