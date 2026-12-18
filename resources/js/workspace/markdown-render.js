import { workspaceState } from './state.js';

let startEditMessageHook = null;
let startInsertMessageHook = null;

export function registerMessageEditorHooks({ onEdit, onInsert }) {
    startEditMessageHook = onEdit;
    startInsertMessageHook = onInsert;
}

export function initMarkdownLibraries() {
    if (window.DOMPurify) {
        window.DOMPurify.addHook('afterSanitizeAttributes', (node) => {
            if (node.tagName === 'A' && node.hasAttribute('href')) {
                const href = node.getAttribute('href');
                if (href && !href.startsWith('#')) {
                    node.setAttribute('target', '_blank');
                    node.setAttribute('rel', 'noopener noreferrer');
                }
            }
        });
    }

    if (window.marked) {
        const renderer = new window.marked.Renderer();
        renderer.link = function (hrefOrToken, title, text) {
            let href = '';
            let linkTitle = '';
            let linkText = '';

            if (typeof hrefOrToken === 'object' && hrefOrToken !== null) {
                href = hrefOrToken.href || '';
                linkTitle = hrefOrToken.title ? ` title="${hrefOrToken.title}"` : '';
                linkText = (this.parser && hrefOrToken.tokens)
                    ? this.parser.parseInline(hrefOrToken.tokens)
                    : (hrefOrToken.text || href);
            } else {
                href = hrefOrToken || '';
                linkTitle = title ? ` title="${title}"` : '';
                linkText = text || href;
            }

            const isAnchor = href.startsWith('#');
            const targetAttr = isAnchor ? '' : ' target="_blank" rel="noopener noreferrer"';
            return `<a href="${href}"${linkTitle}${targetAttr}>${linkText}</a>`;
        };
        window.marked.use({ renderer });
        window.marked.setOptions({ breaks: true, gfm: true });
    }
}

export function toggleCollapse(id) {
    const el = document.getElementById(`md-${id}`);
    const fade = document.getElementById(`fade-${id}`);
    const btn = document.getElementById(`toggle-${id}`);
    if (!el) return;
    const collapsed = el.classList.toggle('collapsed');
    if (fade) fade.style.display = collapsed ? 'block' : 'none';
    if (btn) btn.innerHTML = collapsed ? '&#8964; tampilkan semua' : '&#8963; sembunyikan';
}

export function setupCodeBlocks(container) {
    if (!container) return;
    container.querySelectorAll('pre').forEach((pre) => {
        if (pre.parentElement && pre.parentElement.classList.contains('code-block-wrap')) {
            return;
        }

        const code = pre.querySelector('code');
        if (!code) return;

        if (!code.classList.contains('hljs') && window.hljs) {
            window.hljs.highlightElement(code);
        }

        let langName = '';
        const langMatch = code.className.match(/\blanguage-([a-zA-Z0-9_-]+)\b/i);
        if (langMatch && langMatch[1]) {
            const rawLang = langMatch[1].toLowerCase();
            if (rawLang !== 'undefined' && rawLang !== 'hljs') {
                langName = rawLang;
            }
        }

        const wrapper = document.createElement('div');
        wrapper.className = `code-block-wrap${langName ? ' has-lang' : ''}`;
        pre.parentNode.insertBefore(wrapper, pre);
        wrapper.appendChild(pre);

        const tools = document.createElement('div');
        tools.className = 'code-block-tools';

        if (langName) {
            const langBadge = document.createElement('span');
            langBadge.className = 'code-lang-badge';
            langBadge.textContent = langName;
            tools.appendChild(langBadge);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'code-copy-btn';
        copyBtn.setAttribute('title', 'Salin kode');
        copyBtn.setAttribute('aria-label', 'Salin kode');
        copyBtn.innerHTML = `
            <svg class="copy-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            <svg class="check-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:none;">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span class="copy-btn-text">Salin</span>
        `;

        copyBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const textToCopy = (code.innerText || code.textContent || '')
                .replace(/\r\n/g, '\n')
                .replace(/\n$/, '');

            const copyText = async (text) => {
                if (navigator.clipboard && window.isSecureContext) {
                    try {
                        await navigator.clipboard.writeText(text);
                        return true;
                    } catch (err) {
                        console.warn('Clipboard API failed, using fallback', err);
                    }
                }
                try {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    ta.style.position = 'fixed';
                    ta.style.left = '-9999px';
                    ta.style.top = '-9999px';
                    ta.setAttribute('readonly', '');
                    document.body.appendChild(ta);
                    ta.focus();
                    ta.select();
                    const success = document.execCommand('copy');
                    document.body.removeChild(ta);
                    return success;
                } catch (fallbackErr) {
                    console.error('Fallback copy failed', fallbackErr);
                    return false;
                }
            };

            const isSuccess = await copyText(textToCopy);
            const copyIcon = copyBtn.querySelector('.copy-icon');
            const checkIcon = copyBtn.querySelector('.check-icon');
            const btnText = copyBtn.querySelector('.copy-btn-text');

            if (isSuccess !== false) {
                copyBtn.classList.add('copied');
                if (copyIcon) copyIcon.style.display = 'none';
                if (checkIcon) checkIcon.style.display = 'inline-block';
                if (btnText) btnText.textContent = 'Tersalin!';

                setTimeout(() => {
                    copyBtn.classList.remove('copied');
                    if (copyIcon) copyIcon.style.display = 'inline-block';
                    if (checkIcon) checkIcon.style.display = 'none';
                    if (btnText) btnText.textContent = 'Salin';
                }, 2000);
            } else {
                if (btnText) btnText.textContent = 'Gagal!';
                setTimeout(() => {
                    if (btnText) btnText.textContent = 'Salin';
                }, 2000);
            }
        });

        tools.appendChild(copyBtn);
        wrapper.appendChild(tools);
    });
}

