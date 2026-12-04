<?php

namespace Database\Factories;

use App\Models\AiModel;
use App\Models\AiProvider;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiModel>
 */
class AiModelFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'ai_provider_id' => AiProvider::factory(),
            'identifier' => 'model-'.$this->faker->unique()->lexify('????'),
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => false,
            'sort_order' => 0,
        ];
    }
}
