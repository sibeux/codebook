import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { moveTodoCardBetweenColumns, queueTodoCardUpdate } from './board-dnd.js';
import { updateTodoListDeleteState } from './lists.js';
import { applyTodoCardSort } from './menus.js';
import { updateProjectPendingCount } from './projects.js';
import { clearNewTodoDraft, closeModals, closeTaskModal, refreshTodoShell } from './shell.js';
import { csrfToken, getNewTodoDraftStorageKey, todoRoutes, todoState } from './state.js';
import { insertNewLineAtCursor } from './task-detail.js';
import { createTagPillElement, getTagById } from './tags.js';

let optimisticTaskSequence = 0;

function adjustProjectCardCount(projectId, delta) {
    if (!projectId || !delta) {
        return;
    }

    const deleteButton = document.querySelector(`.project-menu-item.danger[data-project-id="${projectId}"]`);
    if (deleteButton) {
        const currentCount = Number(deleteButton.dataset.projectCardCount || 0);
        deleteButton.dataset.projectCardCount = String(Math.max(0, currentCount + delta));
    }
}

function buildTaskCardUrl(todoId) {
    const url = new URL(window.location.href);
    url.searchParams.set('active', String(todoId));
    return url.href;
}

function getCurrentProjectMeta(projectId) {
    const link = document.querySelector(`.project-link[data-project-id="${projectId}"]`);
    if (!link) {
        return null;
    }

    const name = link.querySelector('.project-link-name')?.textContent?.trim() || '';
    const dot = link.querySelector('.project-dot');
    const color = dot?.style?.background || '#6366f1';

    return name ? { name, color } : null;
}

function buildOptimisticTaskCard({ tempId, title, projectId, listId, priority, status, projectMeta, tagIds = [] }) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const article = document.createElement('article');
    article.className = `task-card board-task-card${status === 'done' ? ' done' : ''}`;
    article.id = `task-card-${tempId}`;
    article.dataset.projectId = String(projectId ?? '');
    article.dataset.todoId = String(tempId);
    article.dataset.listId = String(listId ?? '');
    article.dataset.status = status;
    article.dataset.persistedListId = String(listId ?? '');
    article.dataset.persistedStatus = status;
    article.dataset.priority = priority;
    article.dataset.persistedPriority = priority;
    article.dataset.tagIds = tagIds.join(',');
    article.dataset.isPinned = '0';
    article.dataset.persistedIsPinned = '0';
    article.dataset.createdAt = String(nowSeconds);
    article.dataset.updatedAt = String(nowSeconds);
    article.dataset.optimistic = '1';
    article.draggable = true;
    article.setAttribute('ondragstart', `startTodoDrag(event, ${tempId})`);
    article.setAttribute('ondragend', 'endTodoDrag(event)');

    const checkboxWrap = document.createElement('div');
    checkboxWrap.className = 'task-checkbox-wrap';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-checkbox';
    checkbox.setAttribute('aria-label', `Mark ${title} done`);
    checkbox.checked = status === 'done';
    checkbox.setAttribute('onclick', `event.stopPropagation(); toggleTaskDone(${tempId}, this.checked)`);
    checkboxWrap.append(checkbox);

    const cardBody = document.createElement('div');
    cardBody.className = 'task-card-body';

    const link = document.createElement('a');
    link.className = 'task-card-link';
    link.href = buildTaskCardUrl(tempId);

    const titleWrap = document.createElement('div');
    titleWrap.className = 'task-title-text';

    const titleLabel = document.createElement('span');
    titleLabel.className = 'task-title-label';
    titleLabel.textContent = title;
    titleWrap.append(titleLabel);
    link.append(titleWrap);

    const meta = document.createElement('div');
    meta.className = 'task-card-meta';

    if (projectMeta) {
        const projectSpan = document.createElement('span');
        projectSpan.style.cssText = 'display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--muted);';
        const dot = document.createElement('span');
        dot.className = 'project-dot';
        dot.style.cssText = `width:5px;height:5px;background:${projectMeta.color};`;
        projectSpan.append(dot, document.createTextNode(projectMeta.name));
        meta.append(projectSpan);
    }

    const priorityBadge = document.createElement('span');
    priorityBadge.className = `task-priority-badge task-priority-value priority-${priority}`;
    priorityBadge.dataset.todoId = String(tempId);
    priorityBadge.dataset.priority = priority;
    priorityBadge.dataset.persistedPriority = priority;

    const priorityDot = document.createElement('span');
    priorityDot.className = 'task-priority-dot';
    priorityDot.setAttribute('aria-hidden', 'true');

    const priorityLabel = document.createElement('span');
    priorityLabel.className = 'task-priority-label';
    priorityLabel.textContent = priority;

    priorityBadge.append(priorityDot, priorityLabel);
    meta.append(priorityBadge);

    cardBody.append(link, meta);

    const tagsContainer = document.createElement('div');
    tagsContainer.className = 'task-card-tags';
    tagsContainer.dataset.todoId = String(tempId);
    const resolvedTags = tagIds.map(getTagById).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    if (resolvedTags.length > 0) {
        resolvedTags.forEach((tag) => tagsContainer.append(createTagPillElement(tag)));
    } else {
        tagsContainer.hidden = true;
    }
    cardBody.append(tagsContainer);

    article.append(checkboxWrap, cardBody);

    return article;
}

