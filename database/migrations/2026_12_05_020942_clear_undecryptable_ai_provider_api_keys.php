<?php

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Drop API keys that were stored as plain text. The model cast can only read encrypted values.
     */
    public function up(): void
    {
        if (! Schema::hasTable('ai_providers')) {
            return;
        }

        foreach (DB::table('ai_providers')->select(['id', 'api_key'])->get() as $provider) {
            if (! is_string($provider->api_key) || $provider->api_key === '') {
                continue;
            }

            try {
                Crypt::decrypt($provider->api_key, false);
            } catch (DecryptException) {
                DB::table('ai_providers')->where('id', $provider->id)->update([
                    'api_key' => null,
                ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Cleared keys cannot be restored.
    }
};
