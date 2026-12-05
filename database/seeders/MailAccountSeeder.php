<?php

namespace Database\Seeders;

use App\Models\MailAccount;
use Illuminate\Database\Seeder;

class MailAccountSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $configuredPassword = config('mail.mailers.smtp.password');
        $savedPassword = is_string($configuredPassword) && $configuredPassword !== ''
            ? $configuredPassword
            : null;

        // 1. info@mahmuttuysuz.net (Default sender)
        MailAccount::firstOrCreate(
            ['email' => 'info@mahmuttuysuz.net'],
            [
                'name' => 'Mahmut Tüysüz',
                'password' => $savedPassword,
                'is_default_sender' => true,
                'is_default_notify' => false,
                'is_active' => true,
            ]
        );

        // 2. admin@mahmuttuysuz.net (Default notify)
        MailAccount::firstOrCreate(
            ['email' => 'admin@mahmuttuysuz.net'],
            [
                'name' => 'Sistem Yöneticisi',
                'password' => $savedPassword,
                'is_default_sender' => false,
                'is_default_notify' => true,
                'is_active' => true,
            ]
        );
    }
}
