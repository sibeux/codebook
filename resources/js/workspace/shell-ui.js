import { setupCodeBlocks, setupLinks } from './markdown-render.js';
import { getCsrfToken, workspaceState } from './state.js';

export function autoResizeNoteTitle() {
    const noteTitleInput = document.getElementById('note-title-input');
    if (!noteTitleInput) return;
    noteTitleInput.style.height = 'auto';
    noteTitleInput.style.height = `${noteTitleInput.scrollHeight}px`;
}

export function updateTitleCharCount(len) {
    const countEl = document.getElementById('title-char-count');
    if (countEl) {
        countEl.textContent = `${len}/255`;
    }
}

export async function persistNoteTitle(noteId, titleToSave) {
    try {
        await fetch(`/notes/${noteId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ title: titleToSave }),
        });
    } catch (e) {
        console.error('Failed to auto-save note title', e);
    }
}

export function onNoteTitleInput(newTitle) {
    autoResizeNoteTitle();
    updateTitleCharCount(newTitle.length);
    if (!window.CURRENT_NOTE) return;

    const noteTitleInput = document.getElementById('note-title-input');
    const activeNav = document.querySelector(`.tree-note[data-note-id="${window.CURRENT_NOTE.id}"] .note-title-text`);
    if (activeNav) {
        activeNav.textContent = newTitle.trim() || workspaceState.originalNoteTitle || 'Untitled Note';
    }

    clearTimeout(workspaceState.titleDebounceTimeout);
    workspaceState.titleDebounceTimeout = setTimeout(async () => {
        const trimmed = noteTitleInput ? noteTitleInput.value.trim() : newTitle.trim();
        if (trimmed && trimmed !== workspaceState.originalNoteTitle) {
            workspaceState.originalNoteTitle = trimmed;
            window.CURRENT_NOTE.title = trimmed;
            await persistNoteTitle(window.CURRENT_NOTE.id, trimmed);
        }
    }, 1000);
}

export function renderMessagePreview() {
    const messagePreview = document.getElementById('message-preview');
    const input = document.getElementById('msg-input');
    if (!messagePreview || !workspaceState.isMessagePreviewVisible) return;

    const content = input ? input.value : '';
    messagePreview.replaceChildren();

    if (!content.trim()) {
        const placeholder = document.createElement('p');
        placeholder.className = 'message-preview-placeholder';
        placeholder.textContent = 'Draft chat akan tampil di sini.';
        messagePreview.appendChild(placeholder);
        return;
    }

    const row = document.createElement('div');
    row.className = `row ${workspaceState.currentSender}`;

    const bubbleWrap = document.createElement('div');
    bubbleWrap.className = 'bubble-wrap';

    const meta = document.createElement('div');
    meta.className = 'meta';

    const senderLabel = document.createElement('span');
    senderLabel.className = 'who';
    senderLabel.textContent = workspaceState.currentSender === 'me' ? 'Me' : 'Other';
    meta.appendChild(senderLabel);

    const previewLabel = document.createElement('span');
    previewLabel.textContent = 'Preview';
    meta.appendChild(previewLabel);

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    const markdown = document.createElement('div');
    markdown.className = 'md';
    if (window.marked && window.DOMPurify) {
        const rawHtml = window.marked.parse(content);
        markdown.innerHTML = window.DOMPurify.sanitize(rawHtml, { ADD_ATTR: ['target', 'rel'] });
    } else {
        markdown.textContent = content;
    }

    bubble.appendChild(markdown);
    bubbleWrap.appendChild(meta);
    bubbleWrap.appendChild(bubble);
    row.appendChild(bubbleWrap);
    messagePreview.appendChild(row);

    markdown.querySelectorAll('pre code').forEach((block) => {
        if (window.hljs) window.hljs.highlightElement(block);
    });
    setupCodeBlocks(markdown);
    setupLinks(markdown);
}

function updateSidebarToggleAria(isCollapsed) {
    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    if (sidebarToggleBtn) {
        sidebarToggleBtn.setAttribute('title', isCollapsed ? 'Buka Sidebar (Ctrl+B)' : 'Tutup Sidebar (Ctrl+B)');
        sidebarToggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
    }
}

export function toggleSidebar(forceState) {
    const isCurrentlyCollapsed = document.documentElement.classList.contains('sidebar-collapsed');
    const shouldCollapse = (typeof forceState === 'boolean') ? forceState : !isCurrentlyCollapsed;

    if (shouldCollapse) {
        document.documentElement.classList.add('sidebar-collapsed');
        localStorage.setItem('codebook_sidebar_collapsed', 'true');
    } else {
        document.documentElement.classList.remove('sidebar-collapsed');
        localStorage.setItem('codebook_sidebar_collapsed', 'false');
    }

    updateSidebarToggleAria(shouldCollapse);
}

export function initShellUi({ onSendMessage }) {
    const thread = document.getElementById('thread');
    const threadScrollTopButton = document.getElementById('thread-scroll-top');
    const input = document.getElementById('msg-input');
    const messagePreview = document.getElementById('message-preview');
    const messageModeButtons = document.querySelectorAll('[data-message-mode]');
    const sendBtn = document.getElementById('send-btn');
    const noteTitleInput = document.getElementById('note-title-input');
    const senderButtons = document.querySelectorAll('.sender-toggle button');
    const themeBtn = document.getElementById('theme-btn');
    const fontSlider = document.getElementById('font-size');
    const fontSizeOut = document.getElementById('font-size-out');
    const hljsDark = document.getElementById('hljs-dark');
    const hljsLight = document.getElementById('hljs-light');

    if (thread) {
        if (threadScrollTopButton) {
            const updateThreadScrollTopButton = () => {
                threadScrollTopButton.hidden = thread.scrollTop < 240;
            };
            thread.addEventListener('scroll', updateThreadScrollTopButton, { passive: true });
            threadScrollTopButton.addEventListener('click', () => {
                thread.scrollTo({ top: 0, behavior: 'smooth' });
            });
            updateThreadScrollTopButton();
        }

        thread.addEventListener('click', (e) => {
            const link = e.target.closest('a');
            if (!link || !link.closest('.md')) return;
            const href = link.getAttribute('href');
            if (href && !href.startsWith('#')) {
                link.setAttribute('target', '_blank');
                link.setAttribute('rel', 'noopener noreferrer');
            }
        });
    }

    if (noteTitleInput) {
        workspaceState.originalNoteTitle = noteTitleInput.value;
        autoResizeNoteTitle();
        updateTitleCharCount(noteTitleInput.value.length);

        noteTitleInput.addEventListener('focus', () => {
            workspaceState.originalNoteTitle = noteTitleInput.value;
        });

        noteTitleInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                clearTimeout(workspaceState.titleDebounceTimeout);

                noteTitleInput.value = workspaceState.originalNoteTitle;
                autoResizeNoteTitle();
                updateTitleCharCount(workspaceState.originalNoteTitle.length);

                if (window.CURRENT_NOTE) {
                    window.CURRENT_NOTE.title = workspaceState.originalNoteTitle;
                    const activeNav = document.querySelector(`.tree-note[data-note-id="${window.CURRENT_NOTE.id}"] .note-title-text`);
                    if (activeNav) activeNav.textContent = workspaceState.originalNoteTitle;
                    document.title = `Codebook - ${workspaceState.originalNoteTitle}`;
                    persistNoteTitle(window.CURRENT_NOTE.id, workspaceState.originalNoteTitle);
                }
                noteTitleInput.blur();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                noteTitleInput.blur();
            }
        });

        noteTitleInput.addEventListener('blur', () => {
            clearTimeout(workspaceState.titleDebounceTimeout);
            if (!window.CURRENT_NOTE) return;

            let trimmed = noteTitleInput.value.trim();
            if (!trimmed) {
                trimmed = workspaceState.originalNoteTitle.trim() || 'Untitled Note';
                noteTitleInput.value = trimmed;
                autoResizeNoteTitle();
            }

            updateTitleCharCount(trimmed.length);
            window.CURRENT_NOTE.title = trimmed;
            document.title = `Codebook - ${trimmed}`;
            const activeNav = document.querySelector(`.tree-note[data-note-id="${window.CURRENT_NOTE.id}"] .note-title-text`);
            if (activeNav) activeNav.textContent = trimmed;

            if (trimmed !== workspaceState.originalNoteTitle) {
                workspaceState.originalNoteTitle = trimmed;
                persistNoteTitle(window.CURRENT_NOTE.id, trimmed);
            }
        });
    }

    senderButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            senderButtons.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            workspaceState.currentSender = btn.getAttribute('data-sender');
            renderMessagePreview();
        });
    });

    messageModeButtons.forEach((button) => {
        button.addEventListener('click', () => {
            workspaceState.isMessagePreviewVisible = button.getAttribute('data-message-mode') === 'preview';
            messageModeButtons.forEach((modeButton) => {
                const isActive = modeButton === button;
                modeButton.classList.toggle('active', isActive);
                modeButton.setAttribute('aria-pressed', String(isActive));
            });

            if (input) input.hidden = workspaceState.isMessagePreviewVisible;
            if (messagePreview) messagePreview.hidden = !workspaceState.isMessagePreviewVisible;
            renderMessagePreview();
        });
    });

    if (input) {
        input.addEventListener('input', renderMessagePreview);
        input.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                onSendMessage?.();
            }
        });
    }

    if (sendBtn) {
        sendBtn.addEventListener('click', () => onSendMessage?.());
    }

    if (themeBtn && !themeBtn.dataset.themeBound) {
        themeBtn.dataset.themeBound = 'true';
        const updateThemeBtn = () => {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            if (isLight) {
                themeBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg> <span>Light Mode</span>';
                themeBtn.setAttribute('title', 'Tema saat ini: Light Mode. Klik untuk beralih ke Dark Mode');
            } else {
                themeBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg> <span>Dark Mode</span>';
                themeBtn.setAttribute('title', 'Tema saat ini: Dark Mode. Klik untuk beralih ke Light Mode');
            }
        };

        updateThemeBtn();

        themeBtn.addEventListener('click', () => {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            if (isLight) {
                document.documentElement.removeAttribute('data-theme');
                localStorage.setItem('codebook_theme', 'dark');
                if (hljsDark && hljsLight) {
                    hljsDark.disabled = false;
                    hljsLight.disabled = true;
                }
            } else {
                document.documentElement.setAttribute('data-theme', 'light');
                localStorage.setItem('codebook_theme', 'light');
                if (hljsDark && hljsLight) {
                    hljsDark.disabled = true;
                    hljsLight.disabled = false;
                }
            }
            updateThemeBtn();
        });
    }

    if (fontSlider) {
        const savedFontSize = localStorage.getItem('codebook_font_size') || '14.5';
        fontSlider.value = savedFontSize;
        if (fontSizeOut) fontSizeOut.textContent = `${savedFontSize}px`;
        document.documentElement.style.setProperty('--chat-font-size', `${savedFontSize}px`);

        fontSlider.addEventListener('input', () => {
            const val = fontSlider.value;
            document.documentElement.style.setProperty('--chat-font-size', `${val}px`);
            if (fontSizeOut) fontSizeOut.textContent = `${val}px`;
            localStorage.setItem('codebook_font_size', val);
        });
    }

    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    const sidebarCloseBtn = document.getElementById('sidebar-close-btn');
    const sidebarFloatingToggle = document.getElementById('sidebar-floating-toggle');

    updateSidebarToggleAria(document.documentElement.classList.contains('sidebar-collapsed'));

    if (sidebarToggleBtn && !sidebarToggleBtn.dataset.sidebarBound) {
        sidebarToggleBtn.dataset.sidebarBound = 'true';
        sidebarToggleBtn.addEventListener('click', () => toggleSidebar());

        if (sidebarCloseBtn) {
            sidebarCloseBtn.addEventListener('click', () => toggleSidebar(true));
        }

        if (sidebarFloatingToggle) {
            sidebarFloatingToggle.addEventListener('click', () => toggleSidebar(false));
        }

        document.addEventListener('keydown', (e) => {
            const isCtrlOrCmd = e.ctrlKey || e.metaKey;
            if (!isCtrlOrCmd) return;

            if (e.key === '\\') {
                e.preventDefault();
                toggleSidebar();
                return;
            }

            if (e.key.toLowerCase() === 'b') {
                const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
                if (activeTag !== 'textarea' && activeTag !== 'input') {
                    e.preventDefault();
                    toggleSidebar();
                }
            }
        });
    }
}
