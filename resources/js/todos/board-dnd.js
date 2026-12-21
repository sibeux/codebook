import { showToast, todoFetch, todoRequest } from './api.js';
import { updateTodoListDeleteState } from './lists.js';
import { csrfToken, todoRoutes, todoState } from './state.js';
import { updateTodoModifiedTimestamp } from './task-detail.js';

const TODO_LIST_MIME = 'application/x-todo-list-id';
let syncPinnedHook = null;
let draggedListId = null;

export function registerSyncPinnedHook(callback) {
    syncPinnedHook = callback;
}

function isTodoListDrag(event) {
    if (draggedListId !== null) {
        return true;
    }

    return Array.from(event.dataTransfer?.types || []).includes(TODO_LIST_MIME);
}

export function startTodoListDrag(event, listId) {
    if (listId < 0 || event.target.closest('button, input, .board-list-menu')) {
        event.preventDefault();
        return;
    }

    event.stopPropagation();
    draggedListId = Number(listId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(TODO_LIST_MIME, String(listId));
    event.currentTarget.closest('.board-column')?.classList.add('list-dragging');
}

export function endTodoListDrag(event) {
    draggedListId = null;
    event.currentTarget.closest('.board-column')?.classList.remove('list-dragging');
    document.querySelectorAll('.todo-list-drop-placeholder').forEach((placeholder) => placeholder.remove());
}

function updateTodoListDropPlaceholder(event, boardContainer, draggedColumn) {
    let placeholder = boardContainer.querySelector('.todo-list-drop-placeholder');

    if (!placeholder) {
        placeholder = document.createElement('div');
        placeholder.className = 'todo-list-drop-placeholder';
        placeholder.setAttribute('aria-hidden', 'true');
    }

    const candidateColumns = Array.from(boardContainer.querySelectorAll('.board-column'))
        .filter((column) => column !== draggedColumn);
    const targetColumn = candidateColumns.find((column) => {
        const bounds = column.getBoundingClientRect();
        return event.clientX < bounds.left + (bounds.width / 2);
    });
    const containerBounds = boardContainer.getBoundingClientRect();
    const targetLeft = targetColumn
        ? targetColumn.getBoundingClientRect().left - containerBounds.left + boardContainer.scrollLeft - 8
        : candidateColumns.length > 0
            ? candidateColumns[candidateColumns.length - 1].getBoundingClientRect().right - containerBounds.left + boardContainer.scrollLeft + 5
            : 20;

    placeholder.dataset.beforeListId = targetColumn?.dataset.listId || '';
    placeholder.style.left = `${Math.max(4, targetLeft)}px`;

    if (placeholder.parentElement !== boardContainer) {
        boardContainer.append(placeholder);
    }
}

export function allowTodoListDrop(event) {
    if (!isTodoListDrag(event)) {
        return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    const boardContainer = event.currentTarget;
    const draggedColumn = boardContainer.querySelector(`.board-column[data-list-id="${draggedListId}"]`);

    if (!draggedColumn) {
        return;
    }

    updateTodoListDropPlaceholder(event, boardContainer, draggedColumn);
}

export function leaveTodoListDrop(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
        document.querySelectorAll('.todo-list-drop-placeholder').forEach((placeholder) => placeholder.remove());
    }
}

export async function dropTodoList(event) {
    if (!isTodoListDrag(event)) {
        return;
    }

    event.preventDefault();
    const boardContainer = event.currentTarget;
    const listId = draggedListId ?? Number(event.dataTransfer.getData(TODO_LIST_MIME));
    const draggedColumn = boardContainer.querySelector(`.board-column[data-list-id="${listId}"]`);
    const placeholder = boardContainer.querySelector('.todo-list-drop-placeholder');

    draggedListId = null;
    if (!listId || !draggedColumn) {
        placeholder?.remove();
        return;
    }

    const originalOrder = Array.from(boardContainer.querySelectorAll('.board-column'));

    if (placeholder) {
        const beforeListId = Number(placeholder.dataset.beforeListId);
        const beforeColumn = beforeListId
            ? boardContainer.querySelector(`.board-column[data-list-id="${beforeListId}"]`)
            : null;
        boardContainer.insertBefore(draggedColumn, beforeColumn);
        placeholder.remove();
    } else {
        const targetColumn = event.target.closest('.board-column');
        if (targetColumn && targetColumn !== draggedColumn) {
            const bounds = targetColumn.getBoundingClientRect();
            const insertBefore = event.clientX < bounds.left + (bounds.width / 2);
            boardContainer.insertBefore(draggedColumn, insertBefore ? targetColumn : targetColumn.nextElementSibling);
        }
    }

    draggedColumn.classList.remove('list-dragging');

    const listIds = Array.from(boardContainer.querySelectorAll('.board-column'))
        .map((column) => Number(column.dataset.listId));

    if (listIds.some((id) => id <= 0)) {
        originalOrder.forEach((column) => boardContainer.append(column));
        return;
    }

    if (listIds.every((id, index) => id === Number(originalOrder[index]?.dataset.listId))) {
        return;
    }

    draggedColumn.classList.remove('list-reorder-confirmed');
    void draggedColumn.offsetWidth;
    draggedColumn.classList.add('list-reorder-confirmed');

    try {
        await todoRequest(todoRoutes.listsReorder, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
            },
            body: JSON.stringify({
                project_id: todoState.currentProjectId,
                list_ids: listIds,
            }),
        }, { showProgress: false });
    } catch (error) {
        originalOrder.forEach((column) => boardContainer.append(column));
        draggedColumn.classList.remove('list-reorder-confirmed');
        showToast(error.message || 'Urutan list tidak dapat disimpan.');
    }
}

