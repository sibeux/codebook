import { checkAndUpdateFolderEmptyState, sortPinnedTreeItems, updateFolderToggleState } from './folders.js';
import { getCsrfToken } from './state.js';

let draggedItem = null;
let folderExpandTimeout = null;

function updateGroupDepth(groupEl, newDepth) {
    if (!groupEl) return;
    groupEl.setAttribute('data-depth', String(newDepth));

    const childrenContainer = groupEl.querySelector(':scope > .tree-children');
    if (childrenContainer) {
        const childGroups = childrenContainer.querySelectorAll(':scope > .tree-folder-group');
        childGroups.forEach((child) => updateGroupDepth(child, newDepth + 1));
    }
}

async function moveNoteToFolder(noteId, targetFolderId) {
    const noteEl = document.querySelector(`.tree-note[data-note-id="${noteId}"]`);
    if (!noteEl) return;

    const oldFolderId = noteEl.getAttribute('data-folder-id');
    const oldParent = noteEl.parentElement;
    const oldNextSibling = noteEl.nextElementSibling;
    const oldParentGroup = oldFolderId ? document.querySelector(`.tree-folder-group[data-folder-id="${oldFolderId}"]`) : null;

    if (targetFolderId) {
        noteEl.setAttribute('data-folder-id', targetFolderId);
        const targetGroup = document.querySelector(`.tree-folder-group[data-folder-id="${targetFolderId}"]`);
        if (targetGroup) {
            let children = targetGroup.querySelector('.tree-children');
            if (!children) {
                children = document.createElement('div');
                children.className = 'tree-children';
                targetGroup.appendChild(children);
            }
            const emptyNotice = children.querySelector(':scope > .tree-empty-notice');
            if (emptyNotice) emptyNotice.remove();

            children.appendChild(noteEl);
            sortPinnedTreeItems(children);

            const folderHeader = targetGroup.querySelector('.tree-folder');
            if (folderHeader) {
                folderHeader.classList.remove('collapsed');
                updateFolderToggleState(folderHeader);
            }
        }
    } else {
        noteEl.removeAttribute('data-folder-id');
        const rootSection = document.getElementById('root-notes-section');
        const rootContainer = document.getElementById('root-notes-container');
        if (rootSection) rootSection.style.display = 'block';
        if (rootContainer) {
            rootContainer.appendChild(noteEl);
            sortPinnedTreeItems(rootContainer);
        }
    }

    if (oldParentGroup) {
        checkAndUpdateFolderEmptyState(oldParentGroup);
    }

    const rootContainer = document.getElementById('root-notes-container');
    const rootSection = document.getElementById('root-notes-section');
    if (rootContainer && rootSection && rootContainer.children.length === 0) {
        rootSection.style.display = 'none';
    }

    noteEl.classList.add('item-moved-highlight');
    setTimeout(() => noteEl.classList.remove('item-moved-highlight'), 800);

    try {
        const res = await fetch(`/notes/${noteId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ folder_id: targetFolderId ? parseInt(targetFolderId, 10) : null }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || 'Gagal memindahkan catatan.');
        }
    } catch (err) {
        console.error('Failed to move note:', err);
        const destGroup = targetFolderId ? document.querySelector(`.tree-folder-group[data-folder-id="${targetFolderId}"]`) : null;
        if (oldFolderId) {
            noteEl.setAttribute('data-folder-id', oldFolderId);
        } else {
            noteEl.removeAttribute('data-folder-id');
            if (rootSection) rootSection.style.display = 'block';
        }
        if (oldParent?.isConnected) {
            const emptyNotice = oldParent.querySelector(':scope > .tree-empty-notice');
            if (emptyNotice) emptyNotice.remove();
            if (oldNextSibling && oldNextSibling.parentElement === oldParent) {
                oldParent.insertBefore(noteEl, oldNextSibling);
            } else {
                oldParent.appendChild(noteEl);
            }
        }
        if (destGroup) {
            checkAndUpdateFolderEmptyState(destGroup);
        }
        alert(err.message || 'Gagal memindahkan catatan.');
    }
}

async function moveFolderToParent(folderId, targetParentId) {
    const folderGroup = document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`);
    if (!folderGroup) return;

    const oldParent = folderGroup.parentElement;
    const oldNextSibling = folderGroup.nextElementSibling;
    const oldParentGroup = oldParent?.closest('.tree-folder-group') || null;
    const oldDepth = parseInt(folderGroup.getAttribute('data-depth') || '1', 10);
    const targetGroup = targetParentId ? document.querySelector(`.tree-folder-group[data-folder-id="${targetParentId}"]`) : null;

    if (targetGroup) {
        let children = targetGroup.querySelector('.tree-children');
        if (!children) {
            children = document.createElement('div');
            children.className = 'tree-children';
            targetGroup.appendChild(children);
        }
        const emptyNotice = children.querySelector(':scope > .tree-empty-notice');
        if (emptyNotice) emptyNotice.remove();

        const firstNote = children.querySelector(':scope > .tree-note');
        if (firstNote) {
            children.insertBefore(folderGroup, firstNote);
        } else {
            children.appendChild(folderGroup);
        }

        const folderHeader = targetGroup.querySelector('.tree-folder');
        if (folderHeader) {
            folderHeader.classList.remove('collapsed');
            updateFolderToggleState(folderHeader);
        }

        const targetDepth = parseInt(targetGroup.getAttribute('data-depth') || '1', 10);
        updateGroupDepth(folderGroup, targetDepth + 1);
    } else {
        const foldersContainer = document.getElementById('folders-container') || document.getElementById('sidebar-tree');
        if (foldersContainer) {
            foldersContainer.appendChild(folderGroup);
        }
        updateGroupDepth(folderGroup, 1);
    }

    if (oldParentGroup) {
        checkAndUpdateFolderEmptyState(oldParentGroup);
    }

    folderGroup.classList.add('item-moved-highlight');
    setTimeout(() => folderGroup.classList.remove('item-moved-highlight'), 800);

    try {
        const res = await fetch(`/folders/${folderId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ parent_id: targetParentId ? parseInt(targetParentId, 10) : null }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || 'Gagal memindahkan folder.');
        }
    } catch (err) {
        console.error('Failed to move folder:', err);
        if (oldParent?.isConnected) {
            const emptyNotice = oldParent.querySelector(':scope > .tree-empty-notice');
            if (emptyNotice) emptyNotice.remove();
            if (oldNextSibling && oldNextSibling.parentElement === oldParent) {
                oldParent.insertBefore(folderGroup, oldNextSibling);
            } else {
                oldParent.appendChild(folderGroup);
            }
            updateGroupDepth(folderGroup, oldDepth);
        }
        if (targetGroup) {
            checkAndUpdateFolderEmptyState(targetGroup);
        }
        alert(err.message || 'Gagal memindahkan folder.');
    }
}

export function initSidebarDragAndDrop() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    sidebar.addEventListener('dragstart', (e) => {
        if (e.target.closest('.item-actions') || e.target.closest('button')) {
            e.preventDefault();
            return;
        }

        const noteEl = e.target.closest('.tree-note');
        const folderHeader = e.target.closest('.tree-folder');

        if (noteEl) {
            draggedItem = {
                type: 'note',
                id: noteEl.getAttribute('data-note-id'),
                el: noteEl,
                folderId: noteEl.getAttribute('data-folder-id') || null,
            };
            noteEl.classList.add('is-dragging');
            document.body.classList.add('is-drag-active');
            e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'note', id: draggedItem.id }));
            e.dataTransfer.effectAllowed = 'move';
            return;
        }

        if (folderHeader) {
            const folderGroup = folderHeader.closest('.tree-folder-group');
            if (!folderGroup) return;

            draggedItem = {
                type: 'folder',
                id: folderHeader.getAttribute('data-folder-id'),
                el: folderGroup,
                headerEl: folderHeader,
            };
            folderGroup.classList.add('is-dragging');
            document.body.classList.add('is-drag-active');
            e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'folder', id: draggedItem.id }));
            e.dataTransfer.effectAllowed = 'move';
        }
    });

    sidebar.addEventListener('dragend', () => {
        if (draggedItem && draggedItem.el) {
            draggedItem.el.classList.remove('is-dragging');
        }
        document.body.classList.remove('is-drag-active');
        document.querySelectorAll('.drag-target-hover').forEach((el) => el.classList.remove('drag-target-hover'));
        if (folderExpandTimeout) {
            clearTimeout(folderExpandTimeout);
            folderExpandTimeout = null;
        }
        draggedItem = null;
    });

    sidebar.addEventListener('dragover', (e) => {
        if (!draggedItem) return;

        const targetFolder = e.target.closest('.tree-folder');
        const targetNote = e.target.closest('.tree-note');
        const rootDropzone = e.target.closest('#root-dropzone');
        const rootSection = e.target.closest('#root-notes-section');
        const foldersContainer = e.target.closest('#folders-container');

        if (targetFolder) {
            const targetId = targetFolder.getAttribute('data-folder-id');
            if (draggedItem.type === 'folder') {
                if (draggedItem.id === targetId || draggedItem.el.contains(targetFolder)) {
                    return;
                }
            }

            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';

            if (!targetFolder.classList.contains('drag-target-hover')) {
                document.querySelectorAll('.drag-target-hover').forEach((el) => el.classList.remove('drag-target-hover'));
                targetFolder.classList.add('drag-target-hover');
            }

            if (targetFolder.classList.contains('collapsed') && !folderExpandTimeout) {
                folderExpandTimeout = setTimeout(() => {
                    targetFolder.classList.remove('collapsed');
                }, 550);
            }
            return;
        }

        if (targetNote && draggedItem.type === 'note' && targetNote !== draggedItem.el) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            return;
        }

        if (rootDropzone || rootSection || (foldersContainer && draggedItem.type === 'folder')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';

            const dropTarget = rootDropzone || document.getElementById('root-dropzone');
            if (dropTarget && !dropTarget.classList.contains('drag-target-hover')) {
                document.querySelectorAll('.drag-target-hover').forEach((el) => el.classList.remove('drag-target-hover'));
                dropTarget.classList.add('drag-target-hover');
            }
        }
    });

    sidebar.addEventListener('dragleave', (e) => {
        const targetFolder = e.target.closest('.tree-folder');
        const rootDropzone = e.target.closest('#root-dropzone');

        if (targetFolder && !targetFolder.contains(e.relatedTarget)) {
            targetFolder.classList.remove('drag-target-hover');
            if (folderExpandTimeout) {
                clearTimeout(folderExpandTimeout);
                folderExpandTimeout = null;
            }
        }

        if (rootDropzone && !rootDropzone.contains(e.relatedTarget)) {
            rootDropzone.classList.remove('drag-target-hover');
        }
    });

    sidebar.addEventListener('drop', (e) => {
        if (!draggedItem) return;

        e.preventDefault();
        e.stopPropagation();

        const targetFolder = e.target.closest('.tree-folder');
        const targetNote = e.target.closest('.tree-note');
        const rootDropzone = e.target.closest('#root-dropzone');
        const rootSection = e.target.closest('#root-notes-section');
        const foldersContainer = e.target.closest('#folders-container');

        document.querySelectorAll('.drag-target-hover').forEach((el) => el.classList.remove('drag-target-hover'));
        if (folderExpandTimeout) {
            clearTimeout(folderExpandTimeout);
            folderExpandTimeout = null;
        }

        if (targetFolder) {
            const targetFolderId = targetFolder.getAttribute('data-folder-id');
            if (draggedItem.type === 'note') {
                if (draggedItem.folderId != targetFolderId) {
                    moveNoteToFolder(draggedItem.id, targetFolderId);
                }
            } else if (draggedItem.type === 'folder') {
                if (draggedItem.id !== targetFolderId && !draggedItem.el.contains(targetFolder)) {
                    moveFolderToParent(draggedItem.id, targetFolderId);
                }
            }
            return;
        }

        if (targetNote && draggedItem.type === 'note' && targetNote !== draggedItem.el) {
            const targetFolderId = targetNote.getAttribute('data-folder-id') || null;
            if (draggedItem.folderId != targetFolderId) {
                moveNoteToFolder(draggedItem.id, targetFolderId);
            }
            return;
        }

        if (rootDropzone || rootSection || (foldersContainer && draggedItem.type === 'folder')) {
            if (draggedItem.type === 'note') {
                if (draggedItem.folderId !== null && draggedItem.folderId !== '') {
                    moveNoteToFolder(draggedItem.id, null);
                }
            } else if (draggedItem.type === 'folder') {
                moveFolderToParent(draggedItem.id, null);
            }
        }
    });
}
