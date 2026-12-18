import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { queueTodoCardUpdate } from './board-dnd.js';
import { applyTodoCardSort } from './menus.js';
import { updateProjectPendingCount } from './projects.js';
import { clearNewTodoDraft, closeModals, refreshTodoShell } from './shell.js';
import { csrfToken, getNewTodoDraftStorageKey, todoRoutes, todoState } from './state.js';

let isSubmittingNewTask = false;

function saveNewTodoDraft(draft) {
    try {
        window.sessionStorage.setItem(getNewTodoDraftStorageKey(), JSON.stringify(draft));
    } catch {
        // Storage can be unavailable in restricted browser contexts.
    }
}

export function restoreNewTodoDraft() {
    if (!todoState.currentProjectId || todoState.activeTodoId) {
        return;
    }

    let draft;
    try {
        draft = JSON.parse(window.sessionStorage.getItem(getNewTodoDraftStorageKey()) || 'null');
    } catch {
        clearNewTodoDraft();
        return;
    }

    if (!draft || Number(draft.todo_project_id) !== Number(todoState.currentProjectId)) {
        return;
    }

    const titleInput = document.getElementById('task-title-input');
    const descriptionInput = document.getElementById('task-desc-input');
    const listSelect = document.getElementById('task-list-select');
    const prioritySelect = document.getElementById('task-priority-select');

    if (!titleInput || !descriptionInput || !listSelect || !prioritySelect) {
        return;
    }

    titleInput.value = draft.title || '';
    descriptionInput.value = draft.description || '';
    prioritySelect.value = draft.priority || 'medium';
    listSelect.value = String(draft.todo_list_id || '');
    document.getElementById('modal-task').style.display = 'flex';
    titleInput.focus();
    showToast('Draft kartu dipulihkan. Periksa lalu simpan kembali.');
}

function insertNewLineAtCursor(textarea) {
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

function handleNewTaskTitleKeydown(event) {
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
        submitNewTask();
    }
}

export function initNewTaskTitleInput() {
    document.addEventListener('keydown', (event) => {
        if (event.target.id === 'task-title-input') {
            handleNewTaskTitleKeydown(event);
        }
    });

    document.addEventListener('input', (event) => {
        if (event.target.id === 'task-title-input' && event.target.value.trim()) {
            event.target.classList.remove('is-invalid');
            event.target.removeAttribute('aria-invalid');
        }
    });
}

export function openNewTaskModal(todoListId = todoState.todoSystemListIds.todo) {
    const taskListSelect = document.getElementById('task-list-select');
    const titleInput = document.getElementById('task-title-input');
    const defaultListId = todoListId ?? todoState.todoSystemListIds.todo ?? taskListSelect.options[1]?.value ?? '';
    taskListSelect.value = String(defaultListId);
    titleInput.classList.remove('is-invalid');
    titleInput.removeAttribute('aria-invalid');
    document.getElementById('modal-task').style.display = 'flex';
    titleInput.focus();
}

export async function submitNewTask() {
    if (isSubmittingNewTask) {
        return;
    }

    const titleInput = document.getElementById('task-title-input');
    const title = titleInput.value.trim();
    const description = document.getElementById('task-desc-input').value.trim();
    const todo_project_id = todoState.currentProjectId;
    const priority = document.getElementById('task-priority-select').value;
    const selectedListId = document.getElementById('task-list-select').value;
    const todo_list_id = selectedListId ? Number(selectedListId) : null;

    if (!title) {
        titleInput.classList.add('is-invalid');
        titleInput.setAttribute('aria-invalid', 'true');
        titleInput.focus();
        showToast('Judul task wajib diisi.');
        return;
    }

    titleInput.classList.remove('is-invalid');
    titleInput.removeAttribute('aria-invalid');

    const newTodoDraft = { title, description, todo_project_id, priority, todo_list_id };
    saveNewTodoDraft(newTodoDraft);
    isSubmittingNewTask = true;

    try {
        const res = await todoRequest(todoRoutes.todosStore, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify(newTodoDraft),
        });
        const data = await res.json();
        clearNewTodoDraft();
        closeModals();
        document.getElementById('task-title-input').value = '';
        document.getElementById('task-desc-input').value = '';

        const targetProjectId = todo_project_id || data?.todo?.todo_project_id || todoState.currentProjectId;
        const targetUrl = new URL(window.location.href);
        if (targetProjectId) {
            targetUrl.searchParams.set('project_id', String(targetProjectId));
        }
        if (todoState.currentWorkspaceId) {
            targetUrl.searchParams.set('workspace_id', String(todoState.currentWorkspaceId));
        }
        targetUrl.searchParams.delete('active');

        await refreshTodoShell(targetUrl.href, { replaceState: true });
    } catch (error) {
        showToast(error.message);
    } finally {
        isSubmittingNewTask = false;
    }
}

