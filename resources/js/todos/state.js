function readConfigFromDocument(doc = document) {
    const configEl = doc.getElementById('todo-config');
    if (!configEl) {
        return {};
    }

    try {
        return JSON.parse(configEl.textContent || '{}');
    } catch {
        return {};
    }
}

const initialConfig = readConfigFromDocument();
const routes = initialConfig.routes || {};

export const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

export const todoRoutes = {
    index: routes.index || '/todos',
    login: routes.login || '/login',
    workspacesStore: routes.workspacesStore || '/todos/workspaces',
    projectsStore: routes.projectsStore || '/todos/projects',
    listsStore: routes.listsStore || '/todos/lists',
    listsReorder: routes.listsReorder || '/todos/lists/reorder',
    tagsStore: routes.tagsStore || '/todos/tags',
    todosStore: routes.todosStore || '/todos',
    cardsReorder: routes.cardsReorder || '/todos/cards/reorder',
};

export const todoIndexPath = new URL(todoRoutes.index, window.location.origin).pathname;
export const todoLoginPath = new URL(todoRoutes.login, window.location.origin).pathname;

export const todoState = {
    activeTodoId: initialConfig.activeTodoId ?? null,
    currentProjectId: initialConfig.currentProjectId ?? null,
    currentWorkspaceId: initialConfig.currentWorkspaceId ?? null,
    userId: String(initialConfig.userId ?? ''),
    currentTodoStatusFilter: initialConfig.currentTodoStatusFilter ?? null,
    todoSystemListIds: initialConfig.todoSystemListIds || {},
    tags: Array.isArray(initialConfig.tags) ? initialConfig.tags : [],
    todoCardSort: 'manual',
    todoModalFocusAfterCloseId: null,
};

export function getTodoCardSortStorageKey() {
    return `todos:card-sort:${todoState.userId}:${todoState.currentProjectId ?? 'none'}`;
}

export function getNewTodoDraftStorageKey() {
    return `todos:new-card-draft:${todoState.userId}:${todoState.currentProjectId ?? 'none'}`;
}

export function syncTodoStateFromDocument(nextDocument, nextShell) {
    const nextConfig = readConfigFromDocument(nextDocument);

    todoState.activeTodoId = Number(nextShell.dataset.activeTodoId) || null;
    todoState.currentProjectId = Number(nextShell.dataset.projectId) || null;
    todoState.currentWorkspaceId = Number(nextShell.dataset.workspaceId) || null;

    if (nextConfig.todoSystemListIds) {
        todoState.todoSystemListIds = nextConfig.todoSystemListIds;
    }

    if (Array.isArray(nextConfig.tags)) {
        todoState.tags = nextConfig.tags;
    }

    if (Object.prototype.hasOwnProperty.call(nextConfig, 'currentTodoStatusFilter')) {
        todoState.currentTodoStatusFilter = nextConfig.currentTodoStatusFilter;
    }
}
