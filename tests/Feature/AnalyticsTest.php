<?php

namespace Tests\Feature;

use App\Models\SiteSetting;
use App\Models\User;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AnalyticsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(PortfolioSeeder::class);
        config([
            'services.analytics.enabled' => true,
            'services.analytics.measurement_id' => 'G-QDKD4WF8NB',
        ]);
    }

    public function test_analytics_is_disabled_outside_production(): void
    {
        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('analytics.enabled', false)
            ->where('analytics.measurementId', null));
    }

    public function test_analytics_is_shared_only_on_public_guest_pages_in_production(): void
    {
        $this->app->instance('env', 'production');

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('analytics.enabled', true)
            ->where('analytics.measurementId', 'G-QDKD4WF8NB'));

        $this->get(route('login'))->assertInertia(fn (Assert $page) => $page
            ->where('analytics.enabled', false)
            ->where('analytics.measurementId', null));

        $this->actingAs(User::firstOrFail())->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('analytics.enabled', false)
            ->where('analytics.measurementId', null));
    }

    public function test_inactive_privacy_notice_prevents_analytics(): void
    {
        $this->app->instance('env', 'production');
        $privacy = SiteSetting::privacyContent();
        SiteSetting::query()->where('key', 'privacy_content')->update([
            'value' => json_encode([...$privacy, 'active' => false]),
        ]);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('analytics.enabled', false)
            ->where('analytics.measurementId', null));
    }

    public function test_invalid_measurement_id_prevents_analytics(): void
    {
        $this->app->instance('env', 'production');
        config(['services.analytics.measurement_id' => 'invalid']);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('analytics.enabled', false)
            ->where('analytics.measurementId', null));
    }
}
