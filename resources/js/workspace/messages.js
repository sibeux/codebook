import { showConfirmModal } from './confirm-modal.js';
import { hydrateOptimisticMessageInDom, renderAll } from './markdown-render.js';
import { renderMessagePreview } from './shell-ui.js';
import { getCsrfToken, syncCurrentNoteCache, workspaceState } from './state.js';

export async function sendMessage() {
    const input = document.getElementById('msg-input');
    const thread = document.getElementById('thread');
    if (!window.CURRENT_NOTE || !input) return;

    const text = input.value;
    if (!text.trim()) return;

    const targetNote = window.CURRENT_NOTE;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    workspaceState.optimisticMessageSeq += 1;
    const tempId = -(Date.now() + workspaceState.optimisticMessageSeq);
    const optimisticMsg = {
        id: tempId,
        note_id: targetNote.id,
        sender: workspaceState.currentSender,
        content: text,
        sent_time: timeStr,
        created_at: now.toISOString(),
    };

    workspaceState.messages.push(optimisticMsg);
    input.value = '';
    renderMessagePreview();
    renderAll();
    if (thread) thread.scrollTop = thread.scrollHeight;
    syncCurrentNoteCache();

    const createPromise = (async () => {
        try {
            let noteId = targetNote.id;
            if (noteId < 0 && targetNote._createPromise) {
                const createdNote = await targetNote._createPromise;
                noteId = createdNote?.id ?? null;
                if (!noteId) {
                    throw new Error('Catatan belum tersimpan.');
                }
            }

            const res = await fetch(`/notes/${noteId}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    sender: optimisticMsg.sender,
                    content: text,
                    sent_time: timeStr,
                }),
            });

            const data = await res.json();
            if (!res.ok || !data.success || !data.message) {
                throw new Error((data && data.message) || 'Gagal mengirim pesan ke database.');
            }

            Object.assign(optimisticMsg, data.message);
            delete optimisticMsg._createPromise;
            hydrateOptimisticMessageInDom(tempId, data.message);
            syncCurrentNoteCache();
            return data.message;
        } catch (err) {
            console.error('Error sending message:', err);
            const idx = workspaceState.messages.indexOf(optimisticMsg);
            if (idx !== -1) {
                workspaceState.messages.splice(idx, 1);
            }
            if (window.CURRENT_NOTE === targetNote) {
                if (!input.value.trim()) {
                    input.value = text;
                    renderMessagePreview();
                }
                renderAll();
            }
            syncCurrentNoteCache();
            alert(err.message || 'Gagal mengirim pesan ke database.');
            return null;
        }
    })();

    optimisticMsg._createPromise = createPromise;
    await createPromise;
}

export async function deleteMessage(id) {
    if (!window.CURRENT_NOTE) return;

    const confirmed = await showConfirmModal({
        title: 'Hapus Pesan',
        message: 'Apakah Anda yakin ingin menghapus pesan ini?',
        confirmText: 'Hapus Pesan',
        cancelText: 'Batal',
        danger: true,
    });
    if (!confirmed) return;

    const targetNote = window.CURRENT_NOTE;
    const msgIndex = workspaceState.messages.findIndex((m) => m.id === id);
    if (msgIndex === -1) return;
    const removedMsg = workspaceState.messages[msgIndex];

    workspaceState.messages.splice(msgIndex, 1);
    renderAll();
    syncCurrentNoteCache();

    try {
        let resolvedId = id;
        if (resolvedId < 0 && removedMsg._createPromise) {
            const created = await removedMsg._createPromise;
            resolvedId = created?.id ?? null;
            if (!resolvedId) return;
        }

        let noteId = targetNote.id;
        if (noteId < 0 && targetNote._createPromise) {
            const createdNote = await targetNote._createPromise;
            noteId = createdNote?.id ?? null;
            if (!noteId) return;
        }

        const res = await fetch(`/notes/${noteId}/messages/${resolvedId}`, {
            method: 'DELETE',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || 'Gagal menghapus pesan.');
        }
    } catch (err) {
        console.error('Error deleting message:', err);
        if (window.CURRENT_NOTE === targetNote) {
            workspaceState.messages.splice(Math.min(msgIndex, workspaceState.messages.length), 0, removedMsg);
            renderAll();
            syncCurrentNoteCache();
        }
        alert(err.message || 'Gagal menghapus pesan.');
    }
}

export async function clearCurrentNoteMessages() {
    if (!window.CURRENT_NOTE || workspaceState.messages.length === 0) return;

    const noteTitle = window.CURRENT_NOTE.title || '';
    const messageText = noteTitle
        ? `Apakah Anda yakin ingin menghapus semua pesan di catatan "${noteTitle}"? Riwayat pesan tidak dapat dikembalikan.`
        : 'Apakah Anda yakin ingin menghapus semua pesan di catatan ini? Riwayat pesan tidak dapat dikembalikan.';

    const confirmed = await showConfirmModal({
        title: 'Hapus Semua Pesan',
        message: messageText,
        confirmText: 'Hapus Semua',
        cancelText: 'Batal',
        danger: true,
    });
    if (!confirmed) return;

    const targetNote = window.CURRENT_NOTE;
    const previousMessages = [...workspaceState.messages];
    workspaceState.messages = [];
    renderAll();
    syncCurrentNoteCache();

    try {
        let noteId = targetNote.id;
        if (noteId < 0 && targetNote._createPromise) {
            const createdNote = await targetNote._createPromise;
            noteId = createdNote?.id ?? null;
            if (!noteId) return;
        }

        const res = await fetch(`/notes/${noteId}/clear`, {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || 'Gagal menghapus semua pesan.');
        }
    } catch (err) {
        console.error('Error clearing messages:', err);
        if (window.CURRENT_NOTE === targetNote) {
            workspaceState.messages = previousMessages;
            renderAll();
            syncCurrentNoteCache();
        }
        alert(err.message || 'Gagal menghapus semua pesan.');
    }
}
