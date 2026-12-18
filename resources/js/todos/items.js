import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { closeModals } from './shell.js';
import { csrfToken, todoState } from './state.js';
import { formatThreadEntryTimes, insertNewLineAtCursor } from './task-detail.js';

let optimisticItemSequence = 0;

function updateTaskCardItemsCount(todoId, delta) {
    if (!todoId || !delta) {
        return;
    }

    const card = document.getElementById(`task-card-${todoId}`);
    const meta = card?.querySelector('.task-card-meta');
    if (!meta) {
        return;
    }

    let badge = meta.querySelector('.task-items-count');
    const currentCount = badge ? Number(badge.textContent.trim() || 0) : 0;
    const nextCount = Math.max(0, currentCount + delta);

    if (nextCount === 0) {
        badge?.remove();
        return;
    }

    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'task-items-count';
        meta.append(badge);
    }

    badge.innerHTML = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    badge.append(document.createTextNode(String(nextCount)));
}

function buildThreadEntryElement({ id, type = 'note', content, createdAt = new Date().toISOString() }) {
    const entry = document.createElement('div');
    entry.className = 'thread-entry';
    entry.id = `thread-entry-${id}`;
    entry.dataset.itemId = String(id);

    const header = document.createElement('div');
    header.className = 'thread-entry-header';

    const timeWrap = document.createElement('span');
    timeWrap.className = 'thread-entry-time';

    const typeDot = document.createElement('span');
    typeDot.className = 'thread-type-dot';
    typeDot.textContent = type;

    const timeEl = document.createElement('time');
    timeEl.className = 'thread-entry-local-time';
    timeEl.setAttribute('datetime', createdAt);
    timeEl.textContent = createdAt;
    timeWrap.append(typeDot, timeEl);

    const actions = document.createElement('div');
    actions.className = 'thread-entry-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.dataset.commentAction = 'edit';
    editBtn.dataset.itemId = String(id);
    editBtn.className = 'thread-edit-btn';
    editBtn.setAttribute('aria-label', 'Edit comment');
    editBtn.title = 'Edit comment';
    editBtn.textContent = 'Edit';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.dataset.commentAction = 'delete';
    deleteBtn.dataset.itemId = String(id);
    deleteBtn.className = 'thread-delete-btn';
    deleteBtn.setAttribute('aria-label', 'Delete comment');
    deleteBtn.title = 'Delete comment';
    deleteBtn.innerHTML = '&times;';

    actions.append(editBtn, deleteBtn);
    header.append(timeWrap, actions);

    const contentEl = document.createElement('p');
    contentEl.className = 'thread-content';
    contentEl.id = `thread-content-${id}`;
    contentEl.textContent = content;

    const editWrap = document.createElement('div');
    editWrap.className = 'thread-edit-wrap';
    editWrap.id = `thread-edit-wrap-${id}`;
    editWrap.hidden = true;

    const editTextarea = document.createElement('textarea');
    editTextarea.className = 'thread-edit-textarea';
    editTextarea.id = `thread-edit-input-${id}`;
    editTextarea.rows = 4;
    editTextarea.wrap = 'soft';
    editTextarea.setAttribute('aria-label', 'Edit comment');
    editTextarea.dataset.commentEditInput = String(id);
    editTextarea.value = content;

    const editActions = document.createElement('div');
    editActions.className = 'thread-edit-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'icon-btn';
    cancelBtn.type = 'button';
    cancelBtn.dataset.commentAction = 'cancel';
    cancelBtn.dataset.itemId = String(id);
    cancelBtn.textContent = 'Cancel';

    const saveBtn = document.createElement('button');
    saveBtn.className = 'primary-btn';
    saveBtn.type = 'button';
    saveBtn.dataset.commentAction = 'save';
    saveBtn.dataset.itemId = String(id);
    saveBtn.textContent = 'Save';

    editActions.append(cancelBtn, saveBtn);
    editWrap.append(editTextarea, editActions);
    entry.append(header, contentEl, editWrap);

    formatThreadEntryTimes(entry);

    return entry;
}

