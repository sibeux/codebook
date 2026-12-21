import { confirmTodoAction, showToast, todoFetch, todoRequest } from './api.js';
import { syncTodoColorPicker } from './color-picker.js';
import { closeTodoListMenus } from './menus.js';
import { closeModals } from './shell.js';
import { csrfToken, todoRoutes, todoState } from './state.js';

let optimisticListSequence = 0;

function addListOptionToSelects(listId, name) {
    ['task-list-select'].forEach((id) => {
        const select = document.getElementById(id);
        if (!select) {
            return;
        }
        const option = document.createElement('option');
        option.value = String(listId);
        option.textContent = name;
        select.append(option);
    });

    document.querySelectorAll('.ws-status-select').forEach((select) => {
        const option = document.createElement('option');
        option.value = String(listId);
        option.textContent = name;
        select.append(option);
    });
}

function updateListOptionInSelects(oldId, newId, name) {
    document.querySelectorAll(`#task-list-select option[value="${oldId}"], .ws-status-select option[value="${oldId}"]`).forEach((option) => {
        option.value = String(newId);
        if (name) {
            option.textContent = name;
        }
    });
}

function removeListOptionFromSelects(listId) {
    const removed = [];
    document.querySelectorAll(`#task-list-select option[value="${listId}"], .ws-status-select option[value="${listId}"]`).forEach((option) => {
        removed.push({ parent: option.parentElement, nextSibling: option.nextElementSibling, option });
        option.remove();
    });
    return removed;
}

function buildBoardColumnElement({ id, name, color }) {
    const section = document.createElement('section');
    section.className = 'board-column';
    section.dataset.listId = String(id);
    section.dataset.status = '';
    section.setAttribute('ondragover', 'allowTodoDrop(event)');
    section.setAttribute('ondragleave', 'leaveTodoDrop(event)');
    section.setAttribute('ondrop', `dropTodoCard(event, ${id})`);
    section.setAttribute('aria-label', `${name} list`);

    const header = document.createElement('header');
    header.className = 'board-column-header';
    header.draggable = true;
    header.setAttribute('ondragstart', `startTodoListDrag(event, ${id})`);
    header.setAttribute('ondragend', 'endTodoListDrag(event)');
    header.title = 'Drag to reorder list';

    const dot = document.createElement('span');
    dot.className = 'board-column-dot';
    dot.style.background = color;

    const title = document.createElement('span');
    title.className = 'board-column-title';
    title.id = `todo-list-title-${id}`;
    title.setAttribute('role', 'button');
    title.tabIndex = 0;
    title.setAttribute('aria-label', `Edit ${name} list name`);
    title.setAttribute('onclick', `editTodoListName(event, ${id})`);
    title.setAttribute('onkeydown', `editTodoListName(event, ${id})`);
    title.textContent = name;

    const titleInput = document.createElement('input');
    titleInput.className = 'board-column-title-input';
    titleInput.id = `todo-list-title-input-${id}`;
    titleInput.type = 'text';
    titleInput.maxLength = 80;
    titleInput.value = name;
    titleInput.setAttribute('aria-label', 'New list name');
    titleInput.style.display = 'none';
    titleInput.setAttribute('onblur', `saveTodoListName(${id})`);
    titleInput.setAttribute('onkeydown', 'handleTodoListNameKeydown(event)');

    const count = document.createElement('span');
    count.className = 'board-column-count';
    count.textContent = '0';

    const addBtn = document.createElement('button');
    addBtn.className = 'board-column-add';
    addBtn.type = 'button';
    addBtn.setAttribute('onclick', `openNewTaskModal(${id})`);
    addBtn.setAttribute('aria-label', `Add card to ${name}`);
    addBtn.textContent = '+';

    const menuWrap = document.createElement('div');
    menuWrap.className = 'board-column-menu';
    menuWrap.innerHTML = `
        <button class="board-list-menu-toggle" type="button" aria-haspopup="menu" aria-expanded="false" onclick="toggleTodoListMenu(event, this)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="12" cy="19" r="1.8"></circle></svg>
        </button>
        <div class="board-list-menu" role="menu" hidden>
            <button class="board-list-menu-item" type="button" role="menuitem" onclick="deleteTodoList(${id})">Delete list</button>
        </div>`;
    menuWrap.querySelector('.board-list-menu-toggle').setAttribute('aria-label', `More options for ${name} list`);
    menuWrap.querySelector('.board-list-menu').setAttribute('aria-label', `List options for ${name}`);

    header.append(dot, title, titleInput, count, addBtn, menuWrap);

    const cards = document.createElement('div');
    cards.className = 'board-column-cards';
    const empty = document.createElement('div');
    empty.className = 'board-column-empty';
    empty.textContent = 'Drop a card here';
    cards.append(empty);

    section.append(header, cards);

    return section;
}

