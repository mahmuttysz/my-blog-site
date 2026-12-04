<?php

namespace App\Services\Ai;

use App\Models\AiBalanceFormat;
use App\Models\AiProvider;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;

class AiUsage
{
    /**
     * Published Workers AI free allowance. It resets at UTC midnight and is shared by the account.
     */
    private const FREE_DAILY_NEURONS = 10000;

    /**
     * @var array<string, string>
     */
    private const FORMAT_HANDLERS = [
        AiBalanceFormat::HandlerBalanceInfos => 'fromBalanceInfos',
        AiBalanceFormat::HandlerCreditsApi => 'fromCreditsApi',
        AiBalanceFormat::HandlerCloudflareAnalytics => 'fromCloudflareAnalytics',
    ];

    /**
     * Remaining balance and usage for each configured provider.
     *
     * @return array{fetched_at: string, providers: list<array<string, mixed>>}
     */
    public function report(): array
    {
        $formats = AiBalanceFormat::query()->get()->keyBy('slug');
        $providers = AiProvider::query()
            ->orderBy('id')
            ->get()
            ->map(fn (AiProvider $provider): array => $this->forProvider($provider, $formats))
            ->values()
            ->all();

        return [
            'fetched_at' => now()->toIso8601String(),
            'providers' => $providers,
        ];
    }

    /**
     * @param  Collection<string, AiBalanceFormat>  $formats
     * @return array<string, mixed>
     */
    private function forProvider(AiProvider $provider, Collection $formats): array
    {
        $format = $formats->get($provider->balance_format);

        if (! $format instanceof AiBalanceFormat) {
            return $this->fail($this->card($provider), $provider->name.' bakiye biçimi bulunamadı.');
        }

        if (! $format->is_enabled) {
            return $this->fail($this->card($provider), $provider->name.' bakiye biçimi kapalı.');
        }

        if ($format->handler === AiBalanceFormat::HandlerNone) {
            return $this->fail($this->card($provider), $provider->name.' için bakiye okunmuyor.');
        }

        $handler = self::FORMAT_HANDLERS[$format->handler] ?? null;

        if (! is_string($handler)) {
            return $this->fail($this->card($provider), $provider->name.' bakiye biçimi desteklenmiyor.');
        }

        return $this->{$handler}($provider);
    }

    /**
     * @return array<string, mixed>
     */
    private function fromBalanceInfos(AiProvider $provider): array
    {
        $card = $this->card($provider);

        if (! filled($provider->api_key)) {
            return $this->fail($card, $provider->name.' API anahtarı yok.');
        }

        if (! filled($provider->balance_url)) {
            return $this->fail($card, $provider->name.' bakiye adresi yok.');
        }

        $response = $this->get((string) $provider->balance_url, (string) $provider->api_key);

        if ($response === null) {
            return $this->fail($card, $provider->name.' bakiyesine bağlanılamadı.');
        }

        if ($response->status() === 401) {
            return $this->fail($card, $provider->name.' anahtarı bakiyeyi okuyamadı.');
        }

        if (! $response->successful()) {
            return $this->fail($card, $provider->name.' bakiyesi okunamadı.');
        }

        $balances = $response->json('balance_infos');
        $balances = is_array($balances) ? $balances : [];
        $preferred = collect($balances)->firstWhere('currency', 'USD') ?? ($balances[0] ?? null);

        if (! is_array($preferred)) {
            return $this->fail($card, $provider->name.' bakiye döndürmedi.');
        }

        $currency = is_string($preferred['currency'] ?? null) ? $preferred['currency'] : '';
        $card['ok'] = true;
        $card['remaining'] = $this->money((string) ($preferred['total_balance'] ?? '0'));
        $card['unit'] = $currency;
        $card['message'] = ($response->json('is_available') === false) ? 'Bakiye çağrı için yetersiz.' : null;
        $card['lines'] = [
            ['label' => 'Toplam', 'value' => $card['remaining'].($currency !== '' ? ' '.$currency : '')],
            ['label' => 'Yüklenen', 'value' => $this->money((string) ($preferred['topped_up_balance'] ?? '0')).($currency !== '' ? ' '.$currency : '')],
            ['label' => 'Hediye', 'value' => $this->money((string) ($preferred['granted_balance'] ?? '0')).($currency !== '' ? ' '.$currency : '')],
        ];

        return $card;
    }