function hydrateThreadEntryElement(entry, item) {
    if (!entry || !item) {
        return;
    }

    const realId = String(item.id);
    entry.id = `thread-entry-${realId}`;
    entry.dataset.itemId = realId;
    delete entry.dataset.optimistic;

    entry.querySelectorAll('[data-item-id]').forEach((el) => {
        el.dataset.itemId = realId;
    });

    const contentEl = entry.querySelector('.thread-content');
    if (contentEl) {
        contentEl.id = `thread-content-${realId}`;
        contentEl.textContent = item.content;
    }

    const editWrap = entry.querySelector('.thread-edit-wrap');
    if (editWrap) {
        editWrap.id = `thread-edit-wrap-${realId}`;
    }

    const editInput = entry.querySelector('.thread-edit-textarea');
    if (editInput) {
        editInput.id = `thread-edit-input-${realId}`;
        editInput.dataset.commentEditInput = realId;
        editInput.value = item.content;
    }

    const timeEl = entry.querySelector('.thread-entry-local-time');
    if (timeEl && item.created_at) {
        timeEl.setAttribute('datetime', item.created_at);
        formatThreadEntryTimes(entry);
    }
}

function buildCommandBoxElement({ id, content }) {
    const box = document.createElement('div');
    box.className = 'cmd-box';
    box.dataset.itemId = String(id);

    const code = document.createElement('code');
    code.className = 'cmd-box-code';
    code.textContent = content;

    const actions = document.createElement('div');
    actions.className = 'cmd-box-actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'cmd-btn';
    copyBtn.type = 'button';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => copyToClipboard(code.textContent, copyBtn));

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'cmd-btn danger';
    deleteBtn.type = 'button';
    deleteBtn.innerHTML = '&times;';
    deleteBtn.addEventListener('click', () => deleteItem(Number(box.dataset.itemId)));

    actions.append(copyBtn, deleteBtn);
    box.append(code, actions);

    return box;
}

function ensureThreadEmptyState(container) {
    if (!container) {
        return;
    }

    const hasEntries = container.querySelector('.thread-entry') !== null;
    const empty = container.querySelector('.thread-empty');

    if (!hasEntries && !empty) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'thread-empty';
        emptyEl.textContent = 'No notes yet. Write your first update above!';
        container.append(emptyEl);
    } else if (hasEntries && empty) {
        empty.remove();
    }
}

function ensureCommandsEmptyState(container) {
    if (!container) {
        return;
    }

    const hasCommands = container.querySelector('.cmd-box') !== null;
    const empty = container.querySelector('.cmd-empty');

    if (!hasCommands && !empty) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'cmd-empty';
        emptyEl.innerHTML = `Save daily shell commands here (e.g. <code style="font-family:'JetBrains Mono',monospace;font-size:11px;background:var(--panel);padding:1px 4px;border-radius:3px;">git branch</code>, <code style="font-family:'JetBrains Mono',monospace;font-size:11px;background:var(--panel);padding:1px 4px;border-radius:3px;">php artisan migrate</code>) for one-click copy.`;
        container.append(emptyEl);
    } else if (hasCommands && empty) {
        empty.remove();
    }
}

export function openNewCommandModal(todoId) {
    todoState.activeTodoId = todoId;
    document.getElementById('modal-command').style.display = 'flex';
    document.getElementById('command-text-input').focus();
}

