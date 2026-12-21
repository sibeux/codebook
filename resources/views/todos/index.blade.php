@extends('layouts.app')

@section('title', 'Tasks & Projects')

@section('styles')
    @vite(['resources/css/todos/index.css'])
@endsection

@section('content')
{{-- Loading Bar --}}
<div id="todo-loading-bar" class="todo-loading-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--todo-load-progress:0"></div>

{{-- ===== HEADER ===== --}}
@include('layouts.header', ['detailOnly' => $detailOnly ?? false])

{{-- ===== 3-COLUMN SHELL ===== --}}
<div class="todo-shell {{ $detailOnly ? 'todo-detail-shell' : '' }} {{ $activeTodo ? 'card-modal-open' : '' }}" data-active-todo-id="{{ $activeTodo?->id ?? '' }}" data-project-id="{{ $currentProjectId ?? '' }}" data-workspace-id="{{ $currentWorkspaceId ?? '' }}">
    <!-- Floating toggle button to reopen sidebar when collapsed -->
    <button type="button" class="sidebar-floating-toggle" id="sidebar-floating-toggle" title="Buka Sidebar (Ctrl+B)" aria-label="Buka Sidebar">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
    </button>

    @if(!$detailOnly)
        @include('todos.slices.sidebar.pane')
        @include('todos.slices.board.pane')
    @endif

    @include('todos.slices.task-detail.pane')
</div>

{{-- ===== MODALS & OVERLAYS ===== --}}
@include('todos.slices.modals.workspace-modal')
@include('todos.slices.modals.project-modal')
@include('todos.slices.modals.list-modal')
@include('todos.slices.modals.tag-modal')
@include('todos.slices.modals.task-modal')
@include('todos.slices.modals.command-modal')
@include('todos.slices.modals.confirm-modal')
@include('todos.slices.modals.priority-popup')

<div id="todo-toast" class="todo-toast" role="alert" aria-live="assertive"></div>

@php
    $todoConfig = [
        'activeTodoId' => $activeTodo?->id,
        'currentProjectId' => $currentProjectId ? (int) $currentProjectId : null,
        'currentWorkspaceId' => (int) $currentWorkspaceId,
        'userId' => (string) auth()->user()->user_id,
        'currentTodoStatusFilter' => request()->filled('status') ? request('status') : null,
        'todoSystemListIds' => $todoLists->whereNotNull('system_status')->pluck('id', 'system_status'),
        'tags' => $tags->map(fn ($tag) => [
            'id' => $tag->id,
            'name' => $tag->name,
            'color' => $tag->color,
        ])->values(),
        'routes' => [
            'index' => route('todos.index'),
            'login' => route('login'),
            'workspacesStore' => route('todos.workspaces.store'),
            'projectsStore' => route('todos.projects.store'),
            'listsStore' => route('todos.lists.store'),
            'listsReorder' => route('todos.lists.reorder'),
            'tagsStore' => route('todos.tags.store'),
            'todosStore' => route('todos.store'),
            'cardsReorder' => route('todos.cards.reorder'),
        ],
    ];
@endphp
<script id="todo-config" type="application/json">@json($todoConfig)</script>
@endsection

@section('scripts')
    @vite(['resources/js/todos/index.js'])
@endsection
