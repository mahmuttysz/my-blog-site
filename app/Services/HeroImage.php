<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Throwable;

class HeroImage
{
    private const WIDTHS = [768, 1280, 1920];

    /**
     * Select existing derivatives without doing image encoding in a web request.
     *
     * @return array{src: string, srcSet: string}
     */
    public static function sources(string $url): array
    {
        $fallback = ['src' => $url, 'srcSet' => ''];
        try {
            $source = self::localSource($url);
            if ($source === null) {
                return $fallback;
            }

            $disk = Storage::disk('public');
            $srcSet = [];
            $src = $url;
            foreach (self::variants($source) as $width => $path) {
                if (! $disk->exists($path)) {
                    return $fallback;
                }
                $src = $disk->url($path);
                $srcSet[] = $src.' '.$width.'w';
            }

            return ['src' => $src, 'srcSet' => implode(', ', $srcSet)];
        } catch (Throwable) {
            return $fallback;
        }
    }

    /**
     * Generate derivatives off the public request path. Keep the original intact.
     */
    public static function prepare(string $url): void
    {
        try {
            $source = self::localSource($url);
            if ($source === null || ! function_exists('imagewebp')) {
                return;
            }

            $disk = Storage::disk('public');
            $variants = self::variants($source);
            if (array_reduce($variants, fn (bool $exists, string $path): bool => $exists && $disk->exists($path), true)) {
                return;
            }

            $original = $source['type'] === IMAGETYPE_JPEG
                ? @imagecreatefromjpeg($source['file'])
                : @imagecreatefrompng($source['file']);
            if (! $original) {
                return;
            }

            foreach ($variants as $width => $path) {
                if ($disk->exists($path)) {
                    continue;
                }
                $height = max(1, (int) round($source['height'] * $width / $source['width']));
                $variant = imagecreatetruecolor($width, $height);
                imagealphablending($variant, false);
                imagesavealpha($variant, true);
                imagecopyresampled($variant, $original, 0, 0, 0, 0, $width, $height, $source['width'], $source['height']);

                $target = $disk->path($path);
                $temporary = tempnam(dirname($target), '.hero-');
                if ($temporary === false) {
                    continue;
                }
                try {
                    if (imagewebp($variant, $temporary, 78) && filesize($temporary) > 0) {
                        chmod($temporary, 0644);
                        rename($temporary, $target);
                    }
                } finally {
                    if (is_file($temporary)) {
                        unlink($temporary);
                    }
                }
            }
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    /**
     * Only process locally uploaded JPEG/PNG branding assets, never URLs or arbitrary storage files.
     *
     * @return array{file: string, path: string, width: int, height: int, type: int}|null
     */
    private static function localSource(string $url): ?array
    {
        $parsed = parse_url($url);
        if ($parsed === false || (isset($parsed['user']) || isset($parsed['pass']))) {
            return null;
        }
        if (isset($parsed['host']) && strcasecmp($parsed['host'], (string) parse_url((string) config('app.url'), PHP_URL_HOST)) !== 0) {
            return null;
        }
        if (isset($parsed['scheme']) && ! in_array($parsed['scheme'], ['http', 'https'], true)) {
            return null;
        }
        if (! preg_match('~^/storage/(uploads/branding/[A-Za-z0-9_-]+\.(?:jpe?g|png))$~iD', $parsed['path'] ?? '', $matches)) {
            return null;
        }

        $disk = Storage::disk('public');
        $path = $matches[1];
        $file = $disk->path($path);
        $root = realpath($disk->path('uploads/branding'));
        if ($root === false || realpath($file) !== $root.DIRECTORY_SEPARATOR.basename($file) || ! is_file($file)) {
            return null;
        }

        $size = @getimagesize($file);
        if (! $size || ! in_array($size[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)
            || $size[0] < 1 || $size[1] < 1 || $size[0] * $size[1] > 12000000) {
            return null;
        }
        // Preserve browser EXIF orientation for non-upright photographs.
        if ($size[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $exif = @exif_read_data($file);
            if ((int) ($exif['Orientation'] ?? 1) !== 1) {
                return null;
            }
        }

        return ['file' => $file, 'path' => $path, 'width' => $size[0], 'height' => $size[1], 'type' => $size[2]];
    }

    /**
     * @param  array{file: string, path: string, width: int, height: int, type: int}  $source
     * @return array<int, string>
     */
    private static function variants(array $source): array
    {
        $version = substr(hash('sha256', $source['path'].'|'.filemtime($source['file']).'|'.filesize($source['file'])), 0, 16);
        $variants = [];
        foreach (self::WIDTHS as $width) {
            $width = min($width, $source['width']);
            $variants[$width] = 'uploads/branding/hero-'.$version.'-'.$width.'.webp';
        }

        return $variants;
    }
}
