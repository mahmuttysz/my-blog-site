<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SiteSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'key',
        'value',
    ];

    protected $casts = [
        'value' => 'json',
    ];

    protected static function booted(): void
    {
        static::saved(fn (self $setting) => static::forgetFromRequest($setting->key));
        static::deleted(fn (self $setting) => static::forgetFromRequest($setting->key));
    }

    protected static function forgetFromRequest(string $key): void
    {
        if (! app()->bound('request')) {
            return;
        }

        $request = request();
        $cache = $request->attributes->get('_site_settings', []);
        if (is_array($cache) && array_key_exists($key, $cache)) {
            unset($cache[$key]);
            $request->attributes->set('_site_settings', $cache);
        }
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $request = app()->bound('request') ? request() : null;
        if ($request !== null) {
            $cache = $request->attributes->get('_site_settings', []);
            if (is_array($cache) && array_key_exists($key, $cache)) {
                $entry = $cache[$key];

                return $entry['found'] ? $entry['value'] : $default;
            }
        }

        $setting = static::where('key', $key)->first();
        $entry = [
            'found' => $setting !== null,
            'value' => $setting?->value,
        ];

        if ($request !== null) {
            $cache = $request->attributes->get('_site_settings', []);
            $cache[$key] = $entry;
            $request->attributes->set('_site_settings', $cache);
        }

        return $entry['found'] ? $entry['value'] : $default;
    }

    /**
     * The public privacy notice. A missing active flag stays visible.
     *
     * @return array{tr: string, en: string, active: bool}
     */
    public static function privacyContent(): array
    {
        $value = static::get('privacy_content', []);
        if (! is_array($value)) {
            $value = [];
        }

        return [
            'tr' => (string) ($value['tr'] ?? ''),
            'en' => (string) ($value['en'] ?? ''),
            'active' => filter_var($value['active'] ?? true, FILTER_VALIDATE_BOOLEAN),
        ];
    }
}