    /**
     * @return array<string, mixed>
     */
    private function fromCreditsApi(AiProvider $provider): array
    {
        $card = $this->card($provider);

        if (! filled($provider->api_key)) {
            return $this->fail($card, $provider->name.' API anahtarı yok.');
        }

        if (! filled($provider->balance_url)) {
            return $this->fail($card, $provider->name.' bakiye adresi yok.');
        }

        $key = (string) $provider->api_key;
        $credits = $this->get((string) $provider->balance_url, $key);

        if ($credits === null) {
            return $this->fail($card, $provider->name.' bakiyesine bağlanılamadı.');
        }

        if ($credits->successful()) {
            $total = $credits->json('data.total_credits');
            $used = $credits->json('data.total_usage');

            if (! is_numeric($total) || ! is_numeric($used)) {
                return $this->fail($card, $provider->name.' bakiye döndürmedi.');
            }

            $remaining = (float) $total - (float) $used;
            $card['ok'] = true;
            $card['remaining'] = $this->money($remaining);
            $card['unit'] = 'USD';
            $card['lines'] = [
                ['label' => 'Satın alınan', 'value' => $this->money((float) $total).' USD'],
                ['label' => 'Harcanan', 'value' => $this->money((float) $used).' USD'],
            ];

            return $card;
        }

        $keyUrl = $provider->openRouterKeyUrl();

        if (! is_string($keyUrl)) {
            return $this->fail($card, $credits->status() === 401
                ? $provider->name.' anahtarı bakiyeyi okuyamadı.'
                : $provider->name.' bakiyesi okunamadı.');
        }

        $limit = $this->get($keyUrl, $key);

        if ($limit === null || ! $limit->successful()) {
            return $this->fail($card, $provider->name.' bakiyesi okunamadı. Hesap bakiyesi için yönetim anahtarı gerekir.');
        }

        $remainingLimit = $limit->json('data.limit_remaining');
        $usage = $limit->json('data.usage');
        $card['ok'] = is_numeric($remainingLimit);
        $card['remaining'] = is_numeric($remainingLimit) ? $this->money((float) $remainingLimit) : null;
        $card['unit'] = is_numeric($remainingLimit) ? 'USD' : null;
        $card['message'] = is_numeric($remainingLimit)
            ? 'Bu rakam anahtar limiti. Hesap bakiyesi için yönetim anahtarı gerekir.'
            : 'Bu anahtarın limiti yok. Hesap bakiyesi için yönetim anahtarı gerekir.';
        $card['lines'] = is_numeric($usage)
            ? [['label' => 'Bu anahtarla harcanan', 'value' => $this->money((float) $usage).' USD']]
            : [];

        return $card;
    }

