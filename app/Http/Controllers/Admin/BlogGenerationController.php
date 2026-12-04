<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\BlogGenerationException;
use App\Http\Controllers\Controller;
use App\Services\BlogGeneration\BlogDraftGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BlogGenerationController extends Controller
{
    /**
     * Suggest the next article topic from the existing blog.
     */
    public function topic(Request $request, BlogDraftGenerator $generator): JsonResponse
    {
        $validated = $request->validate([
            'hint' => ['nullable', 'string', 'max:500'],
            'provider' => ['nullable', 'string', 'max:40'],
            'model' => ['nullable', 'string', 'max:120'],
        ], [
            'hint.max' => 'Yönlendirme en fazla 500 karakter olabilir.',
            'provider.max' => 'Servis kodu en fazla 40 karakter olabilir.',
            'model.max' => 'Model adı en fazla 120 karakter olabilir.',
        ]);

        return $this->respond(fn (): array => $generator->suggestTopic(
            $validated['hint'] ?? null,
            $validated['model'] ?? null,
            $validated['provider'] ?? null,
        ));
    }

    /**
     * Write a bilingual draft for the existing blog form.
     */
    public function article(Request $request, BlogDraftGenerator $generator): JsonResponse
    {
        $validated = $request->validate([
            'topic' => ['required', 'string', 'max:300'],
            'angle' => ['nullable', 'string', 'max:500'],
            'provider' => ['nullable', 'string', 'max:40'],
            'model' => ['nullable', 'string', 'max:120'],
        ], [
            'topic.required' => 'Makale için bir konu yazın.',
            'topic.max' => 'Konu en fazla 300 karakter olabilir.',
            'angle.max' => 'Açı en fazla 500 karakter olabilir.',
            'provider.max' => 'Servis kodu en fazla 40 karakter olabilir.',
            'model.max' => 'Model adı en fazla 120 karakter olabilir.',
        ]);

        return $this->respond(fn (): array => $generator->writeArticle(
            $validated['topic'],
            $validated['angle'] ?? null,
            $validated['model'] ?? null,
            $validated['provider'] ?? null,
        ));
    }

    /**
     * Generate a cover image for a draft title.
     */
    public function cover(Request $request, BlogDraftGenerator $generator): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:1000'],
            'content' => ['nullable', 'string', 'max:20000'],
            'provider' => ['nullable', 'string', 'max:40', Rule::exists('ai_providers', 'slug')],
            'model' => ['nullable', 'string', 'max:120'],
        ], [
            'title.required' => 'Kapak için bir başlık yazın.',
            'title.max' => 'Başlık en fazla 255 karakter olabilir.',
            'summary.max' => 'Özet en fazla 1000 karakter olabilir.',
            'content.max' => 'Yazı metni kapak için en fazla 20000 karakter olabilir.',
            'provider.exists' => 'Seçilen görsel servisi kullanılamıyor.',
            'provider.max' => 'Servis kodu en fazla 40 karakter olabilir.',
            'model.max' => 'Model adı en fazla 120 karakter olabilir.',
        ]);

        return $this->respond(fn (): array => $generator->createCover(
            $validated['title'],
            $validated['summary'] ?? null,
            $validated['content'] ?? null,
            $validated['provider'] ?? null,
            $validated['model'] ?? null,
        ));
    }

    /**
     * @param  callable(): array<string, mixed>  $callback
     */
    private function respond(callable $callback): JsonResponse
    {
        set_time_limit(210);

        try {
            return response()->json($callback());
        } catch (BlogGenerationException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], $exception->httpStatus);
        }
    }
}
