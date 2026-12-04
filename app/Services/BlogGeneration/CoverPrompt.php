<?php

namespace App\Services\BlogGeneration;

use Illuminate\Support\Str;

class CoverPrompt
{
    public static function write(string $title, string $summary, string $content): string
    {
        $title = Str::limit(trim($title), 180, '');
        $summary = Str::limit(trim($summary), 400, '');
        $excerpt = Str::limit(trim(preg_replace('/\s+/u', ' ', $content) ?? ''), 500, '');

        return 'Wide 16:9 editorial cover for a software engineering blog. Subject: '.$title.'. Context: '.$summary.'. Article excerpt: '.$excerpt.'. No text, no letters, no numbers, no logos, no watermarks. Dark calm background, one warm accent light, realistic materials, uncluttered composition.';
    }
}
