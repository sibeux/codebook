import { confirmTodoAction, showToast, todoFetch, todoRequest } from './api.js';
import { syncTodoColorPicker } from './color-picker.js';
import { closeTodoListMenus } from './menus.js';
import { refreshTodoShell } from './shell.js';
import { csrfToken, todoRoutes, todoState } from './state.js';

export function openNewListModal() {
    document.getElementById('list-name-input').value = '';
    syncTodoColorPicker('list', '#6366f1');
    document.getElementById('modal-list').style.display = 'flex';
    document.getElementById('list-name-input').focus();
}

export async function submitNewList() {
    const name = document.getElementById('list-name-input').value.trim();
    const customColorInput = document.getElementById('list-color-custom');
    if (!/^#[0-9a-f]{6}$/i.test(customColorInput.value.trim())) {
        customColorInput.setAttribute('aria-invalid', 'true');
        customColorInput.focus();
        showToast('Warna list harus berupa HEX 6 digit.');
        return;
    }
    const color = document.getElementById('list-color-input').value;

    if (!name) {
        showToast('Nama list wajib diisi.');
        document.getElementById('list-name-input').focus();
        return;
    }

    try {
        await todoRequest(todoRoutes.listsStore, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name, color, todo_project_id: todoState.currentProjectId }),
        });
        await refreshTodoShell();
    } catch (error) {
        showToast(error.message);
    }
}

export function editTodoListName(event, todoListId) {
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') {
        return;
    }

    event.preventDefault();
    const title = document.getElementById(`todo-list-title-${todoListId}`);
    const input = document.getElementById(`todo-list-title-input-${todoListId}`);

    if (!title || !input || input.dataset.saving === 'true') {
        return;
    }

    input.dataset.originalName = title.textContent.trim();
    input.value = input.dataset.originalName;
    title.hidden = true;
    input.style.display = 'block';
    input.focus();
    input.select();
}

export function handleTodoListNameKeydown(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        event.currentTarget.blur();
    }

    if (event.key === 'Escape') {
        event.preventDefault();
        const input = event.currentTarget;
        input.value = input.dataset.originalName || '';
        input.dataset.cancelled = 'true';
        input.blur();
    }
}

export async function saveTodoListName(todoListId) {
    const title = document.getElementById(`todo-list-title-${todoListId}`);
    const input = document.getElementById(`todo-list-title-input-${todoListId}`);

    if (!title || !input || input.dataset.saving === 'true') {
        return;
    }

    const originalName = input.dataset.originalName || title.textContent.trim();
    const nextName = input.value.trim();
    const wasCancelled = input.dataset.cancelled === 'true';
    delete input.dataset.cancelled;
    title.hidden = false;
    input.style.display = 'none';

    if (wasCancelled || !nextName || nextName === originalName) {
        input.value = originalName;
        return;
    }

    input.dataset.saving = 'true';
    title.textContent = nextName;

    try {
        const response = await todoFetch(`/todos/lists/${todoListId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name: nextName }),
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message = payload.message || Object.values(payload.errors || {}).flat()[0] || 'List name could not be saved.';
            throw new Error(message);
        }

        title.textContent = payload.list.name;
        title.setAttribute('aria-label', `Edit ${payload.list.name} list name`);
        input.value = payload.list.name;
    } catch (error) {
        title.textContent = originalName;
        title.setAttribute('aria-label', `Edit ${originalName} list name`);
        input.value = originalName;
        showToast(error.message);
    } finally {
        delete input.dataset.saving;
    }
}

export async function deleteTodoList(todoListId) {
    closeTodoListMenus(true);

    const confirmed = await confirmTodoAction({
        title: 'Hapus daftar?',
        message: 'Daftar kosong ini akan dihapus dan tidak dapat digunakan lagi.',
        confirmLabel: 'Hapus daftar',
    });

    if (!confirmed) {
        return;
    }

    try {
        await todoRequest(`/todos/lists/${todoListId}`, {
            method: 'DELETE',
            headers: { 'X-CSRF-TOKEN': csrfToken },
        });
        await refreshTodoShell();
    } catch (error) {
        showToast(error.message);
    }
}

export function updateTodoListDeleteState(column) {
    const deleteButton = column?.querySelector('.board-list-menu-item');

    if (!deleteButton) {
        return;
    }

    const hasCards = column.querySelector('.board-task-card') !== null;
    deleteButton.disabled = hasCards;

    if (hasCards) {
        deleteButton.title = 'Move or delete all cards first';
    } else {
        deleteButton.removeAttribute('title');
    }
}
