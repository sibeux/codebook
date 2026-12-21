import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { syncTodoColorPicker } from './color-picker.js';
import { closeModals } from './shell.js';
import { csrfToken, todoRoutes, todoState } from './state.js';

const DEFAULT_TAG_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444'];
let returnToTaskModalAfterTagClose = false;

export function getTagById(tagId) {
    return todoState.tags.find((tag) => Number(tag.id) === Number(tagId)) || null;
}

export function getCardTagIds(card) {
    if (!card?.dataset?.tagIds) {
        return [];
    }

    return card.dataset.tagIds
        .split(',')
        .map((id) => Number(id.trim()))
        .filter((id) => Number.isInteger(id) && id > 0);
}

export function createTagPillElement(tag, { removableTodoId = null } = {}) {
    const pill = document.createElement('span');
    pill.className = removableTodoId ? 'task-tag-pill is-removable' : 'task-tag-pill';
    pill.dataset.tagId = String(tag.id);
    pill.style.setProperty('--tag-color', tag.color);

    const dot = document.createElement('span');
    dot.className = 'task-tag-dot';
    dot.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'task-tag-label';
    label.textContent = tag.name;

    pill.append(dot, label);

    if (removableTodoId) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'task-tag-remove';
        removeBtn.setAttribute('aria-label', `Remove tag ${tag.name}`);
        removeBtn.setAttribute('onclick', `toggleTaskTag(${removableTodoId}, ${tag.id})`);
        removeBtn.textContent = '×';
        pill.append(removeBtn);
    }

    return pill;
}

function renderCardTags(card, tagIds) {
    if (!card) {
        return;
    }

    const validIds = [...new Set(tagIds.map(Number).filter((id) => getTagById(id) !== null))];
    card.dataset.tagIds = validIds.join(',');

    let container = card.querySelector('.task-card-tags');
    if (!container) {
        container = document.createElement('div');
        container.className = 'task-card-tags';
        container.dataset.todoId = card.dataset.todoId || '';
        card.querySelector('.task-card-body')?.append(container);
    }

    container.replaceChildren();
    if (validIds.length === 0) {
        container.hidden = true;
        return;
    }

    container.hidden = false;
    validIds
        .map(getTagById)
        .filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((tag) => container.append(createTagPillElement(tag)));
}

function renderActiveTaskDetailTags(todoId, tagIds) {
    const tagsRow = document.getElementById('ws-task-tags-row');
    if (!tagsRow || Number(tagsRow.dataset.todoId) !== Number(todoId)) {
        return;
    }

    const validIds = [...new Set(tagIds.map(Number).filter((id) => getTagById(id) !== null))];
    const list = document.getElementById('ws-task-tags-list');
    if (list) {
        list.replaceChildren();
        validIds
            .map(getTagById)
            .filter(Boolean)
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach((tag) => list.append(createTagPillElement(tag, { removableTodoId: todoId })));
    }

    document.querySelectorAll('#ws-tag-picker-options .ws-tag-picker-option').forEach((option) => {
        const optionTagId = Number(option.dataset.tagId);
        option.setAttribute('aria-checked', String(validIds.includes(optionTagId)));
    });
}

function syncTagModalList() {
    const list = document.getElementById('tag-modal-list');
    if (!list) {
        return;
    }

    list.replaceChildren();
    if (todoState.tags.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'tag-modal-empty';
        empty.id = 'tag-modal-empty';
        empty.textContent = 'No tags yet. Create your first tag above.';
        list.append(empty);
        return;
    }

    todoState.tags.forEach((tag) => {
        const item = document.createElement('div');
        item.className = 'tag-modal-item';
        item.dataset.tagId = String(tag.id);

        const actions = document.createElement('div');
        actions.className = 'tag-modal-item-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'tag-modal-action-btn';
        editBtn.setAttribute('aria-label', `Edit tag ${tag.name}`);
        editBtn.title = 'Edit tag';
        editBtn.setAttribute('onclick', `editTodoTag(${tag.id})`);
        editBtn.textContent = 'Edit';

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'tag-modal-action-btn danger';
        deleteBtn.setAttribute('aria-label', `Delete tag ${tag.name}`);
        deleteBtn.title = 'Delete tag';
        deleteBtn.setAttribute('onclick', `deleteTodoTag(${tag.id})`);
        deleteBtn.textContent = 'Delete';

        actions.append(editBtn, deleteBtn);
        item.append(createTagPillElement(tag), actions);
        list.append(item);
    });
}

function syncTaskModalTagCheckboxes(checkedIds = null) {
    const container = document.getElementById('task-modal-tags');
    if (!container) {
        return;
    }

    const selected = checkedIds ?? [...container.querySelectorAll('input[type="checkbox"]:checked')].map((el) => Number(el.value));
    container.replaceChildren();

    if (todoState.tags.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'task-tag-empty-hint';
        empty.id = 'task-modal-tags-empty';
        empty.textContent = 'No tags yet.';
        container.append(empty);
        return;
    }

    todoState.tags.forEach((tag) => {
        const label = document.createElement('label');
        label.className = 'task-tag-checkbox-pill';
        label.dataset.tagId = String(tag.id);
        label.style.setProperty('--tag-color', tag.color);

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'task_tag_ids[]';
        checkbox.value = String(tag.id);
        checkbox.checked = selected.includes(Number(tag.id));

        const dot = document.createElement('span');
        dot.className = 'task-tag-dot';
        dot.setAttribute('aria-hidden', 'true');

        const text = document.createElement('span');
        text.className = 'task-tag-label';
        text.textContent = tag.name;

        label.append(checkbox, dot, text);
        container.append(label);
    });
}

