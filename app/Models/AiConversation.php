<?php

namespace App\Models;

use Database\Factories\AiConversationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class AiConversation extends Model
{
    /** @use HasFactory<AiConversationFactory> */
    use HasFactory;

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'user_id',
        'title',
        'provider_slug',
        'model',
        'archived_at',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'archived_at' => 'datetime',
    ];

    /**
     * Owner of the saved chat.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Messages in the order they were stored.
     */
    public function messages(): HasMany
    {
        return $this->hasMany(AiConversationMessage::class);
    }

    /**
     * Replace the transcript and optionally move the chat into the archive.
     *
     * @param  list<array{role: string, content: string, provider_name?: string|null, model?: string|null}>  $messages
     */
    public function syncTranscript(array $messages, ?string $providerSlug, ?string $model, bool $archive): void
    {
        $title = $this->title;

        if (! filled($title)) {
            foreach ($messages as $message) {
                if (($message['role'] ?? null) !== 'user' || ! is_string($message['content'] ?? null)) {
                    continue;
                }

                $title = Str::limit(trim($message['content']), 80);
                break;
            }
        }

        $this->fill([
            'title' => filled($title) ? $title : 'Sohbet',
            'provider_slug' => filled($providerSlug) ? $providerSlug : null,
            'model' => filled($model) ? $model : null,
            'archived_at' => $archive ? ($this->archived_at ?? now()) : null,
        ])->save();

        $this->messages()->delete();
        $this->messages()->createMany(array_map(function (array $message): array {
            $assistant = $message['role'] === 'assistant';
            $providerName = $message['provider_name'] ?? null;
            $messageModel = $message['model'] ?? null;

            return [
                'role' => $message['role'],
                'content' => $message['content'],
                'provider_name' => $assistant && is_string($providerName) && $providerName !== '' ? $providerName : null,
                'model' => $assistant && is_string($messageModel) && $messageModel !== '' ? $messageModel : null,
            ];
        }, $messages));

        $this->touch();
    }

    public function archive(): void
    {
        if ($this->archived_at !== null) {
            return;
        }

        $this->forceFill(['archived_at' => now()])->save();
    }

    public function restore(): void
    {
        if ($this->archived_at === null) {
            return;
        }

        $this->forceFill(['archived_at' => null])->save();
    }

    /**
     * @return array{id: int, title: string, provider: string|null, model: string|null, archived_at: string|null, updated_at: string|null, message_count: int}
     */
    public function toSummary(): array
    {
        return [
            'id' => $this->id,
            'title' => filled($this->title) ? $this->title : 'Sohbet',
            'provider' => $this->provider_slug,
            'model' => $this->model,
            'archived_at' => $this->archived_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'message_count' => (int) ($this->messages_count ?? $this->messages()->count()),
        ];
    }

    /**
     * @return array{id: int, title: string, provider: string|null, model: string|null, archived_at: string|null, updated_at: string|null, messages: list<array{role: string, content: string, provider_name: string|null, model: string|null}>}
     */
    public function toDetail(): array
    {
        $messages = $this->relationLoaded('messages')
            ? $this->messages
            : $this->messages()->orderBy('id')->get();

        return [
            'id' => $this->id,
            'title' => filled($this->title) ? $this->title : 'Sohbet',
            'provider' => $this->provider_slug,
            'model' => $this->model,
            'archived_at' => $this->archived_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'messages' => $messages->map(fn (AiConversationMessage $message): array => [
                'role' => $message->role,
                'content' => $message->content,
                'provider_name' => $message->provider_name,
                'model' => $message->model,
            ])->values()->all(),
        ];
    }
}
