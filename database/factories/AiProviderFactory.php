<?php

namespace Database\Factories;

use App\Models\AiProvider;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<AiProvider>
 */
class AiProviderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'slug' => 'provider-'.Str::lower(Str::random(8)),
            'name' => 'Test provider',
            'base_url' => 'https://api.example.com/v1',
            'balance_url' => null,
            'driver' => AiProvider::DriverOpenAi,
            'balance_format' => AiProvider::BalanceNone,
            'is_enabled' => true,
            'api_key' => 'test-key',
            'account_id' => null,
        ];
    }
}
