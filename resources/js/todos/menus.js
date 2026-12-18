import { getTodoCardSortStorageKey, todoState } from './state.js';

export function closeTodoListMenus(returnFocus = false) {
    document.querySelectorAll('.board-list-menu-toggle[aria-expanded="true"]').forEach((button) => {
        button.setAttribute('aria-expanded', 'false');
        button.nextElementSibling.hidden = true;

        if (returnFocus) {
            button.focus();
        }
    });
}

export function closeTodoProjectMenus(returnFocus = false) {
    document.querySelectorAll('.project-menu-toggle[aria-expanded="true"]').forEach((button) => {
        button.setAttribute('aria-expanded', 'false');
        button.nextElementSibling.hidden = true;

        if (returnFocus) {
            button.focus();
        }
    });
}

export function toggleTodoListMenu(event, button) {
    event.stopPropagation();
    const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
    closeTodoListMenus();

    if (shouldOpen) {
        button.setAttribute('aria-expanded', 'true');
        button.nextElementSibling.hidden = false;
    }
}

export function toggleTodoProjectMenu(event, button) {
    event.stopPropagation();
    const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
    closeTodoProjectMenus();
    closeTodoListMenus();

    if (shouldOpen) {
        button.setAttribute('aria-expanded', 'true');
        button.nextElementSibling.hidden = false;
    }
}

export function loadTodoCardSort() {
    const validSortModes = ['manual', 'priority', 'created_desc', 'created_asc', 'updated_desc', 'updated_asc', 'title_asc'];

    try {
        const savedSort = window.localStorage.getItem(getTodoCardSortStorageKey());
        return validSortModes.includes(savedSort) ? savedSort : 'manual';
    } catch {
        return 'manual';
    }
}

export function closeTodoSortMenu() {
    const button = document.getElementById('todo-sort-button');
    const menu = document.getElementById('todo-sort-menu');

    if (button && menu) {
        button.setAttribute('aria-expanded', 'false');
        menu.hidden = true;
    }
}

export function toggleTodoSortMenu(event, button) {
    event.stopPropagation();
    closeTodoListMenus();
    closeTodoProjectMenus();

    const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
    closeTodoSortMenu();

    if (shouldOpen) {
        button.setAttribute('aria-expanded', 'true');
        document.getElementById('todo-sort-menu').hidden = false;
    }
}

export function setTodoCardSort(event, sortMode) {
    event.stopPropagation();
    todoState.todoCardSort = sortMode;

    try {
        window.localStorage.setItem(getTodoCardSortStorageKey(), sortMode);
    } catch {
        // Sorting still works for this page when browser storage is unavailable.
    }

    closeTodoSortMenu();
    applyTodoCardSort();
}

export function applyTodoCardSort() {
    const sortLabels = {
        manual: 'Manual',
        priority: 'Priority',
        created_desc: 'Created: newest',
        created_asc: 'Created: oldest',
        updated_desc: 'Modified: newest',
        updated_asc: 'Modified: oldest',
        title_asc: 'Title: A to Z',
    };
    const shell = document.querySelector('.todo-shell');
    const isManualOrder = todoState.todoCardSort === 'manual';
    const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 };

    shell?.classList.toggle('todo-sort-active', !isManualOrder);

    document.querySelectorAll('.board-column-cards').forEach((cardsContainer) => {
        const cards = [...cardsContainer.querySelectorAll('.board-task-card')];
        let sortedCards = cards;

        if (todoState.todoCardSort === 'priority') {
            sortedCards = [...cards].sort((first, second) => (priorityRank[first.dataset.priority] ?? 4) - (priorityRank[second.dataset.priority] ?? 4));
        } else if (todoState.todoCardSort === 'created_desc' || todoState.todoCardSort === 'created_asc') {
            const direction = todoState.todoCardSort === 'created_desc' ? -1 : 1;
            sortedCards = [...cards].sort((first, second) => (Number(first.dataset.createdAt) - Number(second.dataset.createdAt)) * direction);
        } else if (todoState.todoCardSort === 'updated_desc' || todoState.todoCardSort === 'updated_asc') {
            const direction = todoState.todoCardSort === 'updated_desc' ? -1 : 1;
            sortedCards = [...cards].sort((first, second) => (Number(first.dataset.updatedAt) - Number(second.dataset.updatedAt)) * direction);
        } else if (todoState.todoCardSort === 'title_asc') {
            sortedCards = [...cards].sort((first, second) => {
                const firstTitle = first.querySelector('.task-title-label')?.textContent.trim() || '';
                const secondTitle = second.querySelector('.task-title-label')?.textContent.trim() || '';
                return firstTitle.localeCompare(secondTitle, undefined, { sensitivity: 'base', numeric: true });
            });
        }

        const sortOrder = new Map(sortedCards.map((card, index) => [card, index]));
        sortedCards = [...sortedCards].sort((first, second) =>
            Number(second.dataset.isPinned || 0) - Number(first.dataset.isPinned || 0)
            || sortOrder.get(first) - sortOrder.get(second)
        );

        cards.forEach((card) => {
            card.draggable = isManualOrder;
            card.style.order = '';
        });

        if (isManualOrder) {
            sortedCards.forEach((card) => cardsContainer.appendChild(card));
        } else {
            sortedCards.forEach((card, index) => {
                card.style.order = String(index);
            });
        }
    });

    const currentLabel = document.getElementById('todo-sort-current-label');
    if (currentLabel) {
        currentLabel.textContent = sortLabels[todoState.todoCardSort] || sortLabels.manual;
    }

    document.querySelectorAll('.board-sort-option[data-sort]').forEach((option) => {
        option.setAttribute('aria-checked', String(option.dataset.sort === todoState.todoCardSort));
    });
}