export async function submitNewCommand() {
    const input = document.getElementById('command-text-input');
    const content = input.value.trim();
    const todoId = todoState.activeTodoId;
    if (!content || !todoId) {
        showToast('Command wajib diisi.');
        return;
    }

    input.value = '';
    closeModals();

    const container = document.getElementById('commands-container');
    optimisticItemSequence += 1;
    const tempId = -(Date.now() + optimisticItemSequence);
    const optimisticBox = buildCommandBoxElement({ id: tempId, content });
    optimisticBox.dataset.optimistic = '1';

    if (container) {
        container.querySelector('.cmd-empty')?.remove();
        container.prepend(optimisticBox);
    }
    updateTaskCardItemsCount(todoId, 1);

    const createPromise = (async () => {
        try {
            const response = await todoRequest(`/todos/${todoId}/items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
                body: JSON.stringify({ type: 'command', content }),
            }, { showProgress: false });
            const data = await response.json();

            if (optimisticBox.isConnected && data?.item) {
                optimisticBox.dataset.itemId = String(data.item.id);
                delete optimisticBox.dataset.optimistic;
                delete optimisticBox._createPromise;
            }

            return data?.item ?? null;
        } catch (error) {
            if (optimisticBox.isConnected) {
                optimisticBox.remove();
                ensureCommandsEmptyState(container);
            }
            updateTaskCardItemsCount(todoId, -1);
            showToast(error.message || 'Command tidak dapat disimpan.');
            return null;
        }
    })();

    optimisticBox._createPromise = createPromise;
    await createPromise;
}

export function handleNewThreadKeydown(event, todoId) {
    if (event.key !== 'Enter' || event.isComposing) {
        return;
    }

    if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        insertNewLineAtCursor(event.target);
        return;
    }

    if (!event.shiftKey && !event.altKey) {
        event.preventDefault();
        postThreadNote(todoId);
    }
}

export async function postThreadNote(todoId) {
    const input = document.getElementById('new-thread-input');
    if (!input) {
        return;
    }

    const content = input.value.trim();
    if (!content) {
        showToast('Catatan wajib diisi.');
        return;
    }

    input.value = '';
    input.focus();

    const container = document.getElementById('thread-stream-container');
    optimisticItemSequence += 1;
    const tempId = -(Date.now() + optimisticItemSequence);
    const optimisticEntry = buildThreadEntryElement({ id: tempId, type: 'note', content });
    optimisticEntry.dataset.optimistic = '1';

    if (container) {
        container.querySelector('.thread-empty')?.remove();
        container.prepend(optimisticEntry);
    }
    updateTaskCardItemsCount(todoId, 1);

    const createPromise = (async () => {
        try {
            const response = await todoRequest(`/todos/${todoId}/items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
                body: JSON.stringify({ type: 'note', content }),
            }, { showProgress: false });
            const data = await response.json();

            if (optimisticEntry.isConnected && data?.item) {
                hydrateThreadEntryElement(optimisticEntry, data.item);
                delete optimisticEntry._createPromise;
            }

            return data?.item ?? null;
        } catch (error) {
            if (optimisticEntry.isConnected) {
                optimisticEntry.remove();
                ensureThreadEmptyState(container);
            }
            updateTaskCardItemsCount(todoId, -1);
            if (input.isConnected && !input.value.trim()) {
                input.value = content;
            }
            showToast(error.message || 'Catatan tidak dapat disimpan.');
            return null;
        }
    })();

    optimisticEntry._createPromise = createPromise;
    await createPromise;
}

export function editThreadNote(itemId) {
    const content = document.getElementById(`thread-content-${itemId}`);
    const editor = document.getElementById(`thread-edit-wrap-${itemId}`);
    const input = document.getElementById(`thread-edit-input-${itemId}`);

    if (!content || !editor || !input) {
        return;
    }

    input.value = content.textContent.trim();
    content.hidden = true;
    editor.hidden = false;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
}

export function cancelThreadNoteEdit(itemId) {
    const content = document.getElementById(`thread-content-${itemId}`);
    const editor = document.getElementById(`thread-edit-wrap-${itemId}`);
    const input = document.getElementById(`thread-edit-input-${itemId}`);

    if (!content || !editor || !input) {
        return;
    }

    input.value = content.textContent.trim();
    content.hidden = false;
    editor.hidden = true;
}

export function handleThreadNoteKeydown(event, itemId) {
    if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cancelThreadNoteEdit(itemId);
        return;
    }

    if (event.key !== 'Enter' || event.isComposing) {
        return;
    }

    if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        insertNewLineAtCursor(event.target);
        return;
    }

    if (!event.shiftKey && !event.altKey) {
        event.preventDefault();
        saveThreadNote(itemId);
    }
}

