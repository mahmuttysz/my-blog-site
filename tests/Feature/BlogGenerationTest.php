<?php

namespace Tests\Feature;

use App\Models\AiModel;
use App\Models\AiProvider;
use App\Models\Blog;
use App\Models\User;
use Database\Seeders\PortfolioSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class BlogGenerationTest extends TestCase
{
    use RefreshDatabase;

    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PortfolioSeeder::class);
        $this->admin = User::where('email', 'admin@mahmuttuysuz.net')->firstOrFail();
        RateLimiter::clear(sha1((string) $this->admin->getAuthIdentifier()));
    }

    public function test_guest_form_request_redirects_to_login(): void
    {
        $response = $this->post('/admin/blogs/generate/topic');

        $response->assertRedirect('/admin/login');
    }

    public function test_guest_json_request_returns_401(): void
    {
        $response = $this->postJson('/admin/blogs/generate/topic');

        $response->assertUnauthorized();
    }

    #[DataProvider('invalidPayloads')]
    public function test_invalid_payload_returns_422(string $path, array $payload, string $field, string $message): void
    {
        Http::preventStrayRequests();
        $this->actingAs($this->admin);

        $response = $this->postJson($path, $payload);

        $response->assertUnprocessable();
        $response->assertJsonPath('errors.'.$field.'.0', $message);
        Http::assertNothingSent();
    }

    public function test_topic_suggestion_returns_a_topic_and_includes_removed_titles(): void
    {
        $this->configureProviders();
        Http::preventStrayRequests();
        $removed = Blog::query()->where('title_tr', 'Yazılım 101: Clean Code ve Sürdürülebilir Mimari')->firstOrFail();
        $removed->delete();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response($this->deepSeek([
                'topic' => 'Kuyruklar neden sessizce birikir',
                'angle' => 'Mevcut yazılar dağıtımı anlatıyor, kuyruk hatalarını anlatmıyor.',
            ])),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic', [
            'hint' => 'Laravel kuyrukları',
        ]);

        $response->assertOk();
        $response->assertJsonPath('topic', 'Kuyruklar neden sessizce birikir');
        $response->assertJsonPath('angle', 'Mevcut yazılar dağıtımı anlatıyor, kuyruk hatalarını anlatmıyor.');
        Http::assertSent(function (Request $request) use ($removed): bool {
            $body = $request->data();
            $prompt = $body['messages'][1]['content'] ?? '';

            return $request->url() === 'https://api.deepseek.com/chat/completions'
                && $request->hasHeader('Authorization', 'Bearer test-deepseek')
                && ($body['model'] ?? null) === 'deepseek-chat'
                && ($body['response_format']['type'] ?? null) === 'json_object'
                && str_contains($prompt, 'Laravel kuyrukları')
                && str_contains($prompt, 'Mahmut Tüysüz')
                && str_contains($prompt, 'DevOps 102: CI/CD Süreçleri ve Otomasyon Rehberi')
                && str_contains($prompt, $removed->title_tr);
        });
    }

    public function test_missing_deepseek_key_returns_422_and_sends_no_request(): void
    {
        $this->configureProviders();
        AiProvider::query()->where('slug', 'deepseek')->firstOrFail()->update(['api_key' => null]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic');

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'DeepSeek API anahtarı tanımlı değil. AI Ayarları sayfasından anahtarı kaydedin.');
        Http::assertNothingSent();
    }

    public function test_deepseek_connection_failure_returns_502(): void
    {
        $this->configureProviders();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/*' => Http::failedConnection(),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic');

        $response->assertStatus(502);
        $response->assertJsonPath('message', 'DeepSeek metin servisine bağlanılamadı. Biraz sonra tekrar deneyin.');
    }

    public function test_invalid_model_json_returns_422(): void
    {
        $this->configureProviders();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => 'bu json değil']],
                ],
            ]),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic');

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Model geçerli bir yanıt döndürmedi. Tekrar deneyin.');
    }

    public function test_article_returns_bilingual_draft_for_the_requested_topic(): void
    {
        $this->configureProviders();
        Http::preventStrayRequests();
        $article = $this->articlePayload();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response($this->deepSeek($article)),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/article', [
            'topic' => 'Kuyruklar neden sessizce birikir',
            'angle' => 'Başarısız işler görünür olmalı.',
        ]);

        $response->assertOk();
        $response->assertJsonPath('title_tr', $article['title_tr']);
        $response->assertJsonPath('title_en', $article['title_en']);
        $response->assertJsonPath('content_tr', $article['content_tr']);
        $response->assertJsonPath('tags.0', 'Laravel');
        Http::assertSent(function (Request $request): bool {
            $prompt = $request->data()['messages'][1]['content'] ?? '';

            return str_contains($prompt, 'Kuyruklar neden sessizce birikir')
                && str_contains($prompt, 'Başarısız işler görünür olmalı.')
                && str_contains($prompt, 'DevOps 102: CI/CD Süreçleri ve Otomasyon Rehberi');
        });
    }

    public function test_short_article_returns_422(): void
    {
        $this->configureProviders();
        Http::preventStrayRequests();
        $article = $this->articlePayload();
        $article['content_tr'] = 'Çok kısa.';
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response($this->deepSeek($article)),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/article', [
            'topic' => 'Kuyruklar neden sessizce birikir',
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Model yazıyı çok kısa veya çok uzun döndürdü. Tekrar deneyin.');
    }

    public function test_cover_stores_a_public_image_for_the_title(): void
    {
        $this->configureProviders();
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'https://openrouter.ai/api/v1/images' => Http::response([
                'data' => [[
                    'b64_json' => self::PNG,
                    'media_type' => 'image/png',
                ]],
            ]),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'summary' => 'Başarısız işlerin yeniden denenmesi.',
            'content' => 'Kuyruk dolduğunda başarısız iş görünür kalır ve yeniden denenir.',
        ]);

        $response->assertOk();
        $response->assertJsonPath('model', 'black-forest-labs/flux.2-klein-4b');
        $cover = $response->json('cover_image');
        $this->assertIsString($cover);
        $this->assertMatchesRegularExpression('#/storage/uploads/blogs/[0-9a-fA-F-]{36}\.(jpg|png|webp|gif)$#', $cover);
        $path = Str::after($cover, '/storage/');
        Storage::disk('public')->assertExists($path);
        $this->assertNotFalse(getimagesizefromstring(Storage::disk('public')->get($path)));
        Http::assertSent(function (Request $request): bool {
            $body = $request->data();

            return $request->url() === 'https://openrouter.ai/api/v1/images'
                && $request->hasHeader('Authorization', 'Bearer test-openrouter')
                && ($body['model'] ?? null) === 'black-forest-labs/flux.2-klein-4b'
                && ($body['aspect_ratio'] ?? null) === '16:9'
                && str_contains((string) ($body['prompt'] ?? ''), 'Kuyruklar neden sessizce birikir')
                && str_contains((string) ($body['prompt'] ?? ''), 'başarısız iş görünür kalır');
        });
    }

    public function test_cloudflare_cover_stores_a_public_image_and_skips_openrouter(): void
    {
        $this->configureProviders();
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'api.cloudflare.com/*' => Http::response([
                'success' => true,
                'result' => ['image' => self::PNG],
            ]),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'summary' => 'Başarısız işlerin yeniden denenmesi.',
            'content' => 'Kuyruk dolduğunda başarısız iş görünür kalır ve yeniden denenir.',
            'provider' => 'cloudflare',
        ]);

        $response->assertOk();
        $response->assertJsonPath('provider', 'cloudflare');
        $response->assertJsonPath('model', '@cf/black-forest-labs/flux-2-klein-4b');
        $cover = $response->json('cover_image');
        $this->assertIsString($cover);
        Storage::disk('public')->assertExists(Str::after($cover, '/storage/'));
        Http::assertSent(function (Request $request): bool {
            $prompt = collect($request->data())->firstWhere('name', 'prompt')['contents'] ?? '';

            return $request->url() === 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/run/@cf/black-forest-labs/flux-2-klein-4b'
                && $request->hasHeader('Authorization', 'Bearer test-cloudflare')
                && str_contains($prompt, 'Kuyruklar neden sessizce birikir')
                && str_contains($prompt, 'başarısız iş görünür kalır');
        });
        Http::assertNotSent(fn (Request $request): bool => str_contains($request->url(), 'openrouter.ai'));
    }

    public function test_older_cloudflare_image_models_post_json_and_accept_raw_bytes(): void
    {
        $this->configureProviders();
        $cloudflare = AiProvider::query()->where('slug', 'cloudflare')->firstOrFail();
        $cloudflare->models()->create([
            'identifier' => '@cf/bytedance/stable-diffusion-xl-lightning',
            'kind' => 'image',
            'is_enabled' => true,
            'is_default' => false,
            'sort_order' => 5,
        ]);
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'api.cloudflare.com/*' => Http::response(base64_decode(self::PNG), 200, ['Content-Type' => 'image/png']),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'provider' => 'cloudflare',
            'model' => '@cf/bytedance/stable-diffusion-xl-lightning',
        ]);

        $response->assertOk();
        $response->assertJsonPath('model', '@cf/bytedance/stable-diffusion-xl-lightning');
        Http::assertSent(function (Request $request): bool {
            return str_contains($request->url(), '/ai/run/@cf/bytedance/stable-diffusion-xl-lightning')
                && ! $request->isMultipart()
                && is_string($request->data()['prompt'] ?? null)
                && ($request->data()['width'] ?? null) === 1024
                && ($request->data()['height'] ?? null) === 576;
        });
    }

    public function test_anthropic_provider_cannot_generate_a_cover(): void
    {
        $provider = AiProvider::factory()->create([
            'slug' => 'anthropic',
            'name' => 'Anthropic',
            'driver' => 'anthropic',
            'balance_format' => 'anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'api_key' => 'anthropic-secret',
        ]);
        $provider->models()->create([
            'identifier' => 'claude-image',
            'kind' => 'image',
            'is_enabled' => true,
            'is_default' => true,
            'sort_order' => 0,
        ]);
        Http::preventStrayRequests();
        Http::fake();

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'provider' => 'anthropic',
            'model' => 'claude-image',
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Anthropic görsel üretimi için OpenAI uyumlu veya Cloudflare protokolü kullanmalı.');
        Http::assertNothingSent();
    }

    public function test_missing_cloudflare_account_returns_422_and_sends_no_request(): void
    {
        $this->configureProviders();
        AiProvider::query()->where('slug', 'cloudflare')->firstOrFail()->update([
            'api_key' => null,
            'account_id' => null,
        ]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'provider' => 'cloudflare',
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Cloudflare hesabı tanımlı değil. AI Ayarları sayfasından hesap kimliği ve API anahtarını kaydedin.');
        Http::assertNothingSent();
    }

    public function test_cover_retries_without_optional_parameters_after_400(): void
    {
        $this->configureProviders();
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'https://openrouter.ai/api/v1/images' => Http::sequence()
                ->push(['error' => 'unsupported parameter'], 400)
                ->push([
                    'data' => [[
                        'b64_json' => self::PNG,
                        'media_type' => 'image/png',
                    ]],
                ], 200),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
        ]);

        $response->assertOk();
        Http::assertSentInOrder([
            function (Request $request): bool {
                return array_key_exists('aspect_ratio', $request->data());
            },
            function (Request $request): bool {
                $body = $request->data();

                return ! array_key_exists('aspect_ratio', $body)
                    && ! array_key_exists('output_format', $body)
                    && ($body['model'] ?? null) === 'black-forest-labs/flux.2-klein-4b';
            },
        ]);
    }

    public function test_cover_rejects_unreadable_bytes_with_422(): void
    {
        $this->configureProviders();
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'https://openrouter.ai/api/v1/images' => Http::response([
                'data' => [[
                    'b64_json' => base64_encode('not-an-image'),
                    'media_type' => 'text/plain',
                ]],
            ]),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Kapak görseli okunamadı. Tekrar deneyin.');
        $this->assertSame([], Storage::disk('public')->allFiles('uploads/blogs'));
    }

    public function test_openrouter_failure_returns_502_and_stores_no_file(): void
    {
        $this->configureProviders();
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'https://openrouter.ai/api/v1/images' => Http::response(['error' => 'unavailable'], 500),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
        ]);

        $response->assertStatus(502);
        $response->assertJsonPath('message', 'OpenRouter kapak görseli üretilemedi. Biraz sonra tekrar deneyin.');
        $this->assertSame([], Storage::disk('public')->allFiles('uploads/blogs'));
    }

    public function test_missing_openrouter_key_returns_422_and_sends_no_request(): void
    {
        $this->configureProviders();
        AiProvider::query()->where('slug', 'openrouter')->firstOrFail()->update(['api_key' => null]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'provider' => 'openrouter',
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'OpenRouter API anahtarı tanımlı değil. AI Ayarları sayfasından anahtarı kaydedin.');
        Http::assertNothingSent();
    }

    /**
     * @return array<string, array{0: string, 1: array<string, string>, 2: string, 3: string}>
     */
    public static function invalidPayloads(): array
    {
        return [
            'hint too long' => [
                '/admin/blogs/generate/topic',
                ['hint' => str_repeat('a', 501)],
                'hint',
                'Yönlendirme en fazla 500 karakter olabilir.',
            ],
            'article topic missing' => [
                '/admin/blogs/generate/article',
                [],
                'topic',
                'Makale için bir konu yazın.',
            ],
            'article topic too long' => [
                '/admin/blogs/generate/article',
                ['topic' => str_repeat('a', 301)],
                'topic',
                'Konu en fazla 300 karakter olabilir.',
            ],
            'article angle too long' => [
                '/admin/blogs/generate/article',
                ['topic' => 'Kuyruklar', 'angle' => str_repeat('a', 501)],
                'angle',
                'Açı en fazla 500 karakter olabilir.',
            ],
            'cover title missing' => [
                '/admin/blogs/generate/cover',
                [],
                'title',
                'Kapak için bir başlık yazın.',
            ],
            'cover title too long' => [
                '/admin/blogs/generate/cover',
                ['title' => str_repeat('a', 256)],
                'title',
                'Başlık en fazla 255 karakter olabilir.',
            ],
            'cover summary too long' => [
                '/admin/blogs/generate/cover',
                ['title' => 'Kuyruklar', 'summary' => str_repeat('a', 1001)],
                'summary',
                'Özet en fazla 1000 karakter olabilir.',
            ],
            'cover content too long' => [
                '/admin/blogs/generate/cover',
                ['title' => 'Kuyruklar', 'content' => str_repeat('a', 20001)],
                'content',
                'Yazı metni kapak için en fazla 20000 karakter olabilir.',
            ],
            'cover provider is unknown' => [
                '/admin/blogs/generate/cover',
                ['title' => 'Kuyruklar', 'provider' => 'pro'],
                'provider',
                'Seçilen görsel servisi kullanılamıyor.',
            ],
        ];
    }

    public function test_selected_deepseek_model_is_sent(): void
    {
        $this->configureProviders();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response($this->deepSeek([
                'topic' => 'Kuyruklar neden sessizce birikir',
                'angle' => 'Hata görünür kalır.',
            ])),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic', [
            'model' => 'deepseek-flash',
        ]);

        $response->assertOk();
        $response->assertJsonPath('model', 'deepseek-flash');
        Http::assertSent(fn (Request $request): bool => ($request->data()['model'] ?? null) === 'deepseek-flash');
    }

    public function test_disabled_image_model_returns_422_and_sends_no_request(): void
    {
        $this->configureProviders();
        AiModel::query()->where('identifier', 'black-forest-labs/flux.2-klein-pro')->update(['is_enabled' => false]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'provider' => 'openrouter',
            'model' => 'black-forest-labs/flux.2-klein-pro',
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Seçilen görsel modeli kullanılamıyor.');
        Http::assertNothingSent();
    }

    public function test_disabled_openrouter_uses_the_next_configured_image_provider(): void
    {
        $this->configureProviders();
        AiProvider::query()->where('slug', 'openrouter')->update(['is_enabled' => false]);
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'api.cloudflare.com/*' => Http::response([
                'success' => true,
                'result' => ['image' => self::PNG],
            ]),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
        ]);

        $response->assertOk();
        $response->assertJsonPath('provider', 'cloudflare');
        $response->assertJsonPath('model', '@cf/black-forest-labs/flux-2-klein-4b');
        Http::assertNotSent(fn (Request $request): bool => str_contains($request->url(), 'openrouter.ai'));
    }

    public function test_selected_openrouter_model_is_sent(): void
    {
        $this->configureProviders();
        Storage::fake('public');
        Http::preventStrayRequests();
        Http::fake([
            'https://openrouter.ai/api/v1/images' => Http::response([
                'data' => [[
                    'b64_json' => self::PNG,
                    'media_type' => 'image/png',
                ]],
            ]),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/cover', [
            'title' => 'Kuyruklar neden sessizce birikir',
            'provider' => 'openrouter',
            'model' => 'black-forest-labs/flux.2-klein-pro',
        ]);

        $response->assertOk();
        $response->assertJsonPath('model', 'black-forest-labs/flux.2-klein-pro');
        Http::assertSent(fn (Request $request): bool => ($request->data()['model'] ?? null) === 'black-forest-labs/flux.2-klein-pro');
    }

    public function test_custom_text_provider_is_called_at_its_base_url(): void
    {
        $this->configureProviders();
        $provider = AiProvider::factory()->create([
            'slug' => 'groq',
            'name' => 'Groq',
            'driver' => 'openai',
            'balance_format' => 'none',
            'base_url' => 'https://api.groq.com/openai/v1',
            'api_key' => 'groq-secret',
            'is_enabled' => true,
        ]);
        $provider->models()->create([
            'identifier' => 'llama-test',
            'kind' => 'text',
            'is_enabled' => true,
            'is_default' => true,
            'sort_order' => 0,
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response($this->deepSeek([
                'topic' => 'Kuyruklar neden sessizce birikir',
                'angle' => 'Hata görünür kalır.',
            ])),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic', [
            'provider' => 'groq',
            'model' => 'llama-test',
        ]);

        $response->assertOk();
        $response->assertJsonPath('model', 'llama-test');
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.groq.com/openai/v1/chat/completions'
            && $request->hasHeader('Authorization', 'Bearer groq-secret')
            && ($request->data()['model'] ?? null) === 'llama-test');
    }

    public function test_anthropic_text_provider_uses_messages_endpoint(): void
    {
        $provider = AiProvider::factory()->create([
            'slug' => 'anthropic',
            'name' => 'Anthropic',
            'driver' => 'anthropic',
            'balance_format' => 'anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'api_key' => 'anthropic-secret',
            'is_enabled' => true,
        ]);
        $provider->models()->create([
            'identifier' => 'claude-3-5-sonnet-latest',
            'kind' => 'text',
            'is_enabled' => true,
            'is_default' => true,
            'sort_order' => 0,
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.anthropic.com/v1/messages' => Http::response($this->anthropic([
                'topic' => 'Kuyruklar neden sessizce birikir',
                'angle' => 'Hata görünür kalır.',
            ])),
        ]);

        $response = $this->actingAs($this->admin)->postJson('/admin/blogs/generate/topic', [
            'provider' => 'anthropic',
            'model' => 'claude-3-5-sonnet-latest',
        ]);

        $response->assertOk();
        $response->assertJsonPath('model', 'claude-3-5-sonnet-latest');
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.anthropic.com/v1/messages'
            && $request->hasHeader('x-api-key', 'anthropic-secret')
            && $request->hasHeader('anthropic-version', '2023-06-01')
            && ($request->data()['model'] ?? null) === 'claude-3-5-sonnet-latest');
    }

    private function configureProviders(): void
    {
        AiProvider::query()->where('slug', 'deepseek')->firstOrFail()->update([
            'api_key' => 'test-deepseek',
            'is_enabled' => true,
        ]);
        AiProvider::query()->where('slug', 'openrouter')->firstOrFail()->update([
            'api_key' => 'test-openrouter',
            'is_enabled' => true,
        ]);
        AiProvider::query()->where('slug', 'cloudflare')->firstOrFail()->update([
            'api_key' => 'test-cloudflare',
            'account_id' => 'acct-test',
            'is_enabled' => true,
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function deepSeek(array $data): array
    {
        return [
            'choices' => [
                ['message' => ['content' => json_encode($data, JSON_UNESCAPED_UNICODE)]],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function anthropic(array $data): array
    {
        return [
            'content' => [
                ['type' => 'text', 'text' => json_encode($data, JSON_UNESCAPED_UNICODE)],
            ],
        ];
    }

    /**
     * @return array{title_tr: string, title_en: string, summary_tr: string, summary_en: string, content_tr: string, content_en: string, tags: list<string>}
     */
    private function articlePayload(): array
    {
        $paragraph = 'Kuyrukta kalan iş, hata olunca yeniden denenmelidir. ';

        return [
            'title_tr' => 'Kuyruklar neden sessizce birikir',
            'title_en' => 'Why queues fail quietly',
            'summary_tr' => 'Başarısız işler görünür olmadığında kuyruk dolar ve kimse fark etmez.',
            'summary_en' => 'A queue fills up when failed jobs stay invisible and nobody notices.',
            'content_tr' => trim(str_repeat($paragraph, 20)),
            'content_en' => trim(str_repeat('A failed job should be visible before the queue fills up. ', 20)),
            'tags' => ['Laravel', 'Queues'],
        ];
    }
}
