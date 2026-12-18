{{-- New Project Modal --}}
<div id="modal-project" class="todo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
    <div class="todo-modal" style="max-width:340px;">
        <h3 class="todo-modal-title" id="project-modal-title">New Project</h3>
        <input type="hidden" id="project-id-input" value="">
        <div class="form-group">
            <label class="form-label" for="project-workspace-id">Workspace</label>
            <select id="project-workspace-id" class="form-select">
                @foreach($workspaces as $ws)
                    <option value="{{ $ws->id }}">{{ $ws->name }}{{ $ws->is_default ? ' (Default)' : '' }}</option>
                @endforeach
            </select>
        </div>
        <div class="form-group">
            <label class="form-label" for="project-name-input">Project Name</label>
            <input type="text" id="project-name-input" class="form-input" placeholder="e.g. Codebook, API Client">
        </div>
        <div class="form-group">
            <span class="form-label">Project Color</span>
            <input type="hidden" id="project-color-input" value="#6366f1">
            <span class="todo-color-help">Drag the palette for any shade, or enter a HEX value.</span>
            <div class="todo-color-picker">
                <div class="todo-color-plane" id="project-color-plane" role="group" tabindex="0" aria-label="Project color saturation and brightness" aria-describedby="project-color-help" onpointerdown="startTodoColorPick(event, 'project')" onpointermove="moveTodoColorPick(event, 'project')" onkeydown="handleTodoColorPlaneKeydown(event, 'project')">
                    <span class="todo-color-plane-cursor" aria-hidden="true"></span>
                </div>
                <label class="todo-color-hue-row" for="project-color-hue">Hue
                    <input type="range" id="project-color-hue" class="todo-color-hue" min="0" max="359" step="1" value="245" aria-label="Project color hue" oninput="updateTodoColorHue('project', this.value)">
                </label>
            </div>
            <span class="sr-only" id="project-color-help">Click or drag to adjust saturation and brightness. Use arrow keys while focused for precise adjustment.</span>
            <div class="todo-color-custom-row">
                <span class="todo-color-preview" id="project-color-preview" aria-hidden="true"></span>
                <label class="todo-color-custom-label" for="project-color-custom">Custom HEX</label>
                <input type="text" id="project-color-custom" class="todo-color-hex-input" value="#6366f1" maxlength="7" pattern="#[0-9A-Fa-f]{6}" inputmode="text" autocomplete="off" spellcheck="false" aria-label="Custom project color in HEX" oninput="updateTodoCustomColor('project', this)">
            </div>
        </div>
        <div class="modal-footer">
            <button class="icon-btn" onclick="closeModals()">Cancel</button>
            <button class="primary-btn" id="project-submit-button" onclick="submitNewProject()">Create Project</button>
        </div>
    </div>
</div>
