<?php

namespace App\Services\BlogGeneration;

use App\Exceptions\BlogGenerationException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class OpenAiImageClient
{
    public function __construct(private GeneratedCoverStore $covers) {}

    /**
     * Generate a cover from an OpenAI-compatible image endpoint and store it.
     */
    public function storeCover(string $providerName, string $prompt, string $key, string $model, string $url): string
    {
        $headers = array_filter([
            'HTTP-Referer' => config('app.url'),
            'X-Title' => config('app.name'),
        ], fn (mixed $value): bool => is_string($value) && $value !== '');

        $body = [
            'model' => $model,
            'prompt' => $prompt,
            'response_format' => 'b64_json',
            'aspect_ratio' => '16:9',
            'output_format' => 'jpeg',
            'n' => 1,
        ];

        try {
            $payload = $this->post($providerName, $url, $key, $headers, $body);
        } catch (RequestException $exception) {
            if ($exception->response->status() !== 400) {
                throw new BlogGenerationException($providerName.' kapak görseli üretilemedi. Biraz sonra tekrar deneyin.', 502);
            }

            unset($body['aspect_ratio'], $body['output_format']);
            $payload = $this->post($providerName, $url, $key, $headers, $body);
        }

        $image = $payload['data'][0] ?? null;

        if (! is_array($image)) {
            throw new BlogGenerationException($providerName.' kapak servisi görsel döndürmedi. Tekrar deneyin.', 502);
        }

        $mediaType = is_string($image['media_type'] ?? null) ? $image['media_type'] : null;

        return $this->covers->store($this->imageBytes($providerName, $image), $mediaType);
    }

    /**
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    private function post(string $providerName, string $url, string $key, array $headers, array $body): array
    {
        try {
            $payload = Http::withToken($key)
                ->withHeaders($headers)
                ->acceptJson()
                ->connectTimeout(10)
                ->timeout(180)
                ->post($url, $body)
                ->throw()
                ->json();
        } catch (ConnectionException $exception) {
            Log::warning('AI image connection failed.', [
                'provider' => $providerName,
                'message' => $exception->getMessage(),
            ]);

            throw new BlogGenerationException($providerName.' kapak servisine bağlanılamadı. Biraz sonra tekrar deneyin.', 502);
        } catch (RequestException $exception) {
            if ($exception->response->status() === 400 && array_key_exists('aspect_ratio', $body)) {
                throw $exception;
            }

            Log::warning('AI image request failed.', [
                'provider' => $providerName,
                'status' => $exception->response->status(),
            ]);

            throw new BlogGenerationException($providerName.' kapak görseli üretilemedi. Biraz sonra tekrar deneyin.', 502);
        }

        if (! is_array($payload)) {
            throw new BlogGenerationException($providerName.' kapak servisi okunamayan bir yanıt verdi. Tekrar deneyin.', 502);
        }

        return $payload;
    }

    /**
     * @param  array<string, mixed>  $image
     */
    private function imageBytes(string $providerName, array $image): string
    {
        $encoded = $image['b64_json'] ?? null;

        if (is_string($encoded) && $encoded !== '') {
            if (str_contains($encoded, ',')) {
                $encoded = Str::after($encoded, ',');
            }

            $binary = base64_decode($encoded, true);

            if ($binary === false || $binary === '') {
                throw new BlogGenerationException('Kapak görseli okunamadı. Tekrar deneyin.');
            }

            return $binary;
        }

        $url = $image['url'] ?? null;

        if (! is_string($url) || ! str_starts_with($url, 'https://')) {
            throw new BlogGenerationException($providerName.' kapak servisi görsel döndürmedi. Tekrar deneyin.', 502);
        }

        try {
            return Http::connectTimeout(10)
                ->timeout(60)
                ->get($url)
                ->throw()
                ->body();
        } catch (ConnectionException) {
            throw new BlogGenerationException('Kapak görseli indirilemedi. Tekrar deneyin.', 502);
        } catch (RequestException) {
            throw new BlogGenerationException('Kapak görseli indirilemedi. Tekrar deneyin.', 502);
        }
    }
}
