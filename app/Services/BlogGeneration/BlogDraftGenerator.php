<?php

namespace App\Services\BlogGeneration;

use App\Exceptions\BlogGenerationException;
use App\Models\AiProvider;
use App\Models\Blog;
use App\Models\SiteSetting;
use App\Services\Ai\AiCatalog;
use Illuminate\Support\Str;

class BlogDraftGenerator
{
    public function __construct(
        private OpenAiTextClient $textClient,
        private AnthropicTextClient $anthropicTextClient,
        private OpenAiImageClient $imageClient,
        private CloudflareImageDriver $cloudflare,
        private AiCatalog $catalog,
    ) {}

    /**
     * Pick a topic that does not repeat an existing post.
     *
     * @return array{topic: string, angle: string, model: string}
     */
    public function suggestTopic(?string $hint, ?string $model = null, ?string $provider = null): array
    {
        $resolved = $this->catalog->resolveText($provider, $model);
        $user = $this->contextBlock()."\n\nGörev: mevcut başlıklarla aynı konuyu tekrar etmeyen, bu blogun okuruna yararlı bir sonraki makale konusunu seç.";

        if (is_string($hint) && trim($hint) !== '') {
            $user .= "\nYazarın yönlendirmesi: ".trim($hint);
        }

        $user .= "\n\nJSON alanları:\n".'{"topic":"Türkçe çalışma başlığı","angle":"Bu konunun mevcut yazılardan neden ayrı durduğunu anlatan tek cümle"}';

        $payload = $resolved['driver'] === AiProvider::DriverAnthropic
            ? $this->anthropicTextClient->complete($resolved['name'], $this->systemPrompt(), $user, 700, 0.9, $resolved['url'], $resolved['key'], $resolved['model'])
            : $this->textClient->complete($resolved['name'], $this->systemPrompt(), $user, 700, 0.9, $resolved['url'], $resolved['key'], $resolved['model']);

        return [
            'topic' => $this->text($payload, 'topic', 12, 300, 'Konu önerisi eksik geldi. Tekrar deneyin.'),
            'angle' => $this->optionalText($payload['angle'] ?? '', 500),
            'model' => $resolved['model'],
        ];
    }

    /**
     * Write the bilingual draft that the existing blog form expects.
     *
     * @return array{title_tr: string, title_en: string, summary_tr: string, summary_en: string, content_tr: string, content_en: string, tags: list<string>, model: string}
     */
    public function writeArticle(string $topic, ?string $angle, ?string $model = null, ?string $provider = null): array
    {
        $resolved = $this->catalog->resolveText($provider, $model);
        $user = $this->contextBlock()."\n\nKonu: ".trim($topic);

        if (is_string($angle) && trim($angle) !== '') {
            $user .= "\nAçı: ".trim($angle);
        }

        $user .= <<<'TEXT'


Aynı taslağın Türkçe ve İngilizce sürümünü yaz. İngilizce metin çeviri kokmasın; aynı omurga, kendi cümleleri.
Gövde düz metin olsun. #, ** ve kod çiti kullanma. Bölüm adını kendi satırına yaz, paragraflar arasında boş satır bırak. Her dilde yaklaşık 600-900 kelime, 5 kısa bölüm.
Kod yalnızca bir adımı netleştiriyorsa ve kısa ise yaz.
Uydurma kişisel anı, istatistik veya alıntı ekleme.

JSON alanları:
{"title_tr":"","title_en":"","summary_tr":"","summary_en":"","content_tr":"","content_en":"","tags":["etiket"]}
Başlık en fazla 120 karakter. Özet 1-2 cümle. Etiket sayısı 3 ile 6 arası, her biri kısa.
TEXT;

        $payload = $resolved['driver'] === AiProvider::DriverAnthropic
            ? $this->anthropicTextClient->complete($resolved['name'], $this->systemPrompt(), $user, 8000, 0.7, $resolved['url'], $resolved['key'], $resolved['model'])
            : $this->textClient->complete($resolved['name'], $this->systemPrompt(), $user, 8000, 0.7, $resolved['url'], $resolved['key'], $resolved['model']);

        return [
            'title_tr' => $this->text($payload, 'title_tr', 8, 255, 'Model başlığı eksik döndürdü. Tekrar deneyin.'),
            'title_en' => $this->text($payload, 'title_en', 8, 255, 'Model başlığı eksik döndürdü. Tekrar deneyin.'),
            'summary_tr' => $this->text($payload, 'summary_tr', 40, 1000, 'Model özeti eksik döndürdü. Tekrar deneyin.'),
            'summary_en' => $this->text($payload, 'summary_en', 40, 1000, 'Model özeti eksik döndürdü. Tekrar deneyin.'),
            'content_tr' => $this->text($payload, 'content_tr', 800, 50000, 'Model yazıyı çok kısa veya çok uzun döndürdü. Tekrar deneyin.'),
            'content_en' => $this->text($payload, 'content_en', 800, 50000, 'Model yazıyı çok kısa veya çok uzun döndürdü. Tekrar deneyin.'),
            'tags' => $this->tags($payload['tags'] ?? []),
            'model' => $resolved['model'],
        ];
    }

