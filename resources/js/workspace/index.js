import { showConfirmModal } from './confirm-modal.js';
import { initCodebookFetchGuard } from './fetch-guard.js';
import {
    checkAndUpdateFolderEmptyState,
    clearSearch,
    collapseAllFolders,
    deleteFolder,
    expandAllFolders,
    filterTree,
    submitNewFolder,
    submitRenameFolder,
    toggleFolder,
    toggleFolderPinned,
    toggleNotePinned,
    updateFolderToggleState,
} from './folders.js';
import { initMarkdownLibraries, registerMessageEditorHooks, renderAll } from './markdown-render.js';
import { startEditMessage } from './message-edit.js';
import { startInsertMessage } from './message-insert.js';
import { clearCurrentNoteMessages, deleteMessage, sendMessage } from './messages.js';
import {
    chooseAddFolder,
    chooseAddNote,
    closeModal,
    initModalGlobalListeners,
    openFolderAddChoiceModal,
    openNewFolderModal,
    openNewNoteModal,
    openRenameFolderModal,
} from './modals.js';
import {
    activateNoteLocally,
    deleteCurrentNote,
    deleteNote,
    selectNote,
    submitNewNote,
} from './notes.js';
import {
    copyShareUrl,
    openShareModal,
    regenerateShareLink,
    setNoteVisibility,
    updateActiveNoteVisibilityUI,
} from './share.js';
import { initShellUi, onNoteTitleInput } from './shell-ui.js';
import { initSidebarDragAndDrop } from './sidebar-dnd.js';
import { workspaceState } from './state.js';

initCodebookFetchGuard();

registerMessageEditorHooks({
    onEdit: startEditMessage,
    onInsert: startInsertMessage,
});

// Expose handlers used by inline Blade attributes
Object.assign(window, {
    showConfirmModal,
    deleteMessage,
    clearCurrentNoteMessages,
    activateNoteLocally,
    selectNote,
    onNoteTitleInput,
    deleteCurrentNote,
    deleteNote,
    toggleNotePinned,
    toggleFolderPinned,
    deleteFolder,
    toggleFolder,
    updateFolderToggleState,
    expandAllFolders,
    collapseAllFolders,
    checkAndUpdateFolderEmptyState,
    filterTree,
    clearSearch,
    openFolderAddChoiceModal,
    chooseAddNote,
    chooseAddFolder,
    openNewFolderModal,
    openRenameFolderModal,
    submitRenameFolder,
    openNewNoteModal,
    closeModal,
    submitNewFolder,
    submitNewNote,
    updateActiveNoteVisibilityUI,
    openShareModal,
    setNoteVisibility,
    copyShareUrl,
    regenerateShareLink,
});

function readWorkspaceConfig() {
    const configEl = document.getElementById('workspace-config');
    if (!configEl) {
        return {};
    }

    try {
        return JSON.parse(configEl.textContent || '{}');
    } catch {
        return {};
    }
}

function bootWorkspace() {
    initMarkdownLibraries();

    const config = readWorkspaceConfig();
    if (window.CURRENT_NOTE === undefined) {
        window.CURRENT_NOTE = config.currentNote ?? null;
    }
    if (window.INITIAL_MESSAGES === undefined) {
        window.INITIAL_MESSAGES = Array.isArray(config.initialMessages) ? config.initialMessages : [];
    }

    workspaceState.messages = window.INITIAL_MESSAGES || [];

    if (window.CURRENT_NOTE && window.CURRENT_NOTE.id) {
        workspaceState.noteCache.set(String(window.CURRENT_NOTE.id), {
            ...window.CURRENT_NOTE,
            messages: [...workspaceState.messages],
        });
    }

    initShellUi({ onSendMessage: sendMessage });
    initModalGlobalListeners();
    initSidebarDragAndDrop();

    document.querySelectorAll('.tree-folder').forEach((folder) => {
        updateFolderToggleState(folder);
    });

    const treeSearchInput = document.getElementById('tree-search');
    if (treeSearchInput) {
        treeSearchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && treeSearchInput.value) {
                e.preventDefault();
                e.stopPropagation();
                clearSearch();
            }
        });
    }

    window.addEventListener('popstate', () => {
        const urlParams = new URLSearchParams(window.location.search);
        const noteId = urlParams.get('note');
        if (noteId) {
            selectNote(noteId);
        }
    });

    const thread = document.getElementById('thread');
    if (window.CURRENT_NOTE) {
        updateActiveNoteVisibilityUI(window.CURRENT_NOTE);
        renderAll();
        setTimeout(() => {
            if (thread) thread.scrollTop = thread.scrollHeight;
        }, 100);
    } else {
        renderAll();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootWorkspace);
} else {
    bootWorkspace();
}
