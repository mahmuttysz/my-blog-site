<?php

namespace App\Providers;

use Carbon\Carbon;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    public const LEAKED_APP_KEY = 'base64:VNabII3RJcsW3WecEABMbl2k0l68menW5Q5agX1WKU4=';

    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Carbon::setLocale('tr');
        date_default_timezone_set(config('app.timezone', 'Europe/Istanbul'));

        if ($this->app->environment('production')) {
            $error = self::productionConfigurationError(
                config('app.key'),
                config('app.url'),
                (bool) config('services.turnstile.enabled'),
                config('services.turnstile.secret_key'),
            );

            if ($error !== null) {
                throw new RuntimeException($error);
            }

            URL::forceScheme('https');
        }
    }

    /**
     * Return a startup error when production is missing a required security setting.
     */
    public static function productionConfigurationError(mixed $key, mixed $url, bool $turnstileEnabled, mixed $turnstileSecret): ?string
    {
        $leakedKey = self::LEAKED_APP_KEY;
        $keyWasPublished = is_string($key)
            && strlen($key) === strlen($leakedKey)
            && hash_equals($leakedKey, $key);

        if (! is_string($key) || $key === '' || $keyWasPublished) {
            return 'Yayın APP_KEY boş ya da depoda yayımlanmış anahtarla aynı. Yeni bir anahtar üretin.';
        }

        if (! is_string($url) || ! str_starts_with($url, 'https://')) {
            return 'Yayın APP_URL https:// ile başlamalı. TLS vekil sunucunun arkasındaki açık adres bu olmalı.';
        }

        if (! $turnstileEnabled || ! is_string($turnstileSecret) || $turnstileSecret === '') {
            return 'Yayında Turnstile açık olmalı ve TURNSTILE_SECRET_KEY dolu olmalı.';
        }

        return null;
    }
}
