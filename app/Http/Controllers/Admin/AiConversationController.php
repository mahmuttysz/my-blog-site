<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AiConversation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AiConversationController extends Controller
{
    /**
     * List the current super admin's chats, newest first.
     */
    public function index(Request $request): JsonResponse
    {
        $chats = AiConversation::query()
            ->where('user_id', $request->user()->id)
            ->withCount('messages')
            ->latest('updated_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (AiConversation $chat): array => $chat->toSummary())
            ->values()
            ->all();

        return response()->json([
            'chats' => $chats,
        ]);
    }

    /**
     * Save the open transcript and archive it without calling a model.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->transcript($request);
        $chat = AiConversation::query()->create([
            'user_id' => $request->user()->id,
        ]);
        $chat->syncTranscript(
            $validated['messages'],
            $validated['provider'] ?? null,
            $validated['model'] ?? null,
            true,
        );

        return response()->json([
            'chat' => $chat->toSummary(),
        ]);
    }

    /**
     * Open one owned chat with its messages.
     */
    public function show(Request $request, int $conversation): JsonResponse
    {
        $chat = $this->owned($request, $conversation);
        $chat->setRelation('messages', $chat->messages()->orderBy('id')->get());

        return response()->json([
            'chat' => $chat->toDetail(),
        ]);
    }

    /**
     * Move a chat into the archive.
     */
    public function archive(Request $request, int $conversation): JsonResponse
    {
        $chat = $this->owned($request, $conversation);
        $chat->archive();
        $chat->loadCount('messages');

        return response()->json([
            'chat' => $chat->toSummary(),
        ]);
    }

    /**
     * Bring an archived chat back to the active list.
     */
    public function restore(Request $request, int $conversation): JsonResponse
    {
        $chat = $this->owned($request, $conversation);
        $chat->restore();
        $chat->loadCount('messages');

        return response()->json([
            'chat' => $chat->toSummary(),
        ]);
    }

    /**
     * @return array{provider?: string|null, model?: string|null, messages: list<array{role: string, content: string, provider_name?: string|null, model?: string|null}>}
     */
    private function transcript(Request $request): array
    {
        return $request->validate([
            'provider' => ['nullable', 'string', 'max:40'],
            'model' => ['nullable', 'string', 'max:120'],
            'messages' => ['required', 'array', 'min:1', 'max:24'],
            'messages.*.role' => ['required', 'string', Rule::in(['user', 'assistant'])],
            'messages.*.content' => ['required', 'string', 'max:8000'],
            'messages.*.provider_name' => ['nullable', 'string', 'max:120'],
            'messages.*.model' => ['nullable', 'string', 'max:120'],
        ], [
            'messages.required' => 'Arşivlenecek bir sohbet yok.',
            'messages.min' => 'Arşivlenecek bir sohbet yok.',
            'messages.max' => 'Sohbet çok uzadı. Yeni bir sohbet açın.',
            'messages.*.role.in' => 'Mesaj rolü geçersiz.',
            'messages.*.content.required' => 'Mesaj metni boş olamaz.',
            'messages.*.content.max' => 'Mesaj en fazla 8000 karakter olabilir.',
        ]);
    }

    private function owned(Request $request, int $conversation): AiConversation
    {
        return AiConversation::query()
            ->where('user_id', $request->user()->id)
            ->findOrFail($conversation);
    }
}