function syncTaskDetailTagPickerOptions() {
    const optionsContainer = document.getElementById('ws-tag-picker-options');
    const tagsRow = document.getElementById('ws-task-tags-row');
    if (!optionsContainer || !tagsRow) {
        return;
    }

    const todoId = Number(tagsRow.dataset.todoId);
    const card = document.getElementById(`task-card-${todoId}`);
    const attachedIds = card ? getCardTagIds(card) : [];

    optionsContainer.replaceChildren();
    if (todoState.tags.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ws-tag-picker-empty';
        empty.textContent = 'No tags yet.';
        optionsContainer.append(empty);
        return;
    }

    todoState.tags.forEach((tag) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ws-tag-picker-option';
        button.setAttribute('role', 'menuitemcheckbox');
        button.dataset.tagId = String(tag.id);
        button.setAttribute('aria-checked', String(attachedIds.includes(Number(tag.id))));
        button.setAttribute('onclick', `toggleTaskTag(${todoId}, ${tag.id})`);

        const dot = document.createElement('span');
        dot.className = 'task-tag-dot';
        dot.style.setProperty('--tag-color', tag.color);
        dot.style.background = tag.color;
        dot.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.className = 'ws-tag-picker-option-label';
        label.textContent = tag.name;

        const check = document.createElement('span');
        check.className = 'ws-tag-picker-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';

        button.append(dot, label, check);
        optionsContainer.append(button);
    });
}

export function syncTagCatalogDom() {
    todoState.tags.sort((a, b) => a.name.localeCompare(b.name));
    syncTagModalList();
    syncTaskModalTagCheckboxes();
    syncTaskDetailTagPickerOptions();

    document.querySelectorAll('.board-task-card').forEach((card) => {
        renderCardTags(card, getCardTagIds(card));
    });

    const activeRow = document.getElementById('ws-task-tags-row');
    if (activeRow) {
        const activeTodoId = Number(activeRow.dataset.todoId);
        const activeCard = document.getElementById(`task-card-${activeTodoId}`);
        if (activeCard) {
            renderActiveTaskDetailTags(activeTodoId, getCardTagIds(activeCard));
        }
    }
}

export function resetTagForm() {
    const idInput = document.getElementById('tag-id-input');
    const nameInput = document.getElementById('tag-name-input');
    const submitBtn = document.getElementById('tag-submit-button');
    const cancelEditBtn = document.getElementById('tag-cancel-edit-btn');

    if (idInput) {
        idInput.value = '';
    }
    if (nameInput) {
        nameInput.value = '';
    }
    if (submitBtn) {
        submitBtn.textContent = 'Create tag';
    }
    if (cancelEditBtn) {
        cancelEditBtn.style.display = 'none';
    }
    syncTodoColorPicker('tag', DEFAULT_TAG_COLORS[todoState.tags.length % DEFAULT_TAG_COLORS.length]);
}

export function openManageTagsModal(fromTaskModal = false) {
    returnToTaskModalAfterTagClose = Boolean(fromTaskModal);
    closeModals();
    resetTagForm();
    syncTagModalList();
    const modal = document.getElementById('modal-tag');
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('tag-name-input')?.focus();
    }
}

export function closeTagModalIfReturning() {
    if (!returnToTaskModalAfterTagClose) {
        return false;
    }

    returnToTaskModalAfterTagClose = false;
    const tagModal = document.getElementById('modal-tag');
    if (tagModal) {
        tagModal.style.display = 'none';
    }
    const taskModal = document.getElementById('modal-task');
    if (taskModal) {
        taskModal.style.display = 'flex';
        document.getElementById('task-title-input')?.focus();
    }
    return true;
}

export function editTodoTag(tagId) {
    const tag = getTagById(tagId);
    if (!tag) {
        return;
    }

    document.getElementById('tag-id-input').value = String(tag.id);
    const nameInput = document.getElementById('tag-name-input');
    nameInput.value = tag.name;
    syncTodoColorPicker('tag', tag.color);
    document.getElementById('tag-submit-button').textContent = 'Save tag';
    document.getElementById('tag-cancel-edit-btn').style.display = 'inline-flex';
    nameInput.focus();
    nameInput.select();
}

