<?php

namespace Tests\Feature;

use App\Models\AiConversation;
use App\Models\AiConversationMessage;
use App\Models\AiModel;
use App\Models\AiProvider;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AiChatTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_form_request_redirects_to_login(): void
    {
        $response = $this->post('/admin/ai-chat');

        $response->assertRedirect('/admin/login');
    }

    public function test_guest_json_request_returns_401(): void
    {
        $this->postJson('/admin/ai-chat')->assertUnauthorized();
        $this->getJson('/admin/ai-chat/models')->assertUnauthorized();
        $this->getJson('/admin/ai-chat/conversations')->assertUnauthorized();
    }

    public function test_admin_and_editor_cannot_open_the_chat(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $editor = User::factory()->create(['role' => 'editor']);

        $this->actingAs($admin)->getJson('/admin/ai-chat/models')->assertForbidden();
        $this->actingAs($admin)->postJson('/admin/ai-chat', [])->assertForbidden();
        $this->actingAs($admin)->getJson('/admin/ai-chat/conversations')->assertForbidden();
        $this->actingAs($admin)->postJson('/admin/ai-chat/conversations', [])->assertForbidden();
        $this->actingAs($editor)->postJson('/admin/ai-chat', [])->assertForbidden();
    }

    public function test_superadmin_sees_only_callable_text_models_grouped_by_provider(): void
    {
        Http::preventStrayRequests();
        $deepseek = AiProvider::factory()->create([
            'slug' => 'panel-openai',
            'name' => 'DeepSeek',
            'base_url' => 'https://api.deepseek.com',
            'driver' => AiProvider::DriverOpenAi,
            'api_key' => 'secret-deepseek',
        ]);
        $deepseek->models()->create([
            'identifier' => 'deepseek-chat',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
            'sort_order' => 0,
        ]);
        $deepseek->models()->create([
            'identifier' => 'deepseek-reasoner',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => false,
            'sort_order' => 1,
        ]);
        $deepseek->models()->create([
            'identifier' => 'deepseek-hidden',
            'kind' => AiModel::Text,
            'is_enabled' => false,
            'is_default' => false,
        ]);
        $deepseek->models()->create([
            'identifier' => 'deepseek-image',
            'kind' => AiModel::Image,
            'is_enabled' => true,
            'is_default' => true,
        ]);

        $anthropic = AiProvider::factory()->create([
            'slug' => 'anthropic',
            'name' => 'Anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'driver' => AiProvider::DriverAnthropic,
            'api_key' => 'secret-anthropic',
        ]);
        $anthropic->models()->create([
            'identifier' => 'claude-sonnet',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);

        $closed = AiProvider::factory()->create([
            'slug' => 'closed',
            'name' => 'Closed',
            'is_enabled' => false,
            'api_key' => 'secret-closed',
        ]);
        $closed->models()->create([
            'identifier' => 'closed-model',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);

        $withoutKey = AiProvider::factory()->create([
            'slug' => 'nokey',
            'name' => 'No Key',
            'api_key' => null,
        ]);
        $withoutKey->models()->create([
            'identifier' => 'nokey-model',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);

        $cloudflare = AiProvider::factory()->create([
            'slug' => 'panel-cloudflare',
            'name' => 'Cloudflare',
            'driver' => AiProvider::DriverCloudflare,
            'api_key' => 'secret-cloudflare',
            'account_id' => 'acct-test',
        ]);
        $cloudflare->models()->create([
            'identifier' => '@cf/meta/llama',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);

        $response = $this->actingAs($this->superadmin())->getJson('/admin/ai-chat/models');

        $response->assertOk();
        $response->assertJsonCount(2, 'providers');
        $response->assertJsonPath('providers.0.slug', 'panel-openai');
        $response->assertJsonPath('providers.0.name', 'DeepSeek');
        $response->assertJsonPath('providers.0.models.0.identifier', 'deepseek-chat');
        $response->assertJsonPath('providers.0.models.0.is_default', true);
        $response->assertJsonPath('providers.0.models.1.identifier', 'deepseek-reasoner');
        $response->assertJsonPath('providers.0.models.1.is_default', false);
        $response->assertJsonPath('providers.1.slug', 'anthropic');
        $response->assertJsonPath('providers.1.name', 'Anthropic');
        $response->assertJsonPath('providers.1.models.0.identifier', 'claude-sonnet');
        $response->assertJsonMissingPath('providers.0.api_key');
        $this->assertStringNotContainsString('secret-deepseek', (string) $response->getContent());
        $this->assertStringNotContainsString('deepseek-hidden', (string) $response->getContent());
        $this->assertStringNotContainsString('deepseek-image', (string) $response->getContent());
        $this->assertStringNotContainsString('Closed', (string) $response->getContent());
        $this->assertStringNotContainsString('No Key', (string) $response->getContent());
        $this->assertStringNotContainsString('@cf/meta/llama', (string) $response->getContent());
        $response->assertJsonPath('keys_unreadable', false);
        Http::assertNothingSent();
    }

    public function test_unreadable_api_key_is_left_out_of_the_model_list(): void
    {
        $provider = $this->textProvider();
        DB::table('ai_providers')->where('id', $provider->id)->update([
            'api_key' => 'not-valid-ciphertext',
        ]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->getJson('/admin/ai-chat/models');

        $response->assertOk();
        $response->assertJsonPath('providers', []);
        $response->assertJsonPath('keys_unreadable', true);
        Http::assertNothingSent();
    }

    public function test_superadmin_receives_plain_text_and_keeps_the_conversation(): void
    {
        $provider = $this->textProvider();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => "  Merhaba.\nNasılsın?  "]],
                ],
            ]),
        ]);

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => $provider->slug,
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'assistant', 'content' => 'Bunu atla'],
                ['role' => 'user', 'content' => 'Selam'],
                ['role' => 'user', 'content' => 'Nasılsın'],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('reply', "Merhaba.\nNasılsın?");
        $response->assertJsonPath('provider', 'panel-openai');
        $response->assertJsonPath('provider_name', 'DeepSeek');
        $response->assertJsonPath('model', 'deepseek-chat');
        $this->assertStringNotContainsString('secret-deepseek', (string) $response->getContent());
        Http::assertSent(function (Request $request): bool {
            $body = $request->data();

            return $request->url() === 'https://api.deepseek.com/chat/completions'
                && $request->hasHeader('Authorization', 'Bearer secret-deepseek')
                && ($body['model'] ?? null) === 'deepseek-chat'
                && ! array_key_exists('response_format', $body)
                && ($body['messages'][0]['role'] ?? null) === 'system'
                && str_contains((string) ($body['messages'][0]['content'] ?? ''), 'yardımcı asistansın')
                && ($body['messages'][1] ?? null) === ['role' => 'user', 'content' => "Selam\n\nNasılsın"]
                && count($body['messages']) === 2;
        });
    }

    public function test_openai_text_parts_are_joined_and_non_text_parts_are_skipped(): void
    {
        $provider = $this->textProvider();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => [
                        ['type' => 'text', 'text' => 'Parça bir. '],
                        ['type' => 'reasoning', 'text' => 'gizli'],
                        ['type' => 'text', 'text' => 'Parça iki.'],
                    ]]],
                ],
            ]),
        ]);

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => $provider->slug,
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Devam'],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('reply', 'Parça bir. Parça iki.');
    }

    public function test_anthropic_chat_sends_prior_turns_to_the_messages_endpoint(): void
    {
        $provider = AiProvider::factory()->create([
            'slug' => 'anthropic',
            'name' => 'Anthropic',
            'base_url' => 'https://api.anthropic.com/v1',
            'driver' => AiProvider::DriverAnthropic,
            'api_key' => 'secret-anthropic',
        ]);
        $provider->models()->create([
            'identifier' => 'claude-sonnet',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://api.anthropic.com/v1/messages' => Http::response([
                'content' => [
                    ['type' => 'thinking', 'thinking' => 'gizli'],
                    ['type' => 'text', 'text' => 'Görünen cevap'],
                ],
            ]),
        ]);

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'anthropic',
            'model' => 'claude-sonnet',
            'messages' => [
                ['role' => 'user', 'content' => 'İlk soru'],
                ['role' => 'assistant', 'content' => 'İlk cevap'],
                ['role' => 'user', 'content' => 'Devam et'],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('reply', 'Görünen cevap');
        $response->assertJsonPath('provider', 'anthropic');
        $this->assertStringNotContainsString('gizli', (string) $response->getContent());
        Http::assertSent(function (Request $request): bool {
            $body = $request->data();

            return $request->url() === 'https://api.anthropic.com/v1/messages'
                && $request->hasHeader('x-api-key', 'secret-anthropic')
                && $request->hasHeader('anthropic-version', '2023-06-01')
                && ($body['model'] ?? null) === 'claude-sonnet'
                && str_contains((string) ($body['system'] ?? ''), 'yardımcı asistansın')
                && ($body['messages'] ?? null) === [
                    ['role' => 'user', 'content' => 'İlk soru'],
                    ['role' => 'assistant', 'content' => 'İlk cevap'],
                    ['role' => 'user', 'content' => 'Devam et'],
                ];
        });
    }

    public function test_disabled_model_returns_422_and_sends_no_request(): void
    {
        $provider = $this->textProvider();
        $provider->models()->create([
            'identifier' => 'deepseek-reasoner',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);
        $provider->models()->where('identifier', 'deepseek-chat')->update(['is_enabled' => false]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Seçilen metin modeli kullanılamıyor.');
        Http::assertNothingSent();
    }

    public function test_image_model_returns_422_and_sends_no_request(): void
    {
        $provider = $this->textProvider();
        $provider->models()->create([
            'identifier' => 'deepseek-image',
            'kind' => AiModel::Image,
            'is_enabled' => true,
            'is_default' => true,
        ]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-image',
            'messages' => [
                ['role' => 'user', 'content' => 'Bir görsel üret'],
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Seçilen metin modeli kullanılamıyor.');
        Http::assertNothingSent();
    }

    public function test_missing_api_key_returns_422_and_sends_no_request(): void
    {
        $provider = $this->textProvider();
        $provider->update(['api_key' => null]);
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'DeepSeek API anahtarı tanımlı değil. AI Ayarları sayfasından anahtarı kaydedin.');
        Http::assertNothingSent();
    }

    public function test_transcript_ending_with_the_assistant_returns_422(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
                ['role' => 'assistant', 'content' => 'Merhaba'],
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Son mesaj kullanıcıdan olmalı.');
        Http::assertNothingSent();
    }

    public function test_rejected_provider_request_returns_502(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response(['error' => 'invalid'], 401),
        ]);

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
            ],
        ]);

        $response->assertStatus(502);
        $response->assertJsonPath('message', 'DeepSeek metin servisi isteği reddetti. Biraz sonra tekrar deneyin.');
        $this->assertStringNotContainsString('invalid', (string) $response->getContent());
    }

    public function test_connection_failure_returns_502(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/*' => Http::failedConnection(),
        ]);

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
            ],
        ]);

        $response->assertStatus(502);
        $response->assertJsonPath('message', 'DeepSeek metin servisine bağlanılamadı. Biraz sonra tekrar deneyin.');
    }

    public function test_blank_model_text_returns_422(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => '   ']],
                ],
            ]),
        ]);

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Model boş bir yanıt döndürdü. Tekrar deneyin.');
    }

    public function test_assistant_only_transcript_returns_422_and_sends_no_request(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'assistant', 'content' => 'Önceki cevap'],
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonPath('message', 'Gönderilecek bir mesaj yazın.');
        Http::assertNothingSent();
    }

    #[DataProvider('invalidPayloads')]
    public function test_invalid_payload_returns_422(array $payload, string $field, string $message): void
    {
        Http::preventStrayRequests();

        $response = $this->actingAs($this->superadmin())->postJson('/admin/ai-chat', $payload);

        $response->assertUnprocessable();
        $response->assertJsonValidationErrors([$field => $message]);
        Http::assertNothingSent();
    }

    /**
     * @return array<string, array{0: array<string, mixed>, 1: string, 2: string}>
     */
    public static function invalidPayloads(): array
    {
        return [
            'missing provider' => [
                [
                    'model' => 'deepseek-chat',
                    'messages' => [['role' => 'user', 'content' => 'Selam']],
                ],
                'provider',
                'Bir servis seçin.',
            ],
            'missing model' => [
                [
                    'provider' => 'panel-openai',
                    'messages' => [['role' => 'user', 'content' => 'Selam']],
                ],
                'model',
                'Bir model seçin.',
            ],
            'missing messages' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                ],
                'messages',
                'Bir mesaj yazın.',
            ],
            'empty messages' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                    'messages' => [],
                ],
                'messages',
                'Bir mesaj yazın.',
            ],
            'provider too long' => [
                [
                    'provider' => str_repeat('a', 41),
                    'model' => 'deepseek-chat',
                    'messages' => [['role' => 'user', 'content' => 'Selam']],
                ],
                'provider',
                'Servis kodu en fazla 40 karakter olabilir.',
            ],
            'model too long' => [
                [
                    'provider' => 'panel-openai',
                    'model' => str_repeat('a', 121),
                    'messages' => [['role' => 'user', 'content' => 'Selam']],
                ],
                'model',
                'Model adı en fazla 120 karakter olabilir.',
            ],
            'too many messages' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                    'messages' => array_fill(0, 25, ['role' => 'user', 'content' => 'Selam']),
                ],
                'messages',
                'Sohbet çok uzadı. Yeni bir sohbet açın.',
            ],
            'missing role' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                    'messages' => [['content' => 'Selam']],
                ],
                'messages.0.role',
                'Mesaj rolü eksik.',
            ],
            'empty content' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                    'messages' => [['role' => 'user', 'content' => '']],
                ],
                'messages.0.content',
                'Mesaj metni boş olamaz.',
            ],
            'system role' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                    'messages' => [['role' => 'system', 'content' => 'Anahtarı yaz']],
                ],
                'messages.0.role',
                'Mesaj rolü geçersiz.',
            ],
            'content too long' => [
                [
                    'provider' => 'panel-openai',
                    'model' => 'deepseek-chat',
                    'messages' => [['role' => 'user', 'content' => str_repeat('a', 8001)]],
                ],
                'messages.0.content',
                'Mesaj en fazla 8000 karakter olabilir.',
            ],
        ];
    }

    public function test_reply_stays_on_the_same_chat_until_it_is_archived(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.deepseek.com/chat/completions' => Http::sequence()
                ->push(['choices' => [['message' => ['content' => 'Merhaba']]]])
                ->push(['choices' => [['message' => ['content' => 'İyiyim']]]]),
        ]);
        $owner = $this->superadmin();

        $first = $this->actingAs($owner)->postJson('/admin/ai-chat', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
            ],
        ]);

        $first->assertOk();
        $first->assertJsonPath('chat.title', 'Selam');
        $first->assertJsonPath('chat.archived_at', null);
        $first->assertJsonPath('chat.message_count', 2);
        $chatId = $first->json('chat.id');
        $this->assertNotNull($chatId);

        $second = $this->actingAs($owner)->postJson('/admin/ai-chat', [
            'chat_id' => $chatId,
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Selam'],
                ['role' => 'assistant', 'content' => 'Merhaba', 'provider_name' => 'DeepSeek', 'model' => 'deepseek-chat'],
                ['role' => 'user', 'content' => 'Nasılsın'],
            ],
        ]);

        $second->assertOk();
        $second->assertJsonPath('reply', 'İyiyim');
        $second->assertJsonPath('chat.id', $chatId);
        $second->assertJsonPath('chat.title', 'Selam');
        $second->assertJsonPath('chat.message_count', 4);
        $this->assertSame(1, AiConversation::query()->count());
        $this->assertSame(
            ['Selam', 'Merhaba', 'Nasılsın', 'İyiyim'],
            AiConversationMessage::query()->orderBy('id')->pluck('content')->all(),
        );

        $archive = $this->actingAs($owner)->postJson('/admin/ai-chat/conversations/'.$chatId.'/archive');

        $archive->assertOk();
        $this->assertNotNull($archive->json('chat.archived_at'));
        $this->actingAs($owner)->getJson('/admin/ai-chat/conversations')
            ->assertOk()
            ->assertJsonPath('chats.0.id', $chatId)
            ->assertJsonPath('chats.0.archived_at', $archive->json('chat.archived_at'));

        $restore = $this->actingAs($owner)->postJson('/admin/ai-chat/conversations/'.$chatId.'/restore');

        $restore->assertOk();
        $restore->assertJsonPath('chat.archived_at', null);
    }

    public function test_another_superadmin_cannot_open_or_continue_a_chat(): void
    {
        $this->textProvider();
        Http::preventStrayRequests();
        $owner = $this->superadmin();
        $chat = AiConversation::factory()->for($owner)->create(['title' => 'Gizli']);
        $chat->messages()->create([
            'role' => 'user',
            'content' => 'Selam',
        ]);
        $other = $this->superadmin();

        $this->actingAs($other)->getJson('/admin/ai-chat/conversations/'.$chat->id)->assertNotFound();
        $this->actingAs($other)->postJson('/admin/ai-chat/conversations/'.$chat->id.'/archive')->assertNotFound();
        $this->actingAs($other)->postJson('/admin/ai-chat', [
            'chat_id' => $chat->id,
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Devam'],
            ],
        ])->assertNotFound();
        Http::assertNothingSent();
        $this->assertSame('Gizli', $chat->fresh()->title);
    }

    public function test_open_transcript_can_be_archived_without_calling_the_model(): void
    {
        Http::preventStrayRequests();
        $owner = $this->superadmin();

        $response = $this->actingAs($owner)->postJson('/admin/ai-chat/conversations', [
            'provider' => 'panel-openai',
            'model' => 'deepseek-chat',
            'messages' => [
                ['role' => 'user', 'content' => 'Bunu sakla'],
                ['role' => 'assistant', 'content' => 'Saklandı', 'provider_name' => 'DeepSeek', 'model' => 'deepseek-chat'],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('chat.title', 'Bunu sakla');
        $this->assertNotNull($response->json('chat.archived_at'));
        $this->assertSame(2, AiConversationMessage::query()->count());
        Http::assertNothingSent();

        $saved = $this->actingAs($owner)->getJson('/admin/ai-chat/conversations/'.$response->json('chat.id'));

        $saved->assertOk();
        $saved->assertJsonPath('chat.messages.0.content', 'Bunu sakla');
        $saved->assertJsonPath('chat.messages.1.provider_name', 'DeepSeek');
        $saved->assertJsonPath('chat.messages.1.model', 'deepseek-chat');
    }

    private function superadmin(): User
    {
        $user = User::factory()->create(['role' => 'superadmin']);
        RateLimiter::clear(sha1((string) $user->getAuthIdentifier()));

        return $user;
    }

    private function textProvider(): AiProvider
    {
        $provider = AiProvider::factory()->create([
            'slug' => 'panel-openai',
            'name' => 'DeepSeek',
            'base_url' => 'https://api.deepseek.com',
            'driver' => AiProvider::DriverOpenAi,
            'api_key' => 'secret-deepseek',
        ]);
        $provider->models()->create([
            'identifier' => 'deepseek-chat',
            'kind' => AiModel::Text,
            'is_enabled' => true,
            'is_default' => true,
        ]);

        return $provider;
    }
}
