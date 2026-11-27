<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasColumn('blogs', 'likes_count')) {
            Schema::table('blogs', function (Blueprint $table): void {
                $table->dropColumn('likes_count');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasColumn('blogs', 'likes_count')) {
            Schema::table('blogs', function (Blueprint $table): void {
                $table->unsignedInteger('likes_count')->default(0)->after('is_published');
            });
        }
    }
};
