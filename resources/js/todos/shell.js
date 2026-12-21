import { resolveTodoAction, setTodoLoading, showToast, todoFetch, waitForTodoLoadingPaint } from './api.js';
import { applyTodoCardSort, loadTodoCardSort } from './menus.js';
import { getNewTodoDraftStorageKey, syncTodoStateFromDocument, todoIndexPath, todoState } from './state.js';

let todoShellRefreshId = 0;
let todoWorkspaceSnapshot = null;
let todoBoardSnapshot = null;
let afterShellRefreshCallback = null;

export function registerAfterShellRefresh(callback) {
    afterShellRefreshCallback = callback;
}

export function clearNewTodoDraft() {
    try {
        window.sessionStorage.removeItem(getNewTodoDraftStorageKey());
    } catch {
        // Storage can be unavailable in restricted browser contexts.
    }
}

function createTodoWorkspacePickerSkeleton() {
    return `
        <div class="project-picker-card todo-workspace-picker-skeleton" role="status" aria-label="Loading workspace">
            <div class="todo-skeleton-block" style="width:52px;height:52px;border-radius:15px;margin:0 auto 18px;"></div>
            <div class="todo-skeleton-block todo-skeleton-title" style="width:180px;height:24px;margin:0 auto 12px;"></div>
            <div class="todo-skeleton-block todo-skeleton-copy" style="width:280px;height:14px;margin:0 auto 20px;"></div>
            <div class="todo-skeleton-block" style="width:116px;height:32px;border-radius:6px;margin:0 auto;"></div>
        </div>`;
}

function createTodoBoardSkeleton() {
    const columns = Array.from({ length: 4 }, (_, columnIndex) => {
        const cards = Array.from({ length: columnIndex === 1 ? 3 : 2 }, (_, cardIndex) => {
            const size = cardIndex === 0 ? ' tall' : cardIndex === 1 ? ' short' : '';
            return `<div class="todo-skeleton-block todo-board-skeleton-card${size}"></div>`;
        }).join('');

        return `
            <section class="todo-board-skeleton-column" aria-hidden="true">
                <div class="todo-skeleton-block todo-board-skeleton-list-title"></div>
                ${cards}
            </section>`;
    }).join('');

    return `
        <div class="todo-board-skeleton" role="status" aria-label="Loading project">
            <div class="todo-board-skeleton-header" aria-hidden="true">
                <div class="todo-skeleton-block todo-board-skeleton-title"></div>
                <div class="todo-skeleton-block todo-board-skeleton-action"></div>
            </div>
            <div class="todo-board-skeleton-columns" aria-hidden="true">${columns}</div>
        </div>`;
}

