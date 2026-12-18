import { hydrateOptimisticMessageInDom, renderAll } from './markdown-render.js';
import { autoResizeMessageTextarea, getCsrfToken, syncCurrentNoteCache, workspaceState } from './state.js';

export function startInsertMessage(m, row) {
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

    let insertSender = 'me';

    const insertRow = document.createElement('div');
    insertRow.className = 'row insert-row me';

    const wrap = document.createElement('div');
    wrap.className = 'bubble-wrap';

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerHTML = '<span class="who">Me</span><span>Sisipkan Pesan</span>';

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    const insertBox = document.createElement('div');
    insertBox.className = 'message-edit-box message-insert-box';

    const header = document.createElement('div');
    header.className = 'message-edit-header';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'message-edit-title';
    titleSpan.innerHTML = '<span style="color:var(--me);margin-right:4px;">&#43;</span> Sisipkan Pesan di Bawah';

    const senderToggle = document.createElement('div');
    senderToggle.className = 'sender-toggle mini';

    const meBtn = document.createElement('button');
    meBtn.type = 'button';
    meBtn.className = 'active me';
    meBtn.innerHTML = '👤 Me';

    const otherBtn = document.createElement('button');
    otherBtn.type = 'button';
    otherBtn.className = '';
    otherBtn.innerHTML = '💬 Other';

    const whoEl = meta.querySelector('.who');

    function updateSenderUI(newSender) {
        insertSender = newSender;
        if (insertSender === 'me') {
            meBtn.className = 'active me';
            otherBtn.className = '';
            insertRow.className = 'row insert-row me';
            if (whoEl) whoEl.textContent = 'Me';
        } else {
            otherBtn.className = 'active other';
            meBtn.className = '';
            insertRow.className = 'row insert-row other';
            if (whoEl) whoEl.textContent = 'Other';
        }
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
    textarea.placeholder = 'Tulis pesan markdown baru... (# heading, **bold**, code, dsb)';
    textarea.rows = 3;

    const footer = document.createElement('div');
    footer.className = 'message-edit-footer';

    const hint = document.createElement('span');
    hint.className = 'message-edit-hint';
    hint.textContent = 'Ctrl + Enter kirim · Esc batal';

    const actions = document.createElement('div');
    actions.className = 'message-edit-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'icon-btn';
    cancelBtn.textContent = 'Batal';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'icon-btn btn-primary';
    submitBtn.textContent = 'Sisipkan Pesan';

    actions.appendChild(cancelBtn);
    actions.appendChild(submitBtn);
    footer.appendChild(hint);
    footer.appendChild(actions);

    insertBox.appendChild(header);
    insertBox.appendChild(textarea);
    insertBox.appendChild(footer);

    bubble.appendChild(insertBox);
    wrap.appendChild(meta);
    wrap.appendChild(bubble);
    insertRow.appendChild(wrap);

    const nextEl = row.nextElementSibling;
    if (nextEl && nextEl.classList.contains('insert-divider')) {
        nextEl.insertAdjacentElement('afterend', insertRow);
    } else {
        row.insertAdjacentElement('afterend', insertRow);
    }

    function cancelInsert() {
        if (insertRow.parentNode) {
            insertRow.parentNode.removeChild(insertRow);
        }
        workspaceState.activeInsertCancel = null;
    }

    workspaceState.activeInsertCancel = cancelInsert;

    cancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelInsert();
    });

    autoResizeMessageTextarea(textarea, thread);
    textarea.addEventListener('input', () => autoResizeMessageTextarea(textarea, thread));

    async function submitInsert() {
        const newContent = textarea.value.trim();
        if (!newContent) {
            alert('Pesan tidak boleh kosong.');
            textarea.focus();
            return;
        }

        const targetNote = window.CURRENT_NOTE;
        const now = new Date();
        const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        workspaceState.optimisticMessageSeq += 1;
        const tempId = -(Date.now() + workspaceState.optimisticMessageSeq);
        const optimisticMsg = {
            id: tempId,
            note_id: targetNote.id,
            sender: insertSender,
            content: newContent,
            sent_time: timeStr,
            created_at: now.toISOString(),
        };

        const idx = workspaceState.messages.findIndex((msg) => msg.id === m.id);
        if (idx !== -1) {
            workspaceState.messages.splice(idx + 1, 0, optimisticMsg);
        } else {
            workspaceState.messages.push(optimisticMsg);
        }
        workspaceState.activeInsertCancel = null;
        renderAll();
        syncCurrentNoteCache();

        requestAnimationFrame(() => {
            const newMd = document.getElementById(`md-${tempId}`);
            if (newMd) {
                const newBubble = newMd.closest('.bubble');
                if (newBubble) {
                    newBubble.classList.add('bubble-insert-highlight');
                }
                newMd.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });

        const createPromise = (async () => {
            try {
                let afterMessageId = m.id;
                if (afterMessageId < 0 && m._createPromise) {
                    const createdRef = await m._createPromise;
                    afterMessageId = createdRef?.id ?? null;
                }

                let noteId = targetNote.id;
                if (noteId < 0 && targetNote._createPromise) {
                    const createdNote = await targetNote._createPromise;
                    noteId = createdNote?.id ?? null;
                    if (!noteId) throw new Error('Catatan belum tersimpan.');
                }

                const res = await fetch(`/notes/${noteId}/messages`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': getCsrfToken(),
                    },
                    body: JSON.stringify({
                        sender: insertSender,
                        content: newContent,
                        after_message_id: afterMessageId,
                        sent_time: timeStr,
                    }),
                });

                const data = await res.json();
                if (!res.ok || !data.success || !data.message) {
                    throw new Error((data && data.message) || 'Gagal menyisipkan pesan.');
                }

                Object.assign(optimisticMsg, data.message);
                delete optimisticMsg._createPromise;
                hydrateOptimisticMessageInDom(tempId, data.message);
                syncCurrentNoteCache();
                return data.message;
            } catch (err) {
                console.error('Error inserting message:', err);
                const removeIdx = workspaceState.messages.indexOf(optimisticMsg);
                if (removeIdx !== -1) {
                    workspaceState.messages.splice(removeIdx, 1);
                }
                if (window.CURRENT_NOTE === targetNote) {
                    renderAll();
                    syncCurrentNoteCache();
                }
                alert(err.message || 'Gagal menghubungi server untuk menyisipkan pesan.');
                return null;
            }
        })();

        optimisticMsg._createPromise = createPromise;
        await createPromise;
    }

    submitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        submitInsert();
    });

    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            cancelInsert();
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            submitInsert();
        }
    });

    setTimeout(() => {
        if (insertRow.parentNode) {
            insertRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            textarea.focus();
        }
    }, 50);
}
