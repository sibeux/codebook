let pendingSyncCount = 0;
let hadSyncError = false;
let idleResetTimer = null;
let beforeUnloadBound = false;

function handleBeforeUnload(event) {
    if (pendingSyncCount <= 0) {
        return;
    }

    event.preventDefault();
    event.returnValue = '';
}

function ensureBeforeUnloadGuard() {
    if (beforeUnloadBound || typeof window === 'undefined') {
        return;
    }

    window.__codebookHasPendingSync = hasPendingBackgroundSync;
    window.addEventListener('beforeunload', handleBeforeUnload);
    beforeUnloadBound = true;
}

export function hasPendingBackgroundSync() {
    return pendingSyncCount > 0;
}

function getIndicatorElements() {
    const root = document.getElementById('sync-status-indicator');
    if (!root) {
        return null;
    }

    return {
        root,
        label: root.querySelector('.sync-status-label'),
    };
}

export function isMutationMethod(options) {
    const method = (options?.method || 'GET').toUpperCase();
    return method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
}

export function beginBackgroundSync() {
    ensureBeforeUnloadGuard();
    pendingSyncCount += 1;
    window.clearTimeout(idleResetTimer);

    const els = getIndicatorElements();
    if (!els) {
        return;
    }

    els.root.dataset.state = 'syncing';
    if (els.label) {
        els.label.textContent = 'Syncing...';
    }
}

export function endBackgroundSync(succeeded = true) {
    if (!succeeded) {
        hadSyncError = true;
    }

    pendingSyncCount = Math.max(0, pendingSyncCount - 1);

    if (pendingSyncCount > 0) {
        return;
    }

    const els = getIndicatorElements();
    if (!els) {
        hadSyncError = false;
        return;
    }

    const failed = hadSyncError;
    hadSyncError = false;

    if (failed) {
        els.root.dataset.state = 'error';
        if (els.label) {
            els.label.textContent = 'Sync failed';
        }
        idleResetTimer = window.setTimeout(() => {
            if (pendingSyncCount === 0) {
                els.root.dataset.state = 'idle';
            }
        }, 3500);
        return;
    }

    els.root.dataset.state = 'synced';
    if (els.label) {
        els.label.textContent = 'Synced';
    }
    idleResetTimer = window.setTimeout(() => {
        if (pendingSyncCount === 0) {
            els.root.dataset.state = 'idle';
        }
    }, 2500);
}
