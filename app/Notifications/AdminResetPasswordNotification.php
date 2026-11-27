<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;

class AdminResetPasswordNotification extends ResetPassword
{
    /**
     * Build the mail representation of the notification in Turkish.
     */
    public function toMail($notifiable): MailMessage
    {
        $url = $this->resetUrl($notifiable);
        $expireMinutes = config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60);

        return (new MailMessage)
            ->subject('Yönetim Paneli Şifre Sıfırlama Talebi')
            ->greeting('Merhaba '.$notifiable->name.',')
            ->line('Hesabınız için bir şifre sıfırlama talebi aldık.')
            ->action('Şifremi Sıfırla', $url)
            ->line("Bu şifre sıfırlama bağlantısı {$expireMinutes} dakika boyunca geçerlidir.")
            ->line('Eğer bu talebi siz oluşturmadıysanız, başka bir işlem yapmanıza gerek yoktur.');
    }
}
