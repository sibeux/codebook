<div id="todo-confirm-modal" class="todo-modal-overlay" role="presentation" aria-hidden="true" onclick="resolveTodoAction(false)">
    <section class="todo-confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="todo-confirm-title" aria-describedby="todo-confirm-message" onclick="event.stopPropagation()">
        <div class="todo-confirm-heading">
            <div class="todo-confirm-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>
            </div>
            <div class="todo-confirm-copy">
                <h2 class="todo-confirm-title" id="todo-confirm-title">Hapus item?</h2>
                <p class="todo-confirm-message" id="todo-confirm-message">Tindakan ini tidak dapat dibatalkan.</p>
            </div>
        </div>
        <div class="todo-confirm-footer">
            <button class="todo-confirm-cancel" id="todo-confirm-cancel" type="button" onclick="resolveTodoAction(false)">Batal</button>
            <button class="todo-confirm-submit" id="todo-confirm-submit" type="button" onclick="resolveTodoAction(true)">Hapus</button>
        </div>
    </section>
</div>
