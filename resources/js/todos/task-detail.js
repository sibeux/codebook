import { showToast, todoRequest } from './api.js';
import { applyTodoCardSort } from './menus.js';
import { csrfToken, todoState } from './state.js';

const todoTimestampFormatter = new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
});

let originalTaskDesc = null;

export function formatThreadEntryTimes(container = document) {
    container.querySelectorAll('.thread-entry-local-time[datetime]').forEach((timeElement) => {
        const timestamp = new Date(timeElement.dateTime);

        if (!Number.isNaN(timestamp.getTime())) {
            timeElement.textContent = todoTimestampFormatter.format(timestamp);
        }
    });
}

export function formatTodoTimestampDetails(container = document) {
    container.querySelectorAll('.todo-local-timestamp[datetime]').forEach((timeElement) => {
        const timestamp = new Date(timeElement.dateTime);

        if (!Number.isNaN(timestamp.getTime())) {
            timeElement.textContent = todoTimestampFormatter.format(timestamp);
        }
    });
}

export function updateTodoModifiedTimestamp(todo) {
    if (!todo || !todo.updated_at) {
        return;
    }

    const timestamp = new Date(todo.updated_at);

    if (Number.isNaN(timestamp.getTime())) {
        return;
    }

    const card = document.getElementById(`task-card-${todo.id}`);
    if (card) {
        card.dataset.updatedAt = String(Math.floor(timestamp.getTime() / 1000));
    }

    if (Number(todo.id) === Number(todoState.activeTodoId)) {
        const modifiedTime = document.getElementById('ws-task-modified-time');

        if (modifiedTime) {
            modifiedTime.dateTime = timestamp.toISOString();
            modifiedTime.textContent = todoTimestampFormatter.format(timestamp);
        }
    }

    if (todoState.todoCardSort === 'updated_desc' || todoState.todoCardSort === 'updated_asc') {
        applyTodoCardSort();
    }
}

export function startTaskTitleEdit() {
    const title = document.getElementById('ws-task-title');
    const editor = document.getElementById('ws-task-title-editor');
    const input = document.getElementById('ws-task-title-input');

    if (!title || !editor || !input) {
        return;
    }

    title.style.display = 'none';
    document.getElementById('edit-task-title-btn').style.display = 'none';
    editor.style.display = 'block';
    input.focus();
    input.select();
}

export function cancelTaskTitleEdit() {
    const title = document.getElementById('ws-task-title');
    const editor = document.getElementById('ws-task-title-editor');
    const input = document.getElementById('ws-task-title-input');

    if (!title || !editor || !input) {
        return;
    }

    input.value = title.textContent.trim();
    title.style.display = '';
    document.getElementById('edit-task-title-btn').style.display = '';
    editor.style.display = 'none';
}