    /**
     * @return array{cover_image: string, model: string, provider: string}
     */
    public function createCover(string $title, ?string $summary, ?string $content = null, ?string $provider = null, ?string $model = null): array
    {
        $resolved = $this->catalog->resolveImage($provider, $model);
        $prompt = CoverPrompt::write($title, $summary ?? '', $content ?? '');
        $cover = $resolved['driver'] === AiProvider::DriverCloudflare
            ? $this->cloudflare->storeCover($resolved['name'], $prompt, $resolved['key'], $resolved['url'])
            : $this->imageClient->storeCover($resolved['name'], $prompt, $resolved['key'], $resolved['model'], $resolved['url']);

        return [
            'cover_image' => $cover,
            'model' => $resolved['model'],
            'provider' => $resolved['slug'],
        ];
    }

    private function systemPrompt(): string
    {
        return <<<'PROMPT'
Sen kişisel bir yazılım ve DevOps blogu için taslak üretirsin. Yazar kıdemli bir yazılım ve DevOps uzmanıdır. Ses sade ve tekniktir. Birinci tekil ağız doğal olduğunda kullanılır. Pazarlama dili ve "bu yazıda ele alacağız" kalıbı yoktur.
Emin olmadığın sürüm numarası ve komut yazma.
Yanıtın tek bir JSON nesnesi olsun. Başka metin ekleme.
PROMPT;
    }

    private function contextBlock(): string
    {
        $profile = SiteSetting::get('profile', []);
        $profile = is_array($profile) ? $profile : [];
        $name = is_string($profile['name'] ?? null) ? $profile['name'] : 'Yazar';
        $title = is_string($profile['title_tr'] ?? null) ? $profile['title_tr'] : 'Yazılım ve DevOps';
        $about = is_string($profile['about_tr'] ?? null)
            ? Str::limit(trim(preg_replace('/\s+/u', ' ', $profile['about_tr']) ?? ''), 500, '')
            : '';

        $titles = Blog::query()
            ->withTrashed()
            ->orderByDesc('id')
            ->limit(40)
            ->get(['title_tr', 'title_en'])
            ->map(fn (Blog $blog): string => '- '.$blog->title_tr.' / '.$blog->title_en)
            ->implode("\n");

        if ($titles === '') {
            $titles = '- Henüz yazı yok.';
        }

        return "Yazar: {$name}\nUzmanlık: {$title}\nKısa tanıtım: {$about}\n\nMevcut yazı başlıkları (bunları tekrarlama):\n{$titles}";
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function text(array $payload, string $key, int $min, int $max, string $message): string
    {
        $value = $payload[$key] ?? null;

        if (! is_string($value)) {
            throw new BlogGenerationException($message);
        }

        $value = trim($value);
        $length = Str::length($value);

        if ($length < $min || $length > $max) {
            throw new BlogGenerationException($message);
        }

        return $value;
    }

    private function optionalText(mixed $value, int $max): string
    {
        if (! is_string($value)) {
            return '';
        }

        return Str::limit(trim($value), $max, '');
    }

    /**
     * @return list<string>
     */
    private function tags(mixed $value): array
    {
        if (is_string($value)) {
            $value = explode(',', $value);
        }

        if (! is_array($value)) {
            return [];
        }

        $tags = [];

        foreach ($value as $tag) {
            if (! is_string($tag)) {
                continue;
            }

            $tag = trim($tag);

            if ($tag === '') {
                continue;
            }

            $tags[] = Str::limit($tag, 40, '');

            if (count($tags) === 8) {
                break;
            }
        }

        return array_values(array_unique($tags));
    }
}
