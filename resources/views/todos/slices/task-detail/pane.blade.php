{{-- ===== TASK DETAIL PAGE ===== --}}
@if($activeTodo)
    <button class="task-modal-backdrop" id="task-modal-backdrop" type="button" onclick="closeTaskModal()" aria-label="Close card details"></button>
@else
    <button class="task-modal-backdrop" id="task-modal-backdrop" type="button" onclick="closeTaskModal()" aria-label="Close card details" hidden></button>
@endif
<main class="pane-workspace {{ $activeTodo ? '' : 'is-empty' }}" id="task-workspace-container" role="{{ $activeTodo ? 'dialog' : 'region' }}" @if($activeTodo) aria-modal="true" aria-labelledby="ws-task-title" tabindex="-1" @endif>
    @if($activeTodo)
        <div class="task-workspace-content">
            <div class="task-modal-toolbar">
                <span class="task-modal-toolbar-label">Card details</span>
                <button class="task-modal-close" id="close-task-modal" type="button" onclick="closeTaskModal()" aria-label="Close card details" title="Close card details">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>
                </button>
            </div>

            <div class="task-detail-columns">
                <div class="task-detail-left-column">
                    {{-- Header Card --}}
                    <div class="ws-header-card">
                        <div class="ws-header-top">
                            <div style="flex:1;min-width:0;">
                                <div class="ws-header-badges">
                                    <button type="button" class="task-priority-badge task-priority-value task-priority-trigger priority-{{ $activeTodo->priority }}" id="ws-badge-priority" data-todo-id="{{ $activeTodo->id }}" data-priority="{{ $activeTodo->priority }}" data-persisted-priority="{{ $activeTodo->priority }}" aria-label="Change priority for {{ $activeTodo->title }}" aria-haspopup="dialog" aria-expanded="false" onclick="openTaskPriorityPopup(event, this)">
                                        <span class="task-priority-dot" aria-hidden="true"></span><span class="task-priority-label">{{ $activeTodo->priority }}</span>
                                        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>
                                    </button>
                                    @if($activeTodo->project)
                                        <span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--muted);">
                                            <span class="project-dot" style="background:{{ $activeTodo->project->color }};"></span>
                                            {{ $activeTodo->project->name }}
                                        </span>
                                    @endif
                                    <select class="ws-status-select" aria-label="Move card to list" onchange="updateTaskList({{ $activeTodo->id }}, this.value)">
                                        @foreach($todoLists as $todoList)
                                            <option value="{{ $todoList->id }}" {{ $activeTodo->todo_list_id === $todoList->id ? 'selected' : '' }}>{{ $todoList->name }}</option>
                                        @endforeach
                                    </select>
                                    <button type="button" class="task-pin-toggle {{ $activeTodo->is_pinned ? 'is-active' : '' }}" id="task-pin-toggle" data-is-pinned="{{ (int) $activeTodo->is_pinned }}" aria-pressed="{{ $activeTodo->is_pinned ? 'true' : 'false' }}" onclick="toggleTaskPinned({{ $activeTodo->id }})">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 3 5 5-4 1-4 4v4l-2 2-2-6-6-2 2-2h4l4-4 1-4Z"/></svg>
                                        <span>{{ $activeTodo->is_pinned ? 'Pinned' : 'Pin card' }}</span>
                                    </button>
                                </div>

                                {{-- Title display --}}
                                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
                                    <h2 class="ws-task-title" id="ws-task-title">{{ $activeTodo->title }}</h2>
                                    <button type="button" class="ws-edit-title-btn" id="edit-task-title-btn" onclick="startTaskTitleEdit()" aria-label="Edit task title" title="Edit task title">
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
                                        <span>Edit title</span>
                                    </button>
                                </div>

                                {{-- Title editor --}}
                                <div class="ws-title-edit-wrap" id="ws-task-title-editor">
                                    <textarea id="ws-task-title-input" class="ws-title-input" rows="2" maxlength="255" aria-label="Task title">{{ $activeTodo->title }}</textarea>
                                    <div class="ws-title-edit-actions">
                                        <button type="button" class="primary-btn" onclick="saveTaskTitle()" style="font-size:11.5px;height:28px;padding:0 12px;">Save</button>
                                        <button type="button" class="icon-btn" onclick="cancelTaskTitleEdit()" style="font-size:11.5px;height:28px;">Cancel</button>
                                        <span class="ws-desc-edit-hint">Enter to save &bull; Ctrl+Enter for new line</span>
                                    </div>
                                </div>
                            </div>

                            <button class="ws-delete-btn" onclick="deleteActiveTask({{ $activeTodo->id }})" title="Delete Task">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                                Delete
                            </button>
                        </div>
                        <div class="ws-card-timestamps" aria-label="Card timestamps">
                            <span class="ws-card-timestamp">
                                <span class="ws-card-timestamp-label">Created</span>
                                <time class="todo-local-timestamp" datetime="{{ $activeTodo->created_at->toIso8601String() }}">{{ $activeTodo->created_at->format('d M Y, H:i') }}</time>
                            </span>
                            <span class="ws-card-timestamp">
                                <span class="ws-card-timestamp-label">Modified</span>
                                <time class="todo-local-timestamp" id="ws-task-modified-time" datetime="{{ $activeTodo->updated_at->toIso8601String() }}">{{ $activeTodo->updated_at->format('d M Y, H:i') }}</time>
                            </span>
                        </div>
                    </div>

                    <section class="ws-section task-description-section">
                        <div class="ws-section-header">
                            <span class="ws-section-title">Description</span>
                            <button type="button" class="ws-edit-title-btn" id="edit-task-desc-btn" onclick="startTaskDescEdit()" aria-label="Edit description" title="Edit description" style="padding:4px 8px;font-size:11px;gap:5px;">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
                                <span>Edit</span>
                            </button>
                        </div>
                        <p class="ws-task-desc {{ empty($activeTodo->description) ? 'is-empty' : '' }}" id="ws-task-desc">{{ $activeTodo->description ?: 'No description provided.' }}</p>

                        <div class="ws-desc-edit-wrap" id="ws-task-desc-editor">
                            <textarea id="ws-task-desc-input" class="form-textarea" rows="4" placeholder="Add details, context, or acceptance criteria..." aria-label="Task description">{{ $activeTodo->description }}</textarea>
                            <div class="ws-desc-edit-actions">
                                <button type="button" class="primary-btn" onclick="saveTaskDesc()" style="font-size:11.5px;height:28px;padding:0 12px;">Save</button>
                                <button type="button" class="icon-btn" onclick="cancelTaskDescEdit()" style="font-size:11.5px;height:28px;">Cancel</button>
                                <span class="ws-desc-edit-hint">Ctrl+Enter to save &bull; Esc to cancel</span>
                            </div>
                        </div>
                    </section>

                    @include('todos.slices.task-detail.commands')
                </div>

                @include('todos.slices.task-detail.comments')
            </div>
        </div>
    @else
        <div class="ws-empty-state">
            <div class="ws-empty-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            </div>
            <p>No task selected</p>
            <span>Choose a card from the board.</span>
        </div>
    @endif
</main>
