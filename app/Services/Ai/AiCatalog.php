<?php

namespace App\Services\Ai;

use App\Exceptions\BlogGenerationException;
use App\Models\AiModel;
use App\Models\AiProvider;
use Illuminate\Support\Collection;

class AiCatalog
{
    /**
     * Providers and enabled models shown on the blog forms.
     *
     * @return array{text: list<array{slug: string, name: string, configured: bool, models: list<array{identifier: string, is_default: bool}>}>, images: list<array{slug: string, name: string, configured: bool, models: list<array{identifier: string, is_default: bool}>}>}
     */
    public function forForms(): array
    {
        $providers = AiProvider::query()
            ->where('is_enabled', true)
            ->with(['models' => fn ($query) => $query->where('is_enabled', true)->orderBy('sort_order')->orderBy('id')])
            ->orderBy('id')
            ->get();

        return [
            'text' => $this->formList($providers, AiModel::Text),
            'images' => $this->formList($providers, AiModel::Image),
        ];
    }

    /**
     * Enabled text models the admin chat can call.
     *
     * @return list<array{slug: string, name: string, models: list<array{identifier: string, is_default: bool}>}>
     */
    public function chatProviders(): array
    {
        $providers = AiProvider::query()
            ->where('is_enabled', true)
            ->whereIn('driver', [AiProvider::DriverOpenAi, AiProvider::DriverAnthropic])
            ->with(['models' => fn ($query) => $query
                ->where('kind', AiModel::Text)
                ->where('is_enabled', true)
                ->orderBy('sort_order')
                ->orderBy('id'),
            ])
            ->orderBy('id')
            ->get();

        return $providers
            ->filter(fn (AiProvider $provider): bool => filled($provider->base_url) && $provider->hasCredentials() && $provider->models->isNotEmpty())
            ->map(fn (AiProvider $provider): array => [
                'slug' => $provider->slug,
                'name' => $provider->name,
                'models' => $provider->models->map(fn (AiModel $model): array => [
                    'identifier' => $model->identifier,
                    'is_default' => $model->is_default,
                ])->values()->all(),
            ])
            ->values()
            ->all();
    }

    /**
     * Whether an enabled chat provider has a key this app can no longer read.
     */
    public function hasUnreadableChatKeys(): bool
    {
        return AiProvider::query()
            ->where('is_enabled', true)
            ->whereIn('driver', [AiProvider::DriverOpenAi, AiProvider::DriverAnthropic])
            ->get()
            ->contains(fn (AiProvider $provider): bool => $provider->credentialsAreUnreadable());
    }

    /**
     * Resolve the text provider and model that should write the next draft.
     *
     * @return array{slug: string, name: string, driver: string, key: string, model: string, url: string}
     */
    public function resolveText(?string $slug, ?string $identifier): array
    {
        $provider = $this->providerForKind($slug, AiModel::Text);

        if (! in_array($provider->driver, [AiProvider::DriverOpenAi, AiProvider::DriverAnthropic], true)) {
            throw new BlogGenerationException($provider->name.' metin üretimi için OpenAI uyumlu veya Anthropic protokolü kullanmalı.');
        }

        $this->assertCallable($provider);

        return [
            'slug' => $provider->slug,
            'name' => $provider->name,
            'driver' => $provider->driver,
            'key' => (string) $provider->api_key,
            'model' => $this->pickModel($provider, $identifier, AiModel::Text, 'Seçilen metin modeli kullanılamıyor.'),
            'url' => $provider->driver === AiProvider::DriverAnthropic
                ? $provider->anthropicMessagesUrl()
                : $provider->chatCompletionsUrl(),
        ];
    }

    /**
     * Resolve the image provider and model for a cover.
     *
     * @return array{slug: string, name: string, driver: string, key: string, model: string, url: string}
     */
    public function resolveImage(?string $slug, ?string $identifier): array
    {
        $provider = $this->providerForKind($slug, AiModel::Image);
        $this->assertCallable($provider);

        if (! in_array($provider->driver, [AiProvider::DriverOpenAi, AiProvider::DriverCloudflare], true)) {
            throw new BlogGenerationException($provider->name.' görsel üretimi için OpenAI uyumlu veya Cloudflare protokolü kullanmalı.');
        }

        $model = $this->pickModel($provider, $identifier, AiModel::Image, 'Seçilen görsel modeli kullanılamıyor.');

        return [
            'slug' => $provider->slug,
            'name' => $provider->name,
            'driver' => $provider->driver,
            'key' => (string) $provider->api_key,
            'model' => $model,
            'url' => $provider->driver === AiProvider::DriverCloudflare
                ? $provider->cloudflareRunUrl($model)
                : $provider->imagesUrl(),
        ];
    }