export async function saveThreadNote(itemId) {
    const content = document.getElementById(`thread-content-${itemId}`);
    const editor = document.getElementById(`thread-edit-wrap-${itemId}`);
    const input = document.getElementById(`thread-edit-input-${itemId}`);

    if (!content || !editor || !input) {
        return;
    }

    const nextContent = input.value.trim();
    const previousContent = content.textContent.trim();

    if (!nextContent) {
        showToast('Komentar tidak boleh kosong.');
        input.focus();
        return;
    }

    content.textContent = nextContent;
    content.hidden = false;
    editor.hidden = true;

    let resolvedItemId = itemId;
    if (resolvedItemId < 0) {
        const entry = document.getElementById(`thread-entry-${itemId}`);
        const createdItem = await entry?._createPromise;
        resolvedItemId = createdItem?.id ?? null;
        if (!resolvedItemId) {
            return;
        }
    }

    try {
        const response = await todoRequest(`/todos/items/${resolvedItemId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ content: nextContent }),
        }, { showProgress: false });
        const data = await response.json();

        content.textContent = data.item.content;
        input.value = data.item.content;
    } catch (error) {
        content.textContent = previousContent;
        content.hidden = true;
        editor.hidden = false;
        input.value = nextContent;
        showToast(error.message);
    }
}

export async function deleteItem(itemId) {
    const confirmed = await confirmTodoAction({
        title: 'Hapus item?',
        message: 'Item ini akan dihapus permanen.',
        confirmLabel: 'Hapus item',
    });

    if (!confirmed) {
        return;
    }

    const threadEntry = document.getElementById(`thread-entry-${itemId}`);
    const cmdBox = !threadEntry ? document.querySelector(`.cmd-box[data-item-id="${itemId}"]`) : null;
    const targetEl = threadEntry || cmdBox;
    const parent = targetEl?.parentElement || null;
    const nextSibling = targetEl?.nextElementSibling || null;
    const todoId = todoState.activeTodoId;

    if (targetEl) {
        targetEl.remove();
        if (threadEntry) {
            ensureThreadEmptyState(parent);
        } else if (cmdBox) {
            ensureCommandsEmptyState(parent);
        }
        updateTaskCardItemsCount(todoId, -1);
    }

    let resolvedItemId = itemId;
    if (resolvedItemId < 0) {
        const createdItem = await targetEl?._createPromise;
        resolvedItemId = createdItem?.id ?? null;
        if (!resolvedItemId) {
            return;
        }
    }

    try {
        await todoRequest(`/todos/items/${resolvedItemId}`, {
            method: 'DELETE',
            headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        }, { showProgress: false });
    } catch (error) {
        if (targetEl && parent?.isConnected) {
            if (threadEntry) {
                parent.querySelector('.thread-empty')?.remove();
            } else if (cmdBox) {
                parent.querySelector('.cmd-empty')?.remove();
            }

            if (nextSibling && nextSibling.parentElement === parent) {
                parent.insertBefore(targetEl, nextSibling);
            } else {
                parent.append(targetEl);
            }
            updateTaskCardItemsCount(todoId, 1);
        }
        showToast(error.message || 'Item tidak dapat dihapus.');
    }
}

export function initCommentEvents() {
    document.addEventListener('click', (event) => {
        const button = event.target.closest('[data-comment-action]');
        if (!button) {
            return;
        }

        const action = button.dataset.commentAction;
        if (action === 'post') {
            postThreadNote(Number(button.dataset.todoId));
            return;
        }

        const itemId = Number(button.dataset.itemId);
        if (!itemId) {
            return;
        }

        if (action === 'edit') {
            editThreadNote(itemId);
        } else if (action === 'delete') {
            deleteItem(itemId);
        } else if (action === 'cancel') {
            cancelThreadNoteEdit(itemId);
        } else if (action === 'save') {
            saveThreadNote(itemId);
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.target.id === 'new-thread-input') {
            handleNewThreadKeydown(event, Number(event.target.dataset.todoId));
            return;
        }

        const editItemId = Number(event.target.dataset?.commentEditInput);
        if (editItemId) {
            handleThreadNoteKeydown(event, editItemId);
        }
    });
}

export function copyToClipboard(text, btnElement) {
    navigator.clipboard.writeText(text).then(() => {
        const originalText = btnElement.innerText;
        btnElement.innerText = 'Copied!';
        btnElement.style.borderColor = '#10b981';
        btnElement.style.color = '#10b981';
        setTimeout(() => {
            btnElement.innerText = originalText;
            btnElement.style.borderColor = '';
            btnElement.style.color = '';
        }, 1500);
    }).catch(() => showToast('Clipboard tidak tersedia.'));
}
