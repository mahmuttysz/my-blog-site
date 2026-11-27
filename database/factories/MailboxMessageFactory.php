<?php

namespace Database\Factories;

use App\Models\MailAccount;
use App\Models\MailboxMessage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MailboxMessage>
 */
class MailboxMessageFactory extends Factory
{
    protected $model = MailboxMessage::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'mail_account_id' => MailAccount::factory(),
            'folder' => 'inbox',
            'sender_email' => fake()->safeEmail(),
            'sender_name' => fake()->name(),
            'recipient_email' => fake()->safeEmail(),
            'recipient_name' => fake()->name(),
            'subject' => fake()->sentence(),
            'body_html' => '<p>'.fake()->paragraph().'</p>',
            'body_text' => fake()->paragraph(),
            'is_read' => false,
            'is_starred' => false,
            'received_at' => now(),
        ];
    }
}
