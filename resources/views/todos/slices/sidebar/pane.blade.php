{{-- ===== PANE 1: WORKSPACES AND PROJECTS ===== --}}
<aside class="pane-projects">
    <div class="pane-header">
        <span class="pane-header-title">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            Workspaces
        </span>
        <button class="pane-add-btn" onclick="openNewWorkspaceModal()" title="New workspace">+</button>
    </div>

    <div class="project-list-scroll">
        @foreach($workspaces as $workspace)
            <div class="workspace-group">
                <div class="workspace-group-header">
                    <a href="{{ route('todos.index', ['workspace_id' => $workspace->id]) }}" onclick="return navigateTodo(event, this)" class="workspace-link {{ $currentWorkspaceId === $workspace->id ? 'active' : '' }}" data-workspace-id="{{ $workspace->id }}">
                        <svg class="workspace-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>
                        <span class="project-link-name">{{ $workspace->name }}</span>
                        <span class="workspace-spinner" aria-hidden="true"></span>
                    </a>
                    <div class="project-actions">
                        <button class="project-menu-toggle" type="button" aria-label="Workspace options for {{ $workspace->name }}" aria-haspopup="menu" aria-expanded="false" onclick="toggleTodoProjectMenu(event, this)">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="19" cy="12" r="1.8"></circle></svg>
                        </button>
                        <div class="project-menu" role="menu" aria-label="Workspace options for {{ $workspace->name }}" hidden>
                            <button class="project-menu-item" type="button" role="menuitem" data-workspace-id="{{ $workspace->id }}" data-workspace-name="{{ $workspace->name }}" onclick="openEditWorkspaceModal(this)">Rename workspace</button>
                            @unless($workspace->is_default)
                                <button class="project-menu-item danger" type="button" role="menuitem" data-workspace-id="{{ $workspace->id }}" data-workspace-name="{{ $workspace->name }}" data-workspace-project-count="{{ $workspace->projects->count() }}" onclick="deleteTodoWorkspace(this)">Delete workspace</button>
                            @endunless
                        </div>
                    </div>
                    <button class="workspace-toggle" type="button" aria-label="Show projects in {{ $workspace->name }}" aria-expanded="{{ $currentWorkspaceId === $workspace->id ? 'true' : 'false' }}" onclick="toggleWorkspaceProjects(this, {{ $workspace->id }})"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
                </div>
                <div class="workspace-projects" id="workspace-projects-{{ $workspace->id }}" {{ $currentWorkspaceId === $workspace->id ? '' : 'hidden' }}>
                    @foreach($workspace->projects as $p)
                        <div class="project-row">
                            <a href="{{ route('todos.index', ['workspace_id' => $workspace->id, 'project_id' => $p->id, 'status' => request('status')]) }}" onclick="return navigateTodo(event, this)" class="project-link {{ $currentProject?->id === $p->id ? 'active' : '' }}" data-project-id="{{ $p->id }}" data-workspace-id="{{ $workspace->id }}">
                                <span class="project-link-left">
                                    <span class="project-dot" style="background:{{ $p->color }};"></span>
                                    <span class="project-link-name">{{ $p->name }}</span>
                                </span>
                                <span class="project-count-badge project-pending-count" data-project-id="{{ $p->id }}" data-pending-count="{{ $p->pending_count }}" style="{{ $p->pending_count > 0 ? '' : 'display:none;' }}">{{ $p->pending_count }}</span>
                                <span class="workspace-spinner" aria-hidden="true"></span>
                            </a>
                            <div class="project-actions">
                                <button class="project-menu-toggle" type="button" aria-label="Project options for {{ $p->name }}" aria-haspopup="menu" aria-expanded="false" onclick="toggleTodoProjectMenu(event, this)">
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="19" cy="12" r="1.8"></circle></svg>
                                </button>
                                <div class="project-menu" role="menu" aria-label="Project options for {{ $p->name }}" hidden>
                                    <button class="project-menu-item" type="button" role="menuitem" data-project-id="{{ $p->id }}" data-project-name="{{ $p->name }}" data-project-color="{{ $p->color }}" data-workspace-id="{{ $workspace->id }}" onclick="openEditProjectModal(this)">Edit project</button>
                                    <button class="project-menu-item danger" type="button" role="menuitem" data-project-id="{{ $p->id }}" data-project-name="{{ $p->name }}" data-project-card-count="{{ $p->todos_count }}" data-workspace-id="{{ $workspace->id }}" onclick="deleteTodoProject(this)">Delete project</button>
                                </div>
                            </div>
                        </div>
                    @endforeach
                    <button class="workspace-create-project" type="button" onclick="openNewProjectModal({{ $workspace->id }})">+ New project</button>
                </div>
            </div>
        @endforeach
    </div>
</aside>
