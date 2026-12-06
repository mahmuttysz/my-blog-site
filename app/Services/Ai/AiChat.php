<?php

namespace App\Services\Ai;

use App\Exceptions\BlogGenerationException;
use App\Models\AiProvider;

class AiChat
{
    public function __construct(
        private AiCatalog $catalog,
        private AiChatClient $client,
    ) {}

    /**
     * Continue a conversation with one enabled text model.
     *
     * @param  list<array{role: string, content: string}>  $messages
     * @return array{reply: string, provider: string, provider_name: string, model: string}
     */
    public function reply(string $provider, string $model, array $messages): array
    {
        $turns = $this->turns($messages);
        $resolved = $this->catalog->resolveText($provider, $model);

        $reply = $resolved['driver'] === AiProvider::DriverAnthropic
            ? $this->client->anthropic($resolved['name'], $resolved['url'], $resolved['key'], $resolved['model'], $turns)
            : $this->client->openAi($resolved['name'], $resolved['url'], $resolved['key'], $resolved['model'], $turns);

        return [
            'reply' => $reply,
            'provider' => $resolved['slug'],
            'provider_name' => $resolved['name'],
            'model' => $resolved['model'],
        ];
    }

    /**
     * @param  list<array{role?: mixed, content?: mixed}>  $messages
     * @return list<array{role: string, content: string}>
     */
    private function turns(array $messages): array
    {
        $turns = [];

        foreach ($messages as $message) {
            $role = $message['role'] ?? null;
            $content = $message['content'] ?? null;

            if (! is_string($role) || ! is_string($content) || ! in_array($role, ['user', 'assistant'], true)) {
                continue;
            }

            $content = trim($content);

            if ($content === '') {
                continue;
            }

            $lastIndex = array_key_last($turns);

            if ($lastIndex !== null && $turns[$lastIndex]['role'] === $role) {
                $turns[$lastIndex]['content'] .= "\n\n".$content;

                continue;
            }

            $turns[] = [
                'role' => $role,
                'content' => $content,
            ];
        }

        while ($turns !== [] && $turns[0]['role'] === 'assistant') {
            array_shift($turns);
        }

        if ($turns === []) {
            throw new BlogGenerationException('Gönderilecek bir mesaj yazın.');
        }

        if ($turns[array_key_last($turns)]['role'] !== 'user') {
            throw new BlogGenerationException('Son mesaj kullanıcıdan olmalı.');
        }

        return array_values($turns);
    }
}