export async function saveTaskTitle() {
    const input = document.getElementById('ws-task-title-input');
    const title = document.getElementById('ws-task-title');

    if (!input || !title || !todoState.activeTodoId) {
        return;
    }

    const nextTitle = input.value.trim();
    if (!nextTitle) {
        showToast('Judul task wajib diisi.');
        input.focus();
        return;
    }

    const todoId = todoState.activeTodoId;
    const previousTitle = title.textContent.trim();
    const taskCardTitle = document.querySelector(`#task-card-${todoId} .task-title-label`);

    title.textContent = nextTitle;
    taskCardTitle?.replaceChildren(document.createTextNode(nextTitle));
    applyTodoCardSort();
    cancelTaskTitleEdit();

    try {
        const response = await todoRequest(`/todos/${todoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ title: nextTitle }),
        }, { showProgress: false });
        const data = await response.json();
        updateTodoModifiedTimestamp(data.todo);

        if (todoState.activeTodoId === todoId) {
            title.textContent = data.todo.title;
        }

        taskCardTitle?.replaceChildren(document.createTextNode(data.todo.title));
        applyTodoCardSort();
    } catch (error) {
        if (todoState.activeTodoId === todoId) {
            title.textContent = previousTitle;
            input.value = previousTitle;
        }

        taskCardTitle?.replaceChildren(document.createTextNode(previousTitle));
        applyTodoCardSort();
        showToast(error.message);
    }
}

export function insertNewLineAtCursor(textarea) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const maxLength = Number(textarea.getAttribute('maxlength'));
    const nextLength = textarea.value.length - (end - start) + 1;

    if (maxLength && nextLength > maxLength) {
        return;
    }

    if (typeof textarea.setRangeText === 'function') {
        textarea.setRangeText('\n', start, end, 'end');
    } else {
        textarea.value = `${textarea.value.slice(0, start)}\n${textarea.value.slice(end)}`;
        textarea.selectionStart = textarea.selectionEnd = start + 1;
    }

    textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

export function bindTodoTitleEditor() {
    document.getElementById('ws-task-title-input')?.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            cancelTaskTitleEdit();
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
            saveTaskTitle();
        }
    });
}

export function startTaskDescEdit() {
    const descEl = document.getElementById('ws-task-desc');
    const editor = document.getElementById('ws-task-desc-editor');
    const input = document.getElementById('ws-task-desc-input');
    const editBtn = document.getElementById('edit-task-desc-btn');

    if (!descEl || !editor || !input) {
        return;
    }

    originalTaskDesc = input.value;
    descEl.style.display = 'none';
    if (editBtn) {
        editBtn.style.display = 'none';
    }
    editor.style.display = 'block';
    input.focus();
}

export function cancelTaskDescEdit() {
    const descEl = document.getElementById('ws-task-desc');
    const editor = document.getElementById('ws-task-desc-editor');
    const input = document.getElementById('ws-task-desc-input');
    const editBtn = document.getElementById('edit-task-desc-btn');

    if (!descEl || !editor || !input) {
        return;
    }

    if (originalTaskDesc !== null) {
        input.value = originalTaskDesc;
    }
    descEl.style.display = '';
    if (editBtn) {
        editBtn.style.display = '';
    }
    editor.style.display = 'none';
}

function renderTaskDescText(descEl, value) {
    if (value) {
        descEl.textContent = value;
        descEl.classList.remove('is-empty');
    } else {
        descEl.textContent = 'No description provided.';
        descEl.classList.add('is-empty');
    }
}

export async function saveTaskDesc() {
    const input = document.getElementById('ws-task-desc-input');
    const descEl = document.getElementById('ws-task-desc');
    const editor = document.getElementById('ws-task-desc-editor');
    const editBtn = document.getElementById('edit-task-desc-btn');

    if (!input || !descEl || !todoState.activeTodoId) {
        return;
    }

    const nextDesc = input.value.trim();
    const todoId = todoState.activeTodoId;
    const previousDesc = originalTaskDesc ?? (descEl.classList.contains('is-empty') ? '' : descEl.textContent);

    originalTaskDesc = nextDesc;
    input.value = nextDesc;
    renderTaskDescText(descEl, nextDesc);
    descEl.style.display = '';
    if (editBtn) {
        editBtn.style.display = '';
    }
    editor.style.display = 'none';

    try {
        const response = await todoRequest(`/todos/${todoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ description: nextDesc }),
        }, { showProgress: false });
        const data = await response.json();
        updateTodoModifiedTimestamp(data.todo);

        if (todoState.activeTodoId === todoId) {
            const finalDesc = data.todo.description ? data.todo.description.trim() : '';
            originalTaskDesc = finalDesc;
            input.value = finalDesc;
            renderTaskDescText(descEl, finalDesc);
        }
    } catch (error) {
        if (todoState.activeTodoId === todoId) {
            originalTaskDesc = previousDesc;
            input.value = previousDesc;
            renderTaskDescText(descEl, previousDesc);
        }
        showToast(error.message);
    }
}

export function bindTodoDescEditor() {
    document.getElementById('ws-task-desc-input')?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            saveTaskDesc();
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            cancelTaskDescEdit();
        }
    });
}
