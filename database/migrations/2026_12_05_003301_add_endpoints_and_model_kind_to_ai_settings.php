<?php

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
        Schema::table('ai_providers', function (Blueprint $table) {
            $table->string('base_url')->nullable()->after('name');
            $table->string('balance_url')->nullable()->after('base_url');
            $table->string('driver')->default('openai')->after('balance_url');
            $table->string('balance_format')->default('none')->after('driver');
        });

        Schema::table('ai_models', function (Blueprint $table) {
            $table->string('kind')->default('text')->after('identifier');
        });

        $presets = [
            'deepseek' => [
                'base_url' => 'https://api.deepseek.com',
                'balance_url' => 'https://api.deepseek.com/user/balance',
                'driver' => 'openai',
                'balance_format' => 'deepseek',
            ],
            'openrouter' => [
                'base_url' => 'https://openrouter.ai/api/v1',
                'balance_url' => 'https://openrouter.ai/api/v1/credits',
                'driver' => 'openai',
                'balance_format' => 'openrouter',
            ],
            'cloudflare' => [
                'base_url' => 'https://api.cloudflare.com/client/v4',
                'balance_url' => 'https://api.cloudflare.com/client/v4/graphql',
                'driver' => 'cloudflare',
                'balance_format' => 'cloudflare',
            ],
        ];

        foreach (DB::table('ai_providers')->get(['id', 'slug', 'kind']) as $provider) {
            $preset = $presets[$provider->slug] ?? [
                'base_url' => null,
                'balance_url' => null,
                'driver' => 'openai',
                'balance_format' => 'none',
            ];

            DB::table('ai_providers')->where('id', $provider->id)->update($preset);
            DB::table('ai_models')->where('ai_provider_id', $provider->id)->update([
                'kind' => $provider->kind === 'image' ? 'image' : 'text',
            ]);
        }

        Schema::table('ai_providers', function (Blueprint $table) {
            $table->dropColumn('kind');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('ai_providers', function (Blueprint $table) {
            $table->string('kind')->default('text')->after('name');
        });

        foreach (DB::table('ai_providers')->get(['id']) as $provider) {
            $hasImage = DB::table('ai_models')
                ->where('ai_provider_id', $provider->id)
                ->where('kind', 'image')
                ->exists();
            $hasText = DB::table('ai_models')
                ->where('ai_provider_id', $provider->id)
                ->where('kind', 'text')
                ->exists();

            DB::table('ai_providers')->where('id', $provider->id)->update([
                'kind' => $hasImage && ! $hasText ? 'image' : 'text',
            ]);
        }

        Schema::table('ai_models', function (Blueprint $table) {
            $table->dropColumn('kind');
        });

        Schema::table('ai_providers', function (Blueprint $table) {
            $table->dropColumn(['base_url', 'balance_url', 'driver', 'balance_format']);
        });
    }
};
