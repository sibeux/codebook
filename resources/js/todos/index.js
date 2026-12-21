import { hasPendingConfirm, initInitialTodoLoading, resolveTodoAction, showToast } from './api.js';
import { allowTodoDrop, allowTodoListDrop, dropTodoCard, dropTodoList, endTodoDrag, endTodoListDrag, leaveTodoDrop, leaveTodoListDrop, registerSyncPinnedHook, startTodoDrag, startTodoListDrag } from './board-dnd.js';
import { handleTodoColorPlaneKeydown, moveTodoColorPick, startTodoColorPick, updateTodoColorHue, updateTodoCustomColor } from './color-picker.js';
import { cancelThreadNoteEdit, copyToClipboard, deleteItem, editThreadNote, handleNewThreadKeydown, handleThreadNoteKeydown, initCommentEvents, openNewCommandModal, postThreadNote, saveThreadNote, submitNewCommand } from './items.js';
import { applyBoardColumnColors, deleteTodoList, editTodoListName, handleTodoListNameKeydown, openEditListModal, openNewListModal, saveTodoListName, submitNewList } from './lists.js';
import { applyTodoCardSort, closeTodoListMenus, closeTodoProjectMenus, closeTodoSortMenu, loadTodoCardSort, setTodoCardSort, toggleTodoListMenu, toggleTodoProjectMenu, toggleTodoSortMenu } from './menus.js';
import { closeTaskPriorityPopup, initPriorityPopup, openTaskPriorityPopup, selectTaskPriority } from './priority-popup.js';
import { deleteTodoProject, openEditProjectModal, openNewProjectModal, submitNewProject } from './projects.js';
import { closeModals, closeTaskModal, navigateTodo, refreshTodoShell, registerAfterShellRefresh } from './shell.js';
import { todoIndexPath, todoState } from './state.js';
import { bindTodoDescEditor, bindTodoTitleEditor, cancelTaskDescEdit, cancelTaskTitleEdit, formatThreadEntryTimes, formatTodoTimestampDetails, saveTaskDesc, saveTaskTitle, startTaskDescEdit, startTaskTitleEdit } from './task-detail.js';
import { deleteActiveTask, initNewTaskTitleInput, openNewTaskModal, restoreNewTodoDraft, submitNewTask, syncTaskPinnedControls, toggleTaskDone, toggleTaskPinned, updateTaskList } from './tasks.js';
import { closeTagModalIfReturning, closeTaskTagPicker, deleteTodoTag, editTodoTag, openManageTagsModal, quickCreateAndAttachTag, resetTagForm, submitTodoTag, toggleTaskTag, toggleTaskTagPicker } from './tags.js';
import { deleteTodoWorkspace, openEditWorkspaceModal, openNewWorkspaceModal, submitNewWorkspace, toggleWorkspaceProjects } from './workspaces.js';

// Expose handlers used by inline Blade attributes
Object.assign(window, {
    openTaskPriorityPopup,
    closeTaskPriorityPopup,
    selectTaskPriority,
    resolveTodoAction,
    toggleTodoListMenu,
    toggleTodoProjectMenu,
    toggleTodoSortMenu,
    setTodoCardSort,
    navigateTodo,
    closeTaskModal,
    closeModals,
    openNewWorkspaceModal,
    openEditWorkspaceModal,
    toggleWorkspaceProjects,
    submitNewWorkspace,
    deleteTodoWorkspace,
    openNewProjectModal,
    openEditProjectModal,
    submitNewProject,
    deleteTodoProject,
    openNewListModal,
    openEditListModal,
    submitNewList,
    openManageTagsModal,
    closeTagModalIfReturning,
    resetTagForm,
    editTodoTag,
    submitTodoTag,
    deleteTodoTag,
    toggleTaskTagPicker,
    closeTaskTagPicker,
    toggleTaskTag,
    quickCreateAndAttachTag,
    editTodoListName,
    handleTodoListNameKeydown,
    saveTodoListName,
    deleteTodoList,
    startTodoColorPick,
    moveTodoColorPick,
    handleTodoColorPlaneKeydown,
    updateTodoColorHue,
    updateTodoCustomColor,
    openNewTaskModal,
    submitNewTask,
    toggleTaskDone,
    toggleTaskPinned,
    updateTaskList,
    deleteActiveTask,
    startTodoDrag,
    endTodoDrag,
    allowTodoDrop,
    leaveTodoDrop,
    dropTodoCard,
    startTodoListDrag,
    endTodoListDrag,
    allowTodoListDrop,
    leaveTodoListDrop,
    dropTodoList,
    startTaskTitleEdit,
    cancelTaskTitleEdit,
    saveTaskTitle,
    startTaskDescEdit,
    cancelTaskDescEdit,
    saveTaskDesc,
    openNewCommandModal,
    submitNewCommand,
    handleNewThreadKeydown,
    postThreadNote,
    editThreadNote,
    cancelThreadNoteEdit,
    handleThreadNoteKeydown,
    saveThreadNote,
    deleteItem,
    copyToClipboard,
});

