{{-- New Task Modal --}}
<div id="modal-task" class="todo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
    <div class="todo-modal">
        <h3 class="todo-modal-title" id="task-modal-title">New Task</h3>

        @if($currentProject)
            <div style="display:flex;align-items:center;gap:7px;margin-bottom:14px;padding:8px 10px;background:var(--todo-accent-soft);border:1px solid var(--todo-accent-muted);border-radius:var(--todo-radius-sm);font-size:12px;color:var(--text-secondary);">
                <span class="project-dot" style="background:{{ $currentProject->color }};"></span>
                Adding to project: <strong style="color:var(--text);">{{ $currentProject->name }}</strong>
            </div>
        @endif

        <div class="form-group">
            <label class="form-label" for="task-title-input">Task Title <span class="required-marker">* required</span></label>
            <textarea id="task-title-input" class="form-textarea" rows="3" maxlength="255" placeholder="e.g. Fix auth token refresh" required aria-required="true" aria-describedby="task-title-shortcut-hint"></textarea>
            <span id="task-title-shortcut-hint" class="form-help">Enter to save &bull; Ctrl+Enter for new line</span>
        </div>
        <div class="form-group">
            <label class="form-label">Description</label>
            <textarea id="task-desc-input" class="form-textarea" rows="4" placeholder="Add details, context, or acceptance criteria... (optional)"></textarea>
        </div>
        <div class="form-group">
            <label class="form-label" for="task-list-select">List</label>
            <select id="task-list-select" class="form-select" required>
                <option value="" disabled selected>{{ $todoLists->isEmpty() ? 'Create a list first' : 'Choose a list' }}</option>
                @foreach($todoLists as $todoList)
                    <option value="{{ $todoList->id }}">{{ $todoList->name }}</option>
                @endforeach
            </select>
        </div>
        <div class="modal-row">
            <div class="form-group">
                <label class="form-label">Priority</label>
                <select id="task-priority-select" class="form-select">
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                </select>
            </div>
        </div>
        <div class="form-group">
            <div class="task-tags-field-header">
                <span class="form-label" style="margin-bottom:0;">Tags</span>
                <button type="button" class="task-tag-manage-link" onclick="openManageTagsModal(true)">+ Create tag</button>
            </div>
            <div class="task-tag-selector" id="task-modal-tags">
                @forelse($tags as $tag)
                    <label class="task-tag-checkbox-pill" data-tag-id="{{ $tag->id }}" style="--tag-color:{{ $tag->color }};">
                        <input type="checkbox" name="task_tag_ids[]" value="{{ $tag->id }}">
                        <span class="task-tag-dot" aria-hidden="true"></span>
                        <span class="task-tag-label">{{ $tag->name }}</span>
                    </label>
                @empty
                    <span class="task-tag-empty-hint" id="task-modal-tags-empty">No tags yet.</span>
                @endforelse
            </div>
        </div>
        <div class="modal-footer">
            <button class="icon-btn" onclick="closeModals()">Cancel</button>
            <button class="primary-btn" onclick="submitNewTask()">Save Task</button>
        </div>
    </div>
</div>