function hydrateOptimisticTaskCard(card, todo) {
    if (!card || !todo) {
        return;
    }

    const createdSeconds = todo.created_at ? Math.floor(new Date(todo.created_at).getTime() / 1000) : card.dataset.createdAt;
    const updatedSeconds = todo.updated_at ? Math.floor(new Date(todo.updated_at).getTime() / 1000) : card.dataset.updatedAt;

    card.id = `task-card-${todo.id}`;
    card.dataset.todoId = String(todo.id);
    card.dataset.projectId = String(todo.todo_project_id ?? card.dataset.projectId);
    card.dataset.listId = String(todo.todo_list_id ?? card.dataset.listId);
    card.dataset.persistedListId = String(todo.todo_list_id ?? '');
    card.dataset.status = todo.status || card.dataset.status;
    card.dataset.persistedStatus = todo.status || card.dataset.persistedStatus;
    card.dataset.priority = todo.priority || card.dataset.priority;
    card.dataset.persistedPriority = todo.priority || card.dataset.persistedPriority;
    card.dataset.isPinned = todo.is_pinned ? '1' : '0';
    card.dataset.persistedIsPinned = todo.is_pinned ? '1' : '0';
    card.dataset.createdAt = String(createdSeconds);
    card.dataset.updatedAt = String(updatedSeconds);
    delete card.dataset.optimistic;
    delete card._createPromise;

    card.setAttribute('ondragstart', `startTodoDrag(event, ${todo.id})`);

    const checkbox = card.querySelector('.task-checkbox');
    if (checkbox) {
        checkbox.checked = todo.status === 'done';
        checkbox.setAttribute('onclick', `event.stopPropagation(); toggleTaskDone(${todo.id}, this.checked)`);
    }

    card.classList.toggle('done', todo.status === 'done');

    const link = card.querySelector('.task-card-link');
    if (link) {
        link.href = buildTaskCardUrl(todo.id);
    }

    const priorityBadge = card.querySelector('.task-priority-value');
    if (priorityBadge) {
        priorityBadge.dataset.todoId = String(todo.id);
        priorityBadge.dataset.priority = todo.priority || priorityBadge.dataset.priority;
        priorityBadge.dataset.persistedPriority = todo.priority || priorityBadge.dataset.persistedPriority;
    }

    applyTodoCardSort();
}

function updateColumnCount(column, delta) {
    const countEl = column?.querySelector('.board-column-count');
    if (countEl) {
        countEl.textContent = String(Math.max(0, Number(countEl.textContent || 0) + delta));
    }
}

