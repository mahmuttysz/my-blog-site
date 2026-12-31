<?php

use App\Models\AiBalanceFormat;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('ai_providers') && ! Schema::hasColumn('ai_providers', 'admin_api_key')) {
            Schema::table('ai_providers', function (Blueprint $table) {
                $table->text('admin_api_key')->nullable()->after('api_key');
            });
        }

        if (Schema::hasTable('ai_balance_formats')) {
            DB::table('ai_balance_formats')
                ->where('slug', 'anthropic')
                ->update([
                    'handler' => AiBalanceFormat::HandlerAnthropicAnalytics,
                    'description' => 'Anthropic kalan bakiye API\'si sunmaz; Admin API anahtarıyla harcama ve token kullanımını okur.',
                    'updated_at' => now(),
                ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('ai_providers') && Schema::hasColumn('ai_providers', 'admin_api_key')) {
            Schema::table('ai_providers', function (Blueprint $table) {
                $table->dropColumn('admin_api_key');
            });
        }

        if (Schema::hasTable('ai_balance_formats')) {
            DB::table('ai_balance_formats')
                ->where('slug', 'anthropic')
                ->update([
                    'handler' => AiBalanceFormat::HandlerNone,
                    'description' => 'Anthropic için bakiye sorgusu yapılmaz.',
                    'updated_at' => now(),
                ]);
        }
    }
};
