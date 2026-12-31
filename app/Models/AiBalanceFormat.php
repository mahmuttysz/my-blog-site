<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiBalanceFormat extends Model
{
    public const HandlerNone = 'none';

    public const HandlerBalanceInfos = 'balance_infos';

    public const HandlerCreditsApi = 'credits_api';

    public const HandlerCloudflareAnalytics = 'cloudflare_analytics';

    public const HandlerAnthropicAnalytics = 'anthropic_analytics';

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'slug',
        'name',
        'handler',
        'description',
        'is_enabled',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'is_enabled' => 'boolean',
    ];

    /**
     * Get the route key for the model.
     */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /**
     * @return list<string>
     */
    public static function handlers(): array
    {
        return [
            self::HandlerNone,
            self::HandlerBalanceInfos,
            self::HandlerCreditsApi,
            self::HandlerCloudflareAnalytics,
            self::HandlerAnthropicAnalytics,
        ];
    }
}
