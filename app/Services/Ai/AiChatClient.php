<?php

namespace App\Services\Ai;

use App\Exceptions\BlogGenerationException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AiChatClient
{
    /**
     * Ask an OpenAI-compatible chat model for plain text.
     *
     * @param  list<array{role: string, content: string}>  $messages
     */
    public function openAi(string $providerName, string $url, string $key, string $model, array $messages): string
    {
        $payload = $this->send($providerName, Http::withToken($key), $url, [
            'model' => $model,
            'messages' => [
                ['role' => 'system', 'content' => $this->instruction()],
                ...$messages,
            ],
            'temperature' => 0.7,
            'max_tokens' => 4096,
        ]);

        $content = $payload['choices'][0]['message']['content'] ?? null;

        return $this->text($this->openAiContent($content));
    }

    /**
     * Ask an Anthropic model for plain text.
     *
     * @param  list<array{role: string, content: string}>  $messages
     */
    public function anthropic(string $providerName, string $url, string $key, string $model, array $messages): string
    {
        $payload = $this->send($providerName, Http::withHeaders([
            'x-api-key' => $key,
            'anthropic-version' => '2023-06-01',
        ]), $url, [
            'model' => $model,
            'system' => $this->instruction(),
            'messages' => $messages,
            'temperature' => 0.7,
            'max_tokens' => 4096,
        ]);

        return $this->text($this->anthropicContent($payload['content'] ?? null));
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    private function send(string $providerName, PendingRequest $request, string $url, array $body): array
    {
        try {
            $payload = $request
                ->acceptJson()
                ->connectTimeout(10)
                ->timeout(120)
                ->post($url, $body)
                ->throw()
                ->json();
        } catch (ConnectionException $exception) {
            Log::warning('AI chat connection failed.', [
                'provider' => $providerName,
                'message' => $exception->getMessage(),
            ]);

            throw new BlogGenerationException($providerName.' metin servisine bağlanılamadı. Biraz sonra tekrar deneyin.', 502);
        } catch (RequestException $exception) {
            Log::warning('AI chat request failed.', [
                'provider' => $providerName,
                'status' => $exception->response->status(),
            ]);

            throw new BlogGenerationException($providerName.' metin servisi isteği reddetti. Biraz sonra tekrar deneyin.', 502);
        }

        if (! is_array($payload)) {
            throw new BlogGenerationException($providerName.' metin servisi okunamayan bir yanıt verdi. Tekrar deneyin.', 502);
        }

        return $payload;
    }

    private function openAiContent(mixed $content): string
    {
        if (is_string($content)) {
            return $content;
        }

        if (! is_array($content)) {
            return '';
        }

        $text = '';

        foreach ($content as $part) {
            if (is_string($part)) {
                $text .= $part;

                continue;
            }

            if (! is_array($part) || ! is_string($part['text'] ?? null)) {
                continue;
            }

            $type = $part['type'] ?? 'text';

            if ($type === 'text') {
                $text .= $part['text'];
            }
        }

        return $text;
    }

    private function anthropicContent(mixed $content): string
    {
        if (! is_array($content)) {
            return '';
        }

        $text = '';

        foreach ($content as $block) {
            if (is_array($block) && ($block['type'] ?? null) === 'text' && is_string($block['text'] ?? null)) {
                $text .= $block['text'];
            }
        }

        return $text;
    }

    private function text(string $content): string
    {
        $content = trim($content);

        if ($content === '') {
            throw new BlogGenerationException('Model boş bir yanıt döndürdü. Tekrar deneyin.');
        }

        return $content;
    }

    private function instruction(): string
    {
        return 'Sen yönetim panelindeki yardımcı asistansın. Soruyu doğrudan cevapla ve sorunun dilinde yaz. Düz metin kullan. Emin olmadığın komut, sürüm, sayı ve gizli bilgi uydurma.';
    }
}
