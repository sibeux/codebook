import { showConfirmModal } from './confirm-modal.js';
import { checkAndUpdateFolderEmptyState, sortPinnedTreeItems, updateFolderToggleState } from './folders.js';
import { renderAll } from './markdown-render.js';
import { closeModal } from './modals.js';
import { updateActiveNoteVisibilityUI } from './share.js';
import { autoResizeNoteTitle, toggleSidebar, updateTitleCharCount } from './shell-ui.js';
import { escapeCodebookHtml, getCsrfToken, workspaceState } from './state.js';

function haveMessagesChanged(prevList, nextList) {
    if (!Array.isArray(prevList) || !Array.isArray(nextList)) return true;
    if (prevList.length !== nextList.length) return true;
    for (let i = 0; i < prevList.length; i += 1) {
        const a = prevList[i];
        const b = nextList[i];
        if (a.id !== b.id || a.content !== b.content || a.sender !== b.sender || a.updated_at !== b.updated_at) {
            return true;
        }
    }
    return false;
}

export function activateNoteLocally(note, { pushState = true, replaceState = false, scrollToBottom = true } = {}) {
    if (!note) return;

    const noteTitleInput = document.getElementById('note-title-input');
    const thread = document.getElementById('thread');

    window.CURRENT_NOTE = note;
    workspaceState.messages = Array.isArray(note.messages) ? [...note.messages] : [];

    document.querySelectorAll('.tree-note').forEach((el) => {
        el.classList.remove('active');
        el.classList.remove('loading');
    });
    const activeLink = document.querySelector(`.tree-note[data-note-id="${note.id}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }

    updateActiveNoteVisibilityUI(note);

    if (noteTitleInput) {
        noteTitleInput.value = note.title || '';
        workspaceState.originalNoteTitle = note.title || '';
        autoResizeNoteTitle();
        updateTitleCharCount((note.title || '').length);
    }

    if (note.id > 0) {
        if (pushState) {
            window.history.pushState({ noteId: note.id }, '', `/?note=${note.id}`);
        } else if (replaceState) {
            window.history.replaceState({ noteId: note.id }, '', `/?note=${note.id}`);
        }
    }
    document.title = `Codebook - ${note.title || 'Untitled Note'}`;

    renderAll();
    if (scrollToBottom && thread) {
        thread.scrollTop = thread.scrollHeight;
    }

    if (window.innerWidth <= 768) {
        toggleSidebar(true);
    }
}

export async function selectNote(noteId, e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }

    const requestId = ++workspaceState.currentNoteRequestId;
    const cacheKey = String(noteId);
    const cachedNote = workspaceState.noteCache.get(cacheKey);

    document.querySelectorAll('.tree-note').forEach((el) => {
        el.classList.remove('active');
        el.classList.remove('loading');
    });
    const activeLink = document.querySelector(`.tree-note[data-note-id="${noteId}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }

    if (Number(noteId) < 0) {
        if (cachedNote) {
            activateNoteLocally(cachedNote, { pushState: false });
        }
        return;
    }

    if (cachedNote) {
        activateNoteLocally(cachedNote, { pushState: true });
    }

    const loadingBar = document.getElementById('thread-loading-bar');
    const threadOverlay = document.getElementById('thread-loader-overlay');
    const composerEl = document.getElementById('composer');
    let loaderShown = false;
    let loaderTimer = null;

    if (!cachedNote) {
        loaderTimer = window.setTimeout(() => {
            if (requestId !== workspaceState.currentNoteRequestId) return;
            loaderShown = true;
            if (activeLink) activeLink.classList.add('loading');
            if (loadingBar) loadingBar.classList.add('active');
            if (threadOverlay) threadOverlay.classList.add('active');
            if (composerEl) composerEl.classList.add('loading');
        }, 180);
    }

    try {
        const res = await fetch(`/notes/${noteId}`, {
            headers: { 'Accept': 'application/json' },
        });
        const data = await res.json();

        if (requestId !== workspaceState.currentNoteRequestId) {
            return;
        }

        if (data.success && data.note) {
            workspaceState.noteCache.set(String(data.note.id), {
                ...data.note,
                messages: [...(data.note.messages || [])],
            });

            if (!cachedNote) {
                activateNoteLocally(data.note, { pushState: true });
            } else {
                const hasPendingOptimistic = workspaceState.messages.some((m) => m.id < 0);
                const needsUpdate = !hasPendingOptimistic && (
                    data.note.title !== window.CURRENT_NOTE?.title ||
                    Boolean(data.note.is_public) !== Boolean(window.CURRENT_NOTE?.is_public) ||
                    haveMessagesChanged(workspaceState.messages, data.note.messages || [])
                );
                if (needsUpdate) {
                    activateNoteLocally(data.note, { pushState: false, scrollToBottom: false });
                }
            }
        }
    } catch (err) {
        console.error('Failed to load note:', err);
    } finally {
        if (loaderTimer) {
            window.clearTimeout(loaderTimer);
        }
        if (requestId === workspaceState.currentNoteRequestId && loaderShown) {
            if (activeLink) activeLink.classList.remove('loading');
            if (loadingBar) loadingBar.classList.remove('active');
            if (threadOverlay) threadOverlay.classList.remove('active');
            if (composerEl) composerEl.classList.remove('loading');
        }
    }
}

export async function deleteNote(noteId) {
    const navItem = document.querySelector(`.tree-note[data-note-id="${noteId}"]`);
    const noteTitle = navItem?.querySelector('.note-title-text')?.textContent.trim()
        || (window.CURRENT_NOTE && window.CURRENT_NOTE.id == noteId ? window.CURRENT_NOTE.title : '');

    const messageText = noteTitle
        ? `Apakah Anda yakin ingin menghapus catatan "${noteTitle}"? Semua pesan di dalamnya akan dihapus secara permanen.`
        : 'Apakah Anda yakin ingin menghapus catatan ini? Semua pesan di dalamnya akan dihapus secara permanen.';

    const confirmed = await showConfirmModal({
        title: 'Hapus Catatan',
        message: messageText,
        confirmText: 'Hapus Catatan',
        cancelText: 'Batal',
        danger: true,
    });
    if (!confirmed) return;

    const parentContainer = navItem?.parentElement || null;
    const nextSibling = navItem?.nextElementSibling || null;
    const parentGroup = navItem ? navItem.closest('.tree-folder-group') : null;
    const wasActive = Boolean(window.CURRENT_NOTE && window.CURRENT_NOTE.id == noteId);
    const cachedBackup = workspaceState.noteCache.get(String(noteId)) || null;

    if (navItem) navItem.remove();
    if (parentGroup) {
        checkAndUpdateFolderEmptyState(parentGroup);
    }
    workspaceState.noteCache.delete(String(noteId));

    let pendingReloadOnEmpty = false;
    if (wasActive) {
        const nextNote = document.querySelector('.tree-note');
        if (nextNote) {
            selectNote(nextNote.getAttribute('data-note-id'));
        } else {
            window.CURRENT_NOTE = null;
            workspaceState.messages = [];
            window.INITIAL_MESSAGES = [];
            const noteTitleInput = document.getElementById('note-title-input');
            if (noteTitleInput) {
                noteTitleInput.value = '';
                workspaceState.originalNoteTitle = '';
                autoResizeNoteTitle();
                updateTitleCharCount(0);
            }
            window.history.pushState({}, '', '/');
            renderAll();
            pendingReloadOnEmpty = true;
        }
    }

    try {
        let resolvedNoteId = noteId;
        if (Number(resolvedNoteId) < 0 && cachedBackup?._createPromise) {
            const created = await cachedBackup._createPromise;
            resolvedNoteId = created?.id ?? null;
            if (!resolvedNoteId) return;
        }

        const res = await fetch(`/notes/${resolvedNoteId}`, {
            method: 'DELETE',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || 'Gagal menghapus catatan.');
        }

        if (pendingReloadOnEmpty) {
            location.reload();
        }
    } catch (e) {
        console.error('Failed to delete note', e);
        if (navItem && parentContainer?.isConnected) {
            const emptyNotice = parentContainer.querySelector(':scope > .tree-empty-notice');
            if (emptyNotice) emptyNotice.remove();
            if (nextSibling && nextSibling.parentElement === parentContainer) {
                parentContainer.insertBefore(navItem, nextSibling);
            } else {
                parentContainer.appendChild(navItem);
            }
        }
        if (cachedBackup) {
            workspaceState.noteCache.set(String(noteId), cachedBackup);
        }
        alert(e.message || 'Gagal menghapus catatan.');
    }
}

export async function deleteCurrentNote() {
    if (!window.CURRENT_NOTE) return;
    await deleteNote(window.CURRENT_NOTE.id);
}

function hydrateOptimisticNoteElement(noteEl, note) {
    if (!noteEl || !note) return;
    const id = note.id;
    noteEl.href = `/?note=${id}`;
    noteEl.dataset.noteId = String(id);
    noteEl.setAttribute('onclick', `selectNote(${id}, event)`);

    const titleEl = noteEl.querySelector('.note-title-text');
    if (titleEl) titleEl.textContent = note.title;

    const publicIcon = noteEl.querySelector('.note-public-icon');
    if (publicIcon) publicIcon.id = `tree-note-public-${id}`;

    const pinBtn = noteEl.querySelector('.pin-toggle-btn');
    if (pinBtn) pinBtn.setAttribute('onclick', `toggleNotePinned(${id}, event)`);

    const delBtn = noteEl.querySelector('.mini-btn.danger');
    if (delBtn) delBtn.setAttribute('onclick', `deleteNote(${id})`);
}

export async function submitNewNote(e) {
    e.preventDefault();
    const rawTitle = document.getElementById('note-title-modal-input').value;
    const title = rawTitle.trim() || 'Untitled Note';
    const folderId = document.getElementById('note-folder-select').value;
    const isPublic = document.getElementById('note-is-public-select')?.value === '1';

    closeModal('newNoteModal');

    const previousNote = window.CURRENT_NOTE;
    workspaceState.optimisticTreeSeq += 1;
    const tempId = -(Date.now() + workspaceState.optimisticTreeSeq);
    const parentGroup = folderId ? document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`) : null;
    const safeTitle = escapeCodebookHtml(title);

    const optimisticNote = {
        id: tempId,
        folder_id: folderId ? parseInt(folderId, 10) : null,
        title,
        mode: 'markdown',
        is_public: isPublic,
        is_pinned: false,
        messages: [],
    };

    const noNotice = document.getElementById('no-items-notice');
    if (noNotice) noNotice.remove();

    const noteHtml = `
        <a href="/?note=${tempId}"
           class="tree-note active"
           draggable="true"
           data-note-id="${tempId}"
           data-is-pinned="0"
           ${folderId ? `data-folder-id="${folderId}"` : ''}
           onclick="selectNote(${tempId}, event)">
            <div class="tree-label">
                <span class="tree-icon">&#128221;</span>
                <span class="note-title-text">${safeTitle}</span>
                <span class="tree-pinned-indicator" title="Catatan disematkan" aria-label="Catatan disematkan" hidden>&#128204;</span>
                <span class="note-public-icon" id="tree-note-public-${tempId}" title="Catatan Publik" style="${isPublic ? 'font-size:10px;margin-left:4px;opacity:0.8;' : 'display:none;font-size:10px;margin-left:4px;opacity:0.8;'}">&#127760;</span>
            </div>
            <div class="item-actions" onclick="event.preventDefault(); event.stopPropagation()">
                <button type="button" class="mini-btn pin-toggle-btn" title="Pin catatan" aria-label="Pin catatan" aria-pressed="false" onclick="toggleNotePinned(${tempId}, event)">&#128204;</button>
                <button class="mini-btn danger" title="Hapus Catatan" onclick="deleteNote(${tempId})">&times;</button>
            </div>
        </a>
    `;

    if (parentGroup) {
        let folderChildren = parentGroup.querySelector('.tree-children');
        if (!folderChildren) {
            folderChildren = document.createElement('div');
            folderChildren.className = 'tree-children';
            parentGroup.appendChild(folderChildren);
        }
        const emptyNotice = folderChildren.querySelector(':scope > .tree-empty-notice');
        if (emptyNotice) emptyNotice.remove();

        folderChildren.insertAdjacentHTML('beforeend', noteHtml);

        const parentHeader = parentGroup.querySelector('.tree-folder');
        if (parentHeader) {
            parentHeader.classList.remove('collapsed');
            updateFolderToggleState(parentHeader);
        }
        sortPinnedTreeItems(folderChildren);
    } else {
        const rootSection = document.getElementById('root-notes-section');
        if (rootSection) rootSection.style.display = 'block';
        const container = document.getElementById('root-notes-container') || document.getElementById('sidebar-tree');
        container.insertAdjacentHTML('beforeend', noteHtml);
        sortPinnedTreeItems(container);
    }

    const optimisticNoteEl = document.querySelector(`.tree-note[data-note-id="${tempId}"]`);
    workspaceState.noteCache.set(String(tempId), optimisticNote);
    activateNoteLocally(optimisticNote, { pushState: false });

    const createPromise = (async () => {
        try {
            let resolvedFolderId = folderId ? parseInt(folderId, 10) : null;
            if (resolvedFolderId && resolvedFolderId < 0 && parentGroup?._createPromise) {
                const createdParent = await parentGroup._createPromise;
                resolvedFolderId = createdParent?.id ?? null;
            }

            const res = await fetch('/notes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ title, folder_id: resolvedFolderId, mode: 'markdown', is_public: isPublic }),
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.note) {
                throw new Error((data && data.message) || 'Gagal membuat catatan.');
            }

            const realNote = data.note;
            workspaceState.noteCache.delete(String(tempId));
            Object.assign(optimisticNote, {
                id: realNote.id,
                folder_id: realNote.folder_id,
                share_token: realNote.share_token,
                created_at: realNote.created_at,
                updated_at: realNote.updated_at,
            });
            delete optimisticNote._createPromise;

            if (optimisticNoteEl?.isConnected) {
                hydrateOptimisticNoteElement(optimisticNoteEl, {
                    ...realNote,
                    title: optimisticNote.title,
                });
                if (resolvedFolderId) {
                    optimisticNoteEl.dataset.folderId = String(resolvedFolderId);
                }
            }

            workspaceState.noteCache.set(String(realNote.id), {
                ...optimisticNote,
                messages: window.CURRENT_NOTE === optimisticNote ? [...workspaceState.messages] : (realNote.messages || []),
            });

            if (window.CURRENT_NOTE === optimisticNote) {
                window.history.pushState({ noteId: realNote.id }, '', `/?note=${realNote.id}`);
                updateActiveNoteVisibilityUI(optimisticNote);
            }

            return realNote;
        } catch (err) {
            workspaceState.noteCache.delete(String(tempId));
            if (optimisticNoteEl?.isConnected) {
                optimisticNoteEl.remove();
            }
            if (parentGroup) {
                checkAndUpdateFolderEmptyState(parentGroup);
            }
            if (window.CURRENT_NOTE === optimisticNote && previousNote) {
                activateNoteLocally(previousNote, { pushState: false });
            }
            alert(err.message || 'Gagal membuat catatan.');
            return null;
        }
    })();

    optimisticNote._createPromise = createPromise;
    await createPromise;
}
