<?php

namespace App\Models;

use Database\Factories\AiModelFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiModel extends Model
{
    public const Text = 'text';

    public const Image = 'image';

    /** @use HasFactory<AiModelFactory> */
    use HasFactory;

    /**
     * @var array<int, string>
     */
    protected $fillable = [
        'ai_provider_id',
        'identifier',
        'kind',
        'is_enabled',
        'is_default',
        'sort_order',
    ];

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'is_enabled' => 'boolean',
        'is_default' => 'boolean',
        'sort_order' => 'integer',
    ];

    /**
     * Provider that owns this model.
     */
    public function provider(): BelongsTo
    {
        return $this->belongsTo(AiProvider::class, 'ai_provider_id');
    }

    /**
     * Limit the query to one model kind.
     *
     * @param  Builder<AiModel>  $query
     * @return Builder<AiModel>
     */
    #[Scope]
    protected function ofKind(Builder $query, string $kind): Builder
    {
        return $query->where('kind', $kind);
    }
}
