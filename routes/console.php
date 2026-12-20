<?php

use App\Models\SiteSetting;
use App\Services\HeroImage;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('mailbox:sync')
    ->everyTenMinutes()
    ->withoutOverlapping();

Schedule::command('logs:prune --days=60')
    ->dailyAt('03:30')
    ->withoutOverlapping();

Artisan::command('branding:optimize', function () {
    $branding = SiteSetting::get('branding', []);
    HeroImage::prepare($branding['banner_url'] ?? '');
})->purpose('Prepare responsive WebP variants of the current hero banner');
