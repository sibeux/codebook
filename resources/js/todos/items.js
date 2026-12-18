import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { refreshTodoShell } from './shell.js';
import { csrfToken, todoState } from './state.js';
import { insertNewLineAtCursor } from './task-detail.js';

let isPostingThreadNote = false;

export function openNewCommandModal(todoId) {
    todoState.activeTodoId = todoId;
    document.getElementById('modal-command').style.display = 'flex';
    document.getElementById('command-text-input').focus();
}

export async function submitNewCommand() {
    const content = document.getElementById('command-text-input').value.trim();
    if (!content || !todoState.activeTodoId) {
        showToast('Command wajib diisi.');
        return;
    }

    try {
        await todoRequest(`/todos/${todoState.activeTodoId}/items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ type: 'command', content }),
        });
        await refreshTodoShell();
    } catch (error) {
        showToast(error.message);
    }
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
    if (isPostingThreadNote) {
        return;
    }

    const input = document.getElementById('new-thread-input');
    const content = input.value.trim();
    if (!content) {
        showToast('Catatan wajib diisi.');
        return;
    }

    isPostingThreadNote = true;

    try {
        await todoRequest(`/todos/${todoId}/items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ type: 'note', content }),
        });
        await refreshTodoShell();
    } catch (error) {
        showToast(error.message);
    } finally {
        isPostingThreadNote = false;
    }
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

    try {
        const response = await todoRequest(`/todos/items/${itemId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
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

    try {
        await todoRequest(`/todos/items/${itemId}`, {
            method: 'DELETE',
            headers: { 'X-CSRF-TOKEN': csrfToken },
        });
        await refreshTodoShell();
    } catch (error) {
        showToast(error.message);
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
