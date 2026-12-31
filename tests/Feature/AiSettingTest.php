<?php

namespace Tests\Feature;

use App\Models\AiBalanceFormat;
use App\Models\AiModel;
use App\Models\AiProvider;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AiSettingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/admin/ai-settings')->assertRedirect('/admin/login');
        $this->get('/admin/ai-settings/usage')->assertRedirect('/admin/login');
        $this->post('/admin/ai-settings/models/discover', [])->assertRedirect('/admin/login');
    }

    public function test_admin_and_editor_receive_403(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $editor = User::factory()->create(['role' => 'editor']);

        $this->actingAs($admin)->get('/admin/ai-settings')->assertForbidden();
        $this->actingAs($editor)->get('/admin/ai-settings')->assertForbidden();
        $this->actingAs($admin)->get('/admin/ai-settings/usage')->assertForbidden();
        $this->actingAs($admin)->post('/admin/ai-settings/models/discover', [])->assertForbidden();
        $this->actingAs($admin)->post('/admin/ai-settings', [])->assertForbidden();
        $this->actingAs($admin)->put('/admin/ai-settings/deepseek', [])->assertForbidden();
        $this->actingAs($admin)->delete('/admin/ai-settings/deepseek')->assertForbidden();
    }

    public function test_superadmin_sees_default_models_without_the_saved_key(): void
    {
        $deepseek = AiProvider::query()->where('slug', 'deepseek')->firstOrFail();
        $deepseek->update(['api_key' => 'super-secret-token']);
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $response = $this->actingAs($superadmin)->get('/admin/ai-settings');

        $response->assertOk();
        $response->assertDontSee('super-secret-token', false);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Ai/Index')
            ->where('providers.0.slug', 'deepseek')
            ->where('providers.0.has_api_key', true)
            ->where('providers.0.driver', 'openai')
            ->where('providers.0.base_url', 'https://api.deepseek.com')
            ->where('providers.0.balance_url', 'https://api.deepseek.com/user/balance')
            ->where('providers.0.balance_format', 'deepseek')
            ->missing('providers.0.api_key')
            ->where('providers.0.models.0.identifier', 'deepseek-chat')
            ->where('providers.0.models.0.kind', 'text')
            ->where('providers.0.models.0.is_default', true)
            ->where('providers.0.models.1.identifier', 'deepseek-flash')
            ->where('providers.1.base_url', 'https://openrouter.ai/api/v1')
            ->where('providers.1.models.0.identifier', 'black-forest-labs/flux.2-klein-4b')
            ->where('providers.1.models.0.kind', 'image')
            ->where('providers.1.models.1.identifier', 'black-forest-labs/flux.2-klein-pro')
            ->where('providers.2.driver', 'cloudflare')
            ->where('providers.2.balance_url', 'https://api.cloudflare.com/client/v4/graphql')
            ->where('providers.2.models.0.identifier', '@cf/black-forest-labs/flux-2-klein-4b')
            ->where('providers.2.models.0.kind', 'image')
            ->where('providers.2.models.1.identifier', '@cf/black-forest-labs/flux-2-klein-9b')
            ->where('providers.2.models.2.identifier', '@cf/black-forest-labs/flux-2-dev')
        );
    }

    public function test_superadmin_can_replace_models_and_the_blog_form_follows(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $deepseek = AiProvider::query()->where('slug', 'deepseek')->firstOrFail();

        $response = $this->actingAs($superadmin)->put('/admin/ai-settings/deepseek', [
            ...$this->payload($deepseek, 'fresh-token'),
            'models' => [
                [
                    'id' => $deepseek->models()->where('identifier', 'deepseek-chat')->value('id'),
                    'identifier' => 'deepseek-chat',
                    'kind' => 'text',
                    'is_enabled' => false,
                    'is_default' => false,
                ],
                [
                    'identifier' => 'deepseek-reasoner',
                    'kind' => 'text',
                    'is_enabled' => true,
                    'is_default' => true,
                ],
            ],
        ]);

        $response->assertRedirect(route('admin.ai-settings.index'));
        $response->assertSessionHas('success');
        $deepseek->refresh();
        $this->assertSame('fresh-token', $deepseek->api_key);
        $this->assertFalse(AiModel::query()->where('identifier', 'deepseek-flash')->exists());
        $this->assertDatabaseHas('ai_models', [
            'ai_provider_id' => $deepseek->id,
            'identifier' => 'deepseek-reasoner',
            'kind' => 'text',
            'is_enabled' => true,
            'is_default' => true,
        ]);
        $this->assertDatabaseHas('ai_models', [
            'ai_provider_id' => $deepseek->id,
            'identifier' => 'deepseek-chat',
            'kind' => 'text',
            'is_enabled' => false,
            'is_default' => false,
        ]);

        $this->actingAs($superadmin)->get('/admin/blogs')->assertInertia(fn (Assert $page) => $page
            ->where('ai.text.0.slug', 'deepseek')
            ->where('ai.text.0.models', [[
                'identifier' => 'deepseek-reasoner',
                'is_default' => true,
            ]])
        );
    }

    public function test_blank_key_keeps_the_saved_key_and_clear_removes_it(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $deepseek = AiProvider::query()->where('slug', 'deepseek')->firstOrFail();
        $deepseek->update(['api_key' => 'kept-secret']);

        $this->actingAs($superadmin)
            ->put('/admin/ai-settings/deepseek', $this->payload($deepseek->fresh(), ''))
            ->assertRedirect(route('admin.ai-settings.index'));

        $this->assertSame('kept-secret', $deepseek->fresh()->api_key);

        $this->actingAs($superadmin)
            ->put('/admin/ai-settings/deepseek', $this->payload($deepseek->fresh(), '', true))
            ->assertRedirect(route('admin.ai-settings.index'));

        $this->assertNull($deepseek->fresh()->api_key);
    }

    public function test_duplicate_model_name_returns_validation_error(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $deepseek = AiProvider::query()->where('slug', 'deepseek')->firstOrFail();

        $this->actingAs($superadmin)
            ->from('/admin/ai-settings')
            ->put('/admin/ai-settings/deepseek', [
                ...$this->payload($deepseek, ''),
                'models' => [
                    ['identifier' => 'deepseek-chat', 'kind' => 'text', 'is_enabled' => true, 'is_default' => true],
                    ['identifier' => 'deepseek-chat', 'kind' => 'text', 'is_enabled' => true, 'is_default' => false],
                ],
            ])
            ->assertRedirect('/admin/ai-settings')
            ->assertSessionHasErrors('models');

        $this->assertSame(2, $deepseek->models()->count());
    }

    public function test_disabled_default_model_returns_validation_error(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $openrouter = AiProvider::query()->where('slug', 'openrouter')->firstOrFail();

        $this->actingAs($superadmin)
            ->from('/admin/ai-settings')
            ->put('/admin/ai-settings/openrouter', [
                ...$this->payload($openrouter, ''),
                'models' => [
                    [
                        'identifier' => 'black-forest-labs/flux.2-klein-4b',
                        'kind' => 'image',
                        'is_enabled' => false,
                        'is_default' => true,
                    ],
                ],
            ])
            ->assertRedirect('/admin/ai-settings')
            ->assertSessionHasErrors('models');
    }

    public function test_usage_returns_remaining_balances_without_secrets(): void
    {
        AiProvider::query()->where('slug', 'deepseek')->firstOrFail()->update(['api_key' => 'deepseek-secret']);
        AiProvider::query()->where('slug', 'openrouter')->firstOrFail()->update(['api_key' => 'openrouter-secret']);
        AiProvider::query()->where('slug', 'cloudflare')->firstOrFail()->update([
            'api_key' => 'cloudflare-secret',
            'account_id' => 'acct-test',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/user/balance' => Http::response([
                'is_available' => true,
                'balance_infos' => [[
                    'currency' => 'USD',
                    'total_balance' => '12.50',
                    'granted_balance' => '2.50',
                    'topped_up_balance' => '10.00',
                ]],
            ]),
            'https://openrouter.ai/api/v1/credits' => Http::response([
                'data' => ['total_credits' => 100.5, 'total_usage' => 25.75],
            ]),
            'https://api.cloudflare.com/client/v4/graphql' => Http::response([
                'data' => [
                    'viewer' => [
                        'accounts' => [[
                            'today' => [[
                                'count' => 2,
                                'sum' => ['totalNeurons' => 1500],
                                'dimensions' => ['modelId' => '@cf/black-forest-labs/flux-2-klein-4b'],
                            ]],
                            'week' => [[
                                'sum' => ['totalNeurons' => 3200],
                            ]],
                        ]],
                    ],
                ],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');

        $response->assertOk();
        $response->assertJsonPath('providers.0.remaining', '12,50');
        $response->assertJsonPath('providers.0.unit', 'USD');
        $response->assertJsonPath('providers.1.remaining', '74,75');
        $response->assertJsonPath('providers.2.remaining', '8.500');
        $response->assertJsonPath('providers.2.unit', 'neuron');
        $response->assertJsonPath('providers.2.models.0.name', '@cf/black-forest-labs/flux-2-klein-4b');
        $response->assertDontSee('deepseek-secret', false);
        $response->assertDontSee('cloudflare-secret', false);
        Http::assertSent(function (Request $request): bool {
            return $request->url() === 'https://api.cloudflare.com/client/v4/graphql'
                && $request->hasHeader('Authorization', 'Bearer cloudflare-secret')
                && ($request->data()['variables']['account'] ?? null) === 'acct-test'
                && ($request->data()['variables']['today'] ?? null) === now('UTC')->toDateString();
        });
    }

    public function test_superadmin_can_discover_openai_compatible_models(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://api.groq.com/openai/v1/models' => Http::response([
                'data' => [
                    ['id' => 'llama-3.3-70b-versatile'],
                    ['id' => 'deepseek-flash', 'description' => 'Fast chat model with optional image understanding'],
                    ['id' => 'gpt-4-vision-preview'],
                    ['id' => 'dall-e-3'],
                    ['id' => 'black-forest-labs/flux.1-schnell'],
                    ['id' => 'imagenet-classifier'],
                ],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->postJson('/admin/ai-settings/models/discover', [
            'driver' => 'openai',
            'base_url' => 'https://api.groq.com/openai/v1',
            'api_key' => 'groq-secret',
        ]);

        $response->assertOk();
        $response->assertJsonPath('models.0.identifier', 'llama-3.3-70b-versatile');
        $response->assertJsonPath('models.0.kind', 'text');
        $response->assertJsonPath('models.1.identifier', 'deepseek-flash');
        $response->assertJsonPath('models.1.kind', 'text');
        $response->assertJsonPath('models.2.identifier', 'gpt-4-vision-preview');
        $response->assertJsonPath('models.2.kind', 'text');
        $response->assertJsonPath('models.3.identifier', 'dall-e-3');
        $response->assertJsonPath('models.3.kind', 'image');
        $response->assertJsonPath('models.4.identifier', 'black-forest-labs/flux.1-schnell');
        $response->assertJsonPath('models.4.kind', 'image');
        $response->assertJsonPath('models.5.identifier', 'imagenet-classifier');
        $response->assertJsonPath('models.5.kind', 'text');
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.groq.com/openai/v1/models'
            && $request->hasHeader('Authorization', 'Bearer groq-secret'));
    }

    public function test_superadmin_can_discover_anthropic_models(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://api.anthropic.com/v1/models' => Http::response([
                'data' => [
                    ['id' => 'claude-3-5-sonnet-latest', 'display_name' => 'Claude 3.5 Sonnet'],
                    ['id' => 'claude-3-5-haiku-latest'],
                ],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->postJson('/admin/ai-settings/models/discover', [
            'driver' => 'anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'api_key' => 'anthropic-secret',
        ]);

        $response->assertOk();
        $response->assertJsonPath('models.0.identifier', 'claude-3-5-sonnet-latest');
        $response->assertJsonPath('models.0.kind', 'text');
        $response->assertJsonPath('models.0.name', 'Claude 3.5 Sonnet');
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.anthropic.com/v1/models'
            && $request->hasHeader('x-api-key', 'anthropic-secret')
            && $request->hasHeader('anthropic-version', '2023-06-01'));
    }

    public function test_superadmin_can_discover_cloudflare_models_with_names(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/models/search' => Http::response([
                'result' => [
                    [
                        'id' => 'internal-numeric-id',
                        'name' => '@cf/meta/llama-3.1-8b-instruct',
                        'task' => ['name' => 'Text Generation'],
                    ],
                    [
                        'name' => '@cf/black-forest-labs/flux-1-schnell',
                        'task' => ['name' => 'Text-to-Image'],
                    ],
                    [
                        'name' => '@cf/microsoft/resnet-50',
                        'task' => ['name' => 'Image Classification'],
                    ],
                ],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->postJson('/admin/ai-settings/models/discover', [
            'driver' => 'cloudflare',
            'base_url' => 'https://api.cloudflare.com/client/v4',
            'api_key' => 'cloudflare-secret',
            'account_id' => 'acct-test',
        ]);

        $response->assertOk();
        $response->assertJsonPath('models.0.identifier', '@cf/meta/llama-3.1-8b-instruct');
        $response->assertJsonPath('models.0.name', 'llama 3.1 8b instruct');
        $response->assertJsonPath('models.0.kind', 'text');
        $response->assertJsonPath('models.1.identifier', '@cf/black-forest-labs/flux-1-schnell');
        $response->assertJsonPath('models.1.name', 'flux 1 schnell');
        $response->assertJsonPath('models.1.kind', 'image');
        $response->assertJsonPath('models.2.identifier', '@cf/microsoft/resnet-50');
        $response->assertJsonPath('models.2.kind', 'text');
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/models/search'
            && $request->hasHeader('Authorization', 'Bearer cloudflare-secret'));
    }

    public function test_usage_explains_a_missing_key_and_a_cloudflare_analytics_denial(): void
    {
        AiProvider::query()->where('slug', 'openrouter')->firstOrFail()->update(['api_key' => 'openrouter-secret']);
        AiProvider::query()->where('slug', 'cloudflare')->firstOrFail()->update([
            'api_key' => 'cloudflare-secret',
            'account_id' => 'acct-test',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://openrouter.ai/api/v1/credits' => Http::response(['error' => ['message' => 'Only management keys']], 403),
            'https://openrouter.ai/api/v1/key' => Http::response([
                'data' => ['usage' => 1.5, 'limit_remaining' => 8.5],
            ]),
            'https://api.cloudflare.com/client/v4/graphql' => Http::response([
                'errors' => [['message' => 'Authentication error']],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');

        $response->assertOk();
        $response->assertJsonPath('providers.0.message', 'DeepSeek API anahtarı yok.');
        $response->assertJsonPath('providers.1.remaining', '8,50');
        $response->assertJsonPath('providers.2.message', 'Cloudflare kullanımı okunamadı. Token üzerinde Account Analytics Read yetkisi olmalı.');
        Http::assertNotSent(fn (Request $request): bool => str_contains($request->url(), 'deepseek.com'));
    }

    public function test_superadmin_can_add_a_text_provider_and_delete_it(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $response = $this->actingAs($superadmin)->post('/admin/ai-settings', [
            'name' => 'Groq',
            'slug' => 'groq',
            'driver' => 'openai',
            'balance_format' => 'none',
            'base_url' => 'https://api.groq.com/openai/v1',
            'balance_url' => '',
            'is_enabled' => true,
            'api_key' => 'groq-secret',
            'models' => [
                [
                    'identifier' => 'llama-test',
                    'kind' => 'text',
                    'is_enabled' => true,
                    'is_default' => true,
                ],
            ],
        ]);

        $response->assertRedirect(route('admin.ai-settings.index'));
        $response->assertSessionHas('success');
        $this->assertDatabaseHas('ai_providers', [
            'slug' => 'groq',
            'base_url' => 'https://api.groq.com/openai/v1',
            'balance_url' => null,
            'driver' => 'openai',
            'balance_format' => 'none',
        ]);
        $this->assertSame('groq-secret', AiProvider::query()->where('slug', 'groq')->firstOrFail()->api_key);

        $this->actingAs($superadmin)->get('/admin/blogs')->assertOk();

        $this->actingAs($superadmin)
            ->delete('/admin/ai-settings/groq')
            ->assertRedirect(route('admin.ai-settings.index'));

        $this->assertDatabaseMissing('ai_providers', ['slug' => 'groq']);
        $this->assertDatabaseMissing('ai_models', ['identifier' => 'llama-test']);
    }

    public function test_superadmin_can_add_an_anthropic_provider(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $response = $this->actingAs($superadmin)->post('/admin/ai-settings', [
            'name' => 'Anthropic',
            'slug' => 'anthropic',
            'driver' => 'anthropic',
            'balance_format' => 'anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => '',
            'is_enabled' => true,
            'api_key' => 'anthropic-secret',
            'models' => [
                [
                    'identifier' => 'claude-3-5-sonnet-latest',
                    'kind' => 'text',
                    'is_enabled' => true,
                    'is_default' => true,
                ],
            ],
        ]);

        $response->assertRedirect(route('admin.ai-settings.index'));
        $response->assertSessionHas('success');
        $this->assertDatabaseHas('ai_providers', [
            'slug' => 'anthropic',
            'driver' => 'anthropic',
            'balance_format' => 'anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => null,
        ]);
    }

    public function test_plain_http_base_url_is_rejected(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $deepseek = AiProvider::query()->where('slug', 'deepseek')->firstOrFail();

        $this->actingAs($superadmin)
            ->from('/admin/ai-settings')
            ->put('/admin/ai-settings/deepseek', [
                ...$this->payload($deepseek, ''),
                'base_url' => 'http://api.deepseek.com',
            ])
            ->assertRedirect('/admin/ai-settings')
            ->assertSessionHasErrors('base_url');

        $this->assertSame('https://api.deepseek.com', $deepseek->fresh()->base_url);
    }

    public function test_usage_reads_a_custom_balance_endpoint(): void
    {
        AiProvider::factory()->create([
            'slug' => 'echo',
            'name' => 'Echo',
            'driver' => 'openai',
            'balance_format' => 'deepseek',
            'base_url' => 'https://api.echo.test/v1',
            'balance_url' => 'https://api.echo.test/balance',
            'api_key' => 'echo-secret',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.echo.test/balance' => Http::response([
                'is_available' => true,
                'balance_infos' => [[
                    'currency' => 'USD',
                    'total_balance' => '3.00',
                    'granted_balance' => '0',
                    'topped_up_balance' => '3.00',
                ]],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');

        $response->assertOk();
        $echo = collect($response->json('providers', []))->firstWhere('slug', 'echo');
        $this->assertIsArray($echo);
        $this->assertSame('3,00', $echo['remaining'] ?? null);
        $this->assertSame('USD', $echo['unit'] ?? null);
        $response->assertDontSee('echo-secret', false);
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.echo.test/balance'
            && $request->hasHeader('Authorization', 'Bearer echo-secret'));
    }

    public function test_superadmin_can_manage_balance_formats_and_provider_uses_them(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $this->actingAs($superadmin)->post('/admin/ai-settings/formats', [
            'name' => 'Custom Credits',
            'slug' => 'custom-credits',
            'handler' => 'credits_api',
            'description' => 'Custom credits endpoint',
            'is_enabled' => true,
        ])->assertRedirect(route('admin.ai-settings.index'));

        $this->assertDatabaseHas('ai_balance_formats', [
            'slug' => 'custom-credits',
            'handler' => 'credits_api',
        ]);

        $deepseek = AiProvider::query()->where('slug', 'deepseek')->firstOrFail();
        $this->actingAs($superadmin)->put('/admin/ai-settings/deepseek', [
            ...$this->payload($deepseek, ''),
            'balance_format' => 'custom-credits',
            'balance_url' => 'https://api.custom.test/credits',
        ])->assertRedirect(route('admin.ai-settings.index'));

        $this->assertSame('custom-credits', $deepseek->fresh()->balance_format);
        $this->assertSame('https://api.custom.test/credits', $deepseek->fresh()->balance_url);

        $this->actingAs($superadmin)->put('/admin/ai-settings/formats/custom-credits', [
            'name' => 'Custom Credits v2',
            'slug' => 'custom-credits',
            'handler' => 'credits_api',
            'description' => 'Updated',
            'is_enabled' => true,
        ])->assertRedirect(route('admin.ai-settings.index'));

        $this->assertDatabaseHas('ai_balance_formats', [
            'slug' => 'custom-credits',
            'name' => 'Custom Credits v2',
        ]);
    }

    public function test_seeded_providers_load_when_no_api_key_is_saved(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $this->actingAs($superadmin)
            ->get('/admin/ai-settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('providers.0.has_api_key', false)
                ->where('providers.1.has_api_key', false)
                ->where('providers.2.has_api_key', false)
            );
    }

    public function test_plain_text_api_keys_are_cleared_so_settings_stay_readable(): void
    {
        DB::table('ai_providers')->where('slug', 'deepseek')->update(['api_key' => 'api-key']);

        $migration = include database_path('migrations/2026_12_05_020942_clear_undecryptable_ai_provider_api_keys.php');
        $migration->up();

        $this->assertNull(DB::table('ai_providers')->where('slug', 'deepseek')->value('api_key'));

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $this->actingAs($superadmin)->get('/admin/ai-settings')->assertOk();
    }

    public function test_renaming_a_balance_format_keeps_provider_links(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $this->actingAs($superadmin)->put('/admin/ai-settings/formats/deepseek', [
            'name' => 'DeepSeek bakiyesi',
            'slug' => 'deepseek-balance',
            'handler' => 'balance_infos',
            'description' => 'balance_infos listesi döner.',
            'is_enabled' => true,
        ])->assertRedirect(route('admin.ai-settings.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('ai_balance_formats', ['slug' => 'deepseek-balance']);
        $this->assertSame('deepseek-balance', AiProvider::query()->where('slug', 'deepseek')->firstOrFail()->balance_format);
    }

    public function test_balance_format_in_use_cannot_be_disabled(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $this->actingAs($superadmin)->put('/admin/ai-settings/formats/deepseek', [
            'name' => 'DeepSeek bakiyesi',
            'slug' => 'deepseek',
            'handler' => 'balance_infos',
            'description' => 'balance_infos listesi döner.',
            'is_enabled' => false,
        ])->assertRedirect(route('admin.ai-settings.index'))
            ->assertSessionHas('error');

        $this->assertTrue(AiBalanceFormat::query()->where('slug', 'deepseek')->firstOrFail()->is_enabled);
    }

    public function test_anthropic_provider_rejects_image_models(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);

        $this->actingAs($superadmin)
            ->from('/admin/ai-settings')
            ->post('/admin/ai-settings', [
                'name' => 'Anthropic',
                'slug' => 'anthropic',
                'driver' => 'anthropic',
                'balance_format' => 'anthropic',
                'base_url' => 'https://api.anthropic.com/v1',
                'balance_url' => '',
                'is_enabled' => true,
                'api_key' => 'anthropic-secret',
                'models' => [
                    [
                        'identifier' => 'claude-image',
                        'kind' => 'image',
                        'is_enabled' => true,
                        'is_default' => true,
                    ],
                ],
            ])
            ->assertRedirect('/admin/ai-settings')
            ->assertSessionHasErrors('models');

        $this->assertDatabaseMissing('ai_providers', ['slug' => 'anthropic']);
    }

    public function test_usage_does_not_treat_a_missing_cloudflare_account_as_remaining_credit(): void
    {
        AiProvider::query()->where('slug', 'cloudflare')->firstOrFail()->update([
            'api_key' => 'cloudflare-secret',
            'account_id' => 'missing-account',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.cloudflare.com/client/v4/graphql' => Http::response([
                'data' => [
                    'viewer' => [
                        'accounts' => [],
                    ],
                ],
            ]),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');

        $response->assertOk();
        $cloudflare = collect($response->json('providers'))->firstWhere('slug', 'cloudflare');
        $this->assertIsArray($cloudflare);
        $this->assertFalse($cloudflare['ok']);
        $this->assertNull($cloudflare['remaining']);
        $this->assertSame('Cloudflare hesabı bulunamadı. Hesap kimliğini kontrol edin.', $cloudflare['message']);
    }

    public function test_credits_format_without_an_openrouter_key_url_reports_a_plain_failure(): void
    {
        AiProvider::factory()->create([
            'slug' => 'credits-box',
            'name' => 'Credits Box',
            'driver' => 'openai',
            'balance_format' => 'openrouter',
            'base_url' => 'https://api.example.test/v1',
            'balance_url' => 'https://api.example.test/v1/balance',
            'api_key' => 'box-secret',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.example.test/v1/balance' => Http::response(['error' => 'nope'], 500),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');

        $response->assertOk();
        $box = collect($response->json('providers'))->firstWhere('slug', 'credits-box');
        $this->assertIsArray($box);
        $this->assertFalse($box['ok']);
        $this->assertSame('Credits Box bakiyesi okunamadı.', $box['message']);
        Http::assertSentCount(1);
    }

    public function test_anthropic_usage_skips_with_admin_key_hint_when_admin_key_is_missing(): void
    {
        AiProvider::factory()->create([
            'slug' => 'claude',
            'name' => 'Claude',
            'driver' => AiProvider::DriverAnthropic,
            'balance_format' => AiProvider::BalanceAnthropic,
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => null,
            'api_key' => 'sk-ant-api03-regular-key',
            'admin_api_key' => null,
        ]);

        Http::preventStrayRequests();

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');

        $response->assertOk();
        $claude = collect($response->json('providers'))->firstWhere('slug', 'claude');
        $this->assertIsArray($claude);
        $this->assertFalse($claude['ok']);
        $this->assertTrue($claude['skipped']);
        $this->assertStringContainsString('sk-ant-admin', $claude['message']);
        Http::assertNothingSent();
    }

    public function test_anthropic_usage_and_spending_parse_cost_and_token_reports_with_admin_key(): void
    {
        AiProvider::query()->where('slug', 'openrouter')->firstOrFail()->update([
            'api_key' => 'openrouter-secret',
        ]);
        AiProvider::factory()->create([
            'slug' => 'claude',
            'name' => 'Claude',
            'driver' => AiProvider::DriverAnthropic,
            'balance_format' => AiProvider::BalanceAnthropic,
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => null,
            'api_key' => 'sk-ant-api03-regular-key',
            'admin_api_key' => 'sk-ant-admin01-secret',
        ]);

        $today = now('UTC')->toDateString();

        Http::preventStrayRequests();
        Http::fake([
            'https://api.anthropic.com/v1/organizations/cost_report*' => Http::response([
                'data' => [
                    [
                        'starting_at' => $today.'T00:00:00Z',
                        'ending_at' => $today.'T23:59:59Z',
                        'results' => [
                            ['amount' => '250', 'currency' => 'USD'],
                            ['amount' => '75.5', 'currency' => 'USD'],
                        ],
                    ],
                ],
                'has_more' => false,
            ]),
            'https://api.anthropic.com/v1/organizations/usage_report/messages*' => Http::response([
                'data' => [
                    [
                        'starting_at' => $today.'T00:00:00Z',
                        'ending_at' => $today.'T23:59:59Z',
                        'results' => [
                            [
                                'uncached_input_tokens' => 1200,
                                'output_tokens' => 450,
                                'cache_read_input_tokens' => 300,
                                'cache_creation' => [
                                    'ephemeral_5m_input_tokens' => 100,
                                    'ephemeral_1h_input_tokens' => 0,
                                ],
                            ],
                        ],
                    ],
                ],
                'has_more' => false,
            ]),
            'https://openrouter.ai/api/v1/credits' => Http::response([
                'data' => [
                    'total_credits' => 10,
                    'total_usage' => 1.25,
                ],
            ]),
            '*' => Http::response([], 401),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $usage = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage');
        $usage->assertOk();

        $claude = collect($usage->json('providers'))->firstWhere('slug', 'claude');
        $this->assertIsArray($claude);
        $this->assertTrue($claude['ok']);
        $this->assertSame('3,26', $claude['remaining']);
        $this->assertSame('Bu ay harcanan', $claude['remaining_label']);
        $this->assertSame('USD', $claude['unit']);
        $this->assertCount(1, $claude['daily']);
        $this->assertSame($today, $claude['daily'][0]['date']);

        $labels = collect($claude['lines'])->pluck('value', 'label')->all();
        $this->assertSame('1.200', $labels['Girdi token']);
        $this->assertSame('450', $labels['Çıktı token']);
        $this->assertSame('300', $labels['Önbellek okuma']);
        $this->assertSame('100', $labels['Önbellek yazma']);

        $spending = $this->actingAs($superadmin)->getJson('/admin/ai-settings/spending');
        $spending->assertOk();
        $spending->assertJsonPath('has_spend_data', true);
        $this->assertEqualsWithDelta(4.505, (float) $spending->json('total_spend_usd'), 0.001);
        $this->assertSame('4,51', $spending->json('total_spend_formatted'));

        Http::assertSent(fn (Request $request): bool => str_starts_with($request->url(), 'https://api.anthropic.com/v1/organizations/cost_report')
            && $request->hasHeader('x-api-key', 'sk-ant-admin01-secret')
            && $request->hasHeader('anthropic-version', '2023-06-01'));
    }

    public function test_superadmin_can_save_and_clear_anthropic_admin_api_key(): void
    {
        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $provider = AiProvider::factory()->create([
            'slug' => 'claude',
            'name' => 'Claude',
            'driver' => AiProvider::DriverAnthropic,
            'balance_format' => AiProvider::BalanceAnthropic,
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => null,
            'api_key' => 'sk-ant-api03-regular-key',
            'admin_api_key' => null,
        ]);
        $provider->models()->create([
            'identifier' => 'claude-3-5-sonnet-latest',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
            'sort_order' => 0,
        ]);

        $this->actingAs($superadmin)->put('/admin/ai-settings/claude', [
            ...$this->payload($provider, ''),
            'admin_api_key' => 'sk-ant-admin01-saved',
        ])->assertRedirect(route('admin.ai-settings.index'));

        $provider->refresh();
        $this->assertSame('sk-ant-admin01-saved', $provider->admin_api_key);
        $this->assertNotSame('sk-ant-admin01-saved', $provider->getRawOriginal('admin_api_key'));

        $this->actingAs($superadmin)->get('/admin/ai-settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('providers', fn ($providers): bool => collect($providers)->firstWhere('slug', 'claude')['has_admin_api_key'] === true
                    && ! array_key_exists('admin_api_key', collect($providers)->firstWhere('slug', 'claude'))));

        $this->actingAs($superadmin)->put('/admin/ai-settings/claude', [
            ...$this->payload($provider, ''),
            'clear_admin_api_key' => true,
        ])->assertRedirect(route('admin.ai-settings.index'));

        $this->assertNull($provider->fresh()->admin_api_key);
    }

    public function test_usage_accepts_custom_datetime_filter_and_returns_hourly_bucket_and_summary(): void
    {
        AiProvider::factory()->create([
            'slug' => 'claude',
            'name' => 'Claude',
            'driver' => AiProvider::DriverAnthropic,
            'balance_format' => AiProvider::BalanceAnthropic,
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => null,
            'api_key' => 'sk-ant-api03-regular-key',
            'admin_api_key' => 'sk-ant-admin01-secret',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'https://api.anthropic.com/v1/organizations/cost_report*' => Http::response([
                'data' => [
                    [
                        'starting_at' => '2026-12-30T10:00:00Z',
                        'ending_at' => '2026-12-30T11:00:00Z',
                        'results' => [['amount' => '150', 'currency' => 'USD']],
                    ],
                ],
                'has_more' => false,
            ]),
            'https://api.anthropic.com/v1/organizations/usage_report/messages*' => Http::response([
                'data' => [],
                'has_more' => false,
            ]),
            '*' => Http::response([], 401),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/usage?preset=custom&from=2026-12-30%2009:00&to=2026-12-30%2018:00');

        $response->assertOk();
        $response->assertJsonPath('range.preset', 'custom');
        $response->assertJsonPath('range.bucket', '1h');
        $response->assertJsonPath('summary.ok_count', 1);
        $response->assertJsonPath('summary.spend_usd_formatted', '1,50');

        Http::assertSent(fn (Request $request): bool => str_starts_with($request->url(), 'https://api.anthropic.com/v1/organizations/cost_report')
            && str_contains($request->url(), 'bucket_width=1h'));
    }

    public function test_anthropic_cost_report_follows_pagination_cursors(): void
    {
        AiProvider::factory()->create([
            'slug' => 'claude',
            'name' => 'Claude',
            'driver' => AiProvider::DriverAnthropic,
            'balance_format' => AiProvider::BalanceAnthropic,
            'base_url' => 'https://api.anthropic.com/v1',
            'balance_url' => null,
            'api_key' => 'sk-ant-api03-regular-key',
            'admin_api_key' => 'sk-ant-admin01-secret',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'https://api.anthropic.com/v1/organizations/cost_report*' => function (Request $request) {
                if (str_contains($request->url(), 'page=cursor-2')) {
                    return Http::response([
                        'data' => [
                            [
                                'starting_at' => '2026-12-15T00:00:00Z',
                                'ending_at' => '2026-12-16T00:00:00Z',
                                'results' => [['amount' => '200', 'currency' => 'USD']],
                            ],
                        ],
                        'has_more' => false,
                        'next_page' => null,
                    ]);
                }

                return Http::response([
                    'data' => [
                        [
                            'starting_at' => '2026-12-01T00:00:00Z',
                            'ending_at' => '2026-12-02T00:00:00Z',
                            'results' => [['amount' => '150', 'currency' => 'USD']],
                        ],
                    ],
                    'has_more' => true,
                    'next_page' => 'cursor-2',
                ]);
            },
            'https://api.anthropic.com/v1/organizations/usage_report/messages*' => Http::response([
                'data' => [],
                'has_more' => false,
            ]),
            '*' => Http::response([], 401),
        ]);

        $superadmin = User::factory()->create(['role' => 'superadmin']);
        $response = $this->actingAs($superadmin)->getJson('/admin/ai-settings/spending?preset=30d');

        $response->assertOk();
        $response->assertJsonPath('range.preset', '30d');
        $claude = collect($response->json('providers'))->firstWhere('slug', 'claude');
        $this->assertIsArray($claude);
        $this->assertTrue($claude['ok']);
        $this->assertSame('3,50', $claude['spend_formatted']);
        $this->assertCount(2, $claude['daily']);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(AiProvider $provider, string $apiKey, bool $clear = false): array
    {
        return [
            'name' => $provider->name,
            'slug' => $provider->slug,
            'driver' => $provider->driver,
            'balance_format' => $provider->balance_format,
            'base_url' => $provider->base_url,
            'balance_url' => $provider->balance_url ?? '',
            'is_enabled' => $provider->is_enabled,
            'api_key' => $apiKey,
            'clear_api_key' => $clear,
            'account_id' => $provider->account_id ?? '',
            'models' => $provider->models()->orderBy('sort_order')->orderBy('id')->get()->map(fn (AiModel $model): array => [
                'id' => $model->id,
                'identifier' => $model->identifier,
                'kind' => $model->kind,
                'is_enabled' => $model->is_enabled,
                'is_default' => $model->is_default,
            ])->all(),
        ];
    }
}
