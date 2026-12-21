<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Todo extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'todo_project_id',
        'todo_list_id',
        'position',
        'title',
        'description',
        'status',
        'priority',
        'is_pinned',
        'due_at',
    ];

    protected $casts = [
        'due_at' => 'datetime',
        'is_pinned' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(TodoProject::class, 'todo_project_id');
    }

    public function todoList(): BelongsTo
    {
        return $this->belongsTo(TodoList::class, 'todo_list_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(TodoItem::class)->latest();
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(TodoTag::class, 'todo_todo_tag', 'todo_id', 'todo_tag_id')
            ->orderBy('name');
    }
}
