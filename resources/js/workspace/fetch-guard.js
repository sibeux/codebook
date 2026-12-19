import { beginBackgroundSync, endBackgroundSync, isMutationMethod } from '../shared/sync-indicator.js';

export function initCodebookFetchGuard() {
    if (window.__codebookFetchWrapped) {
        return;
    }

    const nativeCodebookFetch = window.fetch.bind(window);

    async function codebookFetch(input, init) {
        let trackSync = isMutationMethod(init || (input instanceof Request ? input : null));
        if (trackSync) {
            beginBackgroundSync();
        }

        try {
            const response = await nativeCodebookFetch(input, init);

            if (response.redirected) {
                const destination = new URL(response.url, window.location.href);
                const loginPath = new URL('/login', window.location.origin).pathname;

                if (destination.origin === window.location.origin && destination.pathname === loginPath) {
                    if (trackSync) {
                        endBackgroundSync(false);
                        trackSync = false;
                    }
                    window.location.replace(destination.href);
                }
            }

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

    window.fetch = codebookFetch;
    window.__codebookFetchWrapped = true;
}