export async function refreshTodoShell(url = window.location.href, { pushState = false, replaceState = false, triggerElement = null } = {}) {
    const refreshId = ++todoShellRefreshId;
    const requestedUrl = new URL(url, window.location.href);
    const shouldShowCardModal = requestedUrl.pathname === todoIndexPath && requestedUrl.searchParams.has('active');
    const requestedProjectId = Number(requestedUrl.searchParams.get('project_id')) || null;
    const requestedWorkspaceId = Number(requestedUrl.searchParams.get('workspace_id')) || null;
    const shell = document.querySelector('.todo-shell');
    const workspace = document.getElementById('task-workspace-container');
    const boardPane = shell?.querySelector('.pane-list');
    const backdrop = document.getElementById('task-modal-backdrop');
    const openingCardModal = shouldShowCardModal && !shell?.classList.contains('card-modal-open');
    const closingCardModal = !shouldShowCardModal && shell?.classList.contains('card-modal-open');
    const openingProject = requestedUrl.pathname === todoIndexPath
        && requestedProjectId !== null
        && requestedProjectId !== todoState.currentProjectId;
    const openingWorkspace = requestedUrl.pathname === todoIndexPath
        && requestedWorkspaceId !== null
        && requestedWorkspaceId !== todoState.currentWorkspaceId;

    setTodoLoading(true);

    const activeLoadingElements = [];
    if (triggerElement) {
        triggerElement.classList.add('is-loading');
        triggerElement.setAttribute('aria-busy', 'true');
        activeLoadingElements.push(triggerElement);
    } else if (openingWorkspace) {
        const wsLink = document.querySelector(`.workspace-link[data-workspace-id="${requestedWorkspaceId}"]`);
        if (wsLink) {
            wsLink.classList.add('is-loading');
            wsLink.setAttribute('aria-busy', 'true');
            activeLoadingElements.push(wsLink);
        }
    } else if (openingProject) {
        const projLink = document.querySelector(`.project-link[data-project-id="${requestedProjectId}"]`);
        if (projLink) {
            projLink.classList.add('is-loading');
            projLink.setAttribute('aria-busy', 'true');
            activeLoadingElements.push(projLink);
        }
    }

    if (openingWorkspace && requestedWorkspaceId !== null) {
        const projectsContainer = document.getElementById(`workspace-projects-${requestedWorkspaceId}`);
        if (projectsContainer) {
            projectsContainer.removeAttribute('hidden');
            const toggle = projectsContainer.closest('.workspace-group')?.querySelector('.workspace-toggle');
            toggle?.setAttribute('aria-expanded', 'true');
        }
    }

    if ((openingProject || openingWorkspace) && boardPane) {
        if (!todoBoardSnapshot) {
            todoBoardSnapshot = {
                pane: boardPane,
                markup: boardPane.innerHTML,
                className: boardPane.className,
                ariaBusy: boardPane.getAttribute('aria-busy'),
            };
        }

        if (requestedProjectId !== null) {
            boardPane.classList.remove('project-picker');
            boardPane.setAttribute('aria-busy', 'true');
            boardPane.innerHTML = createTodoBoardSkeleton();
        } else if (openingWorkspace) {
            boardPane.classList.add('project-picker');
            boardPane.setAttribute('aria-busy', 'true');
            boardPane.innerHTML = createTodoWorkspacePickerSkeleton();
        }
    }

    if (closingCardModal && !todoState.todoModalFocusAfterCloseId) {
        todoState.todoModalFocusAfterCloseId = todoState.activeTodoId;
    }

    if (workspace) {
        if (!todoWorkspaceSnapshot) {
            todoWorkspaceSnapshot = {
                markup: workspace.innerHTML,
                className: workspace.className,
                shellClassName: shell?.className,
                backdropHidden: backdrop?.hidden ?? true,
            };
        }

        if (shouldShowCardModal) {
            shell?.classList.add('card-modal-open');
            workspace.classList.remove('is-empty');
            workspace.setAttribute('aria-busy', 'true');
            workspace.innerHTML = `
                <div class="todo-workspace-skeleton" role="status" aria-label="Loading task">
                    <div class="todo-skeleton-block todo-skeleton-meta"></div>
                    <div class="todo-skeleton-block todo-skeleton-title"></div>
                    <div class="todo-skeleton-block todo-skeleton-copy"></div>
                    <div class="todo-skeleton-block todo-skeleton-copy short"></div>
                    <div class="todo-skeleton-block todo-skeleton-section"></div>
                    <div class="todo-skeleton-block todo-skeleton-section"></div>
                </div>`;
        } else {
            shell?.classList.remove('card-modal-open');
            workspace.classList.add('is-empty');
            workspace.removeAttribute('aria-busy');
        }

        if (backdrop) {
            backdrop.hidden = !shouldShowCardModal;
        }
    }

    if (openingProject || openingWorkspace) {
        await waitForTodoLoadingPaint();

        if (refreshId !== todoShellRefreshId) {
            setTodoLoading(false);
            return;
        }
    }

    try {
        const response = await todoFetch(url, {
            headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'text/html' },
        });

        if (!response.ok) {
            throw new Error('Workspace tidak dapat diperbarui.');
        }

        const html = await response.text();
        const nextDocument = new DOMParser().parseFromString(html, 'text/html');
        const currentShell = document.querySelector('.todo-shell');
        const nextShell = nextDocument.querySelector('.todo-shell');

        if (!currentShell || !nextShell) {
            throw new Error('Workspace response tidak valid.');
        }

        if (refreshId !== todoShellRefreshId) {
            return;
        }

        currentShell.replaceWith(nextShell);
        todoWorkspaceSnapshot = null;
        todoBoardSnapshot = null;

        ['modal-workspace', 'modal-project', 'modal-list', 'modal-tag', 'modal-task', 'modal-command', 'todo-toast'].forEach((id) => {
            const currentElement = document.getElementById(id);
            const nextElement = nextDocument.getElementById(id);

            if (currentElement && nextElement) {
                currentElement.replaceWith(nextElement);
            }
        });

        syncTodoStateFromDocument(nextDocument, nextShell);

        if (pushState) {
            window.history.pushState({}, '', url);
        } else if (replaceState) {
            window.history.replaceState({}, '', url);
        }

        afterShellRefreshCallback?.(nextShell);
        todoState.todoCardSort = loadTodoCardSort();
        applyTodoCardSort();

        if (openingCardModal) {
            document.getElementById('close-task-modal')?.focus();
        } else if (todoState.todoModalFocusAfterCloseId && !shouldShowCardModal) {
            document.querySelector(`#task-card-${todoState.todoModalFocusAfterCloseId} .task-card-link`)?.focus();
            todoState.todoModalFocusAfterCloseId = null;
        }
    } catch (error) {
        if (refreshId === todoShellRefreshId && todoBoardSnapshot?.pane.isConnected) {
            todoBoardSnapshot.pane.innerHTML = todoBoardSnapshot.markup;
            todoBoardSnapshot.pane.className = todoBoardSnapshot.className;

            if (todoBoardSnapshot.ariaBusy === null) {
                todoBoardSnapshot.pane.removeAttribute('aria-busy');
            } else {
                todoBoardSnapshot.pane.setAttribute('aria-busy', todoBoardSnapshot.ariaBusy);
            }

            todoBoardSnapshot = null;
        }

        if (refreshId === todoShellRefreshId && workspace?.isConnected) {
            workspace.innerHTML = todoWorkspaceSnapshot?.markup ?? '';
            workspace.className = todoWorkspaceSnapshot?.className ?? 'pane-workspace is-empty';
            workspace.removeAttribute('aria-busy');
            if (shell && todoWorkspaceSnapshot?.shellClassName) {
                shell.className = todoWorkspaceSnapshot.shellClassName;
            }
            if (backdrop) {
                backdrop.hidden = todoWorkspaceSnapshot?.backdropHidden ?? true;
            }
            todoWorkspaceSnapshot = null;
        }

        throw error;
    } finally {
        setTodoLoading(false);
        activeLoadingElements.forEach((el) => {
            el.classList.remove('is-loading');
            el.removeAttribute('aria-busy');
        });
        document.querySelectorAll('.workspace-link.is-loading, .project-link.is-loading').forEach((el) => {
            el.classList.remove('is-loading');
            el.removeAttribute('aria-busy');
        });
    }
}

