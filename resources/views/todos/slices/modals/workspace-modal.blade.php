{{-- New Workspace Modal --}}
<div id="modal-workspace" class="todo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="workspace-modal-title">
    <div class="todo-modal" style="max-width:340px;">
        <h3 class="todo-modal-title" id="workspace-modal-title">New Workspace</h3>
        <input type="hidden" id="workspace-id-input" value="">
        <div class="form-group">
            <label class="form-label" for="workspace-name-input">Workspace name</label>
            <input type="text" id="workspace-name-input" class="form-input" maxlength="100" placeholder="e.g. Product, Personal">
        </div>
        <div class="modal-footer">
            <button class="icon-btn" onclick="closeModals()">Cancel</button>
            <button class="primary-btn" id="workspace-submit-button" onclick="submitNewWorkspace()">Create workspace</button>
        </div>
    </div>
</div>
