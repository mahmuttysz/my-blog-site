<?php

namespace App\Services\BlogGeneration;

use App\Exceptions\BlogGenerationException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class CloudflareImageDriver
{
    public function __construct(private GeneratedCoverStore $covers) {}

    /**
     * Generate a blog cover with Workers AI and store it.
     */
    public function storeCover(string $providerName, string $prompt, string $token, string $url): string
    {
        try {
            $response = $this->send($token, $url, $prompt)->throw();
        } catch (ConnectionException $exception) {
            Log::warning('Cloudflare image connection failed.', [
                'provider' => $providerName,
                'message' => $exception->getMessage(),
            ]);

            throw new BlogGenerationException($providerName.' görsel servisine bağlanılamadı. Biraz sonra tekrar deneyin.', 502);
        } catch (RequestException $exception) {
            Log::warning('Cloudflare image request failed.', [
                'provider' => $providerName,
                'status' => $exception->response->status(),
            ]);

            throw new BlogGenerationException($providerName.' kapak görseli üretilemedi. Biraz sonra tekrar deneyin.', 502);
        }

        $mediaType = strtolower(trim(explode(';', (string) $response->header('Content-Type'))[0]));

        if (str_starts_with($mediaType, 'image/')) {
            return $this->covers->store($response->body(), $mediaType);
        }

        $payload = $response->json();

        if (! is_array($payload) || ($payload['success'] ?? true) === false) {
            throw new BlogGenerationException($providerName.' kapak görseli üretilemedi. Biraz sonra tekrar deneyin.', 502);
        }

        $encoded = $payload['result']['image'] ?? $payload['image'] ?? null;

        if (! is_string($encoded) || $encoded === '') {
            throw new BlogGenerationException($providerName.' görsel döndürmedi. Tekrar deneyin.', 502);
        }

        if (str_contains($encoded, ',')) {
            $encoded = Str::after($encoded, ',');
        }

        $binary = base64_decode($encoded, true);

        if ($binary === false || $binary === '') {
            throw new BlogGenerationException('Kapak görseli okunamadı. Tekrar deneyin.');
        }

        return $this->covers->store($binary);
    }

    /**
     * FLUX.2 models require multipart. Older Workers AI image models take JSON and may return raw bytes.
     */
    private function send(string $token, string $url, string $prompt): Response
    {
        $pending = Http::withToken($token)
            ->accept('application/json, image/jpeg, image/png, image/webp')
            ->connectTimeout(10)
            ->timeout(180);
        $model = strtolower($this->modelFromRunUrl($url));

        if (str_contains($model, 'flux-2')) {
            return $pending->asMultipart()->post($url, [
                'prompt' => $prompt,
                'width' => '1024',
                'height' => '576',
            ]);
        }

        return $pending->post($url, [
            'prompt' => $prompt,
            'width' => 1024,
            'height' => 576,
        ]);
    }

    private function modelFromRunUrl(string $url): string
    {
        $path = (string) parse_url($url, PHP_URL_PATH);
        $marker = '/ai/run/';
        $position = strrpos($path, $marker);

        if ($position === false) {
            return '';
        }

        return rawurldecode(substr($path, $position + strlen($marker)));
    }
}
