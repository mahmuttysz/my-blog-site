<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class MailboxAttachment extends Model
{
    use HasFactory;

    public const DISK = 'local';

    /**
     * Safe raster image MIME types allowed for inline thumbnails and previews.
     *
     * @var list<string>
     */
    public const SAFE_INLINE_IMAGE_MIMES = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'image/bmp',
    ];

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'mailbox_message_id',
        'filename',
        'file_path',
        'content_type',
        'size',
        'is_inline',
    ];

    /**
     * @var array<int, string>
     */
    protected $hidden = [
        'file_path',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'size' => 'integer',
        'is_inline' => 'boolean',
    ];

    /**
     * Booted model events for physical file deletion.
     */
    protected static function booted(): void
    {
        static::deleting(function (MailboxAttachment $attachment) {
            $attachment->deleteStoredFile();
        });
    }

    /**
     * Resolve the storage disk currently holding this attachment file.
     */
    public function resolvedDisk(): ?string
    {
        if (! is_string($this->file_path) || $this->file_path === '') {
            return null;
        }

        foreach ([self::DISK, 'public'] as $disk) {
            if (Storage::disk($disk)->exists($this->file_path)) {
                return $disk;
            }
        }

        return null;
    }

    /**
     * Remove the attachment file from private and legacy public storage disks.
     */
    public function deleteStoredFile(): void
    {
        if (! is_string($this->file_path) || $this->file_path === '') {
            return;
        }

        foreach ([self::DISK, 'public'] as $disk) {
            if (Storage::disk($disk)->exists($this->file_path)) {
                Storage::disk($disk)->delete($this->file_path);
            }
        }
    }

    /**
     * Appended attributes for API & frontend serialization.
     *
     * @var array<int, string>
     */
    protected $appends = [
        'formatted_size',
        'url',
        'preview_url',
        'is_image',
    ];

    /**
     * The parent mailbox message.
     */
    public function message(): BelongsTo
    {
        return $this->belongsTo(MailboxMessage::class, 'mailbox_message_id');
    }

    /**
     * Whether this attachment is a non-scriptable raster image (excludes SVG).
     */
    public function getIsImageAttribute(): bool
    {
        $mime = strtolower(trim((string) $this->content_type));
        $ext = strtolower(pathinfo((string) $this->filename, PATHINFO_EXTENSION));

        if ($mime === 'image/svg+xml' || in_array($ext, ['svg', 'svgz'], true)) {
            return false;
        }

        return in_array($mime, self::SAFE_INLINE_IMAGE_MIMES, true)
            || ($mime === '' && in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'], true));
    }

    /**
     * Human readable file size (e.g. 1.2 MB, 350 KB).
     */
    public function getFormattedSizeAttribute(): string
    {
        $bytes = (int) $this->size;

        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 1).' MB';
        }

        if ($bytes >= 1024) {
            return number_format($bytes / 1024, 0).' KB';
        }

        return $bytes.' B';
    }

    /**
     * Public storage URL or route download URL.
     */
    public function getUrlAttribute(): string
    {
        $adminPrefix = config('app.admin_prefix', 'admin');

        return url("/{$adminPrefix}/mailbox/attachments/{$this->id}/download");
    }

    /**
     * Inline preview URL for browser viewing and image thumbnails.
     */
    public function getPreviewUrlAttribute(): string
    {
        $adminPrefix = config('app.admin_prefix', 'admin');

        return url("/{$adminPrefix}/mailbox/attachments/{$this->id}/preview");
    }
}
