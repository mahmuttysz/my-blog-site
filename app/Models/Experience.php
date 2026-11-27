<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Experience extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'role_tr',
        'role_en',
        'company',
        'start_date',
        'end_date',
        'description_tr',
        'description_en',
        'technologies',
    ];

    protected $casts = [
        'technologies' => 'array',
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
    ];

    protected $appends = [
        'period_tr',
        'period_en',
    ];

    /**
     * Dynamic localized period for Turkish (e.g. "Ocak 2022 — Devam Ediyor" or "Ocak 2022 — Mart 2024").
     */
    public function getPeriodTrAttribute(): string
    {
        if (!$this->start_date) {
            return '';
        }

        $start = Carbon::parse($this->start_date)->locale('tr')->translatedFormat('F Y');

        $end = empty($this->end_date) ?
            "Devam Ediyor"
            : Carbon::parse($this->end_date ?? now())->locale('tr')->translatedFormat('F Y');

        return "{$start} — {$end}";
    }

    /**
     * Dynamic localized period for English (e.g. "January 2022 — Present" or "January 2022 — March 2024").
     */
    public function getPeriodEnAttribute(): string
    {
        if (!$this->start_date) {
            return '';
        }

        $start = Carbon::parse($this->start_date)->locale('en')->isoFormat('MMMM YYYY');

        $end = empty($this->end_date) ?
            "Present"
            : Carbon::parse($this->end_date ?? now())->locale('en')->isoFormat('MMMM YYYY');

        return "{$start} — {$end}";
    }

    /**
     * Scope a query to order experiences chronologically:
     * Ongoing jobs first, then ended jobs from most recently ended to oldest.
     */
    public function scopeChronological(Builder $query): Builder
    {
        return $query->orderByRaw('CASE WHEN end_date IS NULL THEN 0 ELSE 1 END')
            ->orderByRaw('CASE WHEN end_date IS NULL THEN start_date ELSE end_date END DESC')
            ->orderByDesc('start_date')
            ->orderByDesc('id');
    }
}
