<?php

namespace App\Services\BlogGeneration;

use App\Exceptions\BlogGenerationException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use JsonException;

class OpenAiTextClient
{
    /**
     * Ask an OpenAI-compatible model for one JSON object.
     *
     * @return array<string, mixed>
     */
    public function complete(string $providerName, string $system, string $user, int $maxTokens, float $temperature, string $url, string $key, string $model): array
    {
        try {
            $payload = Http::withToken($key)
                ->acceptJson()
                ->connectTimeout(10)
                ->timeout(180)
                ->post($url, [
                    'model' => $model,
                    'messages' => [
                        ['role' => 'system', 'content' => $system],
                        ['role' => 'user', 'content' => $user],
                    ],
                    'response_format' => ['type' => 'json_object'],
                    'temperature' => $temperature,
                    'max_tokens' => $maxTokens,
                ])
                ->throw()
                ->json();
        } catch (ConnectionException $exception) {
            Log::warning('AI text connection failed.', [
                'provider' => $providerName,
                'message' => $exception->getMessage(),
            ]);

            throw new BlogGenerationException($providerName.' metin servisine bağlanılamadı. Biraz sonra tekrar deneyin.', 502);
        } catch (RequestException $exception) {
            Log::warning('AI text request failed.', [
                'provider' => $providerName,
                'status' => $exception->response->status(),
            ]);

            throw new BlogGenerationException($providerName.' metin servisi isteği reddetti. Biraz sonra tekrar deneyin.', 502);
        }

        if (! is_array($payload)) {
            throw new BlogGenerationException($providerName.' metin servisi okunamayan bir yanıt verdi. Tekrar deneyin.', 502);
        }

        $content = $payload['choices'][0]['message']['content'] ?? null;

        if (! is_string($content) || trim($content) === '') {
            throw new BlogGenerationException('Model boş bir yanıt döndürdü. Tekrar deneyin.');
        }

        return $this->decodeJson($content);
    }

    /**
     * @return array<string, mixed>
     */
    private function decodeJson(string $content): array
    {
        $trimmed = trim($content);
        $trimmed = preg_replace('/^```(?:json)?\s*/i', '', $trimmed) ?? $trimmed;
        $trimmed = preg_replace('/\s*```$/', '', $trimmed) ?? $trimmed;

        try {
            $decoded = json_decode($trimmed, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new BlogGenerationException('Model geçerli bir yanıt döndürmedi. Tekrar deneyin.');
        }

        if (! is_array($decoded)) {
            throw new BlogGenerationException('Model geçerli bir yanıt döndürmedi. Tekrar deneyin.');
        }

        return $decoded;
    }
}
