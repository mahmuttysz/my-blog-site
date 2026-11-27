<?php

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
