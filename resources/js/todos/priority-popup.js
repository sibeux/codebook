import { showToast, todoFetch } from './api.js';
import { queueTodoCardUpdate } from './board-dnd.js';
import { applyTodoCardSort } from './menus.js';
import { csrfToken } from './state.js';
import { updateTodoModifiedTimestamp } from './task-detail.js';

let activeTaskPriorityTrigger = null;
let taskPriorityPopup = null;

export function initPriorityPopup() {
    taskPriorityPopup = document.getElementById('task-priority-popup');

    if (taskPriorityPopup) {
        document.body.appendChild(taskPriorityPopup);
    }

    document.addEventListener('click', (event) => {
        if (taskPriorityPopup && !taskPriorityPopup.hidden && !taskPriorityPopup.contains(event.target) && !event.target.closest('.task-priority-trigger')) {
            closeTaskPriorityPopup(false);
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && taskPriorityPopup && !taskPriorityPopup.hidden) {
            event.preventDefault();
            event.stopImmediatePropagation();
            closeTaskPriorityPopup(true);
        }
    });

    document.addEventListener('scroll', () => closeTaskPriorityPopup(false), true);
    window.addEventListener('resize', () => closeTaskPriorityPopup(false));
}

export function openTaskPriorityPopup(event, trigger) {
    event.preventDefault();
    event.stopPropagation();

    if (!taskPriorityPopup) {
        return;
    }

    if (activeTaskPriorityTrigger === trigger && !taskPriorityPopup.hidden) {
        closeTaskPriorityPopup(false);
        return;
    }

    if (activeTaskPriorityTrigger) {
        activeTaskPriorityTrigger.setAttribute('aria-expanded', 'false');
    }

    activeTaskPriorityTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');
    taskPriorityPopup.querySelectorAll('.task-priority-option').forEach((option) => {
        option.setAttribute('aria-pressed', String(option.dataset.priority === trigger.dataset.priority));
    });

    taskPriorityPopup.hidden = false;
    taskPriorityPopup.style.visibility = 'hidden';
    const triggerRect = trigger.getBoundingClientRect();
    const popupRect = taskPriorityPopup.getBoundingClientRect();
    const viewportPadding = 12;
    const left = Math.max(viewportPadding, Math.min(triggerRect.left, window.innerWidth - popupRect.width - viewportPadding));
    let top = triggerRect.bottom + 8;

    if (top + popupRect.height > window.innerHeight - viewportPadding) {
        top = triggerRect.top - popupRect.height - 8;
    }

    taskPriorityPopup.style.left = `${left}px`;
    taskPriorityPopup.style.top = `${Math.max(viewportPadding, top)}px`;
    taskPriorityPopup.style.visibility = '';
    taskPriorityPopup.querySelector('.task-priority-option[aria-pressed="true"]')?.focus();
}

export function closeTaskPriorityPopup(restoreFocus = false) {
    if (!taskPriorityPopup || taskPriorityPopup.hidden) {
        return;
    }

    taskPriorityPopup.hidden = true;
    taskPriorityPopup.style.visibility = '';

    if (activeTaskPriorityTrigger) {
        activeTaskPriorityTrigger.setAttribute('aria-expanded', 'false');

        if (restoreFocus) {
            activeTaskPriorityTrigger.focus();
        }
    }

    activeTaskPriorityTrigger = null;
}

export function syncTaskPriorityControls(todoId, priority, isPersisted = false) {
    const card = document.getElementById(`task-card-${todoId}`);

    if (card) {
        card.dataset.priority = priority;
    }

    const priorityClasses = ['priority-low', 'priority-medium', 'priority-high', 'priority-urgent'];

    document.querySelectorAll(`.task-priority-value[data-todo-id="${todoId}"]`).forEach((priorityValue) => {
        priorityValue.dataset.priority = priority;
        priorityValue.classList.remove(...priorityClasses);
        priorityValue.classList.add(`priority-${priority}`);
        priorityValue.querySelector('.task-priority-label').textContent = priority;

        if (isPersisted) {
            priorityValue.dataset.persistedPriority = priority;
        }
    });

    taskPriorityPopup?.querySelectorAll('.task-priority-option').forEach((option) => {
        option.setAttribute('aria-pressed', String(option.dataset.priority === priority));
    });

    if (card && isPersisted) {
        card.dataset.persistedPriority = priority;
    }

    applyTodoCardSort();
}

async function updateTaskPriority(priorityTrigger, nextPriority) {
    const todoId = Number(priorityTrigger.dataset.todoId);
    const card = document.getElementById(`task-card-${todoId}`);
    const previousPriority = card?.dataset.priority || priorityTrigger.dataset.persistedPriority || priorityTrigger.dataset.priority;
    const sequence = Number(card?.dataset.prioritySequence || priorityTrigger.dataset.prioritySequence || 0) + 1;

    if (card) {
        card.dataset.prioritySequence = String(sequence);
    } else {
        priorityTrigger.dataset.prioritySequence = String(sequence);
    }

    syncTaskPriorityControls(todoId, nextPriority);

    try {
        let todo;

        if (card) {
            todo = await queueTodoCardUpdate(card, { priority: nextPriority });
        } else {
            const previousSave = priorityTrigger.todoPrioritySaveQueue || Promise.resolve();
            const currentSave = previousSave.catch(() => {}).then(async () => {
                const response = await todoFetch(`/todos/${todoId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
                    body: JSON.stringify({ priority: nextPriority }),
                });
                const payload = await response.json().catch(() => ({}));

                if (!response.ok) {
                    const message = payload.message || Object.values(payload.errors || {}).flat()[0] || 'Priority tidak dapat disimpan.';
                    throw new Error(message);
                }

                return payload.todo;
            });

            priorityTrigger.todoPrioritySaveQueue = currentSave;
            todo = await currentSave;
        }

        const persistedPriority = todo?.priority || nextPriority;
        updateTodoModifiedTimestamp(todo);

        document.querySelectorAll(`.task-priority-value[data-todo-id="${todoId}"]`).forEach((priorityValue) => {
            priorityValue.dataset.persistedPriority = persistedPriority;
        });

        if (card) {
            card.dataset.persistedPriority = persistedPriority;
        }
    } catch (error) {
        const currentSequence = Number(card?.dataset.prioritySequence || priorityTrigger.dataset.prioritySequence || 0);

        if (currentSequence === sequence) {
            const persistedPriority = card?.dataset.persistedPriority || priorityTrigger.dataset.persistedPriority || previousPriority;
            syncTaskPriorityControls(todoId, persistedPriority, true);
            showToast(error.message);
        }
    }
}

export function selectTaskPriority(priority) {
    if (!activeTaskPriorityTrigger) {
        return;
    }

    const trigger = activeTaskPriorityTrigger;
    closeTaskPriorityPopup(true);
    updateTaskPriority(trigger, priority);
}
