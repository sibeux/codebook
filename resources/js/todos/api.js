import { todoLoginPath } from './state.js';

let todoLoadingRequests = 0;
let todoLoadingHideTimer;
let todoLoadingProgressTimer;
let todoLoadingProgress = 0;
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
            window.clearInterval(todoLoadingProgressTimer);
            todoLoadingProgress = 0.12;
            loadingBar.classList.add('visible');
            loadingBar.style.setProperty('--todo-load-progress', String(todoLoadingProgress));
            loadingBar.setAttribute('aria-valuenow', '12');
            todoLoadingProgressTimer = window.setInterval(() => {
                todoLoadingProgress = Math.min(0.9, todoLoadingProgress + ((1 - todoLoadingProgress) * 0.08));
                loadingBar.style.setProperty('--todo-load-progress', String(todoLoadingProgress));
                loadingBar.setAttribute('aria-valuenow', String(Math.round(todoLoadingProgress * 100)));
            }, 160);
        }

        todoLoadingRequests += 1;
        return;
    }

    todoLoadingRequests = Math.max(0, todoLoadingRequests - 1);

    if (todoLoadingRequests === 0) {
        window.clearInterval(todoLoadingProgressTimer);
        todoLoadingProgress = 1;
        loadingBar.style.setProperty('--todo-load-progress', '1');
        loadingBar.setAttribute('aria-valuenow', '100');
        todoLoadingHideTimer = window.setTimeout(() => {
            loadingBar.classList.remove('visible');
            loadingBar.style.setProperty('--todo-load-progress', '0');
        }, 650);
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
    const startedAt = performance.now();
    setTodoLoading(true);

    const finish = () => {
        const remainingTime = Math.max(0, 300 - (performance.now() - startedAt));
        window.setTimeout(() => setTodoLoading(false), remainingTime);
    };

    if (document.readyState === 'complete') {
        finish();
    } else {
        window.addEventListener('load', finish, { once: true });
    }

    window.addEventListener('beforeunload', () => {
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

function handleExpiredTodoSession(response) {
    const responsePath = response.url ? new URL(response.url, window.location.href).pathname : '';
    const wasRedirectedToLogin = response.redirected && responsePath === todoLoginPath;

    if (![401, 419].includes(response.status) && !wasRedirectedToLogin) {
        return;
    }

    if (!todoSessionReloading) {
        todoSessionReloading = true;
        window.location.reload();
    }

    throw new Error('Sesi login berakhir. Halaman sedang dimuat ulang.');
}

export async function todoFetch(url, options) {
    const response = await fetch(url, options);
    handleExpiredTodoSession(response);

    return response;
}

export async function todoRequest(url, options, { showProgress = true } = {}) {
    if (showProgress) {
        setTodoLoading(true);
        await waitForTodoLoadingPaint();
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
