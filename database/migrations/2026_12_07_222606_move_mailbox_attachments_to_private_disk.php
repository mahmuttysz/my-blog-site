<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    /**
     * Move any existing mailbox attachment files out of public web storage into private local storage.
     */
    public function up(): void
    {
        $publicDisk = Storage::disk('public');
        $privateDisk = Storage::disk('local');

        if (Schema::hasTable('mailbox_attachments')) {
            $paths = DB::table('mailbox_attachments')
                ->whereNotNull('file_path')
                ->pluck('file_path');

            foreach ($paths as $path) {
                if (! is_string($path) || $path === '' || ! $publicDisk->exists($path)) {
                    continue;
                }

                if (! $privateDisk->exists($path)) {
                    $stream = $publicDisk->readStream($path);
                    if (is_resource($stream)) {
                        $privateDisk->writeStream($path, $stream);
                        fclose($stream);
                    }
                }

                if ($privateDisk->exists($path)) {
                    $publicDisk->delete($path);
                }
            }
        }

        if ($publicDisk->directoryExists('mailbox_attachments')) {
            foreach ($publicDisk->allFiles('mailbox_attachments') as $remainingPath) {
                if (! $privateDisk->exists($remainingPath)) {
                    $stream = $publicDisk->readStream($remainingPath);
                    if (is_resource($stream)) {
                        $privateDisk->writeStream($remainingPath, $stream);
                        fclose($stream);
                    }
                }

                if ($privateDisk->exists($remainingPath)) {
                    $publicDisk->delete($remainingPath);
                }
            }

            if ($publicDisk->allFiles('mailbox_attachments') === []) {
                $publicDisk->deleteDirectory('mailbox_attachments');
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Private attachments intentionally remain in private storage on rollback.
    }
};
