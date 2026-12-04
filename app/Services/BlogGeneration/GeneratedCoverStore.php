<?php

namespace App\Services\BlogGeneration;

use App\Exceptions\BlogGenerationException;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class GeneratedCoverStore
{
    public function store(string $binary, ?string $mediaType = null): string
    {
        if ($mediaType === 'image/svg+xml' || str_starts_with(ltrim($binary), '<')) {
            throw new BlogGenerationException('Kapak görseli desteklenmeyen bir formatta geldi. Tekrar deneyin.');
        }

        if (strlen($binary) > 8 * 1024 * 1024) {
            throw new BlogGenerationException('Kapak görseli beklenenden büyük. Tekrar deneyin.');
        }

        if (function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
            $image = @imagecreatefromstring($binary);

            if ($image === false) {
                throw new BlogGenerationException('Kapak görseli okunamadı. Tekrar deneyin.');
            }

            ob_start();
            $encoded = imagejpeg($image, null, 85);
            $jpeg = ob_get_clean();
            imagedestroy($image);

            if ($encoded !== true || ! is_string($jpeg) || $jpeg === '') {
                throw new BlogGenerationException('Kapak görseli kaydedilemedi. Tekrar deneyin.');
            }

            return $this->put('jpg', $jpeg);
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($binary);
        $extension = match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
            default => null,
        };

        if ($extension === null) {
            throw new BlogGenerationException('Kapak görseli okunamadı. Tekrar deneyin.');
        }

        return $this->put($extension, $binary);
    }

    private function put(string $extension, string $contents): string
    {
        $path = 'uploads/blogs/'.Str::uuid()->toString().'.'.$extension;
        Storage::disk('public')->put($path, $contents);

        return Storage::disk('public')->url($path);
    }
}
