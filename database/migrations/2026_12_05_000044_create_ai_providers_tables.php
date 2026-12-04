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
        Schema::create('ai_providers', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('kind');
            $table->boolean('is_enabled')->default(true);
            $table->text('api_key')->nullable();
            $table->string('account_id')->nullable();
            $table->timestamps();
        });

        Schema::create('ai_models', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ai_provider_id')->constrained('ai_providers')->cascadeOnDelete();
            $table->string('identifier');
            $table->boolean('is_enabled')->default(true);
            $table->boolean('is_default')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->unique(['ai_provider_id', 'identifier']);
        });

        $now = now();
        $providers = [
            [
                'slug' => 'deepseek',
                'name' => 'DeepSeek',
                'kind' => 'text',
                'api_key' => null,
                'account_id' => null,
                'models' => [
                    ['deepseek-chat', true],
                    ['deepseek-flash', false],
                ],
            ],
            [
                'slug' => 'openrouter',
                'name' => 'OpenRouter',
                'kind' => 'image',
                'api_key' => null,
                'account_id' => null,
                'models' => [
                    ['black-forest-labs/flux.2-klein-4b', true],
                    ['black-forest-labs/flux.2-klein-pro', false],
                ],
            ],
            [
                'slug' => 'cloudflare',
                'name' => 'Cloudflare',
                'kind' => 'image',
                'api_key' => null,
                'account_id' => null,
                'models' => [
                    ['@cf/black-forest-labs/flux-2-klein-4b', true],
                    ['@cf/black-forest-labs/flux-2-klein-9b', false],
                    ['@cf/black-forest-labs/flux-2-dev', false],
                ],
            ],
        ];

        foreach ($providers as $provider) {
            $providerId = DB::table('ai_providers')->insertGetId([
                'slug' => $provider['slug'],
                'name' => $provider['name'],
                'kind' => $provider['kind'],
                'is_enabled' => true,
                'api_key' => $provider['api_key'],
                'account_id' => $provider['account_id'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            foreach ($provider['models'] as $index => [$identifier, $isDefault]) {
                DB::table('ai_models')->insert([
                    'ai_provider_id' => $providerId,
                    'identifier' => $identifier,
                    'is_enabled' => true,
                    'is_default' => $isDefault,
                    'sort_order' => $index,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ai_models');
        Schema::dropIfExists('ai_providers');
    }
};
