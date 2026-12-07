<?php

namespace App\Mail\Concerns;

use App\Models\MailSetting;
use Illuminate\Contracts\Mail\Factory;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Mail\SentMessage;

trait AppliesDynamicMailSettings
{
    /**
     * Apply database mail settings in the active worker process right before sending.
     *
     * @param  Factory|Mailer  $mailer
     * @return SentMessage|null
     */
    public function send($mailer)
    {
        $settings = MailSetting::current();

        if (! $settings->is_active) {
            return null;
        }

        $settings->applyToConfig();
        $this->mailer($settings->mailer ?: 'smtp');

        return parent::send($mailer);
    }
}
