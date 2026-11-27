<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Blog extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'slug',
        'slug_en',
        'title_tr',
        'title_en',
        'summary_tr',
        'summary_en',
        'content_tr',
        'content_en',
        'read_time',
        'is_published',
        'published_date',
        'cover_image',
        'tags',
    ];

    protected $casts = [
        'tags' => 'array',
        'read_time' => 'integer',
        'is_published' => 'boolean',
        'published_date' => 'date:Y-m-d',
    ];

    /**
     * Calculate estimated reading time in minutes based on 200 words per minute.
     */
    public static function calculateReadTime(?string $content, ?string $summary = null): int
    {
        $text = strip_tags(($content ?: '').' '.($summary ?: ''));
        $words = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);
        $wordCount = count($words);

        return max(1, (int) ceil($wordCount / 200));
    }

    protected static function booted(): void
    {
        static::saving(function (Blog $blog) {
            if (empty($blog->slug) && ! empty($blog->title_tr)) {
                $blog->slug = Str::slug($blog->title_tr);
            }
            if (empty($blog->slug_en) && ! empty($blog->title_en)) {
                $blog->slug_en = Str::slug($blog->title_en);
            }
            $blog->read_time = static::calculateReadTime($blog->content_tr, $blog->summary_tr);
        });
    }

    /**
     * Scope a query to order blogs with the latest published blog first.
     */
    public function scopeChronological($query)
    {
        return $query->orderByDesc('published_date')->orderByDesc('id');
    }

    public function scopePublished($query)
    {
        return $query->where('is_published', true);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(BlogComment::class);
    }

    public function approvedComments(): HasMany
    {
        return $this->hasMany(BlogComment::class)
            ->where('is_approved', true)
            ->orderBy('created_at', 'desc');
    }

    public function likes(): HasMany
    {
        return $this->hasMany(BlogLike::class);
    }

    /**
     * Get the total likes count dynamically from the blog_likes table.
     */
    public function getLikesCountAttribute(): int
    {
        if (array_key_exists('likes_count', $this->attributes)) {
            return (int) $this->attributes['likes_count'];
        }

        return $this->likes()->count();
    }

    public function isLikedByIp(?string $ip): bool
    {
        if (! $ip) {
            return false;
        }

        return $this->likes()->where('ip_address', $ip)->exists();
    }
}
