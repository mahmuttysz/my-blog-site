<?php

namespace App\Services;

use Illuminate\Support\Str;

class PublicSeo
{
    /**
     * Build the same escaped head elements for the initial HTML and Inertia visits.
     *
     * @param  array<string, mixed>  $props
     * @return list<string>
     */
    public static function head(string $component, array $props): array
    {
        $siteUrl = url('/');
        $isEn = ($props['initialLang'] ?? 'tr') === 'en';
        $owner = $props['profile']['name'] ?? 'Mahmut Tüysüz';
        $branding = $props['branding'] ?? [];
        $image = self::absoluteImage($branding['banner_url'] ?? null);
        $keywords = 'Mahmut Tüysüz, Kıdemli Yazılım Geliştirici, DevOps Uzmanı, Senior Software Engineer, Cloud Architect, Full Stack Developer, Laravel, PHP, React, Docker, Kubernetes, CI/CD';
        $type = 'website';
        $schema = null;
        $article = [];
        $tr = $siteUrl;
        $en = url('/?lang=en');
        $title = $owner.' | '.($isEn ? 'Senior Software & DevOps Specialist' : 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı');
        $description = $isEn
            ? ($props['profile']['subtitle_en'] ?? 'Building scalable architectures, modern web systems, and resilient cloud infrastructures with 10+ years of engineering experience.')
            : ($props['profile']['subtitle_tr'] ?? '10+ yıllık deneyimimle Kıdemli Yazılım Geliştirme & DevOps Uzmanı olarak ölçeklenebilir sistemler, modern web teknolojileri ve güçlü altyapılar geliştiriyorum.');

        if ($component === 'Blogs') {
            $page = max(1, (int) $props['blogs']->currentPage());
            $tr = url('/blog'.($page > 1 ? '?page='.$page : ''));
            $en = url('/blog?lang=en'.($page > 1 ? '&page='.$page : ''));
            $title = ($isEn ? 'Blog' : 'Blog & Teknik Yazılar').' | '.$owner;
            $description = $isEn
                ? 'Technical articles on software engineering, DevOps, Laravel, React, Docker, and cloud architectures.'
                : 'Yazılım geliştirme, DevOps, Laravel, React, Docker ve bulut mimarileri üzerine teknik makaleler.';
            $schema = [
                '@type' => 'CollectionPage',
                'inLanguage' => $isEn ? 'en-US' : 'tr-TR',
                'name' => $title,
                'description' => $description,
                'url' => $isEn ? $en : $tr,
                'isPartOf' => ['@type' => 'WebSite', '@id' => $siteUrl.'/#website', 'url' => $siteUrl, 'name' => $owner],
            ];
        } elseif ($component === 'BlogDetail') {
            $blog = $props['blog'];
            $tr = url('/blog/'.$blog->slug);
            $en = $blog->slug_en && $blog->slug_en !== $blog->slug
                ? url('/blog/'.$blog->slug_en)
                : url('/blog/'.$blog->slug.'?lang=en');
            $headline = $isEn ? ($blog->title_en ?: $blog->title_tr) : $blog->title_tr;
            $title = $headline.' | '.$owner;
            $description = $isEn ? ($blog->summary_en ?: $blog->summary_tr) : $blog->summary_tr;
            $description = Str::limit(strip_tags((string) $description), 160);
            $image = self::absoluteImage($blog->cover_image);
            $keywords = implode(', ', is_array($blog->tags) ? $blog->tags : []);
            $type = 'article';
            $content = $isEn ? ($blog->content_en ?: $blog->content_tr) : $blog->content_tr;
            $schema = [
                '@type' => 'BlogPosting',
                'inLanguage' => $isEn ? 'en-US' : 'tr-TR',
                'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $isEn ? $en : $tr],
                'headline' => $headline,
                'description' => $description,
                'articleBody' => Str::limit(trim(preg_replace('/\s+/u', ' ', strip_tags((string) $content)) ?? ''), 5000, ''),
                'datePublished' => $blog->published_date,
                'dateModified' => $blog->updated_at ?? $blog->published_date,
                'author' => ['@type' => 'Person', 'name' => $owner, 'url' => $siteUrl],
                'publisher' => ['@type' => 'Person', 'name' => $owner],
                'keywords' => $keywords,
            ];
            if ($image) {
                $schema['image'] = $image;
            }
            $article = [
                'article:published_time' => (string) $blog->published_date,
                'article:author' => $owner,
                'article:section' => 'Technology',
            ];
        } elseif ($component === 'Privacy') {
            $tr = url('/gizlilik');
            $en = url('/privacy');
            $title = ($isEn ? 'Privacy' : 'Gizlilik').' | '.$owner;
            $description = $isEn
                ? 'What this site stores, how long it keeps it, and how to ask for deletion.'
                : 'Bu sitede hangi bilgilerin tutulduğu, ne kadar saklandığı ve silinmesini nasıl isteyeceğiniz.';
        } else {
            $schema = [
                '@graph' => [
                    ['@type' => 'Person', '@id' => $siteUrl.'/#person', 'name' => $owner, 'url' => $siteUrl,
                        'jobTitle' => $isEn ? 'Senior Software Development & DevOps Specialist' : 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
                        'sameAs' => ['https://github.com/mahmuttuysuz', 'https://linkedin.com/in/mahmuttuysuz']],
                    ['@type' => 'WebSite', '@id' => $siteUrl.'/#website', 'url' => $siteUrl, 'name' => $title, 'inLanguage' => $isEn ? 'en-US' : 'tr-TR'],
                ],
            ];
        }

        $canonical = $isEn ? $en : $tr;
        $head = ['<title data-inertia="">'.e($title).'</title>'];
        $meta = [
            'description' => (string) $description,
            'author' => $owner,
            'keywords' => $keywords,
            'robots' => 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
            'googlebot' => 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
            'bingbot' => 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
            'yandex' => 'index, follow',
            'twitter:card' => 'summary_large_image',
            'twitter:title' => $title,
            'twitter:description' => (string) $description,
        ];
        $properties = [
            'og:type' => $type,
            'og:site_name' => $owner,
            'og:title' => $title,
            'og:description' => (string) $description,
            'og:url' => $canonical,
            'og:locale' => $isEn ? 'en_US' : 'tr_TR',
            'og:locale:alternate' => $isEn ? 'tr_TR' : 'en_US',
            ...$article,
        ];
        if ($image) {
            $meta['twitter:image'] = $image;
            $properties['og:image'] = $image;
        }

        foreach ($meta as $name => $value) {
            $head[] = '<meta name="'.e($name).'" content="'.e($value).'" data-inertia="'.e($name).'">';
        }
        foreach ($properties as $name => $value) {
            $head[] = '<meta property="'.e($name).'" content="'.e($value).'" data-inertia="'.e($name).'">';
        }
        $head[] = '<link rel="canonical" href="'.e($canonical).'" data-inertia="canonical">';
        foreach (['tr' => $tr, 'en' => $en, 'x-default' => $tr] as $language => $href) {
            $head[] = '<link rel="alternate" hreflang="'.$language.'" href="'.e($href).'" data-inertia="alternate-'.$language.'">';
        }
        if ($schema !== null) {
            $json = json_encode(['@context' => 'https://schema.org', ...$schema], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_INVALID_UTF8_SUBSTITUTE);
            $head[] = '<script type="application/ld+json" data-inertia="schema">'.$json.'</script>';
        }

        return $head;
    }

    private static function absoluteImage(?string $image): ?string
    {
        return $image ? url($image) : null;
    }
}
