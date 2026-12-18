{{-- New Command Modal --}}
<div id="modal-command" class="todo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="command-modal-title">
    <div class="todo-modal">
        <h3 class="todo-modal-title" id="command-modal-title">Add Quick Command</h3>
        <div class="form-group">
            <label class="form-label">Command</label>
            <input type="text" id="command-text-input" class="form-input" placeholder="e.g. docker compose exec app php artisan migrate" style="font-family:'JetBrains Mono',monospace;font-size:12px;">
        </div>
        <div class="modal-footer">
            <button class="icon-btn" onclick="closeModals()">Cancel</button>
            <button class="primary-btn" onclick="submitNewCommand()">Save Command</button>
        </div>
    </div>
</div>