function hydrateBoardColumnElement(column, list) {
    if (!column || !list) {
        return;
    }

    const id = list.id;
    column.dataset.listId = String(id);
    column.setAttribute('ondrop', `dropTodoCard(event, ${id})`);

    const header = column.querySelector('.board-column-header');
    if (header) {
        header.draggable = true;
        header.setAttribute('ondragstart', `startTodoListDrag(event, ${id})`);
        header.setAttribute('ondragend', 'endTodoListDrag(event)');
    }

    const title = column.querySelector('.board-column-title');
    if (title) {
        title.id = `todo-list-title-${id}`;
        title.setAttribute('onclick', `editTodoListName(event, ${id})`);
        title.setAttribute('onkeydown', `editTodoListName(event, ${id})`);
        title.textContent = list.name;
    }

    const input = column.querySelector('.board-column-title-input');
    if (input) {
        input.id = `todo-list-title-input-${id}`;
        input.value = list.name;
        input.setAttribute('onblur', `saveTodoListName(${id})`);
    }

    const addBtn = column.querySelector('.board-column-add');
    if (addBtn) {
        addBtn.setAttribute('onclick', `openNewTaskModal(${id})`);
    }

    const deleteBtn = column.querySelector('.board-list-menu-item');
    if (deleteBtn) {
        deleteBtn.setAttribute('onclick', `deleteTodoList(${id})`);
    }
}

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

    closeModals();

    const boardContainer = document.getElementById('task-list-container');
    optimisticListSequence += 1;
    const tempId = -(Date.now() + optimisticListSequence);
    const optimisticColumn = buildBoardColumnElement({ id: tempId, name, color });

    if (boardContainer) {
        boardContainer.append(optimisticColumn);
        addListOptionToSelects(tempId, name);
    }

    try {
        const response = await todoRequest(todoRoutes.listsStore, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name, color, todo_project_id: todoState.currentProjectId }),
        }, { showProgress: false });
        const payload = await response.json();

        if (optimisticColumn.isConnected && payload?.list) {
            hydrateBoardColumnElement(optimisticColumn, payload.list);
            updateListOptionInSelects(tempId, payload.list.id, payload.list.name);
        }
    } catch (error) {
        if (optimisticColumn.isConnected) {
            optimisticColumn.remove();
        }
        removeListOptionFromSelects(tempId);
        showToast(error.message || 'List tidak dapat disimpan.');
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

    const column = document.querySelector(`.board-column[data-list-id="${todoListId}"]`);
    const parent = column?.parentElement || null;
    const nextSibling = column?.nextElementSibling || null;
    const removedOptions = removeListOptionFromSelects(todoListId);

    if (column) {
        column.remove();
    }

    if (todoListId < 0) {
        return;
    }

    try {
        await todoRequest(`/todos/lists/${todoListId}`, {
            method: 'DELETE',
            headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        }, { showProgress: false });
    } catch (error) {
        if (column && parent?.isConnected) {
            if (nextSibling && nextSibling.parentElement === parent) {
                parent.insertBefore(column, nextSibling);
            } else {
                parent.append(column);
            }
        }
        removedOptions.forEach(({ parent: optParent, nextSibling: optNext, option }) => {
            if (optParent?.isConnected) {
                if (optNext && optNext.parentElement === optParent) {
                    optParent.insertBefore(option, optNext);
                } else {
                    optParent.append(option);
                }
            }
        });
        showToast(error.message || 'Daftar tidak dapat dihapus.');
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
