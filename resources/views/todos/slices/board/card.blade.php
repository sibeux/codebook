<article class="task-card board-task-card {{ $t->status === 'done' ? 'done' : '' }} {{ $activeTodo?->id === $t->id ? 'active' : '' }}" id="task-card-{{ $t->id }}" data-project-id="{{ $t->todo_project_id }}" data-todo-id="{{ $t->id }}" data-list-id="{{ $column->id }}" data-status="{{ $t->status }}" data-persisted-list-id="{{ $column->id }}" data-persisted-status="{{ $t->status }}" data-priority="{{ $t->priority }}" data-persisted-priority="{{ $t->priority }}" data-tag-ids="{{ $t->tags->pluck('id')->implode(',') }}" data-is-pinned="{{ (int) $t->is_pinned }}" data-persisted-is-pinned="{{ (int) $t->is_pinned }}" data-created-at="{{ $t->created_at->timestamp }}" data-updated-at="{{ $t->updated_at->timestamp }}" draggable="true" ondragstart="startTodoDrag(event, {{ $t->id }})" ondragend="endTodoDrag(event)">
    <div class="task-checkbox-wrap">
        <input type="checkbox" class="task-checkbox" aria-label="Mark {{ $t->title }} done" {{ $t->status === 'done' ? 'checked' : '' }} onclick="event.stopPropagation(); toggleTaskDone({{ $t->id }}, this.checked)">
    </div>
    <div class="task-card-body">
        <a class="task-card-link" href="{{ route('todos.index', array_merge(request()->query(), ['active' => $t->id])) }}">
            <div class="task-title-text"><span class="task-title-label">{{ $t->title }}</span></div>
        </a>
        <div class="task-card-meta">
            @if($t->is_pinned)
                <span class="task-pin-badge" title="Pinned card" aria-label="Pinned card">&#128204;</span>
            @endif
            @if($t->project)
                <span style="display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--muted);">
                    <span class="project-dot" style="width:5px;height:5px;background:{{ $t->project->color }};"></span>{{ $t->project->name }}
                </span>
            @endif
            <span class="task-priority-badge task-priority-value priority-{{ $t->priority }}" data-todo-id="{{ $t->id }}" data-priority="{{ $t->priority }}" data-persisted-priority="{{ $t->priority }}">
                <span class="task-priority-dot" aria-hidden="true"></span><span class="task-priority-label">{{ $t->priority }}</span>
            </span>
            @if($t->items->count() > 0)
                <span class="task-items-count"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>{{ $t->items->count() }}</span>
            @endif
        </div>
        @if($t->tags->isNotEmpty())
            <div class="task-card-tags" data-todo-id="{{ $t->id }}">
                @foreach($t->tags as $tag)
                    <span class="task-tag-pill" data-tag-id="{{ $tag->id }}" style="--tag-color:{{ $tag->color }};">
                        <span class="task-tag-dot" aria-hidden="true"></span>
                        <span class="task-tag-label">{{ $tag->name }}</span>
                    </span>
                @endforeach
            </div>
        @else
            <div class="task-card-tags" data-todo-id="{{ $t->id }}" hidden></div>
        @endif
    </div>
</article>
