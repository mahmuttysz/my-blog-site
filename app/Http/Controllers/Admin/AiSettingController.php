<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAiBalanceFormatRequest;
use App\Http\Requests\Admin\StoreAiProviderRequest;
use App\Http\Requests\Admin\UpdateAiBalanceFormatRequest;
use App\Http\Requests\Admin\UpdateAiProviderRequest;
use App\Models\ActivityLog;
use App\Models\AiBalanceFormat;
use App\Models\AiModel;
use App\Models\AiProvider;
use App\Services\Ai\AiUsage;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;
use Inertia\Response;

class AiSettingController extends Controller
{
    /**
     * Show the AI providers, credentials, and models.
     */
    public function index(): Response
    {
        $providers = AiProvider::query()
            ->with(['models' => fn ($query) => $query->orderBy('sort_order')->orderBy('id')])
            ->orderBy('id')
            ->get();

        return Inertia::render('Admin/Ai/Index', [
            'providers' => $providers->map(fn (AiProvider $provider): array => $this->present($provider))->values()->all(),
            'formats' => AiBalanceFormat::query()->orderBy('id')->get()->map(fn (AiBalanceFormat $format): array => [
                'slug' => $format->slug,
                'name' => $format->name,
                'handler' => $format->handler,
                'description' => $format->description ?? '',
                'is_enabled' => $format->is_enabled,
            ])->values()->all(),
            'format_handlers' => [
                [
                    'value' => AiBalanceFormat::HandlerNone,
                    'label' => 'Bakiye yok',
                    'description' => 'Bu format secildiginde bakiye adresi gerekmez ve bakiye panelinde sorgu atilmaz.',
                ],
                [
                    'value' => AiBalanceFormat::HandlerBalanceInfos,
                    'label' => 'Balance infos',
                    'description' => 'Yanitta balance_infos[] listesi ve toplam bakiye donen servisler icin.',
                ],
                [
                    'value' => AiBalanceFormat::HandlerCreditsApi,
                    'label' => 'Credits API',
                    'description' => 'data.total_credits ve data.total_usage alanlari ile kredi hesaplayan servisler icin.',
                ],
                [
                    'value' => AiBalanceFormat::HandlerCloudflareAnalytics,
                    'label' => 'Cloudflare analytics',
                    'description' => 'Cloudflare GraphQL analytics sorgusundan neuron kullanimini hesaplar.',
                ],
                [
                    'value' => AiBalanceFormat::HandlerAnthropicAnalytics,
                    'label' => 'Anthropic harcama raporu',
                    'description' => 'Anthropic Admin API anahtari (sk-ant-admin...) ile aylik harcama ve token kullanimini okur.',
                ],
            ],
        ]);
    }

    /**
     * Remaining balance and recent usage. Secrets stay on the server.
     */
    public function usage(Request $request, AiUsage $usage): JsonResponse
    {
        $filters = $request->validate([
            'preset' => ['nullable', 'string', 'in:24h,today,7d,30d,month,custom'],
            'from' => ['nullable', 'string', 'max:40'],
            'to' => ['nullable', 'string', 'max:40'],
        ]);

        return response()->json($usage->report($filters));
    }

    /**
     * Spending summary across all configured providers. Secrets stay on the server.
     */
    public function spending(Request $request, AiUsage $usage): JsonResponse
    {
        $filters = $request->validate([
            'preset' => ['nullable', 'string', 'in:24h,today,7d,30d,month,custom'],
            'from' => ['nullable', 'string', 'max:40'],
            'to' => ['nullable', 'string', 'max:40'],
        ]);

        return response()->json($usage->spendingReport($filters));
    }

