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

    public static function get(string $key, mixed $default = null): mixed
    {
        $setting = static::where('key', $key)->first();

        return $setting ? $setting->value : $default;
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
