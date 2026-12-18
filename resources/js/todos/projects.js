import { confirmTodoAction, showToast, todoRequest } from './api.js';
import { syncTodoColorPicker } from './color-picker.js';
import { closeTodoProjectMenus } from './menus.js';
import { closeModals, refreshTodoShell } from './shell.js';
import { csrfToken, todoRoutes, todoState } from './state.js';

export function openNewProjectModal(workspaceId = todoState.currentWorkspaceId) {
    document.getElementById('project-modal-title').textContent = 'New Project';
    document.getElementById('project-id-input').value = '';
    const wsSelect = document.getElementById('project-workspace-id');
    if (wsSelect) {
        wsSelect.value = String(workspaceId ?? todoState.currentWorkspaceId ?? wsSelect.options[0]?.value ?? '');
    }
    document.getElementById('project-name-input').value = '';
    syncTodoColorPicker('project', '#6366f1');
    document.getElementById('project-submit-button').textContent = 'Create Project';
    document.getElementById('modal-project').style.display = 'flex';
    document.getElementById('project-name-input').focus();
}

export function openEditProjectModal(button) {
    closeTodoProjectMenus();
    document.getElementById('project-modal-title').textContent = 'Edit Project';
    document.getElementById('project-id-input').value = button.dataset.projectId;
    const wsSelect = document.getElementById('project-workspace-id');
    if (wsSelect) {
        wsSelect.value = String(button.dataset.workspaceId);
    }
    document.getElementById('project-name-input').value = button.dataset.projectName;
    syncTodoColorPicker('project', button.dataset.projectColor);
    document.getElementById('project-submit-button').textContent = 'Save changes';
    document.getElementById('modal-project').style.display = 'flex';
    document.getElementById('project-name-input').focus();
    document.getElementById('project-name-input').select();
}

export async function submitNewProject() {
    const name = document.getElementById('project-name-input').value.trim();
    const customColorInput = document.getElementById('project-color-custom');
    if (!/^#[0-9a-f]{6}$/i.test(customColorInput.value.trim())) {
        customColorInput.setAttribute('aria-invalid', 'true');
        customColorInput.focus();
        showToast('Warna project harus berupa HEX 6 digit.');
        return;
    }
    const color = document.getElementById('project-color-input').value;
    const workspace_id = Number(document.getElementById('project-workspace-id').value) || todoState.currentWorkspaceId;
    const projectId = Number(document.getElementById('project-id-input').value) || null;
    if (!name) {
        showToast('Nama project wajib diisi.');
        return;
    }

    try {
        const response = await todoRequest(projectId ? `/todos/projects/${projectId}` : todoRoutes.projectsStore, {
            method: projectId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ name, color, workspace_id }),
        });

        const payload = await response.json();
        closeModals();

        if (projectId) {
            const targetWorkspaceId = payload.project?.workspace_id || workspace_id;
            const nextUrl = (todoState.currentProjectId === projectId)
                ? `${todoRoutes.index}?workspace_id=${targetWorkspaceId}&project_id=${projectId}`
                : (todoState.currentWorkspaceId ? `${todoRoutes.index}?workspace_id=${todoState.currentWorkspaceId}${todoState.currentProjectId ? `&project_id=${todoState.currentProjectId}` : ''}` : undefined);
            await refreshTodoShell(nextUrl, { pushState: true });
            showToast('Project berhasil diperbarui.');
        } else {
            await refreshTodoShell(`${todoRoutes.index}?workspace_id=${workspace_id}&project_id=${payload.project.id}`, { pushState: true });
            showToast('Project berhasil dibuat.');
        }
    } catch (error) {
        showToast(error.message);
    }
}

export async function deleteTodoProject(button) {
    const projectId = Number(button.dataset.projectId);
    const workspaceId = Number(button.dataset.workspaceId);
    const projectName = button.dataset.projectName;
    closeTodoProjectMenus(true);

    if (Number(button.dataset.projectCardCount) > 0) {
        showToast(`Hapus semua kartu di "${projectName}" sebelum menghapus proyek.`);
        return;
    }

    const confirmed = await confirmTodoAction({
        title: 'Hapus proyek?',
        message: `Proyek "${projectName}" kosong dan akan dihapus.`,
        confirmLabel: 'Hapus proyek',
    });

    if (!confirmed) {
        return;
    }

    try {
        await todoRequest(`/todos/projects/${projectId}`, {
            method: 'DELETE',
            headers: { 'X-CSRF-TOKEN': csrfToken },
        });

        if (todoState.currentProjectId === projectId) {
            await refreshTodoShell(`${todoRoutes.index}?workspace_id=${workspaceId}`, { pushState: true });
        } else {
            await refreshTodoShell();
        }
    } catch (error) {
        showToast(error.message);
    }
}

export function updateProjectPendingCount(projectId, wasDone, isDone) {
    if (!projectId || wasDone === isDone) {
        return;
    }

    const badge = document.querySelector(`.project-pending-count[data-project-id="${projectId}"]`);

    if (!badge) {
        return;
    }

    const currentCount = Number(badge.dataset.pendingCount || 0);
    const nextCount = Math.max(0, currentCount + (isDone ? -1 : 1));

    badge.dataset.pendingCount = String(nextCount);
    badge.textContent = String(nextCount);
    badge.style.display = nextCount > 0 ? 'inline-block' : 'none';
}
