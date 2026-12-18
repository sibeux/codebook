import { showToast, todoFetch, todoRequest } from './api.js';
import { updateTodoListDeleteState } from './lists.js';
import { csrfToken, todoRoutes, todoState } from './state.js';
import { updateTodoModifiedTimestamp } from './task-detail.js';

let syncPinnedHook = null;

export function registerSyncPinnedHook(callback) {
    syncPinnedHook = callback;
}

export function startTodoDrag(event, todoId) {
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
