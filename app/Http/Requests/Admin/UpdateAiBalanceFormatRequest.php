<?php

namespace App\Http\Requests\Admin;

use App\Models\AiBalanceFormat;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAiBalanceFormatRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->role === 'superadmin';
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $format = $this->route('format');

        return [
            'name' => ['required', 'string', 'max:80'],
            'slug' => ['required', 'string', 'max:40', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('ai_balance_formats', 'slug')->ignore($format?->id)],
            'handler' => ['required', 'string', Rule::in(AiBalanceFormat::handlers())],
            'description' => ['nullable', 'string', 'max:140'],
            'is_enabled' => ['required', 'boolean'],
        ];
    }
}