    /**
     * @return array<string, mixed>
     */
    private function fromCloudflareAnalytics(AiProvider $provider): array
    {
        $card = $this->card($provider);

        if (! $provider->hasCredentials()) {
            return $this->fail($card, $provider->name.' hesap kimliği veya API anahtarı yok.');
        }

        if (! filled($provider->balance_url)) {
            return $this->fail($card, $provider->name.' bakiye adresi yok.');
        }

        $today = now('UTC')->toDateString();
        $from = now('UTC')->subDays(6)->toDateString();

        try {
            $response = Http::withToken((string) $provider->api_key)
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(20)
                ->post((string) $provider->balance_url, [
                    'query' => <<<'GRAPHQL'
                        query ($account: String!, $today: Date!, $from: Date!) {
                          viewer {
                            accounts(filter: { accountTag: $account }) {
                              today: aiInferenceAdaptiveGroups(limit: 100, filter: { date: $today }) {
                                count
                                sum { totalNeurons }
                                dimensions { modelId }
                              }
                              week: aiInferenceAdaptiveGroups(limit: 100, filter: { date_geq: $from, date_leq: $today }) {
                                sum { totalNeurons }
                              }
                            }
                          }
                        }
                        GRAPHQL,
                    'variables' => [
                        'account' => $provider->account_id,
                        'today' => $today,
                        'from' => $from,
                    ],
                ]);
        } catch (ConnectionException) {
            return $this->fail($card, $provider->name.' kullanımına bağlanılamadı.');
        }

        $errors = $response->json('errors');
        $denied = $response->status() === 403 || $this->analyticsDenied(is_array($errors) ? $errors : []);

        if ($denied) {
            return $this->fail($card, $provider->name.' kullanımı okunamadı. Token üzerinde Account Analytics Read yetkisi olmalı.');
        }

        if (! $response->successful() || (is_array($errors) && $errors !== [])) {
            return $this->fail($card, $provider->name.' kullanımı okunamadı.');
        }

        $accounts = $response->json('data.viewer.accounts');

        if (! is_array($accounts) || ! is_array($accounts[0] ?? null)) {
            return $this->fail($card, $provider->name.' hesabı bulunamadı. Hesap kimliğini kontrol edin.');
        }

        $account = $accounts[0];
        $todayGroups = is_array($account['today'] ?? null) ? $account['today'] : [];
        $weekGroups = is_array($account['week'] ?? null) ? $account['week'] : [];
        $usedToday = 0.0;
        $requests = 0;
        $models = [];

        foreach ($todayGroups as $group) {
            if (! is_array($group)) {
                continue;
            }

            $neurons = (float) ($group['sum']['totalNeurons'] ?? 0);
            $usedToday += $neurons;
            $requests += (int) ($group['count'] ?? 0);
            $model = is_string($group['dimensions']['modelId'] ?? null) ? $group['dimensions']['modelId'] : 'bilinmeyen';
            $models[$model] = ($models[$model] ?? 0) + $neurons;
        }

        $usedWeek = 0.0;

        foreach ($weekGroups as $group) {
            if (is_array($group)) {
                $usedWeek += (float) ($group['sum']['totalNeurons'] ?? 0);
            }
        }

        arsort($models);
        $remaining = max(0, self::FREE_DAILY_NEURONS - $usedToday);
        $card['ok'] = true;
        $card['remaining'] = $this->neurons($remaining);
        $card['unit'] = 'neuron';
        $card['used_percent'] = min(100, round($usedToday / self::FREE_DAILY_NEURONS * 100, 1));
        $card['message'] = $usedToday >= self::FREE_DAILY_NEURONS
            ? 'Günlük ücretsiz 10.000 neuron doldu. Fazlası hesaba yazılır. Rakam birkaç dakika gecikebilir.'
            : 'Günlük ücretsiz hak 10.000 neuron. Gün UTC gece yarısı sıfırlanır. Rakam birkaç dakika gecikebilir.';
        $card['lines'] = [
            ['label' => 'Bugün kullanılan', 'value' => $this->neurons($usedToday).' neuron'],
            ['label' => 'Bugünkü istek', 'value' => (string) $requests],
            ['label' => 'Son 7 gün', 'value' => $this->neurons($usedWeek).' neuron'],
        ];
        $card['models'] = collect($models)
            ->map(fn (float $neurons, string $model): array => [
                'name' => $model,
                'value' => $this->neurons($neurons).' neuron',
            ])
            ->values()
            ->all();
        $card['period'] = $today;

        return $card;
    }

    /**
     * @param  array<string, mixed>  $card
     * @return array<string, mixed>
     */
    private function fail(array $card, string $message): array
    {
        $card['ok'] = false;
        $card['message'] = $message;

        return $card;
    }

    /**
     * @return array<string, mixed>
     */
    private function card(AiProvider $provider): array
    {
        return [
            'slug' => $provider->slug,
            'name' => $provider->name,
            'ok' => false,
            'remaining' => null,
            'unit' => null,
            'used_percent' => null,
            'message' => null,
            'lines' => [],
            'models' => [],
            'period' => null,
        ];
    }

    private function get(string $url, string $token): ?Response
    {
        try {
            return Http::withToken($token)
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(20)
                ->get($url);
        } catch (ConnectionException) {
            return null;
        }
    }

    /**
     * @param  array<int, mixed>  $errors
     */
    private function analyticsDenied(array $errors): bool
    {
        foreach ($errors as $error) {
            $message = strtolower((string) (is_array($error) ? ($error['message'] ?? '') : ''));

            if (str_contains($message, 'auth') || str_contains($message, 'permission') || str_contains($message, 'denied')) {
                return true;
            }
        }

        return false;
    }

    private function money(float|string $amount): string
    {
        return number_format((float) $amount, 2, ',', '.');
    }

    private function neurons(float $amount): string
    {
        $decimals = abs($amount - round($amount)) < 0.05 ? 0 : 1;

        return number_format($amount, $decimals, ',', '.');
    }
}