// Wire cross-slice hooks
registerSyncPinnedHook(syncTaskPinnedControls);
registerAfterShellRefresh((nextShell) => {
    bindTodoTitleEditor();
    bindTodoDescEditor();
    formatThreadEntryTimes(nextShell);
    formatTodoTimestampDetails(nextShell);
    applyBoardColumnColors(nextShell);
});

// Initialize page features
initInitialTodoLoading();
initPriorityPopup();
initNewTaskTitleInput();
initCommentEvents();
bindTodoTitleEditor();
bindTodoDescEditor();
formatThreadEntryTimes();
formatTodoTimestampDetails();
applyBoardColumnColors();
todoState.todoCardSort = loadTodoCardSort();
applyTodoCardSort();
restoreNewTodoDraft();

// Global modal & navigation listeners
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        if (hasPendingConfirm()) {
            event.preventDefault();
            resolveTodoAction(false);
            return;
        }

        closeModals();
        closeTodoListMenus(true);
        closeTodoProjectMenus(true);
        closeTaskTagPicker();
        return;
    }

    if (event.key === 'Tab' && hasPendingConfirm()) {
        const modal = document.getElementById('todo-confirm-modal');
        const cancelButton = document.getElementById('todo-confirm-cancel');
        const submitButton = document.getElementById('todo-confirm-submit');

        if (event.shiftKey && (document.activeElement === cancelButton || !modal.contains(document.activeElement))) {
            event.preventDefault();
            submitButton.focus();
        } else if (!event.shiftKey && (document.activeElement === submitButton || !modal.contains(document.activeElement))) {
            event.preventDefault();
            cancelButton.focus();
        }
    }
});

document.addEventListener('click', (event) => {
    if (!event.target.closest('.board-sort-control')) {
        closeTodoSortMenu();
    }

    if (!event.target.closest('.board-column-menu')) {
        closeTodoListMenus();
    }

    if (!event.target.closest('.project-actions')) {
        closeTodoProjectMenus();
    }

    if (!event.target.closest('.ws-tag-picker-wrap')) {
        closeTaskTagPicker();
    }

    if (event.target.classList?.contains('todo-modal-overlay')) {
        closeModals();
    }

    const link = event.target.closest('a');

    if (!link || !link.closest('.todo-shell') || event.defaultPrevented || event.button !== 0) {
        return;
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
    }

    const url = new URL(link.href, window.location.href);

    if (url.origin !== window.location.origin || url.pathname !== todoIndexPath) {
        return;
    }

    event.preventDefault();
    closeModals();

    const optimisticCard = link.closest('.board-task-card[data-optimistic="1"]');
    if (optimisticCard?._createPromise) {
        optimisticCard._createPromise.then((createdTodo) => {
            if (createdTodo?.id) {
                const nextUrl = new URL(url.href);
                nextUrl.searchParams.set('active', String(createdTodo.id));
                refreshTodoShell(nextUrl.href, { pushState: true }).catch((error) => showToast(error.message));
            }
        });
        return;
    }

    refreshTodoShell(url.href, { pushState: true }).catch((error) => showToast(error.message));
});

document.addEventListener('keydown', (event) => {
    const dialog = document.getElementById('task-workspace-container');

    if (!dialog || !document.querySelector('.todo-shell.card-modal-open') || event.target.closest?.('.todo-modal-overlay, #task-priority-popup')) {
        return;
    }

    if (event.key === 'Escape') {
        if (event.target.id !== 'ws-task-title-input' && event.target.id !== 'ws-task-desc-input') {
            closeTaskModal();
        }
        return;
    }

    if (event.key === 'Tab') {
        const focusableElements = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
        const firstElement = focusableElements[0];
        const lastElement = focusableElements.at(-1);

        if (event.shiftKey && (document.activeElement === firstElement || !dialog.contains(document.activeElement))) {
            event.preventDefault();
            lastElement?.focus();
        } else if (!event.shiftKey && (document.activeElement === lastElement || !dialog.contains(document.activeElement))) {
            event.preventDefault();
            firstElement?.focus();
        }
    }
});

window.addEventListener('popstate', () => {
    refreshTodoShell(window.location.href).catch((error) => showToast(error.message));
});
