{{-- Comments --}}
<div class="ws-section task-comments-section" data-todo-id="{{ $activeTodo->id }}">
    <div class="ws-section-header">
        <span class="ws-section-title">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            Comments
        </span>
    </div>

    <div class="thread-input-wrap">
        <textarea id="new-thread-input" class="thread-textarea" rows="3" wrap="soft" placeholder="Write a note, debug log, or code snippet..." data-todo-id="{{ $activeTodo->id }}"></textarea>
        <div class="thread-input-footer">
            <span class="thread-input-hint">Enter to post &bull; Ctrl+Enter for new line</span>
            <button type="button" class="primary-btn" data-comment-action="post" data-todo-id="{{ $activeTodo->id }}" style="height:28px;padding:0 12px;font-size:11.5px;">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                Post
            </button>
        </div>
    </div>

    <div id="thread-stream-container">
        @php $notes = $activeTodo->items->where('type', '!=', 'command'); @endphp
        @forelse($notes as $note)
            <div class="thread-entry" id="thread-entry-{{ $note->id }}" data-item-id="{{ $note->id }}">
                <div class="thread-entry-header">
                    <span class="thread-entry-time">
                        <span class="thread-type-dot">{{ $note->type }}</span>
                        <time class="thread-entry-local-time" datetime="{{ $note->created_at->toIso8601String() }}">
                            {{ $note->created_at->format('d M Y, H:i') }}
                        </time>
                    </span>
                    <div class="thread-entry-actions">
                        <button type="button" data-comment-action="edit" data-item-id="{{ $note->id }}" class="thread-edit-btn" aria-label="Edit comment" title="Edit comment">Edit</button>
                        <button type="button" data-comment-action="delete" data-item-id="{{ $note->id }}" class="thread-delete-btn" aria-label="Delete comment" title="Delete comment">&times;</button>
                    </div>
                </div>
                <p class="thread-content" id="thread-content-{{ $note->id }}">{{ $note->content }}</p>
                <div class="thread-edit-wrap" id="thread-edit-wrap-{{ $note->id }}" hidden>
                    <textarea class="thread-edit-textarea" id="thread-edit-input-{{ $note->id }}" rows="4" wrap="soft" aria-label="Edit comment" data-comment-edit-input="{{ $note->id }}">{{ $note->content }}</textarea>
                    <div class="thread-edit-actions">
                        <button class="icon-btn" type="button" data-comment-action="cancel" data-item-id="{{ $note->id }}">Cancel</button>
                        <button class="primary-btn" type="button" data-comment-action="save" data-item-id="{{ $note->id }}">Save</button>
                    </div>
                </div>
            </div>
        @empty
            <div class="thread-empty">No notes yet. Write your first update above!</div>
        @endforelse
    </div>
</div>
