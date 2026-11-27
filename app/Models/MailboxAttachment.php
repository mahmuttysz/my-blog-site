<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class MailboxAttachment extends Model
{
    use HasFactory;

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
            if ($attachment->file_path && Storage::disk('public')->exists($attachment->file_path)) {
                Storage::disk('public')->delete($attachment->file_path);
            }
        });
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
     * Whether this attachment is an image.
     */
    public function getIsImageAttribute(): bool
    {
        $mime = strtolower((string) $this->content_type);
        $ext = strtolower(pathinfo((string) $this->filename, PATHINFO_EXTENSION));

        return str_starts_with($mime, 'image/') || in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp']);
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
