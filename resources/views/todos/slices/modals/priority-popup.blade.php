<div id="task-priority-popup" class="task-priority-popup" role="dialog" aria-label="Change card priority" hidden>
    <div class="task-priority-popup-header">
        <div>
            <p class="task-priority-popup-eyebrow">Card settings</p>
            <h2 class="task-priority-popup-title">Priority</h2>
        </div>
        <button type="button" class="task-priority-popup-close" aria-label="Close priority menu" onclick="closeTaskPriorityPopup(true)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>
        </button>
    </div>
    <div class="task-priority-options">
        <button type="button" class="task-priority-option" data-priority="urgent" onclick="selectTaskPriority('urgent')">
            <span class="task-priority-option-dot" aria-hidden="true"></span><span class="task-priority-option-label">Urgent</span><span class="task-priority-option-hint">Do first</span>
            <svg class="task-priority-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
        </button>
        <button type="button" class="task-priority-option" data-priority="high" onclick="selectTaskPriority('high')">
            <span class="task-priority-option-dot" aria-hidden="true"></span><span class="task-priority-option-label">High</span><span class="task-priority-option-hint">Important</span>
            <svg class="task-priority-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
        </button>
        <button type="button" class="task-priority-option" data-priority="medium" onclick="selectTaskPriority('medium')">
            <span class="task-priority-option-dot" aria-hidden="true"></span><span class="task-priority-option-label">Medium</span><span class="task-priority-option-hint">Normal pace</span>
            <svg class="task-priority-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
        </button>
        <button type="button" class="task-priority-option" data-priority="low" onclick="selectTaskPriority('low')">
            <span class="task-priority-option-dot" aria-hidden="true"></span><span class="task-priority-option-label">Low</span><span class="task-priority-option-hint">When free</span>
            <svg class="task-priority-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
        </button>
    </div>
    <p class="task-priority-popup-footer">Updates automatically</p>
</div>
