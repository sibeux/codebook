let currentChoiceFolderId = null;

export function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('active');
}

export function openNewFolderModal(parentId = null) {
    const parentInput = document.getElementById('folder-parent-id');
    const parentSelect = document.getElementById('folder-parent-select');
    const modalTitle = document.getElementById('folder-modal-title');

    if (parentInput) parentInput.value = parentId ? String(parentId) : '';
    if (parentSelect) parentSelect.value = parentId ? String(parentId) : '';
    if (modalTitle) {
        modalTitle.textContent = parentId ? 'Subfolder Baru' : 'Folder Baru';
    }

    document.getElementById('folder-name-input').value = '';
    document.getElementById('newFolderModal').classList.add('active');
    setTimeout(() => document.getElementById('folder-name-input').focus(), 50);
}

export function openRenameFolderModal(folderId, event) {
    event?.preventDefault();
    event?.stopPropagation();

    const folderGroup = document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`);
    const folderName = folderGroup?.querySelector(':scope > .tree-folder .folder-name')?.textContent.trim();

    if (!folderName) {
        return;
    }

    document.getElementById('rename-folder-id').value = String(folderId);
    const nameInput = document.getElementById('rename-folder-name-input');
    nameInput.value = folderName;
    document.getElementById('renameFolderModal').classList.add('active');
    setTimeout(() => {
        nameInput.focus();
        nameInput.select();
    }, 50);
}

export function openNewNoteModal(folderId = null) {
    const select = document.getElementById('note-folder-select');
    if (select) {
        select.value = folderId ? String(folderId) : '';
    }
    document.getElementById('note-title-modal-input').value = '';
    document.getElementById('newNoteModal').classList.add('active');
    setTimeout(() => document.getElementById('note-title-modal-input').focus(), 50);
}

export function openFolderAddChoiceModal(folderId, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    currentChoiceFolderId = folderId;

    const group = document.querySelector(`.tree-folder-group[data-folder-id="${folderId}"]`);
    const folderNameEl = group ? group.querySelector(':scope > .tree-folder .folder-name') : null;
    const folderName = folderNameEl ? folderNameEl.textContent.trim() : 'Folder';
    const depth = group ? parseInt(group.getAttribute('data-depth') || '1', 10) : 1;

    const targetNameEl = document.getElementById('choice-modal-folder-name');
    if (targetNameEl) {
        targetNameEl.textContent = folderName;
    }

    const folderBtn = document.getElementById('choice-folder-btn');
    const folderDesc = document.getElementById('choice-folder-desc');

    if (depth >= 10) {
        if (folderBtn) {
            folderBtn.disabled = true;
            folderBtn.classList.add('disabled');
        }
        if (folderDesc) {
            folderDesc.textContent = 'Maksimal kedalaman folder (level 10) tercapai.';
        }
    } else {
        if (folderBtn) {
            folderBtn.disabled = false;
            folderBtn.classList.remove('disabled');
        }
        if (folderDesc) {
            folderDesc.textContent = 'Buat subfolder untuk mengelompokkan catatan';
        }
    }

    const modal = document.getElementById('folderAddChoiceModal');
    if (modal) {
        modal.classList.add('active');
        const noteBtn = document.getElementById('choice-note-btn');
        if (noteBtn) setTimeout(() => noteBtn.focus(), 50);
    }
}

export function chooseAddNote() {
    const folderId = currentChoiceFolderId;
    closeModal('folderAddChoiceModal');
    if (folderId) {
        openNewNoteModal(folderId);
    } else {
        openNewNoteModal();
    }
}

export function chooseAddFolder() {
    const folderId = currentChoiceFolderId;
    closeModal('folderAddChoiceModal');
    if (folderId) {
        openNewFolderModal(folderId);
    } else {
        openNewFolderModal();
    }
}

export function initModalGlobalListeners() {
    document.addEventListener('click', (e) => {
        if (e.target.classList && e.target.classList.contains('modal-overlay') && e.target.id !== 'confirmModal') {
            closeModal(e.target.id);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const activeModal = document.querySelector('.modal-overlay.active');
            if (activeModal && activeModal.id !== 'confirmModal') {
                closeModal(activeModal.id);
            }
        }
    });
}
