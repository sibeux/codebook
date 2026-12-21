{{-- Manage / Create Tag Modal --}}
<div id="modal-tag" class="todo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="tag-modal-title">
    <div class="todo-modal" style="max-width:400px;">
        <h3 class="todo-modal-title" id="tag-modal-title">Manage Tags</h3>
        <input type="hidden" id="tag-id-input" value="">

        <div class="form-group">
            <label class="form-label" for="tag-name-input">Tag Name</label>
            <input type="text" id="tag-name-input" class="form-input" maxlength="40" placeholder="e.g. Bug, UI, Backend" onkeydown="if (event.key === 'Enter') { event.preventDefault(); submitTodoTag(); }">
        </div>

        <div class="form-group">
            <span class="form-label">Tag Color</span>
            <input type="hidden" id="tag-color-input" value="#6366f1">
            <span class="todo-color-help">Drag the palette for any shade, or enter a HEX value.</span>
            <div class="todo-color-picker">
                <div class="todo-color-plane" id="tag-color-plane" role="group" tabindex="0" aria-label="Tag color saturation and brightness" aria-describedby="tag-color-help" onpointerdown="startTodoColorPick(event, 'tag')" onpointermove="moveTodoColorPick(event, 'tag')" onkeydown="handleTodoColorPlaneKeydown(event, 'tag')">
                    <span class="todo-color-plane-cursor" aria-hidden="true"></span>
                </div>
                <label class="todo-color-hue-row" for="tag-color-hue">Hue
                    <input type="range" id="tag-color-hue" class="todo-color-hue" min="0" max="359" step="1" value="245" aria-label="Tag color hue" oninput="updateTodoColorHue('tag', this.value)">
                </label>
            </div>
            <span class="sr-only" id="tag-color-help">Click or drag to adjust saturation and brightness. Use arrow keys while focused for precise adjustment.</span>
            <div class="todo-color-custom-row">
                <span class="todo-color-preview" id="tag-color-preview" aria-hidden="true"></span>
                <label class="todo-color-custom-label" for="tag-color-custom">Custom HEX</label>
                <input type="text" id="tag-color-custom" class="todo-color-hex-input" value="#6366f1" maxlength="7" pattern="#[0-9A-Fa-f]{6}" inputmode="text" autocomplete="off" spellcheck="false" aria-label="Custom tag color in HEX" oninput="updateTodoCustomColor('tag', this)">
            </div>
        </div>

        <div class="tag-modal-form-actions">
            <button type="button" class="icon-btn" id="tag-cancel-edit-btn" onclick="resetTagForm()" style="display:none;">Cancel edit</button>
            <button type="button" class="primary-btn" id="tag-submit-button" onclick="submitTodoTag()">Create tag</button>
        </div>

        <div class="tag-modal-list-wrap">
            <span class="form-label">Existing Tags</span>
            <div class="tag-modal-list" id="tag-modal-list">
                @forelse($tags as $tag)
                    <div class="tag-modal-item" data-tag-id="{{ $tag->id }}">
                        <span class="task-tag-pill" style="--tag-color:{{ $tag->color }};">
                            <span class="task-tag-dot" aria-hidden="true"></span>
                            <span class="task-tag-label">{{ $tag->name }}</span>
                        </span>
                        <div class="tag-modal-item-actions">
                            <button type="button" class="tag-modal-action-btn" onclick="editTodoTag({{ $tag->id }})" aria-label="Edit tag {{ $tag->name }}" title="Edit tag">Edit</button>
                            <button type="button" class="tag-modal-action-btn danger" onclick="deleteTodoTag({{ $tag->id }})" aria-label="Delete tag {{ $tag->name }}" title="Delete tag">Delete</button>
                        </div>
                    </div>
                @empty
                    <p class="tag-modal-empty" id="tag-modal-empty">No tags yet. Create your first tag above.</p>
                @endforelse
            </div>
        </div>

        <div class="modal-footer">
            <button type="button" class="icon-btn" onclick="if (!closeTagModalIfReturning()) closeModals()">Close</button>
        </div>
    </div>
</div>
