<?php

namespace App\Services\Ai;

use App\Models\AiBalanceFormat;
use App\Models\AiProvider;
use Carbon\CarbonImmutable;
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
        AiBalanceFormat::HandlerAnthropicAnalytics => 'fromAnthropicAnalytics',
    ];

    /**
     * Remaining balance and usage for each configured provider.
     *
     * @param  array{preset?: string|null, from?: string|null, to?: string|null}  $filters
     * @return array{fetched_at: string, range: array{preset: string, label: string, from: string, to: string, bucket: string}, summary: array<string, mixed>, providers: list<array<string, mixed>>}
     */
    public function report(array $filters = []): array
    {
        $range = $this->resolveRange($filters);
        $formats = AiBalanceFormat::query()->get()->keyBy('slug');
        $providers = AiProvider::query()
            ->orderBy('id')
            ->get()
            ->map(fn (AiProvider $provider): array => $this->forProvider($provider, $formats, $range))
            ->values()
            ->all();

        return [
            'fetched_at' => now()->toIso8601String(),
            'range' => [
                'preset' => $range['preset'],
                'label' => $range['label'],
                'from' => $range['from_local']->toIso8601String(),
                'to' => $range['to_local']->toIso8601String(),
                'bucket' => $range['bucket'],
            ],
            'summary' => $this->buildSummary($providers),
            'providers' => $providers,
        ];
    }

    /**
     * Spending summary across all configured providers.
     *
     * @param  array{preset?: string|null, from?: string|null, to?: string|null}  $filters
     * @return array{fetched_at: string, total_spend_usd: float, total_spend_formatted: string, has_spend_data: bool, providers: list<array<string, mixed>>}
     */
    public function spendingReport(array $filters = []): array
    {
        $report = $this->report($filters);
        $totalSpend = 0.0;
        $hasSpendData = false;
        $providers = [];

        foreach ($report['providers'] as $card) {
            $spendUsd = is_numeric($card['spend_usd'] ?? null) ? (float) $card['spend_usd'] : null;

            if ($spendUsd !== null) {
                $totalSpend += $spendUsd;
                $hasSpendData = true;
            }

            $providers[] = [
                'slug' => $card['slug'],
                'name' => $card['name'],
                'ok' => (bool) ($card['ok'] ?? false),
                'skipped' => (bool) ($card['skipped'] ?? false),
                'spend_usd' => $spendUsd,
                'spend_formatted' => $spendUsd !== null ? $this->money($spendUsd) : null,
                'spend_label' => $card['spend_label'] ?? null,
                'unit' => $card['spend_unit'] ?? ($spendUsd !== null ? 'USD' : $card['unit']),
                'message' => $card['spend_message'] ?? $card['message'],
                'lines' => $card['spend_lines'] ?? $card['lines'] ?? [],
                'daily' => $card['daily'] ?? [],
                'models' => $card['models'] ?? [],
                'period' => $card['period'] ?? null,
            ];
        }

        return [
            'fetched_at' => $report['fetched_at'],
            'range' => $report['range'],
            'total_spend_usd' => round($totalSpend, 4),
            'total_spend_formatted' => $this->money($totalSpend),
            'has_spend_data' => $hasSpendData,
            'providers' => $providers,
        ];
    }

    /**
     * @param  Collection<string, AiBalanceFormat>  $formats
     * @param  array{preset: string, label: string, from_local: CarbonImmutable, to_local: CarbonImmutable, from_utc: CarbonImmutable, to_utc: CarbonImmutable, bucket: string}  $range
     * @return array<string, mixed>
     */
    private function forProvider(AiProvider $provider, Collection $formats, array $range): array
    {
        $format = $formats->get($provider->balance_format);

        if (! $format instanceof AiBalanceFormat) {
            return $this->fail($this->card($provider), $provider->name.' bakiye biçimi bulunamadı.');
        }

        if (! $format->is_enabled) {
            return $this->fail($this->card($provider), $provider->name.' bakiye biçimi kapalı.');
        }

        if ($format->handler === AiBalanceFormat::HandlerNone) {
            return $this->skip($this->card($provider), $provider->name.' için bakiye okunmuyor.');
        }

        $handler = self::FORMAT_HANDLERS[$format->handler] ?? null;

        if (! is_string($handler)) {
            return $this->fail($this->card($provider), $provider->name.' bakiye biçimi desteklenmiyor.');
        }

        return $this->{$handler}($provider, $range);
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
        $remainingValue = (float) ($preferred['total_balance'] ?? 0);
        $card['ok'] = true;
        $card['supports_range'] = false;
        $card['remaining'] = $this->money($remainingValue);
        $card['remaining_numeric'] = strtoupper($currency) === 'USD' ? $remainingValue : null;
        $card['unit'] = $currency;
        $card['message'] = ($response->json('is_available') === false) ? 'Bakiye çağrı için yetersiz.' : 'Anlık bakiye gösterilir (tarih-saat filtresinden etkilenmez).';
        $card['lines'] = [
            ['label' => 'Toplam', 'value' => $card['remaining'].($currency !== '' ? ' '.$currency : '')],
            ['label' => 'Yüklenen', 'value' => $this->money((string) ($preferred['topped_up_balance'] ?? '0')).($currency !== '' ? ' '.$currency : '')],
            ['label' => 'Hediye', 'value' => $this->money((string) ($preferred['granted_balance'] ?? '0')).($currency !== '' ? ' '.$currency : '')],
        ];
        $card['spend_message'] = 'DeepSeek bakiye API\'si harcama geçmişi döndürmez; yalnızca güncel bakiye gösterilir.';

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
            $card['supports_range'] = false;
            $card['remaining'] = $this->money($remaining);
            $card['remaining_numeric'] = $remaining;
            $card['unit'] = 'USD';
            $card['message'] = 'Toplam kredi ve harcama anlık olarak okunur.';
            $card['lines'] = [
                ['label' => 'Satın alınan', 'value' => $this->money((float) $total).' USD'],
                ['label' => 'Harcanan', 'value' => $this->money((float) $used).' USD'],
            ];
            $card['spend_usd'] = (float) $used;
            $card['spend_label'] = 'Toplam harcama';
            $card['spend_unit'] = 'USD';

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

        if (is_numeric($usage)) {
            $card['spend_usd'] = (float) $usage;
            $card['spend_label'] = 'Bu anahtarla harcanan';
            $card['spend_unit'] = 'USD';
            $card['spend_message'] = 'Hesap geneli harcama için yönetim anahtarı gerekir.';
        }

        return $card;
    }

    /**
     * @param  array{preset: string, label: string, from_local: CarbonImmutable, to_local: CarbonImmutable, from_utc: CarbonImmutable, to_utc: CarbonImmutable, bucket: string}  $range
     * @return array<string, mixed>
     */
    private function fromCloudflareAnalytics(AiProvider $provider, array $range): array
    {
        $card = $this->card($provider);

        if (! $provider->hasCredentials()) {
            return $this->fail($card, $provider->name.' hesap kimliği veya API anahtarı yok.');
        }

        if (! filled($provider->balance_url)) {
            return $this->fail($card, $provider->name.' bakiye adresi yok.');
        }

        $today = now('UTC')->toDateString();
        $fromDate = $range['from_utc']->toDateString();
        $toDate = $range['to_utc']->toDateString();

        try {
            $response = Http::withToken((string) $provider->api_key)
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(20)
                ->post((string) $provider->balance_url, [
                    'query' => <<<'GRAPHQL'
                        query ($account: String!, $today: Date!, $from: Date!, $to: Date!) {
                          viewer {
                            accounts(filter: { accountTag: $account }) {
                              today: aiInferenceAdaptiveGroups(limit: 100, filter: { date: $today }) {
                                count
                                sum { totalNeurons }
                              }
                              period: aiInferenceAdaptiveGroups(limit: 100, filter: { date_geq: $from, date_leq: $to }) {
                                count
                                sum { totalNeurons }
                                dimensions { modelId }
                              }
                            }
                          }
                        }
                        GRAPHQL,
                    'variables' => [
                        'account' => $provider->account_id,
                        'today' => $today,
                        'from' => $fromDate,
                        'to' => $toDate,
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
        $periodGroups = is_array($account['period'] ?? null) ? $account['period'] : (is_array($account['week'] ?? null) ? $account['week'] : []);
        $usedToday = 0.0;

        foreach ($todayGroups as $group) {
            if (is_array($group)) {
                $usedToday += (float) ($group['sum']['totalNeurons'] ?? 0);
            }
        }

        $usedPeriod = 0.0;
        $periodRequests = 0;
        $models = [];

        foreach ($periodGroups as $group) {
            if (! is_array($group)) {
                continue;
            }

            $neurons = (float) ($group['sum']['totalNeurons'] ?? 0);
            $usedPeriod += $neurons;
            $periodRequests += (int) ($group['count'] ?? 0);

            if (is_string($group['dimensions']['modelId'] ?? null)) {
                $model = $group['dimensions']['modelId'];
                $models[$model] = ($models[$model] ?? 0) + $neurons;
            }
        }

        if ($models === []) {
            foreach ($todayGroups as $group) {
                if (is_array($group) && is_string($group['dimensions']['modelId'] ?? null)) {
                    $model = $group['dimensions']['modelId'];
                    $models[$model] = ($models[$model] ?? 0) + (float) ($group['sum']['totalNeurons'] ?? 0);
                }
            }
        }

        arsort($models);
        $remaining = max(0, self::FREE_DAILY_NEURONS - $usedToday);
        $card['ok'] = true;
        $card['supports_range'] = true;
        $card['remaining'] = $this->neurons($remaining);
        $card['unit'] = 'neuron';
        $card['used_percent'] = min(100, round($usedToday / self::FREE_DAILY_NEURONS * 100, 1));
        $card['period_neurons'] = $usedPeriod;
        $card['message'] = $usedToday >= self::FREE_DAILY_NEURONS
            ? 'Günlük ücretsiz 10.000 neuron doldu. Fazlası hesaba yazılır. Rakam birkaç dakika gecikebilir.'
            : 'Günlük ücretsiz hak 10.000 neuron (UTC). Seçili aralık verileri gün bazlı getirilir.';
        $card['lines'] = [
            ['label' => 'Bugün kullanılan', 'value' => $this->neurons($usedToday).' neuron'],
            ['label' => 'Seçili aralık', 'value' => $this->neurons($usedPeriod).' neuron'],
            ['label' => 'Aralıktaki istek', 'value' => number_format($periodRequests, 0, ',', '.')],
        ];
        $card['models'] = collect($models)
            ->map(fn (float $neurons, string $model): array => [
                'name' => $model,
                'value' => $this->neurons($neurons).' neuron',
            ])
            ->values()
            ->all();
        $card['period'] = $fromDate === $toDate ? $fromDate : $fromDate.' / '.$toDate;
        $card['spend_label'] = 'Seçili aralık kullanım';
        $card['spend_unit'] = 'neuron';
        $card['spend_message'] = 'Cloudflare ücretsiz kotası 10.000 neuron/gün. Harcama yerine neuron kullanımı gösterilir.';

        return $card;
    }

    /**
     * @param  array{preset: string, label: string, from_local: CarbonImmutable, to_local: CarbonImmutable, from_utc: CarbonImmutable, to_utc: CarbonImmutable, bucket: string}  $range
     * @return array<string, mixed>
     */
    private function fromAnthropicAnalytics(AiProvider $provider, array $range): array
    {
        $card = $this->card($provider);
        $adminKey = $provider->anthropicAdminKey();

        if ($adminKey === null) {
            return $this->skip(
                $card,
                'Anthropic kalan bakiye API\'si sunmuyor. Harcama ve token raporları için servis ayarlarından Admin API anahtarı (sk-ant-admin...) ekleyin.'
            );
        }

        $bucketWidth = $range['bucket'];
        $query = [
            'starting_at' => $range['from_utc']->toIso8601ZuluString(),
            'ending_at' => $range['to_utc']->toIso8601ZuluString(),
            'bucket_width' => $bucketWidth,
            'limit' => $bucketWidth === '1h' ? 48 : 31,
        ];

        $headers = [
            'x-api-key' => $adminKey,
            'anthropic-version' => '2023-06-01',
        ];

        $costResult = $this->fetchAnthropicBuckets($provider->anthropicCostReportUrl(), $headers, $query);

        if ($costResult['status'] === 'connection_error') {
            return $this->fail($card, $provider->name.' harcama raporuna bağlanılamadı.');
        }

        if ($costResult['status'] === 'unauthorized') {
            return $this->fail($card, $provider->name.' Admin API anahtarı harcama raporunu okuyamadı. Anahtarın sk-ant-admin... formatında ve yetkili olduğundan emin olun.');
        }

        if ($costResult['status'] !== 'ok') {
            return $this->fail($card, $provider->name.' harcama raporu okunamadı.');
        }

        $dailyTotals = [];
        $totalSpend = 0.0;
        $todayStr = now('UTC')->toDateString();
        $weekStartStr = now('UTC')->subDays(6)->toDateString();
        $todaySpend = 0.0;
        $weekSpend = 0.0;

        foreach ($costResult['buckets'] as $bucket) {
            if (! is_array($bucket)) {
                continue;
            }

            $rawStart = (string) ($bucket['starting_at'] ?? '');
            $dateKey = $bucketWidth === '1h' ? substr($rawStart, 0, 13).':00Z' : substr($rawStart, 0, 10);

            if ($dateKey === '' || $dateKey === ':00Z') {
                continue;
            }

            $bucketUsd = 0.0;
            $results = is_array($bucket['results'] ?? null) ? $bucket['results'] : [];

            foreach ($results as $row) {
                if (! is_array($row)) {
                    continue;
                }

                $amount = $row['amount'] ?? null;

                if (is_numeric($amount)) {
                    // Anthropic cost_report returns USD amounts in cents (lowest currency unit).
                    $bucketUsd += ((float) $amount) / 100;
                }
            }

            $dailyTotals[$dateKey] = ($dailyTotals[$dateKey] ?? 0.0) + $bucketUsd;
            $totalSpend += $bucketUsd;

            $dayOnly = substr($rawStart, 0, 10);

            if ($dayOnly === $todayStr) {
                $todaySpend += $bucketUsd;
            }

            if ($dayOnly >= $weekStartStr && $dayOnly <= $todayStr) {
                $weekSpend += $bucketUsd;
            }
        }

        krsort($dailyTotals);

        $inputTokens = 0;
        $outputTokens = 0;
        $cacheReadTokens = 0;
        $cacheWriteTokens = 0;

        $usageResult = $this->fetchAnthropicBuckets($provider->anthropicUsageReportUrl(), $headers, $query);

        if ($usageResult['status'] === 'ok') {
            foreach ($usageResult['buckets'] as $bucket) {
                if (! is_array($bucket)) {
                    continue;
                }

                $results = is_array($bucket['results'] ?? null) ? $bucket['results'] : [];

                foreach ($results as $row) {
                    if (! is_array($row)) {
                        continue;
                    }

                    $inputTokens += (int) ($row['uncached_input_tokens'] ?? 0);
                    $outputTokens += (int) ($row['output_tokens'] ?? 0);
                    $cacheReadTokens += (int) ($row['cache_read_input_tokens'] ?? 0);

                    $cacheCreation = $row['cache_creation'] ?? null;

                    if (is_array($cacheCreation)) {
                        $cacheWriteTokens += (int) ($cacheCreation['ephemeral_5m_input_tokens'] ?? 0);
                        $cacheWriteTokens += (int) ($cacheCreation['ephemeral_1h_input_tokens'] ?? 0);
                    }
                }
            }
        }

        $lines = [
            ['label' => 'Seçili aralık', 'value' => $this->money($totalSpend).' USD'],
            ['label' => 'Bugün', 'value' => $this->money($todaySpend).' USD'],
            ['label' => 'Son 7 gün', 'value' => $this->money($weekSpend).' USD'],
        ];

        if ($inputTokens > 0 || $outputTokens > 0 || $cacheReadTokens > 0 || $cacheWriteTokens > 0) {
            $lines[] = ['label' => 'Girdi token', 'value' => number_format($inputTokens, 0, ',', '.')];
            $lines[] = ['label' => 'Çıktı token', 'value' => number_format($outputTokens, 0, ',', '.')];

            if ($cacheReadTokens > 0) {
                $lines[] = ['label' => 'Önbellek okuma', 'value' => number_format($cacheReadTokens, 0, ',', '.')];
            }

            if ($cacheWriteTokens > 0) {
                $lines[] = ['label' => 'Önbellek yazma', 'value' => number_format($cacheWriteTokens, 0, ',', '.')];
            }
        }

        $daily = [];

        foreach ($dailyTotals as $date => $usd) {
            $daily[] = [
                'date' => $date,
                'amount' => round($usd, 4),
                'formatted' => $this->money($usd).' USD',
            ];
        }

        $card['ok'] = true;
        $card['supports_range'] = true;
        $card['remaining'] = $this->money($totalSpend);
        $card['remaining_label'] = $range['preset'] === 'month' ? 'Bu ay harcanan' : 'Seçili aralık harcanan';
        $card['unit'] = 'USD';
        $card['spend_usd'] = round($totalSpend, 4);
        $card['spend_label'] = $card['remaining_label'];
        $card['spend_unit'] = 'USD';
        $card['message'] = 'Anthropic kalan bakiye API\'si sunmadığı için seçili tarih-saat aralığındaki harcama gösterilir.';
        $card['lines'] = $lines;
        $card['daily'] = $daily;
        $card['period'] = $range['from_local']->toDateString();

        return $card;
    }

    /**
     * @param  array<string, mixed>  $card
     * @return array<string, mixed>
     */
    private function fail(array $card, string $message): array
    {
        $card['ok'] = false;
        $card['skipped'] = false;
        $card['message'] = $message;

        return $card;
    }

    /**
     * @param  array<string, mixed>  $card
     * @return array<string, mixed>
     */
    private function skip(array $card, string $message): array
    {
        $card['ok'] = false;
        $card['skipped'] = true;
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
            'skipped' => false,
            'supports_range' => false,
            'remaining' => null,
            'remaining_numeric' => null,
            'remaining_label' => 'Kalan',
            'unit' => null,
            'used_percent' => null,
            'period_neurons' => null,
            'message' => null,
            'spend_usd' => null,
            'spend_label' => null,
            'spend_unit' => null,
            'spend_message' => null,
            'lines' => [],
            'daily' => [],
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
     * Fetch paginated buckets from Anthropic Admin report endpoints.
     *
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $query
     * @return array{status: string, buckets: list<mixed>}
     */
    private function fetchAnthropicBuckets(string $url, array $headers, array $query): array
    {
        $buckets = [];
        $page = null;

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $params = $page !== null ? [...$query, 'page' => $page] : $query;
            $response = $this->getWithHeaders($url, $headers, $params);

            if ($response === null) {
                return ['status' => 'connection_error', 'buckets' => []];
            }

            if (in_array($response->status(), [401, 403], true)) {
                return ['status' => 'unauthorized', 'buckets' => []];
            }

            if (! $response->successful()) {
                return ['status' => 'error', 'buckets' => []];
            }

            $data = $response->json('data');

            if (is_array($data)) {
                foreach ($data as $bucket) {
                    $buckets[] = $bucket;
                }
            }

            $hasMore = (bool) $response->json('has_more');
            $nextPage = $response->json('next_page');

            if (! $hasMore || ! is_string($nextPage) || $nextPage === '') {
                break;
            }

            $page = $nextPage;
        }

        return ['status' => 'ok', 'buckets' => $buckets];
    }

    /**
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $query
     */
    private function getWithHeaders(string $url, array $headers, array $query = []): ?Response
    {
        try {
            return Http::withHeaders($headers)
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(20)
                ->get($url, $query);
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

    /**
     * Resolve date/time filter range in Europe/Istanbul and UTC.
     *
     * @param  array{preset?: string|null, from?: string|null, to?: string|null}  $filters
     * @return array{preset: string, label: string, from_local: CarbonImmutable, to_local: CarbonImmutable, from_utc: CarbonImmutable, to_utc: CarbonImmutable, bucket: string}
     */
    private function resolveRange(array $filters): array
    {
        $tz = 'Europe/Istanbul';
        $nowLocal = CarbonImmutable::now($tz);
        $preset = (string) ($filters['preset'] ?? 'month');

        if (! in_array($preset, ['24h', 'today', '7d', '30d', 'month', 'custom'], true)) {
            $preset = 'month';
        }

        if ($preset === 'custom' && filled($filters['from'] ?? null) && filled($filters['to'] ?? null)) {
            try {
                $fromLocal = CarbonImmutable::parse((string) $filters['from'], $tz);
                $toLocal = CarbonImmutable::parse((string) $filters['to'], $tz);

                if ($toLocal->greaterThan($fromLocal)) {
                    $hours = $fromLocal->diffInHours($toLocal);

                    return [
                        'preset' => 'custom',
                        'label' => 'Özel aralık',
                        'from_local' => $fromLocal,
                        'to_local' => $toLocal,
                        'from_utc' => $fromLocal->utc(),
                        'to_utc' => $toLocal->utc(),
                        'bucket' => $hours <= 48 ? '1h' : '1d',
                    ];
                }
            } catch (\Throwable) {
                $preset = 'month';
            }
        }

        [$fromLocal, $toLocal, $label, $bucket] = match ($preset) {
            '24h' => [$nowLocal->subHours(24), $nowLocal, 'Son 24 saat', '1h'],
            'today' => [$nowLocal->startOfDay(), $nowLocal->endOfDay(), 'Bugün', '1h'],
            '7d' => [$nowLocal->subDays(6)->startOfDay(), $nowLocal->endOfDay(), 'Son 7 gün', '1d'],
            '30d' => [$nowLocal->subDays(29)->startOfDay(), $nowLocal->endOfDay(), 'Son 30 gün', '1d'],
            default => [$nowLocal->startOfMonth(), $nowLocal->endOfDay(), 'Bu ay', '1d'],
        };

        return [
            'preset' => $preset === 'custom' ? 'month' : $preset,
            'label' => $label,
            'from_local' => $fromLocal,
            'to_local' => $toLocal,
            'from_utc' => $fromLocal->utc(),
            'to_utc' => $toLocal->utc(),
            'bucket' => $bucket,
        ];
    }

    /**
     * Build aggregate KPI metrics for the Usage tab.
     *
     * @param  list<array<string, mixed>>  $providers
     * @return array<string, mixed>
     */
    private function buildSummary(array $providers): array
    {
        $totalProviders = count($providers);
        $okCount = 0;
        $remainingUsd = 0.0;
        $hasRemainingUsd = false;
        $spendUsd = 0.0;
        $hasSpendUsd = false;
        $periodNeurons = 0.0;
        $hasNeurons = false;

        foreach ($providers as $provider) {
            if (! empty($provider['ok'])) {
                $okCount++;
            }

            if (is_numeric($provider['remaining_numeric'] ?? null)) {
                $remainingUsd += (float) $provider['remaining_numeric'];
                $hasRemainingUsd = true;
            }

            if (is_numeric($provider['spend_usd'] ?? null)) {
                $spendUsd += (float) $provider['spend_usd'];
                $hasSpendUsd = true;
            }

            if (is_numeric($provider['period_neurons'] ?? null)) {
                $periodNeurons += (float) $provider['period_neurons'];
                $hasNeurons = true;
            }
        }

        return [
            'total_providers' => $totalProviders,
            'ok_count' => $okCount,
            'remaining_usd' => $hasRemainingUsd ? round($remainingUsd, 4) : null,
            'remaining_usd_formatted' => $hasRemainingUsd ? $this->money($remainingUsd) : null,
            'spend_usd' => $hasSpendUsd ? round($spendUsd, 4) : null,
            'spend_usd_formatted' => $hasSpendUsd ? $this->money($spendUsd) : null,
            'period_neurons' => $hasNeurons ? $periodNeurons : null,
            'period_neurons_formatted' => $hasNeurons ? $this->neurons($periodNeurons) : null,
        ];
    }
}
