<?php

use Database\Seeders\PortfolioSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Insert the editable privacy notice when the site does not have one yet.
     */
    public function up(): void
    {
        $exists = DB::table('site_settings')->where('key', 'privacy_content')->exists();

        if ($exists) {
            return;
        }

        $now = now();

        DB::table('site_settings')->insert([
            'key' => 'privacy_content',
            'value' => json_encode(PortfolioSeeder::defaultPrivacyContent(), JSON_UNESCAPED_UNICODE),
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('site_settings')->where('key', 'privacy_content')->delete();
    }
};