export function startTodoDrag(event, todoId) {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(todoId));
    event.currentTarget.classList.add('dragging');
}

export function endTodoDrag(event) {
    event.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.todo-drop-placeholder').forEach((placeholder) => placeholder.remove());
    document.querySelectorAll('.board-column.drag-over').forEach((column) => column.classList.remove('drag-over'));
}

function updateTodoDropPlaceholder(event, column, draggedCard) {
    const cardsContainer = column.querySelector('.board-column-cards');
    let placeholder = document.querySelector('.todo-drop-placeholder');

    if (!placeholder) {
        placeholder = document.createElement('div');
        placeholder.className = 'todo-drop-placeholder';
        placeholder.setAttribute('aria-hidden', 'true');
    }

    const candidateCards = Array.from(cardsContainer.querySelectorAll('.board-task-card'))
        .filter((taskCard) => taskCard !== draggedCard);
    const targetCard = candidateCards.find((taskCard) => {
        const bounds = taskCard.getBoundingClientRect();
        return event.clientY < bounds.top + (bounds.height / 2);
    });
    const containerBounds = cardsContainer.getBoundingClientRect();
    const targetTop = targetCard
        ? targetCard.getBoundingClientRect().top - containerBounds.top + cardsContainer.scrollTop - 2
        : candidateCards.length > 0
            ? candidateCards[candidateCards.length - 1].getBoundingClientRect().bottom - containerBounds.top + cardsContainer.scrollTop + 2
            : 9;

    placeholder.dataset.beforeTodoId = targetCard?.dataset.todoId || '';
    placeholder.style.top = `${Math.max(0, targetTop)}px`;

    if (placeholder.parentElement !== cardsContainer) {
        cardsContainer.append(placeholder);
    }
}

export function allowTodoDrop(event) {
    if (isTodoListDrag(event)) {
        return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    const column = event.currentTarget;
    const draggedCard = document.querySelector('.board-task-card.dragging');

    if (draggedCard && draggedCard.dataset.listId === column.dataset.listId) {
        column.classList.remove('drag-over');
        updateTodoDropPlaceholder(event, column, draggedCard);
        return;
    }

    document.querySelectorAll('.todo-drop-placeholder').forEach((placeholder) => placeholder.remove());
    column.classList.add('drag-over');
}

export function leaveTodoDrop(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
        event.currentTarget.classList.remove('drag-over');
    }
}

export function moveTodoCardBetweenColumns(card, todoListId) {
    const sourceColumn = card.closest('.board-column');
    const destinationListId = todoListId === null ? '' : String(todoListId);
    const destinationColumn = document.querySelector(`.board-column[data-list-id="${destinationListId}"]`);
    const currentListId = card.dataset.listId === '' ? null : Number(card.dataset.listId);

    if (!sourceColumn || !destinationColumn || currentListId === todoListId) {
        return;
    }

    const sourceCards = sourceColumn.querySelector('.board-column-cards');
    const destinationCards = destinationColumn.querySelector('.board-column-cards');
    const sourceCount = sourceColumn.querySelector('.board-column-count');
    const destinationCount = destinationColumn.querySelector('.board-column-count');

    destinationCards.querySelector('.board-column-empty')?.remove();
    destinationCards.append(card);
    sourceCount.textContent = String(Math.max(0, Number(sourceCount.textContent) - 1));
    destinationCount.textContent = String(Number(destinationCount.textContent) + 1);
    card.dataset.listId = destinationListId;

    if (!sourceCards.querySelector('.board-task-card')) {
        const emptyState = document.createElement('div');
        emptyState.className = 'board-column-empty';
        emptyState.textContent = 'Drop a card here';
        sourceCards.append(emptyState);
    }

    updateTodoListDeleteState(sourceColumn);
    updateTodoListDeleteState(destinationColumn);
}

