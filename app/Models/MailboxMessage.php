<?php

namespace App\Models;

use Database\Factories\MailboxMessageFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

class MailboxMessage extends Model
{
    /** @use HasFactory<MailboxMessageFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Booted model events for attachment file cleanup.
     */
    protected static function booted(): void
    {
        static::forceDeleting(function (MailboxMessage $message) {
            // Physically delete all associated attachment files from storage disk only on permanent deletion
            foreach ($message->attachments()->get() as $attachment) {
                if ($attachment->file_path && Storage::disk('public')->exists($attachment->file_path)) {
                    Storage::disk('public')->delete($attachment->file_path);
                }
                $attachment->delete();
            }
        });
    }

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'mail_account_id',
        'contact_id',
        'folder',
        'message_uid',
        'sender_email',
        'sender_name',
        'recipient_email',
        'recipient_name',
        'cc',
        'bcc',
        'subject',
        'body_html',
        'body_text',
        'is_read',
        'is_starred',
        'received_at',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'is_read' => 'boolean',
        'is_starred' => 'boolean',
        'received_at' => 'datetime',
    ];

    /**
     * The mail account owning this message.
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(MailAccount::class, 'mail_account_id');
    }

    /**
     * The originating contact submission if created from the contact form.
     */
    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class, 'contact_id');
    }

    /**
     * Attachments belonging to this message.
     */
    public function attachments(): HasMany
    {
        return $this->hasMany(MailboxAttachment::class, 'mailbox_message_id');
    }

    /**
     * Scope for a specific folder.
     */
    public function scopeFolder(Builder $query, string $folder): Builder
    {
        return $query->where('folder', $folder);
    }

    /**
     * Scope for unread messages.
     */
    public function scopeUnread(Builder $query): Builder
    {
        return $query->where('is_read', false);
    }
}
