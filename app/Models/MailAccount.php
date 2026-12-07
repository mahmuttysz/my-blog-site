<?php

namespace App\Models;

use Database\Factories\MailAccountFactory;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MailAccount extends Model
{
    /** @use HasFactory<MailAccountFactory> */
    use HasFactory;

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'email',
        'name',
        'password',
        'is_default_sender',
        'is_default_notify',
        'is_active',
    ];

    /**
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
    ];

    /**
     * @var array<int, string>
     */
    protected $appends = [
        'has_password',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'password' => 'encrypted',
        'is_default_sender' => 'boolean',
        'is_default_notify' => 'boolean',
        'is_active' => 'boolean',
    ];

    /**
     * Whether a decryptable password is stored for this account.
     */
    public function getHasPasswordAttribute(): bool
    {
        return filled($this->decryptedPassword());
    }

    /**
     * Safely read the decrypted password without throwing if APP_KEY rotated.
     */
    public function decryptedPassword(): ?string
    {
        try {
            $password = $this->password;
        } catch (DecryptException) {
            return null;
        }

        return is_string($password) && $password !== '' ? $password : null;
    }

    /**
     * Mailbox messages associated with this account.
     */
    public function messages(): HasMany
    {
        return $this->hasMany(MailboxMessage::class);
    }

    /**
     * Unread inbox messages count relation.
     */
    public function unreadInboxMessages(): HasMany
    {
        return $this->hasMany(MailboxMessage::class)
            ->where('folder', 'inbox')
            ->where('is_read', false);
    }

    /**
     * Get the default sender account.
     */
    public static function defaultSender(): ?self
    {
        return static::where('is_default_sender', true)->first() ?? static::first();
    }

    /**
     * Get the default notification account.
     */
    public static function defaultNotify(): ?self
    {
        return static::where('is_default_notify', true)->first() ?? static::first();
    }
}
