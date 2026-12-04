<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SocialLink extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'name',
        'url',
        'icon_type',
        'icon_value',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    /**
     * Scope a query to only include active social links.
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /**
     * Strip active content from admin-supplied SVG markup before it is stored and rendered.
     */
    public static function sanitizeIconValue(?string $iconType, ?string $iconValue): ?string
    {
        if ($iconType !== 'svg' || $iconValue === null || $iconValue === '') {
            return $iconValue;
        }

        $clean = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $iconValue) ?? '';
        $clean = preg_replace('#<foreignObject\b[^>]*>.*?</foreignObject>#is', '', $clean) ?? '';
        $clean = preg_replace('#\s+on\w+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $clean) ?? '';
        $clean = preg_replace('#(?:href|xlink:href)\s*=\s*(["\'])\s*javascript:[^"\']*\1#i', '', $clean) ?? '';

        return trim($clean);
    }
}
