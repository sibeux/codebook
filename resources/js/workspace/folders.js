import { showConfirmModal } from './confirm-modal.js';
import { closeModal } from './modals.js';
import { escapeCodebookHtml, getCsrfToken, workspaceState } from './state.js';

export function sortPinnedTreeItems(container) {
    if (!container) return;

    const folders = [...container.querySelectorAll(':scope > .tree-folder-group')];
    const notes = [...container.querySelectorAll(':scope > .tree-note')];
    const sortPinnedFirst = (items) => items.sort(
        (first, second) => Number(second.dataset.isPinned || 0) - Number(first.dataset.isPinned || 0),
    );

    sortPinnedFirst(folders).forEach((folder) => container.appendChild(folder));
    sortPinnedFirst(notes).forEach((note) => container.appendChild(note));
}

async function updateTreeItemPin({ type, id, item, button, pinned }) {
    const endpoint = type === 'note' ? `/notes/${id}` : `/folders/${id}`;
    const container = type === 'note' ? item.parentElement : item.querySelector(':scope > .tree-children');
    const previousValue = item.dataset.isPinned === '1';

    const setPinned = (value) => {
        item.dataset.isPinned = value ? '1' : '0';
        if (type === 'folder') {
            item.querySelector(':scope > .tree-folder').dataset.isPinned = item.dataset.isPinned;
        }

        const indicator = item.querySelector('.tree-pinned-indicator');
        if (indicator) indicator.hidden = !value;
        button?.classList.toggle('is-active', value);
        button?.setAttribute('aria-pressed', String(value));
        button?.setAttribute('aria-label', `${value ? 'Lepas pin' : 'Pin'} ${type === 'note' ? 'catatan' : 'folder'}`);
        button?.setAttribute('title', `${value ? 'Lepas pin' : 'Pin'} ${type === 'note' ? 'catatan' : 'folder'}`);
        sortPinnedTreeItems(container);
    };

    setPinned(pinned);

    try {
        const response = await fetch(endpoint, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ is_pinned: pinned }),
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.success) {
            throw new Error(data.message || Object.values(data.errors || {}).flat()[0] || 'Pin tidak dapat disimpan.');
        }

        setPinned(Boolean(data[type]?.is_pinned));
    } catch (error) {
        setPinned(previousValue);
        alert(error.message || 'Pin tidak dapat disimpan.');
    }
}

export function toggleNotePinned(noteId, event) {
    event?.preventDefault();
    event?.stopPropagation();
    const note = document.querySelector(`.tree-note[data-note-id="${noteId}"]`);
    const button = event?.currentTarget || note?.querySelector('.pin-toggle-btn');
    if (!note || !button) return;

    updateTreeItemPin({ type: 'note', id: noteId, item: note, button, pinned: note.dataset.isPinned !== '1' });
}