export function navigateTodo(event, link) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return true;
    }

    event.preventDefault();
    closeModals();
    if (link) {
        link.classList.add('is-loading');
        link.setAttribute('aria-busy', 'true');
    }
    refreshTodoShell(link.href, { pushState: true, triggerElement: link }).catch((error) => showToast(error.message));

    return false;
}

export function closeTaskModal() {
    const shell = document.querySelector('.todo-shell.card-modal-open');
    if (!shell) {
        return;
    }

    const previousActiveId = todoState.activeTodoId;
    const workspace = document.getElementById('task-workspace-container');
    const backdrop = document.getElementById('task-modal-backdrop');

    todoShellRefreshId += 1;
    todoWorkspaceSnapshot = null;
    todoState.activeTodoId = null;
    shell.dataset.activeTodoId = '';
    shell.classList.remove('card-modal-open');

    document.querySelectorAll('.board-task-card.active').forEach((card) => {
        card.classList.remove('active');
    });

    if (backdrop) {
        backdrop.hidden = true;
    }

    if (workspace) {
        workspace.classList.add('is-empty');
        workspace.setAttribute('role', 'region');
        workspace.removeAttribute('aria-modal');
        workspace.removeAttribute('aria-labelledby');
        workspace.removeAttribute('tabindex');
        workspace.removeAttribute('aria-busy');
        workspace.innerHTML = `
            <div class="ws-empty-state">
                <div class="ws-empty-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                </div>
                <p>No task selected</p>
                <span>Choose a card from the board.</span>
            </div>`;
    }

    const url = new URL(window.location.href);
    url.searchParams.delete('active');
    window.history.replaceState({}, '', url.href);

    if (previousActiveId) {
        document.querySelector(`#task-card-${previousActiveId} .task-card-link`)?.focus();
    }
    todoState.todoModalFocusAfterCloseId = null;
}

export function closeModals() {
    clearNewTodoDraft();
    resolveTodoAction(false, false);
    document.getElementById('todo-confirm-modal').style.display = 'none';
    document.getElementById('todo-confirm-modal').setAttribute('aria-hidden', 'true');
    document.getElementById('modal-workspace').style.display = 'none';
    document.getElementById('modal-project').style.display = 'none';
    document.getElementById('modal-list').style.display = 'none';
    const tagModal = document.getElementById('modal-tag');
    if (tagModal) {
        tagModal.style.display = 'none';
    }
    document.getElementById('modal-task').style.display = 'none';
    document.getElementById('modal-command').style.display = 'none';
}