    /**
     * Discover available models from a provider endpoint.
     *
     * @return JsonResponse<array{models: list<array{identifier: string, kind: string, name: string|null}>}|array{message: string}>
     */
    public function discoverModels(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'provider_slug' => ['nullable', 'string', 'max:40'],
            'driver' => ['required', 'string', 'in:openai,anthropic,cloudflare'],
            'base_url' => ['required', 'string', 'url', 'starts_with:https://', 'max:255'],
            'api_key' => ['nullable', 'string', 'max:500'],
            'account_id' => ['nullable', 'string', 'max:64'],
        ]);

        $provider = null;

        if (filled($validated['provider_slug'] ?? null)) {
            $provider = AiProvider::query()->where('slug', $validated['provider_slug'])->first();
        }

        $apiKey = trim((string) ($validated['api_key'] ?? ''));

        if ($apiKey === '' && $provider instanceof AiProvider && filled($provider->api_key)) {
            $apiKey = (string) $provider->api_key;
        }

        if ($apiKey === '') {
            return response()->json([
                'message' => 'Model listesini çekmek için API anahtarı gerekli.',
            ], 422);
        }

        $driver = (string) $validated['driver'];
        $baseUrl = rtrim(trim((string) $validated['base_url']), '/');
        $accountId = trim((string) ($validated['account_id'] ?? ''));

        if ($accountId === '' && $provider instanceof AiProvider && filled($provider->account_id)) {
            $accountId = (string) $provider->account_id;
        }

        try {
            $models = match ($driver) {
                AiProvider::DriverOpenAi => $this->discoverOpenAiModels($baseUrl, $apiKey),
                AiProvider::DriverAnthropic => $this->discoverAnthropicModels($baseUrl, $apiKey),
                AiProvider::DriverCloudflare => $this->discoverCloudflareModels($baseUrl, $apiKey, $accountId),
                default => [],
            };
        } catch (ConnectionException) {
            return response()->json([
                'message' => 'Model servisine bağlanılamadı. Adresi ve anahtarı kontrol edip tekrar deneyin.',
            ], 502);
        }

        if ($models === []) {
            return response()->json([
                'message' => 'Model listesi bulunamadı. Adresi, anahtarı ve yetkileri kontrol edin.',
            ], 422);
        }

        return response()->json([
            'models' => $models,
        ]);
    }

    /**
     * Add a provider, its secret, and its model list.
     */
    public function store(StoreAiProviderRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $provider = DB::transaction(function () use ($validated): AiProvider {
            $adminApiKey = filled($validated['admin_api_key'] ?? null) ? $validated['admin_api_key'] : null;
            $provider = AiProvider::query()->create($this->attributes(
                $validated,
                filled($validated['api_key'] ?? null) ? $validated['api_key'] : null,
                $adminApiKey,
            ));
            $this->replaceModels($provider, $validated['models']);

            return $provider;
        });

        ActivityLog::logEvent('ai_provider_created', $request, [
            'provider' => $provider->slug,
            'driver' => $provider->driver,
            'models' => $this->modelNames($validated['models']),
        ]);

        return redirect()
            ->route('admin.ai-settings.index')
            ->with('success', $provider->name.' servisi eklendi.');
    }

    /**
     * Save one provider, its secret, and its model list.
     */
    public function update(UpdateAiProviderRequest $request, AiProvider $provider): RedirectResponse
    {
        $validated = $request->validated();
        $clearKey = $request->boolean('clear_api_key');
        $clearAdminKey = $request->boolean('clear_admin_api_key');
        $apiKey = null;
        $adminApiKey = null;

        if (! $clearKey && filled($validated['api_key'] ?? null)) {
            $apiKey = $validated['api_key'];
        }

        if (! $clearAdminKey && filled($validated['admin_api_key'] ?? null)) {
            $adminApiKey = $validated['admin_api_key'];
        }

        DB::transaction(function () use ($provider, $validated, $clearKey, $clearAdminKey, $apiKey, $adminApiKey): void {
            $attributes = $this->attributes($validated, $apiKey, $adminApiKey);

            if (! $clearKey && ! filled($validated['api_key'] ?? null)) {
                unset($attributes['api_key']);
            }

            if (! $clearAdminKey && ! filled($validated['admin_api_key'] ?? null)) {
                unset($attributes['admin_api_key']);
            }

            $provider->update($attributes);
            $this->replaceModels($provider, $validated['models']);
        });

        ActivityLog::logEvent('ai_settings_updated', $request, [
            'provider' => $provider->slug,
            'is_enabled' => (bool) $validated['is_enabled'],
            'models' => $this->modelNames($validated['models']),
        ]);

        return redirect()
            ->route('admin.ai-settings.index')
            ->with('success', $provider->name.' ayarları kaydedildi.');
    }

    /**
     * Remove a provider and the models that belong to it.
     */
    public function destroy(Request $request, AiProvider $provider): RedirectResponse
    {
        $name = $provider->name;
        $slug = $provider->slug;
        $provider->delete();

        ActivityLog::logEvent('ai_provider_deleted', $request, [
            'provider' => $slug,
        ]);

        return redirect()
            ->route('admin.ai-settings.index')
            ->with('success', $name.' servisi silindi.');
    }

    /**
     * Add a balance format shown in provider settings.
     */
    public function storeFormat(StoreAiBalanceFormatRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        AiBalanceFormat::query()->create([
            'name' => trim((string) $validated['name']),
            'slug' => trim((string) $validated['slug']),
            'handler' => $validated['handler'],
            'description' => trim((string) ($validated['description'] ?? '')) ?: null,
            'is_enabled' => (bool) $validated['is_enabled'],
        ]);

        return redirect()
            ->route('admin.ai-settings.index')
            ->with('success', 'Bakiye biçimi eklendi.');
    }

    /**
     * Update an existing balance format.
     */
    public function updateFormat(UpdateAiBalanceFormatRequest $request, AiBalanceFormat $format): RedirectResponse
    {
        $validated = $request->validated();
        $nextSlug = trim((string) $validated['slug']);
        $inUse = AiProvider::query()->where('balance_format', $format->slug)->exists();

        if ($inUse && ! $validated['is_enabled']) {
            return redirect()
                ->route('admin.ai-settings.index')
                ->with('error', 'Bu bakiye biçimi bir serviste kullanıldığı için kapatılamaz.');
        }

        DB::transaction(function () use ($format, $validated, $nextSlug): void {
            $previousSlug = $format->slug;
            $format->update([
                'name' => trim((string) $validated['name']),
                'slug' => $nextSlug,
                'handler' => $validated['handler'],
                'description' => trim((string) ($validated['description'] ?? '')) ?: null,
                'is_enabled' => (bool) $validated['is_enabled'],
            ]);

            if ($previousSlug !== $nextSlug) {
                AiProvider::query()->where('balance_format', $previousSlug)->update([
                    'balance_format' => $nextSlug,
                ]);
            }
        });

        return redirect()
            ->route('admin.ai-settings.index')
            ->with('success', 'Bakiye biçimi güncellendi.');
    }

    /**
     * Delete one balance format if no provider is using it.
     */
    public function destroyFormat(AiBalanceFormat $format): RedirectResponse
    {
        $inUse = AiProvider::query()->where('balance_format', $format->slug)->exists();

        if ($inUse) {
            return redirect()
                ->route('admin.ai-settings.index')
                ->with('error', 'Bu bakiye biçimi bir serviste kullanıldığı için silinemez.');
        }

        $format->delete();

        return redirect()
            ->route('admin.ai-settings.index')
            ->with('success', 'Bakiye biçimi silindi.');
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function attributes(array $validated, ?string $apiKey, ?string $adminApiKey = null): array
    {
        $format = AiBalanceFormat::query()->where('slug', $validated['balance_format'])->first();
        $balanceUrl = trim((string) ($validated['balance_url'] ?? ''));
        $accountId = trim((string) ($validated['account_id'] ?? ''));

        return [
            'name' => trim((string) $validated['name']),
            'slug' => trim((string) $validated['slug']),
            'driver' => $validated['driver'],
            'balance_format' => $validated['balance_format'],
            'base_url' => rtrim(trim((string) $validated['base_url']), '/'),
            'balance_url' => $format instanceof AiBalanceFormat && $format->handler === AiBalanceFormat::HandlerNone
                ? null
                : ($balanceUrl === '' ? null : rtrim($balanceUrl, '/')),
            'is_enabled' => $validated['is_enabled'],
            'api_key' => $apiKey,
            'admin_api_key' => $validated['driver'] === AiProvider::DriverAnthropic ? $adminApiKey : null,
            'account_id' => $validated['driver'] === AiProvider::DriverCloudflare && $accountId !== '' ? $accountId : null,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $models
     */
    private function replaceModels(AiProvider $provider, array $models): void
    {
        $provider->models()->delete();

        foreach (array_values($models) as $index => $row) {
            $provider->models()->create([
                'identifier' => trim((string) $row['identifier']),
                'kind' => $row['kind'],
                'is_enabled' => $row['is_enabled'],
                'is_default' => $row['is_default'],
                'sort_order' => $index,
            ]);
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $models
     * @return list<string>
     */
    private function modelNames(array $models): array
    {
        return array_map(
            fn (array $row): string => trim((string) $row['identifier']),
            $models,
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function present(AiProvider $provider): array
    {
        return [
            'slug' => $provider->slug,
            'name' => $provider->name,
            'driver' => $provider->driver,
            'balance_format' => $provider->balance_format,
            'base_url' => $provider->base_url ?? '',
            'balance_url' => $provider->balance_url ?? '',
            'is_enabled' => $provider->is_enabled,
            'has_api_key' => filled($provider->api_key),
            'has_admin_api_key' => filled($provider->admin_api_key),
            'account_id' => $provider->account_id ?? '',
            'models' => $provider->models->map(fn (AiModel $model): array => [
                'id' => $model->id,
                'identifier' => $model->identifier,
                'kind' => $model->kind,
                'is_enabled' => $model->is_enabled,
                'is_default' => $model->is_default,
            ])->values()->all(),
        ];
    }

    /**
     * @return list<array{identifier: string, kind: string, name: string|null}>
     */
    private function discoverOpenAiModels(string $baseUrl, string $apiKey): array
    {
        $response = Http::withToken($apiKey)
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(20)
            ->get($baseUrl.'/models');

        if (! $response->successful()) {
            return [];
        }

        $rows = $response->json('data');

        if (! is_array($rows)) {
            return [];
        }

        return collect($rows)
            ->map(function (mixed $row): ?array {
                $identifier = Arr::get($row, 'id');

                if (! is_string($identifier)) {
                    return null;
                }

                $name = is_string(Arr::get($row, 'name')) ? (string) Arr::get($row, 'name') : null;

                return [
                    'identifier' => $identifier,
                    'kind' => $this->detectModelKind($identifier, $name),
                    'name' => $name,
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @return list<array{identifier: string, kind: string, name: string|null}>
     */
    private function discoverAnthropicModels(string $baseUrl, string $apiKey): array
    {
        $response = Http::withHeaders([
            'x-api-key' => $apiKey,
            'anthropic-version' => '2023-06-01',
        ])
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(20)
            ->get($baseUrl.'/models');

        if (! $response->successful()) {
            return [];
        }

        $rows = $response->json('data');

        if (! is_array($rows)) {
            return [];
        }

        return collect($rows)
            ->map(function (mixed $row): ?array {
                $identifier = Arr::get($row, 'id');

                if (! is_string($identifier)) {
                    return null;
                }

                $name = is_string(Arr::get($row, 'display_name'))
                    ? (string) Arr::get($row, 'display_name')
                    : (is_string(Arr::get($row, 'name')) ? (string) Arr::get($row, 'name') : null);

                return [
                    'identifier' => $identifier,
                    'kind' => $this->detectModelKind($identifier, $name),
                    'name' => $name,
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @return list<array{identifier: string, kind: string, name: string|null}>
     */
    private function discoverCloudflareModels(string $baseUrl, string $apiKey, string $accountId): array
    {
        if ($accountId === '') {
            return [];
        }

        $response = Http::withToken($apiKey)
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(20)
            ->get($baseUrl.'/accounts/'.rawurlencode($accountId).'/ai/models/search');

        if (! $response->successful()) {
            return [];
        }

        $rows = $response->json('result');

        if (! is_array($rows)) {
            return [];
        }

        return collect($rows)
            ->map(function (mixed $row): ?array {
                $identifier = $this->cloudflareModelIdentifier($row);

                if ($identifier === null) {
                    return null;
                }

                return [
                    'identifier' => $identifier,
                    'kind' => $this->cloudflareModelKind($row, $identifier),
                    'name' => $this->cloudflareModelDisplayName($row, $identifier),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    private function cloudflareModelIdentifier(mixed $row): ?string
    {
        $name = Arr::get($row, 'name');
        $id = Arr::get($row, 'id');

        // Workers AI catalog uses `name` as the runnable model path (@cf/...).
        foreach ([$name, $id] as $candidate) {
            if (is_string($candidate) && (str_starts_with($candidate, '@cf/') || str_contains($candidate, '/'))) {
                return trim($candidate);
            }
        }

        foreach ([$name, $id] as $candidate) {
            if (is_string($candidate) && trim($candidate) !== '') {
                return trim($candidate);
            }
        }

        return null;
    }

    private function cloudflareModelDisplayName(mixed $row, string $identifier): string
    {
        foreach ([Arr::get($row, 'display_name'), Arr::get($row, 'label')] as $candidate) {
            if (is_string($candidate) && trim($candidate) !== '' && trim($candidate) !== $identifier) {
                return trim($candidate);
            }
        }

        $parts = explode('/', $identifier);
        $slug = (string) end($parts);

        return trim(str_replace(['-', '_'], ' ', $slug)) ?: $identifier;
    }

    private function cloudflareModelKind(mixed $row, string $identifier): string
    {
        $task = strtolower((string) (Arr::get($row, 'task.name') ?? (is_string(Arr::get($row, 'task')) ? Arr::get($row, 'task') : '')));

        // Workers AI "image"/"vision" tasks also cover classification and image-to-text.
        // Only text-to-image (generation) maps to our Image kind.
        if ($task !== '') {
            if (str_contains($task, 'text-to-image') || str_contains($task, 'text to image')) {
                return AiModel::Image;
            }

            return AiModel::Text;
        }

        return $this->detectModelKind($identifier);
    }

    /**
     * Classify models by generation role: Image = text-to-image generation only.
     * Multimodal / vision-capable chat models stay Text.
     */
    private function detectModelKind(string $identifier, ?string $name = null): string
    {
        $value = strtolower(trim($identifier.' '.($name ?? '')));

        if ($this->looksLikeImageGenerationModel($value)) {
            return AiModel::Image;
        }

        return AiModel::Text;
    }

    private function looksLikeImageGenerationModel(string $value): bool
    {
        foreach ([
            'dall-e',
            'dall_e',
            'dalle',
            'gpt-image',
            'flux',
            'stable-diffusion',
            'stable_diffusion',
            'sdxl',
            'text-to-image',
            'text_to_image',
            'txt2img',
            't2i',
            'imagen',
            'ideogram',
            'midjourney',
            'black-forest-labs',
            'image-generation',
            'image_generation',
        ] as $needle) {
            if ($needle === 'imagen' && ! preg_match('/imagen(?!et)/', $value)) {
                continue;
            }

            if (str_contains($value, $needle)) {
                return true;
            }
        }

        return false;
    }
}
