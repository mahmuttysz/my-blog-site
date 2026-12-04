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
        Schema::create('ai_balance_formats', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('handler');
            $table->string('description')->nullable();
            $table->boolean('is_enabled')->default(true);
            $table->timestamps();
        });

        $now = now();
        $rows = [
            ['slug' => 'none', 'name' => 'Bakiye yok', 'handler' => AiBalanceFormat::HandlerNone, 'description' => 'Bu format bakiye okumaz.'],
            ['slug' => 'deepseek', 'name' => 'DeepSeek bakiyesi', 'handler' => AiBalanceFormat::HandlerBalanceInfos, 'description' => 'balance_infos listesi döner.'],
            ['slug' => 'openrouter', 'name' => 'OpenRouter kredisi', 'handler' => AiBalanceFormat::HandlerCreditsApi, 'description' => 'credits ve key uçlarını kullanır.'],
            ['slug' => 'anthropic', 'name' => 'Anthropic bakiyesi', 'handler' => AiBalanceFormat::HandlerNone, 'description' => 'Anthropic için bakiye sorgusu yapılmaz.'],
            ['slug' => 'cloudflare', 'name' => 'Cloudflare neuron', 'handler' => AiBalanceFormat::HandlerCloudflareAnalytics, 'description' => 'GraphQL analytics verisini kullanır.'],
        ];

        foreach ($rows as $row) {
            DB::table('ai_balance_formats')->insert([
                'slug' => $row['slug'],
                'name' => $row['name'],
                'handler' => $row['handler'],
                'description' => $row['description'],
                'is_enabled' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ai_balance_formats');
    }
};