function ensureColumnEmptyState(column) {
    const cardsContainer = column?.querySelector('.board-column-cards');
    if (!cardsContainer) {
        return;
    }

    const hasCards = cardsContainer.querySelector('.board-task-card') !== null;
    const emptyState = cardsContainer.querySelector('.board-column-empty');

    if (!hasCards && !emptyState) {
        const empty = document.createElement('div');
        empty.className = 'board-column-empty';
        empty.textContent = 'Drop a card here';
        cardsContainer.append(empty);
    } else if (hasCards && emptyState) {
        emptyState.remove();
    }
}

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
    const titleInput = document.getElementById('task-title-input');
    const descInput = document.getElementById('task-desc-input');
    const title = titleInput.value.trim();
    const description = descInput.value.trim();
    const todo_project_id = todoState.currentProjectId;
    const priority = document.getElementById('task-priority-select').value;
    const selectedListId = document.getElementById('task-list-select').value;
    const todo_list_id = selectedListId ? Number(selectedListId) : null;
    const tag_ids = [...document.querySelectorAll('#task-modal-tags input[type="checkbox"]:checked')].map((el) => Number(el.value));

    if (!title) {
        titleInput.classList.add('is-invalid');
        titleInput.setAttribute('aria-invalid', 'true');
        titleInput.focus();
        showToast('Judul task wajib diisi.');
        return;
    }

    if (!todo_list_id) {
        showToast('Pilih list terlebih dahulu.');
        document.getElementById('task-list-select').focus();
        return;
    }

    titleInput.classList.remove('is-invalid');
    titleInput.removeAttribute('aria-invalid');

    const newTodoDraft = { title, description, todo_project_id, priority, todo_list_id, tag_ids };
    saveNewTodoDraft(newTodoDraft);

    const targetColumn = document.querySelector(`.board-column[data-list-id="${todo_list_id}"]`);
    const cardsContainer = targetColumn?.querySelector('.board-column-cards');
    const initialStatus = targetColumn?.dataset.status || 'todo';
    const isInitiallyDone = initialStatus === 'done';

    closeModals();
    titleInput.value = '';
    descInput.value = '';
    document.querySelectorAll('#task-modal-tags input[type="checkbox"]:checked').forEach((el) => {
        el.checked = false;
    });

    let optimisticCard = null;
    if (targetColumn && cardsContainer) {
        optimisticTaskSequence += 1;
        const tempId = -(Date.now() + optimisticTaskSequence);
        optimisticCard = buildOptimisticTaskCard({
            tempId,
            title,
            projectId: todo_project_id,
            listId: todo_list_id,
            priority,
            status: initialStatus,
            projectMeta: getCurrentProjectMeta(todo_project_id),
            tagIds: tag_ids,
        });

        cardsContainer.querySelector('.board-column-empty')?.remove();
        cardsContainer.append(optimisticCard);
        updateColumnCount(targetColumn, 1);
        updateTodoListDeleteState(targetColumn);
        if (!isInitiallyDone) {
            updateProjectPendingCount(todo_project_id, true, false);
        }
        adjustProjectCardCount(todo_project_id, 1);
        applyTodoCardSort();
    }

    const createPromise = (async () => {
        try {
            const res = await todoRequest(todoRoutes.todosStore, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
                body: JSON.stringify(newTodoDraft),
            }, { showProgress: false });
            const data = await res.json();
            clearNewTodoDraft();

            if (optimisticCard?.isConnected && data?.todo) {
                const statusChanged = (data.todo.status === 'done') !== isInitiallyDone;
                if (statusChanged) {
                    updateProjectPendingCount(todo_project_id, isInitiallyDone, data.todo.status === 'done');
                }
                hydrateOptimisticTaskCard(optimisticCard, data.todo);
                return data.todo;
            }

            if (!optimisticCard) {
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
            }

            return data?.todo ?? null;
        } catch (error) {
            if (optimisticCard?.isConnected) {
                const currentColumn = optimisticCard.closest('.board-column') || targetColumn;
                optimisticCard.remove();
                updateColumnCount(currentColumn, -1);
                ensureColumnEmptyState(currentColumn);
                updateTodoListDeleteState(currentColumn);
                if (!isInitiallyDone) {
                    updateProjectPendingCount(todo_project_id, false, true);
                }
                adjustProjectCardCount(todo_project_id, -1);
            }

            saveNewTodoDraft(newTodoDraft);
            showToast(error.message || 'Task tidak dapat disimpan.');
            return null;
        }
    })();

    if (optimisticCard) {
        optimisticCard._createPromise = createPromise;
    }

    await createPromise;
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
    const nextListId = todoListId ? Number(todoListId) : null;
    const card = document.getElementById(`task-card-${todoId}`);
    const selectEl = document.querySelector('.ws-status-select');
    const previousListId = card ? (card.dataset.listId === '' ? null : Number(card.dataset.listId)) : null;

    if (card) {
        moveTodoCardBetweenColumns(card, nextListId);
        applyTodoCardSort();
    }

    try {
        if (card) {
            await queueTodoCardUpdate(card, { todo_list_id: nextListId });
        } else {
            await todoRequest(`/todos/${todoId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
                body: JSON.stringify({ todo_list_id: nextListId }),
            }, { showProgress: false });
        }
    } catch (error) {
        if (card && previousListId !== null) {
            moveTodoCardBetweenColumns(card, previousListId);
            applyTodoCardSort();
        }
        if (selectEl && previousListId !== null) {
            selectEl.value = String(previousListId);
        }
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

    const card = document.getElementById(`task-card-${todoId}`);
    const sourceColumn = card?.closest('.board-column');
    const cardsContainer = sourceColumn?.querySelector('.board-column-cards');
    const nextSibling = card?.nextElementSibling || null;
    const wasDone = card?.dataset.status === 'done';
    const projectId = card?.dataset.projectId || todoState.currentProjectId;

    closeTaskModal();

    if (card && sourceColumn) {
        card.remove();
        updateColumnCount(sourceColumn, -1);
        ensureColumnEmptyState(sourceColumn);
        updateTodoListDeleteState(sourceColumn);
        if (!wasDone) {
            updateProjectPendingCount(projectId, false, true);
        }
        adjustProjectCardCount(projectId, -1);
    }

    try {
        await todoRequest(`/todos/${todoId}`, {
            method: 'DELETE',
            headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        }, { showProgress: false });
    } catch (error) {
        if (card && sourceColumn && cardsContainer?.isConnected) {
            cardsContainer.querySelector('.board-column-empty')?.remove();
            if (nextSibling && nextSibling.parentElement === cardsContainer) {
                cardsContainer.insertBefore(card, nextSibling);
            } else {
                cardsContainer.append(card);
            }
            updateColumnCount(sourceColumn, 1);
            updateTodoListDeleteState(sourceColumn);
            if (!wasDone) {
                updateProjectPendingCount(projectId, true, false);
            }
            adjustProjectCardCount(projectId, 1);
        }
        showToast(error.message || 'Task tidak dapat dihapus.');
    }
}
