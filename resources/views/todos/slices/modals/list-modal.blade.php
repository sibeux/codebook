{{-- New List Modal --}}
<div id="modal-list" class="todo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="list-modal-title">
    <div class="todo-modal" style="max-width:360px;">
        <h3 class="todo-modal-title" id="list-modal-title">Add a list</h3>
        <input type="hidden" id="list-id-input" value="">
        <div class="form-group">
            <label class="form-label" for="list-name-input">List name</label>
            <input type="text" id="list-name-input" class="form-input" maxlength="80" placeholder="e.g. Review, Backlog">
        </div>
        <div class="form-group">
            <span class="form-label">List color</span>
            <input type="hidden" id="list-color-input" value="#6366f1">
            <span class="todo-color-help">Drag the palette for any shade, or enter a HEX value.</span>
            <div class="todo-color-picker">
                <div class="todo-color-plane" id="list-color-plane" role="group" tabindex="0" aria-label="List color saturation and brightness" aria-describedby="list-color-help" onpointerdown="startTodoColorPick(event, 'list')" onpointermove="moveTodoColorPick(event, 'list')" onkeydown="handleTodoColorPlaneKeydown(event, 'list')">
                    <span class="todo-color-plane-cursor" aria-hidden="true"></span>
                </div>
                <label class="todo-color-hue-row" for="list-color-hue">Hue
                    <input type="range" id="list-color-hue" class="todo-color-hue" min="0" max="359" step="1" value="245" aria-label="List color hue" oninput="updateTodoColorHue('list', this.value)">
                </label>
            </div>
            <span class="sr-only" id="list-color-help">Click or drag to adjust saturation and brightness. Use arrow keys while focused for precise adjustment.</span>
            <div class="todo-color-custom-row">
                <span class="todo-color-preview" id="list-color-preview" aria-hidden="true"></span>
                <label class="todo-color-custom-label" for="list-color-custom">Custom HEX</label>
                <input type="text" id="list-color-custom" class="todo-color-hex-input" value="#6366f1" maxlength="7" pattern="#[0-9A-Fa-f]{6}" inputmode="text" autocomplete="off" spellcheck="false" aria-label="Custom list color in HEX" oninput="updateTodoCustomColor('list', this)">
            </div>
        </div>
        <div class="modal-footer">
            <button class="icon-btn" onclick="closeModals()">Cancel</button>
            <button class="primary-btn" id="list-submit-button" onclick="submitNewList()">Create list</button>
        </div>
    </div>
</div>
