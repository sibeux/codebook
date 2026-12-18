import { renderAll, setupCodeBlocks, setupLinks } from './markdown-render.js';
import { autoResizeMessageTextarea, getCsrfToken, syncCurrentNoteCache, workspaceState } from './state.js';

export function startEditMessage(m, bubble, mdWrap, tools) {
    if (!window.CURRENT_NOTE) return;

    const thread = document.getElementById('thread');

    if (workspaceState.activeEditCancel) {
        workspaceState.activeEditCancel();
        workspaceState.activeEditCancel = null;
    }
    if (workspaceState.activeInsertCancel) {
        workspaceState.activeInsertCancel();
        workspaceState.activeInsertCancel = null;
    }

    mdWrap.style.display = 'none';
    tools.style.display = 'none';

    const editBox = document.createElement('div');
    editBox.className = 'message-edit-box';

    let editSender = m.sender || 'me';
    const row = bubble.closest('.row');
    const whoEl = row ? row.querySelector('.meta .who') : null;

    const header = document.createElement('div');
    header.className = 'message-edit-header';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'message-edit-title';
    titleSpan.textContent = 'Edit Pesan';

    const senderToggle = document.createElement('div');
    senderToggle.className = 'sender-toggle mini';

    const meBtn = document.createElement('button');
    meBtn.type = 'button';
    meBtn.className = editSender === 'me' ? 'active me' : '';
    meBtn.innerHTML = '👤 Me';

    const otherBtn = document.createElement('button');
    otherBtn.type = 'button';
    otherBtn.className = editSender === 'other' ? 'active other' : '';
    otherBtn.innerHTML = '💬 Other';

    function updateSenderUI(newSender) {
        editSender = newSender;
        if (editSender === 'me') {
            meBtn.className = 'active me';
            otherBtn.className = '';
            if (row) {
                row.className = 'row me';
                if (whoEl) whoEl.textContent = 'Me';
            }
        } else {
            otherBtn.className = 'active other';
            meBtn.className = '';
            if (row) {
                row.className = 'row other';
                if (whoEl) whoEl.textContent = 'Other';
            }
        }
        renderEditPreview();
    }

    meBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        updateSenderUI('me');
    });

    otherBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        updateSenderUI('other');
    });

    senderToggle.appendChild(meBtn);
    senderToggle.appendChild(otherBtn);
    header.appendChild(titleSpan);
    header.appendChild(senderToggle);

    const textarea = document.createElement('textarea');
    textarea.className = 'message-edit-textarea';
    textarea.value = m.content || '';
    textarea.placeholder = 'Tulis pesan markdown di sini...';
    textarea.setAttribute('autofocus', '');
    textarea.setAttribute('tabindex', '0');

    const editModeToggle = document.createElement('div');
    editModeToggle.className = 'message-mode-toggle message-edit-mode-toggle';
    editModeToggle.setAttribute('role', 'group');
    editModeToggle.setAttribute('aria-label', 'Mode edit pesan');

    const writeModeBtn = document.createElement('button');
    writeModeBtn.type = 'button';
    writeModeBtn.className = 'active';
    writeModeBtn.textContent = 'Tulis';
    writeModeBtn.setAttribute('aria-pressed', 'true');

    const previewModeBtn = document.createElement('button');
    previewModeBtn.type = 'button';
    previewModeBtn.textContent = 'Preview';
    previewModeBtn.setAttribute('aria-pressed', 'false');

    editModeToggle.appendChild(writeModeBtn);
    editModeToggle.appendChild(previewModeBtn);

    const editPreview = document.createElement('div');
    editPreview.className = 'message-edit-preview md';
    editPreview.setAttribute('aria-label', 'Preview pesan');
    editPreview.setAttribute('aria-live', 'polite');
    editPreview.hidden = true;

    function renderEditPreview() {
        if (editPreview.hidden) return;

        if (window.marked && window.DOMPurify) {
            const rawHtml = window.marked.parse(textarea.value);
            editPreview.innerHTML = window.DOMPurify.sanitize(rawHtml, { ADD_ATTR: ['target', 'rel'] });
        } else {
            editPreview.textContent = textarea.value;
        }

        editPreview.querySelectorAll('pre code').forEach((block) => {
            if (window.hljs) window.hljs.highlightElement(block);
        });
        setupCodeBlocks(editPreview);
        setupLinks(editPreview);
    }

    function setEditMode(isPreview) {
        textarea.hidden = isPreview;
        editPreview.hidden = !isPreview;
        writeModeBtn.classList.toggle('active', !isPreview);
        previewModeBtn.classList.toggle('active', isPreview);
        writeModeBtn.setAttribute('aria-pressed', String(!isPreview));
        previewModeBtn.setAttribute('aria-pressed', String(isPreview));
        renderEditPreview();
    }

    writeModeBtn.addEventListener('click', () => setEditMode(false));
    previewModeBtn.addEventListener('click', () => setEditMode(true));

    const footer = document.createElement('div');
    footer.className = 'message-edit-footer';

    const hint = document.createElement('span');
    hint.className = 'message-edit-hint';
    hint.innerHTML = 'Ctrl+Enter simpan &middot; Esc batal';

    const actions = document.createElement('div');
    actions.className = 'message-edit-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'icon-btn';
    cancelBtn.textContent = 'Batal';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'icon-btn btn-primary';
    saveBtn.textContent = 'Simpan';

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    footer.appendChild(hint);
    footer.appendChild(actions);

    editBox.appendChild(header);
    editBox.appendChild(editModeToggle);
    editBox.appendChild(textarea);
    editBox.appendChild(editPreview);
    editBox.appendChild(footer);

    if (window.getSelection) {
        window.getSelection().removeAllRanges();
    }

    bubble.appendChild(editBox);

    function ensureCursorVisible() {
        if (!thread || !textarea) return;
        const taRect = textarea.getBoundingClientRect();
        const threadRect = thread.getBoundingClientRect();

        const text = textarea.value;
        const cursorPos = textarea.selectionEnd || 0;
        const textBeforeCursor = text.substring(0, cursorPos);
        const totalLines = (text.split('\n').length) || 1;
        const currentLine = (textBeforeCursor.split('\n').length) || 1;
        const estimatedCursorY = taRect.top + (taRect.height * (currentLine / totalLines));

        if (estimatedCursorY > threadRect.bottom - 60) {
            thread.scrollTop += estimatedCursorY - (threadRect.bottom - 60);
        } else if (estimatedCursorY < threadRect.top + 40) {
            thread.scrollTop -= (threadRect.top + 40) - estimatedCursorY;
        }
    }

    autoResizeMessageTextarea(textarea, thread);
    textarea.addEventListener('input', () => {
        autoResizeMessageTextarea(textarea, thread);
        renderEditPreview();
    });
    textarea.addEventListener('keyup', (e) => {
        if (e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            ensureCursorVisible();
        }
    });

    function cancelEdit() {
        if (editBox.parentNode) {
            editBox.parentNode.removeChild(editBox);
        }
        if (row) {
            row.className = `row ${m.sender || 'me'}`;
            if (whoEl) {
                whoEl.textContent = m.sender === 'me' ? 'Me' : 'Other';
            }
        }
        mdWrap.style.display = '';
        tools.style.display = '';
        workspaceState.activeEditCancel = null;
    }

    workspaceState.activeEditCancel = cancelEdit;

    cancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelEdit();
    });

    async function saveEdit() {
        const newContent = textarea.value.trim();
        if (!newContent) {
            alert('Pesan tidak boleh kosong.');
            textarea.focus();
            return;
        }

        if (newContent === (m.content || '').trim() && editSender === m.sender) {
            cancelEdit();
            return;
        }

        const targetNote = window.CURRENT_NOTE;
        const previousContent = m.content;
        const previousSender = m.sender;

        m.content = newContent;
        m.sender = editSender;
        workspaceState.activeEditCancel = null;
        renderAll();
        syncCurrentNoteCache();

        try {
            let messageId = m.id;
            if (messageId < 0 && m._createPromise) {
                const created = await m._createPromise;
                messageId = created?.id ?? null;
                if (!messageId) throw new Error('Pesan belum tersimpan.');
            }

            let noteId = targetNote.id;
            if (noteId < 0 && targetNote._createPromise) {
                const createdNote = await targetNote._createPromise;
                noteId = createdNote?.id ?? null;
                if (!noteId) throw new Error('Catatan belum tersimpan.');
            }

            const res = await fetch(`/notes/${noteId}/messages/${messageId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    content: newContent,
                    sender: editSender,
                }),
            });

            const data = await res.json();
            if (!res.ok || !data.success || !data.message) {
                throw new Error((data && data.message) || 'Gagal menyimpan perubahan pesan.');
            }

            m.content = data.message.content;
            m.sender = data.message.sender;
            m.updated_at = data.message.updated_at;
            if (data.message.sent_time) {
                m.sent_time = data.message.sent_time;
            }
            syncCurrentNoteCache();
        } catch (err) {
            console.error('Error updating message:', err);
            m.content = previousContent;
            m.sender = previousSender;
            if (window.CURRENT_NOTE === targetNote) {
                renderAll();
                syncCurrentNoteCache();
            }
            alert(err.message || 'Gagal menghubungi server untuk menyimpan perubahan.');
        }
    }

    saveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        saveEdit();
    });

    editBox.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            cancelEdit();
        }
    });

    textarea.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            saveEdit();
        }
    });

    function focusAndPlaceCursor() {
        if (!textarea || !document.body.contains(textarea)) return;

        textarea.focus({ preventScroll: true });
        try {
            textarea.setSelectionRange(0, 0);
        } catch {
            // Ignore selection errors on unsupported inputs.
        }
        textarea.scrollTop = 0;

        if (thread && typeof editBox.scrollIntoView === 'function') {
            const threadRect = thread.getBoundingClientRect();
            const editRect = editBox.getBoundingClientRect();
            if (editRect.top < threadRect.top || editRect.top > threadRect.bottom - 40) {
                editBox.scrollIntoView({ behavior: 'auto', block: 'start' });
            }
        }
    }

    focusAndPlaceCursor();
    requestAnimationFrame(focusAndPlaceCursor);
}