    /**
     * @param  Collection<int, AiProvider>  $providers
     * @return list<array{slug: string, name: string, configured: bool, models: list<array{identifier: string, is_default: bool}>}>
     */
    private function formList(Collection $providers, string $kind): array
    {
        return $providers
            ->map(function (AiProvider $provider) use ($kind): ?array {
                /** @var Collection<int, AiModel> $models */
                $models = $provider->models->where('kind', $kind)->values();

                if ($models->isEmpty()) {
                    return null;
                }

                return [
                    'slug' => $provider->slug,
                    'name' => $provider->name,
                    'configured' => $provider->hasCredentials(),
                    'models' => $models->map(fn (AiModel $model): array => [
                        'identifier' => $model->identifier,
                        'is_default' => $model->is_default,
                    ])->values()->all(),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    private function providerForKind(?string $slug, string $kind): AiProvider
    {
        $withKind = AiProvider::query()->whereHas(
            'models',
            fn ($query) => $query->where('kind', $kind),
        );

        if (is_string($slug) && $slug !== '') {
            $provider = (clone $withKind)->where('slug', $slug)->first();

            if (! $provider instanceof AiProvider) {
                throw new BlogGenerationException($kind === AiModel::Image
                    ? 'Görsel servisi bulunamadı.'
                    : 'Metin servisi bulunamadı.');
            }

            return $provider;
        }

        $ready = (clone $withKind)
            ->where('is_enabled', true)
            ->with(['models' => fn ($query) => $query->where('kind', $kind)->where('is_enabled', true)])
            ->orderBy('id')
            ->get()
            ->first(fn (AiProvider $candidate): bool => $candidate->hasCredentials() && $candidate->models->isNotEmpty());

        if ($ready instanceof AiProvider) {
            return $ready;
        }

        $fallback = (clone $withKind)->orderBy('id')->first();

        if (! $fallback instanceof AiProvider) {
            throw new BlogGenerationException($kind === AiModel::Image
                ? 'Kullanılabilir bir görsel servisi yok. AI Ayarları sayfasından bir servis açın.'
                : 'Kullanılabilir bir metin servisi yok. AI Ayarları sayfasından bir servis açın.');
        }

        return $fallback;
    }

    private function assertCallable(AiProvider $provider): void
    {
        if (! $provider->is_enabled) {
            throw new BlogGenerationException($provider->name.' kapalı. AI Ayarları sayfasından açın.');
        }

        if (! filled($provider->base_url)) {
            throw new BlogGenerationException($provider->name.' temel adresi tanımlı değil. AI Ayarları sayfasından kaydedin.');
        }

        if ($provider->hasCredentials()) {
            return;
        }

        if ($provider->driver === AiProvider::DriverCloudflare) {
            throw new BlogGenerationException($provider->name.' hesabı tanımlı değil. AI Ayarları sayfasından hesap kimliği ve API anahtarını kaydedin.');
        }

        throw new BlogGenerationException($provider->name.' API anahtarı tanımlı değil. AI Ayarları sayfasından anahtarı kaydedin.');
    }

    private function pickModel(AiProvider $provider, ?string $identifier, string $kind, string $missingMessage): string
    {
        $models = $provider->models()
            ->ofKind($kind)
            ->where('is_enabled', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        if ($models->isEmpty()) {
            throw new BlogGenerationException($provider->name.' için açık model yok. AI Ayarları sayfasından bir model açın.');
        }

        if (! is_string($identifier) || $identifier === '') {
            $chosen = $models->firstWhere('is_default', true) ?? $models->first();

            return $chosen->identifier;
        }

        $chosen = $models->firstWhere('identifier', $identifier);

        if (! $chosen instanceof AiModel) {
            throw new BlogGenerationException($missingMessage);
        }

        return $chosen->identifier;
    }
}