export async function toggleTaskDone(todoId, isChecked) {
    const card = document.getElementById(`task-card-${todoId}`);

    if (!card) {
        return;
    }

    const previousStatus = card.dataset.status;
    const status = isChecked ? 'done' : 'todo';
    const completionSequence = Number(card.dataset.completionSequence || 0) + 1;

    card.dataset.completionSequence = String(completionSequence);
    card.dataset.status = status;
    card.classList.toggle('done', isChecked);
    updateProjectPendingCount(card.dataset.projectId, previousStatus === 'done', isChecked);

    try {
        const todo = await queueTodoCardUpdate(card, { status });

        if (Number(card.dataset.completionSequence) === completionSequence && todo.status !== status) {
            card.dataset.status = todo.status;
            card.classList.toggle('done', todo.status === 'done');
            const checkbox = card.querySelector('.task-checkbox');
            if (checkbox) {
                checkbox.checked = todo.status === 'done';
            }
            updateProjectPendingCount(card.dataset.projectId, isChecked, todo.status === 'done');
        }
    } catch (error) {
        if (Number(card.dataset.completionSequence) === completionSequence) {
            const persistedStatus = card.dataset.persistedStatus || previousStatus;
            card.dataset.status = persistedStatus;
            card.classList.toggle('done', persistedStatus === 'done');
            const checkbox = card.querySelector('.task-checkbox');
            if (checkbox) {
                checkbox.checked = persistedStatus === 'done';
            }
            updateProjectPendingCount(card.dataset.projectId, isChecked, persistedStatus === 'done');
            showToast(error.message);
        }
    }
}

export function syncTaskPinnedControls(todoId, isPinned, isPersisted = false) {
    const card = document.getElementById(`task-card-${todoId}`);
    const pinned = Boolean(isPinned);
    const pinToggle = document.getElementById('task-pin-toggle');

    if (card) {
        card.dataset.isPinned = pinned ? '1' : '0';
        if (isPersisted) {
            card.dataset.persistedIsPinned = card.dataset.isPinned;
        }

        const meta = card.querySelector('.task-card-meta');
        let indicator = meta?.querySelector('.task-pin-badge');
        if (pinned && meta && !indicator) {
            indicator = document.createElement('span');
            indicator.className = 'task-pin-badge';
            indicator.title = 'Pinned card';
            indicator.setAttribute('aria-label', 'Pinned card');
            indicator.textContent = '📌';
            meta.prepend(indicator);
        } else if (!pinned) {
            indicator?.remove();
        }
    }

    if (pinToggle) {
        pinToggle.dataset.isPinned = pinned ? '1' : '0';
        pinToggle.classList.toggle('is-active', pinned);
        pinToggle.setAttribute('aria-pressed', String(pinned));
        pinToggle.querySelector('span').textContent = pinned ? 'Pinned' : 'Pin card';
    }

    applyTodoCardSort();
}

export async function toggleTaskPinned(todoId) {
    const card = document.getElementById(`task-card-${todoId}`);
    const pinToggle = document.getElementById('task-pin-toggle');
    if (!card || !pinToggle) {
        return;
    }

    const previousValue = card.dataset.isPinned === '1';
    const nextValue = !previousValue;
    syncTaskPinnedControls(todoId, nextValue);

    try {
        await queueTodoCardUpdate(card, { is_pinned: nextValue });
    } catch (error) {
        syncTaskPinnedControls(todoId, previousValue, true);
        showToast(error.message || 'Pin card tidak dapat disimpan.');
    }
}

export async function updateTaskList(todoId, todoListId) {
    try {
        await todoRequest(`/todos/${todoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ todo_list_id: todoListId ? Number(todoListId) : null }),
        });
        await refreshTodoShell();
    } catch (error) {
        showToast(error.message);
    }
}

export async function deleteActiveTask(todoId) {
    const taskTitle = document.getElementById('ws-task-title')?.textContent.trim();
    const confirmed = await confirmTodoAction({
        title: 'Hapus task?',
        message: taskTitle
            ? `Task "${taskTitle}" dan item terkait akan dihapus permanen.`
            : 'Task dan item terkait akan dihapus permanen.',
        confirmLabel: 'Hapus task',
    });

    if (!confirmed) {
        return;
    }

    try {
        await todoRequest(`/todos/${todoId}`, {
            method: 'DELETE',
            headers: { 'X-CSRF-TOKEN': csrfToken },
        });
        const targetUrl = new URL(window.location.href);
        if (todoState.currentProjectId) {
            targetUrl.searchParams.set('project_id', String(todoState.currentProjectId));
        }
        if (todoState.currentWorkspaceId) {
            targetUrl.searchParams.set('workspace_id', String(todoState.currentWorkspaceId));
        }
        targetUrl.searchParams.delete('active');
        window.location.assign(targetUrl.href);
    } catch (error) {
        showToast(error.message);
    }
}
