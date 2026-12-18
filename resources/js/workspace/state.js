export const workspaceState = {
    currentSender: 'me',
    isMessagePreviewVisible: false,
    messages: [],
    titleDebounceTimeout: null,
    originalNoteTitle: '',
    activeEditCancel: null,
    activeInsertCancel: null,
    optimisticMessageSeq: 0,
    optimisticTreeSeq: 0,
    currentNoteRequestId: 0,
    noteCache: new Map(),
};

window._codebookNoteCache = workspaceState.noteCache;

export function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

export function escapeCodebookHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function syncCurrentNoteCache() {
    if (window.CURRENT_NOTE && window.CURRENT_NOTE.id > 0) {
        workspaceState.noteCache.set(String(window.CURRENT_NOTE.id), {
            ...window.CURRENT_NOTE,
            messages: [...workspaceState.messages],
        });
    }
}

export function autoResizeMessageTextarea(textarea, thread) {
    const prevTaScrollTop = textarea.scrollTop;
    const prevThreadScrollTop = thread ? thread.scrollTop : 0;

    let mirror = document.getElementById('codebook-resize-mirror');
    if (!mirror) {
        mirror = document.createElement('textarea');
        mirror.id = 'codebook-resize-mirror';
        mirror.setAttribute('aria-hidden', 'true');
        mirror.setAttribute('tabindex', '-1');
        mirror.style.position = 'fixed';
        mirror.style.top = '-9999px';
        mirror.style.left = '-9999px';
        mirror.style.visibility = 'hidden';
        mirror.style.pointerEvents = 'none';
        mirror.style.zIndex = '-9999';
        mirror.style.opacity = '0';
        mirror.style.overflow = 'hidden';
        mirror.style.resize = 'none';
        document.body.appendChild(mirror);
    }

    const computed = window.getComputedStyle(textarea);
    mirror.style.boxSizing = computed.boxSizing;
    mirror.style.width = `${textarea.clientWidth}px`;
    mirror.style.fontFamily = computed.fontFamily;
    mirror.style.fontSize = computed.fontSize;
    mirror.style.lineHeight = computed.lineHeight;
    mirror.style.padding = computed.padding;
    mirror.style.border = computed.border;
    mirror.style.letterSpacing = computed.letterSpacing;
    mirror.style.whiteSpace = 'pre-wrap';
    mirror.style.wordBreak = 'break-word';
    mirror.value = textarea.value;

    mirror.style.height = '0px';
    const targetHeight = Math.max(84, mirror.scrollHeight + 4);

    textarea.style.height = `${targetHeight}px`;

    if (thread && thread.scrollTop !== prevThreadScrollTop) {
        thread.scrollTop = prevThreadScrollTop;
    }
    if (prevTaScrollTop > 0) {
        textarea.scrollTop = prevTaScrollTop;
    }
}
