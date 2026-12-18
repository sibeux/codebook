import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { closeTodoProjectMenus } from './menus.js';
import { refreshTodoShell } from './shell.js';
import { csrfToken, todoRoutes, todoState } from './state.js';

export function openNewWorkspaceModal() {
    document.getElementById('workspace-modal-title').textContent = 'New Workspace';
    document.getElementById('workspace-id-input').value = '';
    document.getElementById('workspace-name-input').value = '';
    document.getElementById('workspace-submit-button').textContent = 'Create workspace';
    document.getElementById('modal-workspace').style.display = 'flex';
    document.getElementById('workspace-name-input').focus();
}

export function openEditWorkspaceModal(button) {
    closeTodoProjectMenus();
    document.getElementById('workspace-modal-title').textContent = 'Rename Workspace';
    document.getElementById('workspace-id-input').value = button.dataset.workspaceId;
    document.getElementById('workspace-name-input').value = button.dataset.workspaceName;
    document.getElementById('workspace-submit-button').textContent = 'Save changes';
    document.getElementById('modal-workspace').style.display = 'flex';
    document.getElementById('workspace-name-input').focus();
    document.getElementById('workspace-name-input').select();
}

export function toggleWorkspaceProjects(button, workspaceId) {
    const projects = document.getElementById(`workspace-projects-${workspaceId}`);
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    projects.hidden = expanded;
}

export async function submitNewWorkspace() {
    const name = document.getElementById('workspace-name-input').value.trim();
    const workspaceId = Number(document.getElementById('workspace-id-input').value) || null;

    if (!name) {
        showToast('Nama workspace wajib diisi.');
        document.getElementById('workspace-name-input').focus();
        return;
    }

    try {
        const response = await todoRequest(workspaceId ? `/todos/workspaces/${workspaceId}` : todoRoutes.workspacesStore, {
            method: workspaceId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name }),
        });

        if (workspaceId) {
            await refreshTodoShell();
        } else {
            const payload = await response.json();
            await refreshTodoShell(`${todoRoutes.index}?workspace_id=${payload.workspace.id}`, { pushState: true });
        }
    } catch (error) {
        showToast(error.message);
    }
}

export async function deleteTodoWorkspace(button) {
    const workspaceId = Number(button.dataset.workspaceId);
    const workspaceName = button.dataset.workspaceName;
    closeTodoProjectMenus(true);

    if (Number(button.dataset.workspaceProjectCount) > 0) {
        showToast(`Pindahkan atau hapus semua proyek di workspace "${workspaceName}" sebelum menghapusnya.`);
        return;
    }

    const confirmed = await confirmTodoAction({
        title: 'Hapus workspace?',
        message: `Workspace "${workspaceName}" kosong dan akan dihapus.`,
        confirmLabel: 'Hapus workspace',
    });

    if (!confirmed) {
        return;
    }

    try {
        await todoRequest(`/todos/workspaces/${workspaceId}`, {
            method: 'DELETE',
            headers: { 'X-CSRF-TOKEN': csrfToken },
        });

        if (todoState.currentWorkspaceId === workspaceId) {
            await refreshTodoShell(todoRoutes.index, { pushState: true });
        } else {
            await refreshTodoShell();
        }

        showToast(`Workspace "${workspaceName}" berhasil dihapus.`);
    } catch (error) {
        showToast(error.message);
    }
}
