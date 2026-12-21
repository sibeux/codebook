@if($currentProject)
{{-- ===== PANE 2: STATUS BOARD ===== --}}
<section class="pane-list">
    <div class="pane-header board-header">
        <span class="pane-header-title">
            Board
            @if($currentProject)
                <span class="pane-header-subtitle">/ {{ $currentProject->name }}</span>
            @endif
        </span>
        <div class="board-header-actions">
            <div class="board-sort-control">
                <button class="board-sort-button" id="todo-sort-button" type="button" aria-haspopup="menu" aria-expanded="false" onclick="toggleTodoSortMenu(event, this)">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4"/></svg>
                    <span>Sort</span><span class="board-sort-current-label" id="todo-sort-current-label">Manual</span>
                </button>
                <div class="board-sort-menu" id="todo-sort-menu" role="menu" aria-label="Sort cards" hidden>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="manual" aria-checked="true" onclick="setTodoCardSort(event, 'manual')">Manual order</button>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="priority" aria-checked="false" onclick="setTodoCardSort(event, 'priority')">Priority (highest first)</button>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="created_desc" aria-checked="false" onclick="setTodoCardSort(event, 'created_desc')">Created (newest first)</button>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="created_asc" aria-checked="false" onclick="setTodoCardSort(event, 'created_asc')">Created (oldest first)</button>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="updated_desc" aria-checked="false" onclick="setTodoCardSort(event, 'updated_desc')">Modified (newest first)</button>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="updated_asc" aria-checked="false" onclick="setTodoCardSort(event, 'updated_asc')">Modified (oldest first)</button>
                    <button class="board-sort-option" type="button" role="menuitemradio" data-sort="title_asc" aria-checked="false" onclick="setTodoCardSort(event, 'title_asc')">Title (A to Z)</button>
                </div>
            </div>
            <button class="board-sort-button" id="todo-tags-button" type="button" onclick="openManageTagsModal()" title="Create or manage tags">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><circle cx="7" cy="7" r="1.2"/></svg>
                <span>Tags</span>
            </button>
            <button class="primary-btn" onclick="openNewListModal()" style="height:30px;padding:0 11px;font-size:11.5px;">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Add list
            </button>
        </div>
    </div>

    <div class="board-scroll" id="task-list-container" ondragover="allowTodoListDrop(event)" ondragleave="leaveTodoListDrop(event)" ondrop="dropTodoList(event)">
        @foreach($todoLists as $column)
            @php $columnTodos = $todos->where('todo_list_id', $column->id); @endphp
            <section class="board-column" data-list-id="{{ $column->id }}" data-status="{{ $column->system_status ?? '' }}" ondragover="allowTodoDrop(event)" ondragleave="leaveTodoDrop(event)" ondrop="dropTodoCard(event, {{ $column->id }})" aria-label="{{ $column->name }} list">
                <header class="board-column-header" draggable="true" ondragstart="startTodoListDrag(event, {{ $column->id }})" ondragend="endTodoListDrag(event)" title="Drag to reorder list">
                    <span class="board-column-dot" style="background:{{ $column->color }};"></span>
                    <span class="board-column-title" id="todo-list-title-{{ $column->id }}" role="button" tabindex="0" aria-label="Edit {{ $column->name }} list name" onclick="editTodoListName(event, {{ $column->id }})" onkeydown="editTodoListName(event, {{ $column->id }})">{{ $column->name }}</span>
                    <input class="board-column-title-input" id="todo-list-title-input-{{ $column->id }}" type="text" maxlength="80" value="{{ $column->name }}" aria-label="New list name" style="display:none;" onblur="saveTodoListName({{ $column->id }})" onkeydown="handleTodoListNameKeydown(event)">
                    <span class="board-column-count">{{ $columnTodos->count() }}</span>
                    <button class="board-column-add" type="button" onclick="openNewTaskModal({{ $column->id }})" aria-label="Add card to {{ $column->name }}">+</button>
                    <div class="board-column-menu">
                        <button class="board-list-menu-toggle" type="button" aria-label="More options for {{ $column->name }} list" aria-haspopup="menu" aria-expanded="false" onclick="toggleTodoListMenu(event, this)">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="12" cy="19" r="1.8"></circle></svg>
                        </button>
                        <div class="board-list-menu" role="menu" aria-label="List options for {{ $column->name }}" hidden>
                            <button class="board-list-menu-item" type="button" role="menuitem" onclick="deleteTodoList({{ $column->id }})" @if($columnTodos->isNotEmpty()) disabled title="Move or delete all cards first" @endif>Delete list</button>
                        </div>
                    </div>
                </header>
                <div class="board-column-cards">
                    @forelse($columnTodos as $t)
                        @include('todos.slices.board.card', ['t' => $t, 'column' => $column])
                    @empty
                        <div class="board-column-empty">Drop a card here</div>
                    @endforelse
                </div>
            </section>
        @endforeach
    </div>
</section>
@else
<main class="pane-list project-picker" aria-labelledby="project-picker-title">
    <div class="project-picker-card">
        <div class="project-picker-icon" aria-hidden="true">
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4l2 2h7A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><path d="M3 10h18"/></svg>
        </div>
        @if($projects->isNotEmpty())
            <h2 id="project-picker-title">{{ $currentWorkspace->name }}</h2>
            <p>Pilih proyek di workspace ini untuk melihat daftar dan kartu.</p>
        @else
            <h2 id="project-picker-title">Mulai di {{ $currentWorkspace->name }}</h2>
            <p>Buat proyek untuk mengatur daftar dan kartu di workspace ini.</p>
        @endif
        <button type="button" class="primary-btn" onclick="openNewProjectModal({{ $currentWorkspaceId }})" style="margin-top:20px;">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Buat proyek
        </button>
    </div>
</main>
@endif
