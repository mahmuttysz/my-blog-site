<?php

namespace Database\Factories;

use App\Models\SocialLink;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SocialLink>
 */
class SocialLinkFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => 'GitHub',
            'url' => 'https://github.com/mahmuttysz',
            'icon_type' => 'preset',
            'icon_value' => 'github',
            'is_active' => true,
            'sort_order' => 1,
        ];
    }
}
