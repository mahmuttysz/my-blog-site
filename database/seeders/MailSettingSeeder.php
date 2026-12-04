<?php

namespace Database\Seeders;

use App\Models\MailSetting;
use Illuminate\Database\Seeder;

class MailSettingSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        MailSetting::firstOrCreate(
            ['id' => 1],
            [
                'mailer' => config('mail.default', 'smtp'),
                'host' => config('mail.mailers.smtp.host', '127.0.0.1'),
                'port' => (int) config('mail.mailers.smtp.port', 587),
                'encryption' => config('mail.mailers.smtp.encryption', 'tls'),
                'verify_peer' => (bool) config('mail.mailers.smtp.verify_peer', true),
                'is_active' => true,
            ]
        );
    }
}