export async function submitTodoTag() {
    const tagId = document.getElementById('tag-id-input').value.trim();
    const nameInput = document.getElementById('tag-name-input');
    const name = nameInput.value.trim();
    const customColorInput = document.getElementById('tag-color-custom');

    if (!name) {
        showToast('Nama tag wajib diisi.');
        nameInput.focus();
        return;
    }

    if (!/^#[0-9a-f]{6}$/i.test(customColorInput.value.trim())) {
        customColorInput.setAttribute('aria-invalid', 'true');
        customColorInput.focus();
        showToast('Warna tag harus berupa HEX 6 digit.');
        return;
    }

    const color = document.getElementById('tag-color-input').value;
    const isEditing = tagId !== '';
    const url = isEditing ? `/todos/tags/${tagId}` : todoRoutes.tagsStore;
    const method = isEditing ? 'PUT' : 'POST';

    try {
        const response = await todoRequest(url, {
            method,
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name, color }),
        }, { showProgress: false });
        const payload = await response.json();

        if (!payload?.tag) {
            return;
        }

        if (isEditing) {
            const index = todoState.tags.findIndex((t) => Number(t.id) === Number(payload.tag.id));
            if (index >= 0) {
                todoState.tags[index] = payload.tag;
            }
        } else {
            todoState.tags.push(payload.tag);
        }

        resetTagForm();
        syncTagCatalogDom();
        nameInput.focus();
    } catch (error) {
        showToast(error.message || 'Tag tidak dapat disimpan.');
    }
}

export async function deleteTodoTag(tagId) {
    const tag = getTagById(tagId);
    const confirmed = await confirmTodoAction({
        title: 'Hapus tag?',
        message: tag
            ? `Tag "${tag.name}" akan dihapus dan dilepas dari semua task.`
            : 'Tag akan dihapus dan dilepas dari semua task.',
        confirmLabel: 'Hapus tag',
    });

    if (!confirmed) {
        return;
    }

    try {
        await todoRequest(`/todos/tags/${tagId}`, {
            method: 'DELETE',
            headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        }, { showProgress: false });

        todoState.tags = todoState.tags.filter((t) => Number(t.id) !== Number(tagId));
        if (Number(document.getElementById('tag-id-input')?.value) === Number(tagId)) {
            resetTagForm();
        }
        syncTagCatalogDom();
    } catch (error) {
        showToast(error.message || 'Tag tidak dapat dihapus.');
    }
}

export function toggleTaskTagPicker(event) {
    event.stopPropagation();
    const menu = document.getElementById('ws-tag-picker-menu');
    const button = document.getElementById('ws-tag-picker-btn');
    if (!menu || !button) {
        return;
    }

    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    button.setAttribute('aria-expanded', String(willOpen));

    if (willOpen) {
        document.getElementById('ws-tag-quick-input')?.focus();
    }
}

export function closeTaskTagPicker() {
    const menu = document.getElementById('ws-tag-picker-menu');
    const button = document.getElementById('ws-tag-picker-btn');
    if (menu) {
        menu.hidden = true;
    }
    if (button) {
        button.setAttribute('aria-expanded', 'false');
    }
}

export async function toggleTaskTag(todoId, tagId) {
    const card = document.getElementById(`task-card-${todoId}`);
    const currentTagIds = card ? getCardTagIds(card) : [];
    const targetId = Number(tagId);
    const nextTagIds = currentTagIds.includes(targetId)
        ? currentTagIds.filter((id) => id !== targetId)
        : [...currentTagIds, targetId];

    renderCardTags(card, nextTagIds);
    renderActiveTaskDetailTags(todoId, nextTagIds);

    try {
        const response = await todoRequest(`/todos/${todoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ tag_ids: nextTagIds }),
        }, { showProgress: false });
        const payload = await response.json();
        const persistedIds = (payload?.todo?.tags || []).map((tag) => Number(tag.id));
        renderCardTags(card, persistedIds);
        renderActiveTaskDetailTags(todoId, persistedIds);
    } catch (error) {
        renderCardTags(card, currentTagIds);
        renderActiveTaskDetailTags(todoId, currentTagIds);
        showToast(error.message || 'Tag pada task tidak dapat diperbarui.');
    }
}

export async function quickCreateAndAttachTag(event, todoId) {
    event.preventDefault();
    const input = document.getElementById('ws-tag-quick-input');
    const name = input?.value.trim() || '';
    if (!name) {
        return false;
    }

    const existing = todoState.tags.find((tag) => tag.name.toLowerCase() === name.toLowerCase());
    if (existing) {
        const card = document.getElementById(`task-card-${todoId}`);
        const currentIds = card ? getCardTagIds(card) : [];
        if (!currentIds.includes(Number(existing.id))) {
            await toggleTaskTag(todoId, existing.id);
        }
        input.value = '';
        return false;
    }

    const color = DEFAULT_TAG_COLORS[todoState.tags.length % DEFAULT_TAG_COLORS.length];

    try {
        const response = await todoRequest(todoRoutes.tagsStore, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name, color }),
        }, { showProgress: false });
        const payload = await response.json();

        if (payload?.tag) {
            todoState.tags.push(payload.tag);
            input.value = '';
            syncTagCatalogDom();
            await toggleTaskTag(todoId, payload.tag.id);
        }
    } catch (error) {
        showToast(error.message || 'Tag tidak dapat dibuat.');
    }

    return false;
}
