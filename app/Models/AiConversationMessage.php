<?php

namespace App\Models;

use Database\Factories\AiConversationMessageFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiConversationMessage extends Model
{
    /** @use HasFactory<AiConversationMessageFactory> */
    use HasFactory;

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'ai_conversation_id',
        'role',
        'content',
        'provider_name',
        'model',
    ];

    /**
     * Chat that owns this message.
     */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(AiConversation::class, 'ai_conversation_id');
    }
}
