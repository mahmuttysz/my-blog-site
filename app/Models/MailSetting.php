<?php

namespace App\Models;

use Database\Factories\MailSettingFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Mail;

class MailSetting extends Model
{
    /** @use HasFactory<MailSettingFactory> */
    use HasFactory;

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'mailer',
        'host',
        'port',
        'encryption',
        'verify_peer',
        'is_active',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'port' => 'integer',
        'verify_peer' => 'boolean',
        'is_active' => 'boolean',
    ];

    /**
     * Get the active or default mail settings.
     */
    public static function current(): self
    {
        $setting = static::first();

        if (! $setting) {
            $setting = static::create([
                'mailer' => config('mail.default', 'smtp'),
                'host' => config('mail.mailers.smtp.host', '127.0.0.1'),
                'port' => (int) config('mail.mailers.smtp.port', 587),
                'encryption' => config('mail.mailers.smtp.encryption', 'tls'),
                'verify_peer' => (bool) config('mail.mailers.smtp.verify_peer', true),
                'is_active' => true,
            ]);
        }

        return $setting;
    }

    /**
     * Apply these mail settings and default sender account credentials to Laravel config at runtime.
     */
    public function applyToConfig(): void
    {
        if (! $this->is_active) {
            return;
        }

        $scheme = null;
        if ($this->encryption === 'ssl' || $this->port === 465) {
            $scheme = 'smtps';
        }

        $verifyPeer = (bool) ($this->verify_peer ?? false);
        $sender = MailAccount::defaultSender();

        config([
            'mail.default' => $this->mailer ?: 'smtp',
            'mail.mailers.smtp.transport' => 'smtp',
            'mail.mailers.smtp.host' => $this->host,
            'mail.mailers.smtp.port' => (int) $this->port,
            'mail.mailers.smtp.scheme' => $scheme,
            'mail.mailers.smtp.encryption' => ($this->encryption === 'none' || empty($this->encryption)) ? null : $this->encryption,
            'mail.mailers.smtp.username' => $sender?->email ?? config('mail.mailers.smtp.username'),
            'mail.mailers.smtp.password' => $sender?->decryptedPassword() ?? config('mail.mailers.smtp.password'),
            'mail.mailers.smtp.verify_peer' => $verifyPeer,
            'mail.mailers.smtp.auto_tls' => $this->encryption !== 'none',
            'mail.from.address' => $sender?->email ?: config('mail.from.address'),
            'mail.from.name' => $sender?->name ?: config('mail.from.name'),
        ]);

        Mail::purge('smtp');
    }
}
