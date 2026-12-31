<?php

namespace App\Models;

use Database\Factories\AiProviderFactory;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Crypt;

class AiProvider extends Model
{
    public const DriverOpenAi = 'openai';

    public const DriverAnthropic = 'anthropic';

    public const DriverCloudflare = 'cloudflare';

    public const BalanceNone = 'none';

    public const BalanceDeepSeek = 'deepseek';

    public const BalanceOpenRouter = 'openrouter';

    public const BalanceAnthropic = 'anthropic';

    public const BalanceCloudflare = 'cloudflare';

    /** @use HasFactory<AiProviderFactory> */
    use HasFactory;

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'slug',
        'name',
        'base_url',
        'balance_url',
        'driver',
        'balance_format',
        'is_enabled',
        'api_key',
        'admin_api_key',
        'account_id',
    ];

    /**
     * @var array<int, string>
     */
    protected $hidden = [
        'api_key',
        'admin_api_key',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'is_enabled' => 'boolean',
    ];

    /**
     * Encrypt the API key, and treat a value saved under another app key as missing.
     */
    protected function apiKey(): Attribute
    {
        return $this->encryptedSecretAttribute();
    }

    /**
     * Encrypt the optional Admin API key (e.g. Anthropic sk-ant-admin...) for usage/cost reports.
     */
    protected function adminApiKey(): Attribute
    {
        return $this->encryptedSecretAttribute();
    }

    private function encryptedSecretAttribute(): Attribute
    {
        return Attribute::make(
            get: function (mixed $value): ?string {
                if (! is_string($value) || $value === '') {
                    return null;
                }

                try {
                    $decrypted = Crypt::decrypt($value, false);
                } catch (DecryptException) {
                    return null;
                }

                return is_string($decrypted) && $decrypted !== '' ? $decrypted : null;
            },
            set: function (mixed $value): ?string {
                if (! is_string($value) || $value === '') {
                    return null;
                }

                return Crypt::encrypt($value, false);
            },
        );
    }

    /**
     * Get the route key for the model.
     */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /**
     * Models configured for this provider.
     */
    public function models(): HasMany
    {
        return $this->hasMany(AiModel::class);
    }

    /**
     * Whether the stored credentials are enough to call this provider.
     */
    public function hasCredentials(): bool
    {
        if ($this->driver === self::DriverCloudflare) {
            return filled($this->api_key) && filled($this->account_id);
        }

        return filled($this->api_key);
    }

    /**
     * Whether a key is stored but cannot be decrypted with the current app key.
     */
    public function credentialsAreUnreadable(): bool
    {
        $stored = $this->getRawOriginal('api_key');

        return is_string($stored) && $stored !== '' && ! filled($this->api_key);
    }

    /**
     * Join a path onto the stored API base URL.
     */
    public function endpoint(string $path): string
    {
        return rtrim((string) $this->base_url, '/').'/'.ltrim($path, '/');
    }

    /**
     * OpenAI-compatible chat completions URL.
     */
    public function chatCompletionsUrl(): string
    {
        return $this->endpoint('chat/completions');
    }

    /**
     * Anthropic messages URL.
     */
    public function anthropicMessagesUrl(): string
    {
        return $this->endpoint('messages');
    }

    /**
     * OpenAI-compatible image generation URL.
     */
    public function imagesUrl(): string
    {
        return $this->endpoint('images');
    }

    /**
     * Cloudflare Workers AI run URL for one model.
     */
    public function cloudflareRunUrl(string $model): string
    {
        return $this->endpoint('accounts/'.rawurlencode((string) $this->account_id).'/ai/run/'.$model);
    }

    /**
     * OpenRouter key endpoint derived from a credits balance URL.
     */
    public function openRouterKeyUrl(): ?string
    {
        $balanceUrl = $this->balance_url;

        if (! is_string($balanceUrl) || ! preg_match('#/credits/?$#', $balanceUrl)) {
            return null;
        }

        return preg_replace('#/credits/?$#', '/key', $balanceUrl);
    }

    /**
     * Admin API key used to query Anthropic organization cost and usage reports.
     */
    public function anthropicAdminKey(): ?string
    {
        if (filled($this->admin_api_key)) {
            return (string) $this->admin_api_key;
        }

        if (filled($this->api_key) && str_starts_with((string) $this->api_key, 'sk-ant-admin')) {
            return (string) $this->api_key;
        }

        return null;
    }

    /**
     * Base URL for Anthropic Admin API endpoints.
     */
    private function anthropicAdminBaseUrl(): string
    {
        $url = rtrim((string) (filled($this->balance_url) ? $this->balance_url : $this->base_url), '/');

        return (string) preg_replace('#/organizations/(?:cost_report|usage_report/messages)$#', '', $url);
    }

    /**
     * Anthropic organization cost report URL.
     */
    public function anthropicCostReportUrl(): string
    {
        return $this->anthropicAdminBaseUrl().'/organizations/cost_report';
    }

    /**
     * Anthropic organization messages usage report URL.
     */
    public function anthropicUsageReportUrl(): string
    {
        return $this->anthropicAdminBaseUrl().'/organizations/usage_report/messages';
    }
}
