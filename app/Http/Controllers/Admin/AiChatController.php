<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\BlogGenerationException;
use App\Http\Controllers\Controller;
use App\Models\AiConversation;
use App\Services\Ai\AiCatalog;
use App\Services\Ai\AiChat;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AiChatController extends Controller
{
    /**
     * List the text models a super admin can talk to.
     */
    public function models(AiCatalog $catalog): JsonResponse
    {
        return response()->json([
            'providers' => $catalog->chatProviders(),
            'keys_unreadable' => $catalog->hasUnreadableChatKeys(),
        ]);
    }

    /**
     * Send the current conversation to the selected model.
     */
    public function store(Request $request, AiChat $chat): JsonResponse
    {
        $validated = $request->validate([
            'chat_id' => ['nullable', 'integer'],
            'provider' => ['required', 'string', 'max:40'],
            'model' => ['required', 'string', 'max:120'],
            'messages' => ['required', 'array', 'min:1', 'max:24'],
            'messages.*.role' => ['required', 'string', Rule::in(['user', 'assistant'])],
            'messages.*.content' => ['required', 'string', 'max:8000'],
            'messages.*.provider_name' => ['nullable', 'string', 'max:120'],
            'messages.*.model' => ['nullable', 'string', 'max:120'],
        ], [
            'provider.required' => 'Bir servis seçin.',
            'provider.max' => 'Servis kodu en fazla 40 karakter olabilir.',
            'model.required' => 'Bir model seçin.',
            'model.max' => 'Model adı en fazla 120 karakter olabilir.',
            'messages.required' => 'Bir mesaj yazın.',
            'messages.array' => 'Mesajlar okunamadı.',
            'messages.min' => 'Bir mesaj yazın.',
            'messages.max' => 'Sohbet çok uzadı. Yeni bir sohbet açın.',
            'messages.*.role.required' => 'Mesaj rolü eksik.',
            'messages.*.role.in' => 'Mesaj rolü geçersiz.',
            'messages.*.content.required' => 'Mesaj metni boş olamaz.',
            'messages.*.content.max' => 'Mesaj en fazla 8000 karakter olabilir.',
        ]);

        $conversation = null;

        if (isset($validated['chat_id'])) {
            $conversation = AiConversation::query()
                ->where('user_id', $request->user()->id)
                ->findOrFail($validated['chat_id']);
        }

        set_time_limit(150);

        try {
            $result = $chat->reply(
                $validated['provider'],
                $validated['model'],
                $validated['messages'],
            );
        } catch (BlogGenerationException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], $exception->httpStatus);
        }

        $conversation ??= AiConversation::query()->create([
            'user_id' => $request->user()->id,
        ]);
        $conversation->syncTranscript([
            ...$validated['messages'],
            [
                'role' => 'assistant',
                'content' => $result['reply'],
                'provider_name' => $result['provider_name'],
                'model' => $result['model'],
            ],
        ], $result['provider'], $result['model'], false);

        return response()->json([
            ...$result,
            'chat' => $conversation->loadCount('messages')->toSummary(),
        ]);
    }
}
