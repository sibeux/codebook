<?php

use App\Features\Todos\Board\ShowTodoBoardController;
use App\Features\Todos\Items\TodoItemController;
use App\Features\Todos\Lists\ReorderTodoListsController;
use App\Features\Todos\Lists\TodoListController;
use App\Features\Todos\Projects\TodoProjectController;
use App\Features\Todos\Tags\TodoTagController;
use App\Features\Todos\Tasks\ReorderTodoCardsController;
use App\Features\Todos\Tasks\TodoTaskController;
use App\Features\Todos\Workspaces\TodoWorkspaceController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\FolderController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\NoteMessageController;
use App\Http\Controllers\ShareController;
use App\Http\Controllers\WorkspaceController;
use Illuminate\Support\Facades\Route;

// Public Shared Note Route (Accessible without login if public)
Route::get('/share/{token}', [ShareController::class, 'show'])->name('notes.share');

// Authentication (Cybeat SSO)
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLoginForm'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.submit');
});

Route::post('/logout', [AuthController::class, 'logout'])->name('logout')->middleware('auth');

// Workspace Protected Routes
Route::middleware(['auth', 'sso.token.active'])->group(function () {
    Route::get('/', [WorkspaceController::class, 'index'])->name('workspace');

    // Folders
    Route::post('/folders', [FolderController::class, 'store'])->name('folders.store');
    Route::put('/folders/{folder}', [FolderController::class, 'update'])->name('folders.update');
    Route::delete('/folders/{folder}', [FolderController::class, 'destroy'])->name('folders.destroy');

    // Notes
    Route::post('/notes', [NoteController::class, 'store'])->name('notes.store');
    Route::get('/notes/{note}', [NoteController::class, 'show'])->name('notes.show');
    Route::put('/notes/{note}', [NoteController::class, 'update'])->name('notes.update');
    Route::delete('/notes/{note}', [NoteController::class, 'destroy'])->name('notes.destroy');
    Route::post('/notes/{note}/share-token', [ShareController::class, 'regenerate'])->name('notes.share.regenerate');

    // Note Messages (Markdown Chat Mode)
    Route::post('/notes/{note}/messages', [NoteMessageController::class, 'store'])->name('notes.messages.store');
    Route::put('/notes/{note}/messages/{message}', [NoteMessageController::class, 'update'])->name('notes.messages.update');
    Route::delete('/notes/{note}/messages/{message}', [NoteMessageController::class, 'destroy'])->name('notes.messages.destroy');
    Route::post('/notes/{note}/clear', [NoteMessageController::class, 'clear'])->name('notes.messages.clear');

    // Advanced Linear-Style To-Do (Vertical Slices)
    Route::get('/todos', ShowTodoBoardController::class)->name('todos.index');
    Route::post('/todos/lists', [TodoListController::class, 'store'])->name('todos.lists.store');
    Route::put('/todos/lists/reorder', ReorderTodoListsController::class)->name('todos.lists.reorder');
    Route::put('/todos/lists/{todoList}', [TodoListController::class, 'update'])->name('todos.lists.update');
    Route::put('/todos/lists/{todoList}/cards/reorder', ReorderTodoCardsController::class)->name('todos.lists.reorder');
    Route::delete('/todos/lists/{todoList}', [TodoListController::class, 'destroy'])->name('todos.lists.destroy');
    Route::post('/todos/workspaces', [TodoWorkspaceController::class, 'store'])->name('todos.workspaces.store');
    Route::put('/todos/workspaces/{workspace}', [TodoWorkspaceController::class, 'update'])->name('todos.workspaces.update');
    Route::delete('/todos/workspaces/{workspace}', [TodoWorkspaceController::class, 'destroy'])->name('todos.workspaces.destroy');
    Route::post('/todos/projects', [TodoProjectController::class, 'store'])->name('todos.projects.store');
    Route::put('/todos/projects/{project}', [TodoProjectController::class, 'update'])->name('todos.projects.update');
    Route::delete('/todos/projects/{project}', [TodoProjectController::class, 'destroy'])->name('todos.projects.destroy');
    Route::post('/todos/tags', [TodoTagController::class, 'store'])->name('todos.tags.store');
    Route::put('/todos/tags/{todoTag}', [TodoTagController::class, 'update'])->name('todos.tags.update');
    Route::delete('/todos/tags/{todoTag}', [TodoTagController::class, 'destroy'])->name('todos.tags.destroy');
    Route::post('/todos', [TodoTaskController::class, 'store'])->name('todos.store');
    Route::put('/todos/cards/reorder', ReorderTodoCardsController::class)->name('todos.cards.reorder');
    Route::get('/todos/{todo}', [TodoTaskController::class, 'show'])->name('todos.show');
    Route::put('/todos/{todo}', [TodoTaskController::class, 'update'])->name('todos.update');
    Route::delete('/todos/{todo}', [TodoTaskController::class, 'destroy'])->name('todos.destroy');
    Route::post('/todos/{todo}/items', [TodoItemController::class, 'store'])->name('todos.items.store');
    Route::put('/todos/items/{item}', [TodoItemController::class, 'update'])->name('todos.items.update');
    Route::delete('/todos/items/{item}', [TodoItemController::class, 'destroy'])->name('todos.items.destroy');
});
