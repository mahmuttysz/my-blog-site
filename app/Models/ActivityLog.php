<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;

class ActivityLog extends Model
{
    protected $fillable = [
        'user_id',
        'ip_address',
        'user_agent',
        'event_type',
        'method',
        'url',
        'referer',
        'details',
        'is_bot',
    ];

    protected $casts = [
        'details' => 'array',
        'is_bot' => 'boolean',
    ];

    /**
     * The user who performed this action, if authenticated.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Scope for bot activities.
     */
    public function scopeBots(Builder $query): Builder
    {
        return $query->where('is_bot', true);
    }

    /**
     * Scope for real visitor activities.
     */
    public function scopeVisitors(Builder $query): Builder
    {
        return $query->where('is_bot', false);
    }

    /**
     * Scope for event type filtering.
     */
    public function scopeEventType(Builder $query, ?string $type): Builder
    {
        return $type ? $query->where('event_type', $type) : $query;
    }

    /**
     * Resolve the real client IP address, accounting for Cloudflare and reverse proxies.
     */
    public static function resolveClientIp(Request $request): ?string
    {
        $candidates = [
            $request->header('CF-Connecting-IP'),
            $request->header('True-Client-IP'),
        ];

        $forwardedFor = $request->header('X-Forwarded-For');
        if (! empty($forwardedFor)) {
            foreach (explode(',', $forwardedFor) as $ip) {
                $candidates[] = trim($ip);
            }
        }

        $candidates[] = $request->header('X-Real-IP');
        $candidates[] = $request->ip();

        foreach ($candidates as $candidate) {
            if (! empty($candidate) && filter_var($candidate, FILTER_VALIDATE_IP)) {
                return $candidate;
            }
        }

        return $request->ip();
    }

    /**
     * Helper to log a visitor event.
     */
    public static function logEvent(string $type, Request $request, array $details = [], bool $isBot = false): self
    {
        return self::create([
            'user_id' => $request->user()?->id,
            'ip_address' => static::resolveClientIp($request),
            'user_agent' => $request->userAgent(),
            'event_type' => $type,
            'method' => $request->method(),
            'url' => (string) $request->fullUrl(),
            'referer' => (string) $request->header('referer') ?: null,
            'details' => $details,
            'is_bot' => $isBot,
        ]);
    }

    /**
     * Helper to log a detected bot action.
     */
    public static function logBot(string $reason, Request $request, array $extra = []): self
    {
        return self::logEvent(
            type: 'bot_blocked',
            request: $request,
            details: [
                'reason' => $reason,
                'input_preview' => $request->except(['password', '_token']),
                ...$extra,
            ],
            isBot: true
        );
    }
}
