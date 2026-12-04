<?php

use App\Models\AiBalanceFormat;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('ai_balance_formats')) {
            return;
        }

        $exists = DB::table('ai_balance_formats')->where('slug', 'anthropic')->exists();

        if ($exists) {
            return;
        }

        DB::table('ai_balance_formats')->insert([
            'slug' => 'anthropic',
            'name' => 'Anthropic bakiyesi',
            'handler' => AiBalanceFormat::HandlerNone,
            'description' => 'Anthropic için bakiye sorgusu yapılmaz.',
            'is_enabled' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('ai_balance_formats')) {
            return;
        }

        DB::table('ai_balance_formats')->where('slug', 'anthropic')->delete();
    }
};
