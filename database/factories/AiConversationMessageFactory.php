<?php

namespace Database\Factories;

use App\Models\AiConversation;
use App\Models\AiConversationMessage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiConversationMessage>
 */
class AiConversationMessageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'ai_conversation_id' => AiConversation::factory(),
            'role' => 'user',
            'content' => 'Selam',
            'provider_name' => null,
            'model' => null,
        ];
    }
}