export function toggleFolderPinned(folderId, event) {
    event?.preventDefault();
    event?.stopPropagation();
    const folder = document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`);
    const button = event?.currentTarget || folder?.querySelector('.pin-toggle-btn');
    if (!folder || !button) return;

    updateTreeItemPin({ type: 'folder', id: folderId, item: folder, button, pinned: folder.dataset.isPinned !== '1' });
}

export function updateFolderToggleState(folderHeader) {
    if (!folderHeader) return;
    const isCollapsed = folderHeader.classList.contains('collapsed');
    const toggleBtn = folderHeader.querySelector('.folder-toggle-btn');
    const iconEl = folderHeader.querySelector('.folder-icon');

    if (toggleBtn) {
        toggleBtn.setAttribute('title', isCollapsed ? 'Buka folder' : 'Tutup folder');
        toggleBtn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
    }

    if (iconEl) {
        iconEl.innerHTML = isCollapsed ? '&#128193;' : '&#128194;';
    }
}

export function toggleFolder(el) {
    if (!el) return;
    el.classList.toggle('collapsed');
    updateFolderToggleState(el);
}

export function expandAllFolders() {
    document.querySelectorAll('.tree-folder').forEach((folder) => {
        folder.classList.remove('collapsed');
        updateFolderToggleState(folder);
    });
}

export function collapseAllFolders() {
    document.querySelectorAll('.tree-folder').forEach((folder) => {
        folder.classList.add('collapsed');
        updateFolderToggleState(folder);
    });
}

export function checkAndUpdateFolderEmptyState(groupEl) {
    if (!groupEl) return;
    const childrenContainer = groupEl.querySelector(':scope > .tree-children');
    if (!childrenContainer) return;

    const hasSubfolders = childrenContainer.querySelector(':scope > .tree-folder-group') !== null;
    const hasNotes = childrenContainer.querySelector(':scope > .tree-note') !== null;
    const existingNotice = childrenContainer.querySelector(':scope > .tree-empty-notice');

    if (!hasSubfolders && !hasNotes) {
        if (!existingNotice) {
            const notice = document.createElement('div');
            notice.className = 'tree-empty-notice';
            notice.textContent = '(kosong)';
            childrenContainer.appendChild(notice);
        }
    } else if (existingNotice) {
        existingNotice.remove();
    }
}

export function filterTree(query) {
    const q = query.toLowerCase().trim();
    const notes = document.querySelectorAll('.tree-note');
    const emptyNotices = document.querySelectorAll('.tree-empty-notice');
    const clearBtn = document.getElementById('search-clear-btn');

    if (clearBtn) {
        clearBtn.style.display = query ? 'flex' : 'none';
    }

    if (!q) {
        notes.forEach((el) => { el.style.display = ''; });
        emptyNotices.forEach((el) => { el.style.display = ''; });
        return;
    }

    emptyNotices.forEach((el) => { el.style.display = 'none'; });
    notes.forEach((note) => {
        const title = note.querySelector('.note-title-text')?.textContent.toLowerCase() || '';
        note.style.display = title.includes(q) ? 'flex' : 'none';
    });
}

export function clearSearch() {
    const input = document.getElementById('tree-search');
    if (input) {
        input.value = '';
        filterTree('');
        input.focus();
    }
}

function hydrateOptimisticFolderElement(folderGroup, folder, depth) {
    if (!folderGroup || !folder) return;
    const id = folder.id;
    folderGroup.dataset.folderId = String(id);
    folderGroup.dataset.depth = String(depth);
    delete folderGroup._createPromise;

    const header = folderGroup.querySelector(':scope > .tree-folder');
    if (header) header.dataset.folderId = String(id);

    const nameEl = folderGroup.querySelector(':scope > .tree-folder .folder-name');
    if (nameEl) nameEl.textContent = folder.name;

    const pinBtn = folderGroup.querySelector(':scope > .tree-folder .pin-toggle-btn');
    if (pinBtn) pinBtn.setAttribute('onclick', `toggleFolderPinned(${id}, event)`);

    const addBtn = folderGroup.querySelector(':scope > .tree-folder .folder-add-choice-btn');
    if (addBtn) addBtn.setAttribute('onclick', `openFolderAddChoiceModal(${id}, event)`);

    const renameBtn = folderGroup.querySelector(':scope > .tree-folder .folder-rename-btn');
    if (renameBtn) {
        renameBtn.setAttribute('onclick', `openRenameFolderModal(${id}, event)`);
        renameBtn.setAttribute('aria-label', `Ubah nama folder ${folder.name}`);
    }

    const delBtn = folderGroup.querySelector(':scope > .tree-folder .mini-btn.danger');
    if (delBtn) delBtn.setAttribute('onclick', `deleteFolder(${id})`);
}

export async function submitNewFolder(e) {
    e.preventDefault();
    const nameInput = document.getElementById('folder-name-input');
    const name = (nameInput?.value || '').trim();
    if (!name) return;

    const parentSelect = document.getElementById('folder-parent-select');
    const parentInput = document.getElementById('folder-parent-id');
    const parentId = (parentSelect ? parentSelect.value : (parentInput ? parentInput.value : '')) || null;

    closeModal('newFolderModal');

    workspaceState.optimisticTreeSeq += 1;
    const tempId = -(Date.now() + workspaceState.optimisticTreeSeq);
    const parentGroup = parentId ? document.querySelector(`.tree-folder-group[data-folder-id="${parentId}"]`) : null;
    const estimatedDepth = parentGroup ? parseInt(parentGroup.getAttribute('data-depth') || '1', 10) + 1 : 1;
    const safeName = escapeCodebookHtml(name);

    const tree = document.getElementById('sidebar-tree');
    const noNotice = document.getElementById('no-items-notice');
    if (noNotice) noNotice.remove();

    const folderHtml = `
        <div class="tree-folder-group" data-folder-id="${tempId}" data-is-pinned="0" data-depth="${estimatedDepth}">
            <div class="tree-folder collapsed" draggable="true" data-folder-id="${tempId}" data-is-pinned="0" onclick="toggleFolder(this, event)">
                <div class="tree-label">
                    <button type="button" class="folder-toggle-btn" title="Buka folder" aria-expanded="false" onclick="event.stopPropagation(); toggleFolder(this.closest('.tree-folder'), event)">
                        <svg class="folder-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                    </button>
                    <span class="tree-icon folder-icon">&#128193;</span>
                    <span class="folder-name">${safeName}</span>
                    <span class="tree-pinned-indicator" title="Folder disematkan" aria-label="Folder disematkan" hidden>&#128204;</span>
                </div>
                <div class="item-actions" onclick="event.stopPropagation()">
                    <button type="button" class="mini-btn pin-toggle-btn" title="Pin folder" aria-label="Pin folder" aria-pressed="false" onclick="toggleFolderPinned(${tempId}, event)">&#128204;</button>
                    <button type="button" class="mini-btn folder-add-choice-btn" title="Tambah catatan atau subfolder" onclick="openFolderAddChoiceModal(${tempId}, event)">&#43;</button>
                    <button type="button" class="mini-btn folder-rename-btn" title="Ubah nama folder" aria-label="Ubah nama folder ${safeName}" onclick="openRenameFolderModal(${tempId}, event)">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 4 4 4"/><path d="M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z"/><path d="M13.5 6.5l4 4"/></svg>
                    </button>
                    <button type="button" class="mini-btn danger" title="Hapus Folder" onclick="deleteFolder(${tempId})">&times;</button>
                </div>
            </div>
            <div class="tree-children">
                <div class="tree-empty-notice">(kosong)</div>
            </div>
        </div>
    `;

    if (parentGroup) {
        let childrenContainer = parentGroup.querySelector('.tree-children');
        if (!childrenContainer) {
            childrenContainer = document.createElement('div');
            childrenContainer.className = 'tree-children';
            parentGroup.appendChild(childrenContainer);
        }
        const parentEmptyNotice = childrenContainer.querySelector(':scope > .tree-empty-notice');
        if (parentEmptyNotice) parentEmptyNotice.remove();

        const firstNote = childrenContainer.querySelector(':scope > .tree-note');
        if (firstNote) {
            firstNote.insertAdjacentHTML('beforebegin', folderHtml);
        } else {
            childrenContainer.insertAdjacentHTML('beforeend', folderHtml);
        }

        const parentHeader = parentGroup.querySelector('.tree-folder');
        if (parentHeader) {
            parentHeader.classList.remove('collapsed');
            updateFolderToggleState(parentHeader);
        }
        sortPinnedTreeItems(childrenContainer);
    } else {
        const container = document.getElementById('folders-container') || tree;
        container.insertAdjacentHTML('afterbegin', folderHtml);
        sortPinnedTreeItems(container);
    }

    const optimisticFolderEl = document.querySelector(`.tree-folder-group[data-folder-id="${tempId}"]`);
    const indent = '\u00A0\u00A0\u00A0'.repeat(Math.max(0, estimatedDepth - 1));
    const prefix = estimatedDepth > 1 ? '└─ ' : '';
    const addedOptions = [];

    const folderSelect = document.getElementById('folder-parent-select');
    if (folderSelect) {
        const opt = document.createElement('option');
        opt.value = String(tempId);
        opt.setAttribute('data-depth', estimatedDepth);
        opt.dataset.folderName = name;
        opt.textContent = `${indent}${prefix}${name}${estimatedDepth >= 10 ? ' (Maksimal level 10)' : ''}`;
        if (estimatedDepth >= 10) opt.disabled = true;
        folderSelect.appendChild(opt);
        addedOptions.push(opt);
    }

    const noteSelect = document.getElementById('note-folder-select');
    if (noteSelect) {
        const opt = document.createElement('option');
        opt.value = String(tempId);
        opt.dataset.folderName = name;
        opt.textContent = `${indent}${prefix}${name}`;
        noteSelect.appendChild(opt);
        addedOptions.push(opt);
    }

    const createPromise = (async () => {
        try {
            let resolvedParentId = parentId ? parseInt(parentId, 10) : null;
            if (resolvedParentId && resolvedParentId < 0 && parentGroup?._createPromise) {
                const createdParent = await parentGroup._createPromise;
                resolvedParentId = createdParent?.id ?? null;
            }

            const res = await fetch('/folders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ name, parent_id: resolvedParentId }),
            });
            const data = await res.json();
            if (!res.ok || !data.success || !data.folder) {
                throw new Error((data && data.message) || 'Gagal membuat folder.');
            }

            const depth = data.depth || estimatedDepth;
            if (optimisticFolderEl?.isConnected) {
                hydrateOptimisticFolderElement(optimisticFolderEl, data.folder, depth);
            }
            addedOptions.forEach((opt) => {
                opt.value = String(data.folder.id);
                if (opt.hasAttribute('data-depth')) {
                    opt.setAttribute('data-depth', depth);
                    opt.disabled = depth >= 10;
                }
            });
            return data.folder;
        } catch (err) {
            if (optimisticFolderEl?.isConnected) {
                optimisticFolderEl.remove();
            }
            if (parentGroup) {
                checkAndUpdateFolderEmptyState(parentGroup);
            }
            addedOptions.forEach((opt) => opt.remove());
            alert(err.message || 'Gagal membuat folder.');
            return null;
        }
    })();

    if (optimisticFolderEl) {
        optimisticFolderEl._createPromise = createPromise;
    }

    await createPromise;
}

export async function submitRenameFolder(event) {
    event.preventDefault();

    const folderId = document.getElementById('rename-folder-id').value;
    const nameInput = document.getElementById('rename-folder-name-input');
    const name = nameInput.value.trim();
    const folderGroup = document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`);
    const folderNameElement = folderGroup?.querySelector(':scope > .tree-folder .folder-name');
    const previousName = folderNameElement?.textContent.trim() || '';

    if (!name) {
        nameInput.focus();
        return;
    }

    const applyFolderNameToDom = (nextName, oldName) => {
        if (folderNameElement) {
            folderNameElement.textContent = nextName;
        }
        const renameButton = folderGroup?.querySelector('.folder-rename-btn');
        if (renameButton) {
            renameButton.setAttribute('aria-label', `Ubah nama folder ${nextName}`);
        }
        document.querySelectorAll('#folder-parent-select option, #note-folder-select option').forEach((option) => {
            if (option.value !== String(folderId)) {
                return;
            }
            const optionName = option.dataset.folderName || oldName;
            const optionNameIndex = option.textContent.lastIndexOf(optionName);
            option.textContent = optionNameIndex >= 0
                ? `${option.textContent.slice(0, optionNameIndex)}${nextName}${option.textContent.slice(optionNameIndex + optionName.length)}`
                : nextName;
            option.dataset.folderName = nextName;
        });
    };

    applyFolderNameToDom(name, previousName);
    closeModal('renameFolderModal');

    try {
        let resolvedFolderId = folderId;
        if (Number(resolvedFolderId) < 0 && folderGroup?._createPromise) {
            const created = await folderGroup._createPromise;
            resolvedFolderId = created?.id ?? null;
            if (!resolvedFolderId) throw new Error('Folder belum tersimpan.');
        }

        const response = await fetch(`/folders/${resolvedFolderId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ name }),
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.success || !data.folder) {
            throw new Error(data.message || Object.values(data.errors || {}).flat()[0] || 'Gagal mengubah nama folder.');
        }

        if (data.folder.name !== name) {
            applyFolderNameToDom(data.folder.name, name);
        }
    } catch (error) {
        applyFolderNameToDom(previousName, name);
        alert(error.message || 'Gagal mengubah nama folder.');
    }
}

export async function deleteFolder(folderId) {
    const folderGroup = document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`);
    const folderName = folderGroup?.querySelector('.folder-name')?.textContent.trim() || '';

    const messageText = folderName
        ? `Apakah Anda yakin ingin menghapus folder "${folderName}" beserta semua subfolder dan catatan di dalamnya? Tindakan ini tidak dapat dibatalkan.`
        : 'Hapus folder ini dan semua catatan di dalamnya? Tindakan ini tidak dapat dibatalkan.';

    const confirmed = await showConfirmModal({
        title: 'Hapus Folder',
        message: messageText,
        confirmText: 'Hapus Folder',
        cancelText: 'Batal',
        danger: true,
    });
    if (!confirmed) return;

    const parentContainer = folderGroup?.parentElement || null;
    const nextSibling = folderGroup?.nextElementSibling || null;
    const parentGroup = parentContainer?.closest('.tree-folder-group') || null;
    const removedOptions = [];

    document.querySelectorAll(`#folder-parent-select option[value="${folderId}"], #note-folder-select option[value="${folderId}"]`).forEach((opt) => {
        removedOptions.push({ parent: opt.parentElement, nextSibling: opt.nextElementSibling, option: opt });
        opt.remove();
    });

    if (folderGroup) {
        folderGroup.querySelectorAll('.tree-note[data-note-id]').forEach((el) => {
            workspaceState.noteCache.delete(el.getAttribute('data-note-id'));
        });
        folderGroup.remove();
    }

    if (parentGroup) {
        checkAndUpdateFolderEmptyState(parentGroup);
    }

    let pendingReloadOnEmpty = false;
    const activeNoteInDom = document.querySelector('.tree-note.active');
    if (!activeNoteInDom) {
        const nextNote = document.querySelector('.tree-note');
        if (nextNote) {
            window.selectNote?.(nextNote.getAttribute('data-note-id'));
        } else {
            window.CURRENT_NOTE = null;
            window.history.pushState({}, '', '/');
            pendingReloadOnEmpty = true;
        }
    }

    try {
        let resolvedFolderId = folderId;
        if (Number(resolvedFolderId) < 0 && folderGroup?._createPromise) {
            const created = await folderGroup._createPromise;
            resolvedFolderId = created?.id ?? null;
            if (!resolvedFolderId) return;
        }

        const res = await fetch(`/folders/${resolvedFolderId}`, {
            method: 'DELETE',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || 'Gagal menghapus folder.');
        }

        if (pendingReloadOnEmpty) {
            location.reload();
        }
    } catch (e) {
        console.error('Failed to delete folder', e);
        if (folderGroup && parentContainer?.isConnected) {
            const emptyNotice = parentContainer.querySelector(':scope > .tree-empty-notice');
            if (emptyNotice) emptyNotice.remove();
            if (nextSibling && nextSibling.parentElement === parentContainer) {
                parentContainer.insertBefore(folderGroup, nextSibling);
            } else {
                parentContainer.appendChild(folderGroup);
            }
        }
        removedOptions.forEach(({ parent, nextSibling: optNext, option }) => {
            if (parent?.isConnected) {
                if (optNext && optNext.parentElement === parent) {
                    parent.insertBefore(option, optNext);
                } else {
                    parent.appendChild(option);
                }
            }
        });
        alert(e.message || 'Gagal menghapus folder.');
    }
}