export function setupLinks(container) {
    if (!container) return;
    container.querySelectorAll('a').forEach((a) => {
        const href = a.getAttribute('href');
        if (href && !href.startsWith('#')) {
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
        }
    });
}

export function formatUtcToLocalTime(dateStr, fallbackStr) {
    if (!dateStr) return fallbackStr || '';
    let parsedStr = dateStr;
    if (typeof dateStr === 'string' && !dateStr.endsWith('Z') && !dateStr.includes('+')) {
        parsedStr = `${dateStr.replace(' ', 'T')}Z`;
    }
    const d = new Date(parsedStr);
    if (Number.isNaN(d.getTime())) return fallbackStr || '';
    const datePart = d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
    const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${datePart}, ${timePart}`;
}

export function hydrateOptimisticMessageInDom(tempId, realMessage) {
    const mdEl = document.getElementById(`md-${tempId}`);
    if (!mdEl) return;

    mdEl.id = `md-${realMessage.id}`;
    const fadeEl = document.getElementById(`fade-${tempId}`);
    if (fadeEl) fadeEl.id = `fade-${realMessage.id}`;
    const toggleEl = document.getElementById(`toggle-${tempId}`);
    if (toggleEl) toggleEl.id = `toggle-${realMessage.id}`;
}

export function renderAll() {
    const thread = document.getElementById('thread');
    const emptyState = document.getElementById('empty-state');
    const emptyStateText = document.getElementById('empty-state-text');
    const noNoteState = document.getElementById('no-note-state');
    const composer = document.getElementById('composer');

    if (!thread) return;

    workspaceState.activeEditCancel = null;
    if (workspaceState.activeInsertCancel) {
        workspaceState.activeInsertCancel();
    }
    workspaceState.activeInsertCancel = null;
    thread.innerHTML = '';

    if (!window.CURRENT_NOTE) {
        if (noNoteState) {
            noNoteState.style.display = 'block';
            thread.appendChild(noNoteState);
        }
        if (composer) composer.style.display = 'none';
        return;
    }

    if (composer) composer.style.display = 'flex';
    if (noNoteState) noNoteState.style.display = 'none';

    if (workspaceState.messages.length === 0) {
        if (emptyState) {
            if (emptyStateText) {
                emptyStateText.innerHTML = `Belum ada pesan di catatan <strong>"${window.CURRENT_NOTE.title}"</strong>. Tulis markdown di panel kanan, pilih pengirim, lalu kirim untuk melihat hasil render chat bubble.`;
            }
            emptyState.style.display = 'block';
            thread.appendChild(emptyState);
        }
        return;
    }

    workspaceState.messages.forEach((m, idx) => {
        const row = document.createElement('div');
        row.className = `row ${m.sender}`;

        const wrap = document.createElement('div');
        wrap.className = 'bubble-wrap';

        const meta = document.createElement('div');
        meta.className = 'meta';
        const displayTime = formatUtcToLocalTime(m.created_at, m.sent_time);
        const isEdited = m.updated_at && m.created_at && (new Date(m.updated_at).getTime() - new Date(m.created_at).getTime() > 1000);
        const editedBadge = isEdited ? '<span class="edited-tag" title="Pesan telah diedit">(diedit)</span>' : '';
        if (m.sender === 'me') {
            meta.innerHTML = `${editedBadge}<span class="who">Me</span><span>${displayTime}</span>`;
        } else {
            meta.innerHTML = `<span class="who">Other</span><span>${displayTime}</span>${editedBadge}`;
        }

        const bubble = document.createElement('div');
        bubble.className = 'bubble';

        const mdWrap = document.createElement('div');
        mdWrap.className = 'md-wrap';

        const mdDiv = document.createElement('div');
        mdDiv.className = 'md';
        mdDiv.id = `md-${m.id}`;
        const rawHtml = window.marked.parse(m.content || '');
        mdDiv.innerHTML = window.DOMPurify.sanitize(rawHtml, { ADD_ATTR: ['target', 'rel'] });
        mdDiv.querySelectorAll('pre code').forEach((block) => {
            if (window.hljs) window.hljs.highlightElement(block);
        });
        setupCodeBlocks(mdDiv);
        setupLinks(mdDiv);

        const fade = document.createElement('div');
        fade.className = 'fade';
        fade.id = `fade-${m.id}`;

        mdWrap.appendChild(mdDiv);
        mdWrap.appendChild(fade);
        bubble.appendChild(mdWrap);

        const contentStr = m.content || '';
        const lineCount = contentStr.split('\n').length;
        const charCount = contentStr.length;

        const tools = document.createElement('div');
        tools.className = 'bubble-tools';
        tools.innerHTML =
            `<span class="linecount">${lineCount} baris &middot; ${charCount} karakter</span>` +
            '<div style="display:flex;align-items:center;gap:6px;">' +
            `<button class="toggle-btn" id="toggle-${m.id}">&#8964; tampilkan semua</button>` +
            `<button type="button" class="insert-btn" title="Sisipkan pesan di bawah" data-id="${m.id}" aria-label="Sisipkan pesan di bawah">` +
            '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
            '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>' +
            '</svg></button>' +
            `<button type="button" class="edit-btn" title="Edit teks pesan" data-id="${m.id}" aria-label="Edit pesan">` +
            '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>' +
            '<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>' +
            '</svg></button>' +
            `<button type="button" class="del-btn" title="Hapus pesan" data-id="${m.id}" aria-label="Hapus pesan">&times;</button>` +
            '</div>';

        bubble.appendChild(tools);
        wrap.appendChild(meta);
        wrap.appendChild(bubble);
        row.appendChild(wrap);
        thread.appendChild(row);

        const insertBtn = tools.querySelector('.insert-btn');
        if (insertBtn) {
            insertBtn.addEventListener('mousedown', (e) => e.preventDefault());
            insertBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                startInsertMessageHook?.(m, row);
            });
        }

        const editBtn = tools.querySelector('.edit-btn');
        if (editBtn) {
            editBtn.addEventListener('mousedown', (e) => e.preventDefault());
            editBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                startEditMessageHook?.(m, bubble, mdWrap, tools);
            });
        }

        tools.querySelector('.del-btn')?.addEventListener('click', () => {
            window.deleteMessage?.(m.id);
        });

        if (idx < workspaceState.messages.length - 1) {
            const divider = document.createElement('div');
            divider.className = 'insert-divider';
            divider.innerHTML =
                '<button type="button" class="insert-divider-btn" title="Sisipkan pesan di antara pesan ini">' +
                '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>' +
                '<span>Sisipkan pesan di sini</span>' +
                '</button>';
            divider.querySelector('.insert-divider-btn')?.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                startInsertMessageHook?.(m, row);
            });
            thread.appendChild(divider);
        }

        setTimeout(() => {
            const toggleBtn = document.getElementById(`toggle-${m.id}`);
            if (mdDiv.scrollHeight > 340) {
                mdDiv.classList.add('collapsed');
                fade.style.display = 'block';
                if (toggleBtn) {
                    toggleBtn.style.display = 'flex';
                    toggleBtn.addEventListener('click', () => toggleCollapse(m.id));
                }
            }
        }, 0);
    });
}
