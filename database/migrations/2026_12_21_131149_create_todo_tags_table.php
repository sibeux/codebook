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
        Schema::create('todo_tags', function (Blueprint $table): void {
            $table->id();
            $table->unsignedInteger('user_id');
            $table->string('name', 40);
            $table->string('color', 7)->default('#6366f1');
            $table->timestamps();

            $table->foreign('user_id')->references('user_id')->on('users')->cascadeOnDelete();
            $table->unique(['user_id', 'name']);
        });

        Schema::create('todo_todo_tag', function (Blueprint $table): void {
            $table->foreignId('todo_id')->constrained('todos')->cascadeOnDelete();
            $table->foreignId('todo_tag_id')->constrained('todo_tags')->cascadeOnDelete();

            $table->primary(['todo_id', 'todo_tag_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('todo_todo_tag');
        Schema::dropIfExists('todo_tags');
    }
};