export function queueTodoCardUpdate(card, changes) {
    const todoId = Number(card.dataset.todoId);
    const previousSave = card.todoSaveQueue || Promise.resolve();
    const currentSave = previousSave.catch(() => {}).then(async () => {
        const response = await todoFetch(`/todos/${todoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify(changes),
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message = payload.message || Object.values(payload.errors || {}).flat()[0] || 'Perubahan tidak dapat disimpan.';
            throw new Error(message);
        }

        updateTodoModifiedTimestamp(payload.todo);
        card.dataset.persistedStatus = payload.todo?.status || card.dataset.persistedStatus;

        if (payload.todo && Object.prototype.hasOwnProperty.call(payload.todo, 'todo_list_id')) {
            card.dataset.persistedListId = payload.todo.todo_list_id === null ? '' : String(payload.todo.todo_list_id);
        }

        if (payload.todo && Object.prototype.hasOwnProperty.call(payload.todo, 'priority')) {
            card.dataset.persistedPriority = payload.todo.priority;
            document.querySelectorAll(`.task-priority-value[data-todo-id="${todoId}"]`).forEach((priorityValue) => {
                priorityValue.dataset.persistedPriority = payload.todo.priority;
            });
        }

        if (payload.todo && Object.prototype.hasOwnProperty.call(payload.todo, 'is_pinned')) {
            syncPinnedHook?.(todoId, payload.todo.is_pinned, true);
        }

        return payload.todo;
    });

    card.todoSaveQueue = currentSave;

    return currentSave;
}

async function reorderTodoCard(card, event, todoListId) {
    const column = event.currentTarget;
    const cardsContainer = column.querySelector('.board-column-cards');
    const originalOrder = Array.from(cardsContainer.querySelectorAll('.board-task-card'));
    const placeholder = cardsContainer.querySelector('.todo-drop-placeholder');

    if (placeholder) {
        const targetTodoId = Number(placeholder.dataset.beforeTodoId);
        const targetCard = targetTodoId ? document.getElementById(`task-card-${targetTodoId}`) : null;
        cardsContainer.insertBefore(card, targetCard);
        placeholder.remove();
    } else {
        const targetCard = event.target.closest('.board-task-card');

        if (targetCard === card) {
            return;
        }

        if (targetCard) {
            const targetBounds = targetCard.getBoundingClientRect();
            const insertBeforeTarget = event.clientY < targetBounds.top + (targetBounds.height / 2);
            cardsContainer.insertBefore(card, insertBeforeTarget ? targetCard : targetCard.nextElementSibling);
        } else {
            cardsContainer.append(card);
        }
    }

    const todoIds = Array.from(cardsContainer.querySelectorAll('.board-task-card'))
        .map((taskCard) => Number(taskCard.dataset.todoId));

    if (todoIds.every((todoId, index) => todoId === Number(originalOrder[index]?.dataset.todoId))) {
        return;
    }

    card.classList.remove('reorder-confirmed');
    void card.offsetWidth;
    card.classList.add('reorder-confirmed');

    try {
        await todoRequest(todoRoutes.cardsReorder, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
            },
            body: JSON.stringify({
                todo_ids: todoIds,
                todo_list_id: todoListId,
                project_id: todoState.currentProjectId,
                status: todoState.currentTodoStatusFilter,
            }),
        }, { showProgress: false });
    } catch (error) {
        originalOrder.forEach((taskCard) => cardsContainer.append(taskCard));
        card.classList.remove('reorder-confirmed');
        showToast(error.message);
    }
}

async function moveTodoCard(card, todoListId) {
    const previousListId = card.dataset.listId === '' ? null : Number(card.dataset.listId);
    const moveSequence = Number(card.dataset.moveSequence || 0) + 1;

    card.dataset.moveSequence = String(moveSequence);
    moveTodoCardBetweenColumns(card, todoListId);

    try {
        await queueTodoCardUpdate(card, { todo_list_id: todoListId });
    } catch (error) {
        if (Number(card.dataset.moveSequence) === moveSequence) {
            const persistedListId = card.dataset.persistedListId === ''
                ? null
                : Number(card.dataset.persistedListId || previousListId);
            moveTodoCardBetweenColumns(card, persistedListId);
            showToast(error.message);
        }
    }
}

export async function dropTodoCard(event, todoListId) {
    if (isTodoListDrag(event)) {
        return;
    }

    event.preventDefault();
    const column = event.currentTarget;
    column.classList.remove('drag-over');
    const todoId = Number(event.dataTransfer.getData('text/plain'));
    const card = document.getElementById(`task-card-${todoId}`);

    if (!todoId || !card) {
        return;
    }

    const sourceListId = card.dataset.listId === '' ? null : Number(card.dataset.listId);

    if (sourceListId === todoListId) {
        await reorderTodoCard(card, event, todoListId);
        return;
    }

    await moveTodoCard(card, todoListId);
}
