<?php

namespace App\Http\Requests\Admin\Concerns;

use App\Models\AiBalanceFormat;
use App\Models\AiModel;
use App\Models\AiProvider;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Validation\Rule;

trait ValidatesAiProvider
{
    /**
     * Shared rules for creating and updating a provider.
     *
     * @return array<string, mixed>
     */
    protected function providerRules(?int $ignoreId = null): array
    {
        $slug = Rule::unique('ai_providers', 'slug');

        if ($ignoreId !== null) {
            $slug->ignore($ignoreId);
        }

        return [
            'name' => ['required', 'string', 'max:80'],
            'slug' => ['required', 'string', 'max:40', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug],
            'driver' => ['required', 'string', Rule::in([AiProvider::DriverOpenAi, AiProvider::DriverAnthropic, AiProvider::DriverCloudflare])],
            'balance_format' => ['required', 'string', Rule::exists('ai_balance_formats', 'slug')->where('is_enabled', true)],
            'base_url' => ['required', 'string', 'url', 'starts_with:https://', 'max:255'],
            'balance_url' => ['nullable', 'string', 'url', 'starts_with:https://', 'max:255'],
            'is_enabled' => ['required', 'boolean'],
            'api_key' => ['nullable', 'string', 'max:500'],
            'clear_api_key' => ['sometimes', 'boolean'],
            'admin_api_key' => ['nullable', 'string', 'max:500'],
            'clear_admin_api_key' => ['sometimes', 'boolean'],
            'account_id' => ['exclude_unless:driver,'.AiProvider::DriverCloudflare, 'required', 'string', 'max:64'],
            'models' => ['required', 'array', 'min:1', 'max:30'],
            'models.*.id' => ['nullable', 'integer'],
            'models.*.identifier' => ['required', 'string', 'max:120', 'regex:/^[A-Za-z0-9@][A-Za-z0-9._\/:@-]{0,119}$/', 'not_regex:/\.\./'],
            'models.*.kind' => ['required', 'string', Rule::in([AiModel::Text, AiModel::Image])],
            'models.*.is_enabled' => ['required', 'boolean'],
            'models.*.is_default' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function providerMessages(): array
    {
        return [
            'name.required' => 'Servis adını yazın.',
            'name.max' => 'Servis adı en fazla 80 karakter olabilir.',
            'slug.required' => 'Servis kodunu yazın.',
            'slug.max' => 'Servis kodu en fazla 40 karakter olabilir.',
            'slug.regex' => 'Servis kodu yalnızca küçük harf, rakam ve tire içerebilir.',
            'slug.unique' => 'Bu servis kodu kullanılıyor.',
            'driver.required' => 'Servis protokolünü seçin.',
            'driver.in' => 'Servis protokolü OpenAI uyumlu, Anthropic veya Cloudflare olmalı.',
            'balance_format.required' => 'Bakiye biçimini seçin.',
            'balance_format.exists' => 'Bakiye biçimi geçersiz.',
            'base_url.required' => 'Temel adresi yazın.',
            'base_url.url' => 'Temel adres geçerli bir https adresi olmalı.',
            'base_url.starts_with' => 'Temel adres https ile başlamalı.',
            'balance_url.required' => 'Bakiye adresi yazın.',
            'balance_url.url' => 'Bakiye adresi geçerli bir https adresi olmalı.',
            'balance_url.starts_with' => 'Bakiye adresi https ile başlamalı.',
            'is_enabled.required' => 'Servisin açık ya da kapalı olduğunu belirtin.',
            'api_key.max' => 'API anahtarı en fazla 500 karakter olabilir.',
            'admin_api_key.max' => 'Admin API anahtarı en fazla 500 karakter olabilir.',
            'account_id.required' => 'Cloudflare için hesap kimliği yazın.',
            'account_id.max' => 'Hesap kimliği en fazla 64 karakter olabilir.',
            'models.required' => 'En az bir model yazın.',
            'models.min' => 'En az bir model yazın.',
            'models.max' => 'En fazla 30 model eklenebilir.',
            'models.*.identifier.required' => 'Model adı boş olamaz.',
            'models.*.identifier.max' => 'Model adı en fazla 120 karakter olabilir.',
            'models.*.identifier.regex' => 'Model adı yalnızca harf, rakam, nokta, eğik çizgi, iki nokta, alt çizgi ve tire içerebilir.',
            'models.*.identifier.not_regex' => 'Model adı geçersiz.',
            'models.*.kind.required' => 'Model türünü seçin.',
            'models.*.kind.in' => 'Model türü metin veya görsel olmalı.',
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    protected function providerAfter(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                /** @var array<int, array<string, mixed>> $models */
                $models = $this->input('models', []);
                $identifiers = array_map(
                    fn (array $row): string => trim((string) ($row['identifier'] ?? '')),
                    $models,
                );

                if (count($identifiers) !== count(array_unique($identifiers))) {
                    $validator->errors()->add('models', 'Aynı model birden fazla kez yazılamaz.');
                }

                $format = AiBalanceFormat::query()
                    ->where('slug', (string) $this->input('balance_format'))
                    ->first();
                $balanceUrl = trim((string) $this->input('balance_url', ''));

                if ($format instanceof AiBalanceFormat
                    && ! in_array($format->handler, [AiBalanceFormat::HandlerNone, AiBalanceFormat::HandlerAnthropicAnalytics], true)
                    && $balanceUrl === '') {
                    $validator->errors()->add('balance_url', 'Bakiye adresi yazın.');
                }

                if ($this->input('driver') === AiProvider::DriverCloudflare) {
                    foreach ($models as $row) {
                        if (($row['kind'] ?? null) === AiModel::Text) {
                            $validator->errors()->add('models', 'Cloudflare servisine yalnızca görsel model eklenebilir.');

                            break;
                        }
                    }
                }

                if ($this->input('driver') === AiProvider::DriverAnthropic) {
                    foreach ($models as $row) {
                        if (($row['kind'] ?? null) === AiModel::Image) {
                            $validator->errors()->add('models', 'Anthropic servisine yalnızca metin modeli eklenebilir.');

                            break;
                        }
                    }
                }

                foreach ([AiModel::Text, AiModel::Image] as $kind) {
                    $rows = array_values(array_filter(
                        $models,
                        fn (array $row): bool => ($row['kind'] ?? null) === $kind,
                    ));

                    if ($rows === []) {
                        continue;
                    }

                    $defaults = array_values(array_filter(
                        $rows,
                        fn (array $row): bool => filter_var($row['is_default'] ?? false, FILTER_VALIDATE_BOOLEAN),
                    ));

                    if (count($defaults) !== 1) {
                        $validator->errors()->add('models', 'Her model türü için bir varsayılan seçin.');

                        break;
                    }

                    if (! filter_var($defaults[0]['is_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                        $validator->errors()->add('models', 'Varsayılan model açık olmalı.');

                        break;
                    }
                }

                $provider = $this->route('provider');
                $ids = array_values(array_unique(array_filter(array_map(
                    fn (array $row): ?int => isset($row['id']) && $row['id'] !== '' ? (int) $row['id'] : null,
                    $models,
                ))));

                if ($provider instanceof AiProvider && $ids !== []) {
                    $owned = $provider->models()->whereIn('id', $ids)->count();

                    if ($owned !== count($ids)) {
                        $validator->errors()->add('models', 'Model listesi bu servise ait değil.');
                    }
                }
            },
        ];
    }
}
