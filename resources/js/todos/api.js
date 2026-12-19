import { beginBackgroundSync, endBackgroundSync, hasPendingBackgroundSync, isMutationMethod } from '../shared/sync-indicator.js';
import { todoLoginPath } from './state.js';

let todoLoadingRequests = 0;
let todoLoadingShowTimer;
let todoLoadingHideTimer;
let todoLoadingProgressTimer;
let todoLoadingProgress = 0;
let todoLoadingVisible = false;
let todoSessionReloading = false;
let todoConfirmResolver = null;
let todoConfirmTrigger = null;

export function setTodoLoading(isLoading) {
    const loadingBar = document.getElementById('todo-loading-bar');

    if (!loadingBar) {
        return;
    }

    if (isLoading) {
        if (todoLoadingRequests === 0) {
            window.clearTimeout(todoLoadingHideTimer);
            window.clearTimeout(todoLoadingShowTimer);
            window.clearInterval(todoLoadingProgressTimer);

            todoLoadingShowTimer = window.setTimeout(() => {
                todoLoadingVisible = true;
                todoLoadingProgress = 0.16;
                loadingBar.classList.add('visible');
                loadingBar.style.setProperty('--todo-load-progress', String(todoLoadingProgress));
                loadingBar.setAttribute('aria-valuenow', '16');
                todoLoadingProgressTimer = window.setInterval(() => {
                    todoLoadingProgress = Math.min(0.9, todoLoadingProgress + ((1 - todoLoadingProgress) * 0.08));
                    loadingBar.style.setProperty('--todo-load-progress', String(todoLoadingProgress));
                    loadingBar.setAttribute('aria-valuenow', String(Math.round(todoLoadingProgress * 100)));
                }, 160);
            }, 180);
        }

        todoLoadingRequests += 1;
        return;
    }

    todoLoadingRequests = Math.max(0, todoLoadingRequests - 1);

    if (todoLoadingRequests === 0) {
        window.clearTimeout(todoLoadingShowTimer);
        window.clearInterval(todoLoadingProgressTimer);

        if (!todoLoadingVisible) {
            loadingBar.classList.remove('visible');
            loadingBar.style.setProperty('--todo-load-progress', '0');
            return;
        }

        todoLoadingProgress = 1;
        loadingBar.style.setProperty('--todo-load-progress', '1');
        loadingBar.setAttribute('aria-valuenow', '100');
        todoLoadingHideTimer = window.setTimeout(() => {
            todoLoadingVisible = false;
            loadingBar.classList.remove('visible');
            loadingBar.style.setProperty('--todo-load-progress', '0');
        }, 200);
    }
}

export function waitForTodoLoadingPaint() {
    return new Promise((resolve) => {
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(resolve);
        });
    });
}

export function initInitialTodoLoading() {
    const loadingBar = document.getElementById('todo-loading-bar');
    if (loadingBar) {
        loadingBar.classList.remove('visible');
        loadingBar.style.setProperty('--todo-load-progress', '0');
    }

    window.addEventListener('beforeunload', (event) => {
        if (event.defaultPrevented || hasPendingBackgroundSync()) {
            return;
        }

        window.clearTimeout(todoLoadingHideTimer);
        todoLoadingRequests = 0;
        setTodoLoading(true);
    });
}

export function showToast(message) {
    const toast = document.getElementById('todo-toast');
    if (!toast) {
        return;
    }

    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => toast.classList.remove('visible'), 4000);
}

export function hasPendingConfirm() {
    return todoConfirmResolver !== null;
}

export function confirmTodoAction({ title, message, confirmLabel = 'Hapus' }) {
    if (todoConfirmResolver) {
        resolveTodoAction(false, false);
    }

    return new Promise((resolve) => {
        const modal = document.getElementById('todo-confirm-modal');
        todoConfirmResolver = resolve;
        todoConfirmTrigger = document.activeElement;
        document.getElementById('todo-confirm-title').textContent = title;
        document.getElementById('todo-confirm-message').textContent = message;
        document.getElementById('todo-confirm-submit').textContent = confirmLabel;
        modal.setAttribute('aria-hidden', 'false');
        modal.style.display = 'flex';
        document.getElementById('todo-confirm-cancel').focus();
    });
}

export function resolveTodoAction(confirmed, restoreFocus = true) {
    if (!todoConfirmResolver) {
        return;
    }

    const resolve = todoConfirmResolver;
    const trigger = todoConfirmTrigger;
    const modal = document.getElementById('todo-confirm-modal');
    todoConfirmResolver = null;
    todoConfirmTrigger = null;
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    resolve(confirmed);

    if (!confirmed && restoreFocus && trigger?.isConnected) {
        trigger.focus();
    }
}

function handleExpiredTodoSession(response, onExpire) {
    const responsePath = response.url ? new URL(response.url, window.location.href).pathname : '';
    const wasRedirectedToLogin = response.redirected && responsePath === todoLoginPath;

    if (![401, 419].includes(response.status) && !wasRedirectedToLogin) {
        return;
    }

    onExpire?.();

    if (!todoSessionReloading) {
        todoSessionReloading = true;
        window.location.reload();
    }

    throw new Error('Sesi login berakhir. Halaman sedang dimuat ulang.');
}

export async function todoFetch(url, options) {
    let trackSync = isMutationMethod(options);
    if (trackSync) {
        beginBackgroundSync();
    }

    try {
        const response = await fetch(url, options);
        handleExpiredTodoSession(response, () => {
            if (trackSync) {
                endBackgroundSync(false);
                trackSync = false;
            }
        });
        if (trackSync) {
            endBackgroundSync(response.ok);
        }

        return response;
    } catch (error) {
        if (trackSync) {
            endBackgroundSync(false);
        }
        throw error;
    }
}

export async function todoRequest(url, options, { showProgress = true } = {}) {
    if (showProgress) {
        setTodoLoading(true);
    }

    try {
        const response = await todoFetch(url, options);

        if (response.ok) {
            return response;
        }

        const payload = await response.json().catch(() => ({}));
        const message = payload.message || Object.values(payload.errors || {}).flat()[0] || 'Perubahan tidak dapat disimpan.';
        throw new Error(message);
    } finally {
        if (showProgress) {
            setTodoLoading(false);
        }
    }
}
