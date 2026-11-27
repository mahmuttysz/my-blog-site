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
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('title_tr');
            $table->string('title_en');
            $table->text('description_tr');
            $table->text('description_en');
            $table->string('github_url')->nullable();
            $table->string('live_url')->nullable();
            $table->string('category')->default('web');
            $table->json('tags')->nullable();
            $table->boolean('featured')->default(true)->index();
            $table->integer('sort_order')->default(0)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('experiences', function (Blueprint $table) {
            $table->id();
            $table->string('role_tr');
            $table->string('role_en');
            $table->string('company');
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->text('description_tr');
            $table->text('description_en');
            $table->json('technologies')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('blogs', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('slug_en')->nullable()->unique();
            $table->string('title_tr');
            $table->string('title_en');
            $table->text('summary_tr');
            $table->text('summary_en');
            $table->longText('content_tr')->nullable();
            $table->longText('content_en')->nullable();
            $table->unsignedInteger('read_time')->default(5);
            $table->boolean('is_published')->default(true)->index();
            $table->unsignedInteger('likes_count')->default(0);
            $table->date('published_date')->index();
            $table->string('cover_image')->nullable();
            $table->json('tags')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('contacts', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('subject');
            $table->text('message');
            $table->boolean('is_read')->default(false)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('site_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->json('value');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('site_settings');
        Schema::dropIfExists('contacts');
        Schema::dropIfExists('blogs');
        Schema::dropIfExists('experiences');
        Schema::dropIfExists('projects');
    }
};
