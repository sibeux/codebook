@extends('layouts.app')

@section('title', $activeNote ? $activeNote->title : 'Workspace')

@section('content')
@include('layouts.header', ['showSidebarToggle' => true])

<main>
    <!-- Floating toggle button to reopen sidebar when collapsed -->
    <button type="button" class="sidebar-floating-toggle" id="sidebar-floating-toggle" title="Buka Sidebar (Ctrl+B)" aria-label="Buka Sidebar">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
    </button>

    <!-- Sidebar: Directory Explorer -->
    <aside id="sidebar">
        <div class="sidebar-header">
            <div class="sidebar-title-row">
                <span class="sidebar-title">Direktori</span>
                <div class="sidebar-header-tools">
                    <button type="button" class="sidebar-tool-btn" onclick="expandAllFolders()" title="Buka Semua Folder" aria-label="Buka Semua Folder">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="7 13 12 18 17 13"></polyline>
                            <polyline points="7 6 12 11 17 6"></polyline>
                        </svg>
                    </button>
                    <button type="button" class="sidebar-tool-btn" onclick="collapseAllFolders()" title="Tutup Semua Folder" aria-label="Tutup Semua Folder">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="17 11 12 6 7 11"></polyline>
                            <polyline points="17 18 12 13 7 18"></polyline>
                        </svg>
                    </button>
                    <button type="button" class="sidebar-tool-btn sidebar-close-btn" id="sidebar-close-btn" title="Tutup / Minimize Sidebar (Ctrl+B)" aria-label="Tutup Sidebar">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="15 18 9 12 15 6"></polyline>
                        </svg>
                    </button>
                </div>
            </div>

            <div class="sidebar-create-actions">
                <button type="button" class="sidebar-btn-create primary" onclick="openNewNoteModal()" title="Buat Catatan Baru">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    <span>Catatan</span>
                </button>
                <button type="button" class="sidebar-btn-create secondary" onclick="openNewFolderModal()" title="Buat Folder Baru">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                        <line x1="12" y1="11" x2="12" y2="17"></line>
                        <line x1="9" y1="14" x2="15" y2="14"></line>
                    </svg>
                    <span>Folder</span>
                </button>
            </div>

            <div class="sidebar-search">
                <svg class="search-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input type="text" id="tree-search" placeholder="Cari folder atau catatan..." onkeyup="filterTree(this.value)" autocomplete="off" spellcheck="false">
                <button type="button" class="search-clear-btn" id="search-clear-btn" title="Hapus pencarian" onclick="clearSearch()" style="display:none;" aria-label="Hapus pencarian">&times;</button>
            </div>
        </div>

        <div class="sidebar-tree" id="sidebar-tree">
            {{-- Folders --}}
            <div class="folders-container" id="folders-container">
                @foreach ($folders as $folder)
                    @include('workspace.partials.folder_tree_item', ['folder' => $folder, 'activeNote' => $activeNote, 'depth' => 1])
                @endforeach
            </div>

            {{-- Root Notes (Notes without a folder) --}}
            <div class="root-notes-section" id="root-notes-section" @style(['display:none' => $rootNotes->count() === 0])>
                <div class="root-notes-header" style="font-size:11px;color:var(--muted);font-weight:600;padding:8px 6px 4px;text-transform:uppercase;letter-spacing:0.5px;">
                    Catatan Utama
                </div>
                <div class="root-notes-container" id="root-notes-container">
                    @foreach ($rootNotes as $note)
                        <a href="{{ route('workspace', ['note' => $note->id]) }}" 
                           class="tree-note {{ $activeNote && $activeNote->id === $note->id ? 'active' : '' }}" 
                           draggable="true"
                           data-note-id="{{ $note->id }}"
                           data-is-pinned="{{ (int) $note->is_pinned }}"
                           onclick="selectNote(Number(this.dataset.noteId), event)">
                            <div class="tree-label">
                                <span class="tree-icon">&#128221;</span>
                                <span class="note-title-text">{{ $note->title }}</span>
                                <span class="tree-pinned-indicator" title="Catatan disematkan" aria-label="Catatan disematkan" @if(!$note->is_pinned) hidden @endif>&#128204;</span>
                                <span class="note-public-icon" id="tree-note-public-{{ $note->id }}" title="Catatan Publik" @style(['font-size:10px', 'margin-left:4px', 'opacity:0.8', 'display:none' => !$note->is_public])>&#127760;</span>
                            </div>
                            <div class="item-actions" onclick="event.preventDefault(); event.stopPropagation()">
                                <button type="button" class="mini-btn pin-toggle-btn {{ $note->is_pinned ? 'is-active' : '' }}" title="{{ $note->is_pinned ? 'Lepas pin catatan' : 'Pin catatan' }}" aria-label="{{ $note->is_pinned ? 'Lepas pin catatan' : 'Pin catatan' }}" aria-pressed="{{ $note->is_pinned ? 'true' : 'false' }}" onclick="toggleNotePinned(Number(this.closest('.tree-note').dataset.noteId), event)">&#128204;</button>
                                <button class="mini-btn danger" title="Hapus Catatan" onclick="deleteNote(Number(this.closest('.tree-note').dataset.noteId))">&times;</button>
                            </div>
                        </a>
                    @endforeach
                </div>
            </div>

            {{-- Root Drop Zone (appears when dragging to drop item back to root level) --}}
            <div class="root-dropzone" id="root-dropzone" title="Tarik ke sini untuk memindahkan ke tingkat terluar (tanpa folder)">
                <span>&darr; Lepas di sini untuk pindah ke Root</span>
            </div>

            @if ($folders->count() === 0 && $rootNotes->count() === 0)
                <div style="padding:20px 10px;text-align:center;color:var(--muted);font-size:12px;" id="no-items-notice">
                    Belum ada folder atau catatan. Klik tombol <strong>+ Note</strong> untuk mulai.
                </div>
            @endif
        </div>
    </aside>

    <!-- Center: Chat-like Markdown Thread -->
    <div class="thread-container" id="thread-container">
        <div class="thread-loading-bar" id="thread-loading-bar"></div>

        <div id="thread">
            <div class="empty-state" id="no-note-state" @style(['display:none' => (bool) $activeNote])>
                <div class="glyph">&gt;_</div>
                <p>Pilih catatan di sebelah kiri untuk melihat chat, atau buat catatan baru.</p>
                <button class="icon-btn btn-primary" onclick="openNewNoteModal()" style="margin:16px auto 0;">&#43; Buat Catatan Baru</button>
            </div>

            <div class="empty-state" id="empty-state" @style(['display:block' => $activeNote && $activeNote->messages->count() === 0, 'display:none' => !($activeNote && $activeNote->messages->count() === 0)])>
                <div class="glyph">&gt;_</div>
                <p id="empty-state-text">Belum ada pesan di catatan <strong>"{{ $activeNote ? $activeNote->title : '' }}"</strong>. Tulis markdown di panel kanan, pilih pengirim, lalu kirim untuk melihat hasil render chat bubble.</p>
            </div>
        </div>

        <button type="button" class="thread-scroll-top" id="thread-scroll-top" aria-label="Kembali ke pesan paling atas" title="Ke pesan paling atas" hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/><path d="M12 9v12"/></svg>
        </button>

        <div class="thread-loader-overlay" id="thread-loader-overlay" aria-live="polite">
            <div class="thread-loader-content">
                <div class="thread-loader-spinner"></div>
                <span class="thread-loader-text">Membuka catatan...</span>
            </div>
        </div>
    </div>

    <!-- Right Panel: Composer & Controls (SPA persistent) -->
    <div id="composer" @style(['display:flex' => (bool) $activeNote, 'display:none' => !$activeNote])>
        <div class="panel-block">
            <div class="panel-label">Judul Catatan</div>
            <textarea id="note-title-input" class="note-title-input" rows="1" maxlength="255" placeholder="Nama Catatan..." title="Enter untuk simpan &middot; Esc untuk batal" oninput="onNoteTitleInput(this.value)">{{ $activeNote ? $activeNote->title : '' }}</textarea>
            <div class="title-edit-hint" style="font-size:11px;color:var(--muted);display:flex;justify-content:space-between;align-items:center;padding:0 2px;">
                <span>Enter simpan &middot; Esc batal</span>
                <span id="title-char-count" style="font-variant-numeric: tabular-nums;">{{ $activeNote ? mb_strlen($activeNote->title) : 0 }}/255</span>
            </div>
        </div>

        <div class="panel-block">
            <div class="panel-label">Pengirim</div>
            <div class="sender-toggle">
                <button type="button" class="active me" data-sender="me">Me</button>
                <button type="button" class="other" data-sender="other">Other</button>
            </div>
        </div>

        <div class="panel-block" style="flex:1;min-height:0;">
            <div class="message-editor-heading">
                <div class="panel-label">Pesan Markdown</div>
                <div class="message-mode-toggle" role="group" aria-label="Mode editor pesan">
                    <button type="button" class="active" data-message-mode="write" aria-pressed="true">Tulis</button>
                    <button type="button" data-message-mode="preview" aria-pressed="false">Preview</button>
                </div>
            </div>
            <textarea id="msg-input" placeholder="Tulis markdown di sini... (# heading, **bold**, - list, ```kode```, dsb)"></textarea>
            <div id="message-preview" class="message-preview" aria-label="Preview chat" aria-live="polite" hidden></div>
            <button id="send-btn">Kirim</button>
            <div class="hint">Ctrl / Cmd + Enter untuk kirim &middot; Auto-saved ke database &middot; Format Markdown penuh</div>
        </div>

        <div class="panel-block">
            <div class="panel-label">Ukuran Font Chat</div>
            <div class="font-slider-row">
                <input type="range" id="font-size" min="12" max="20" step="0.5" value="14.5">
                <span id="font-size-out">14.5px</span>
            </div>
        </div>

        <div class="panel-block" style="flex-direction:row;gap:8px;">
            <button class="icon-btn" id="share-note-btn" style="flex:1;justify-content:center;gap:6px;" onclick="openShareModal()" title="Bagikan Catatan">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="18" cy="5" r="3"></circle>
                    <circle cx="6" cy="12" r="3"></circle>
                    <circle cx="18" cy="19" r="3"></circle>
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
                <span>Bagikan</span>
                <span id="active-note-visibility-badge" @style([
                    'font-size:10px',
                    'padding:1px 6px',
                    'border-radius:10px',
                    'background:rgba(34,197,94,0.18)' => $activeNote && $activeNote->is_public,
                    'background:var(--panel-2)' => !($activeNote && $activeNote->is_public),
                    'color:#22c55e' => $activeNote && $activeNote->is_public,
                    'color:var(--muted)' => !($activeNote && $activeNote->is_public),
                    'border:1px solid rgba(34,197,94,0.3)' => $activeNote && $activeNote->is_public,
                    'border:1px solid var(--border)' => !($activeNote && $activeNote->is_public),
                ])>
                    {{ ($activeNote && $activeNote->is_public) ? 'Publik' : 'Pribadi' }}
                </span>
            </button>
            <button class="icon-btn" id="clear-btn" style="justify-content:center;gap:6px;" onclick="clearCurrentNoteMessages()" title="Kosongkan semua pesan di catatan ini">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"></path>
                    <path d="M22 21H7"></path>
                    <path d="m5 11 9 9"></path>
                </svg>
                <span>Kosongkan Chat</span>
            </button>
        </div>
    </div>
</main>

<!-- Modal: Rename Folder -->
<div class="modal-overlay" id="renameFolderModal" role="dialog" aria-modal="true" aria-labelledby="rename-folder-modal-title">
    <div class="modal">
        <div class="choice-modal-header">
            <h3 class="modal-title" id="rename-folder-modal-title">Ubah Nama Folder</h3>
            <button type="button" class="mini-btn" onclick="closeModal('renameFolderModal')" title="Tutup" aria-label="Tutup" style="font-size:16px;padding:2px 6px;">&times;</button>
        </div>
        <form id="renameFolderForm" onsubmit="submitRenameFolder(event)">
            <input type="hidden" id="rename-folder-id">
            <div class="form-group" style="margin-bottom:12px;">
                <label for="rename-folder-name-input" style="font-size:11px;color:var(--muted);text-transform:uppercase;">Nama Folder</label>
                <input type="text" id="rename-folder-name-input" class="modal-input" required maxlength="255" placeholder="Nama folder...">
            </div>
            <div class="modal-actions">
                <button type="button" class="icon-btn" onclick="closeModal('renameFolderModal')">Batal</button>
                <button type="submit" class="icon-btn btn-primary" id="rename-folder-submit">Simpan Nama</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal: New Folder -->
<div class="modal-overlay" id="newFolderModal">
    <div class="modal">
        <h3 class="modal-title" id="folder-modal-title">Folder Baru</h3>
        <form id="newFolderForm" onsubmit="submitNewFolder(event)">
            <input type="hidden" id="folder-parent-id" name="parent_id" value="">
            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-size:11px;color:var(--muted);text-transform:uppercase;">Lokasi / Folder Induk</label>
                <select id="folder-parent-select" class="modal-input" style="background:var(--panel-2);" onchange="document.getElementById('folder-parent-id').value = this.value">
                    <option value="">-- Tingkat Utama (Root) --</option>
                    @foreach ($flatFolderTree as $f)
                        <option value="{{ $f->id }}" {{ $f->depth >= 10 ? 'disabled' : '' }} data-depth="{{ $f->depth }}" data-folder-name="{{ $f->name }}">
                            {!! str_repeat('&nbsp;&nbsp;&nbsp;', $f->depth - 1) !!}{{ $f->depth > 1 ? '└─ ' : '' }}{{ $f->name }}{{ $f->depth >= 10 ? ' (Maksimal level 10)' : '' }}
                        </option>
                    @endforeach
                </select>
            </div>
            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-size:11px;color:var(--muted);text-transform:uppercase;">Nama Folder</label>
                <input type="text" id="folder-name-input" class="modal-input" required placeholder="Contoh: Projek Laravel, Dokumentasi API...">
            </div>
            <div class="modal-actions">
                <button type="button" class="icon-btn" onclick="closeModal('newFolderModal')">Batal</button>
                <button type="submit" class="icon-btn btn-primary">Buat Folder</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal: New Note -->
<div class="modal-overlay" id="newNoteModal">
    <div class="modal">
        <h3 class="modal-title">Catatan Baru</h3>
        <form id="newNoteForm" onsubmit="submitNewNote(event)">
            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-size:11px;color:var(--muted);text-transform:uppercase;">Judul Catatan</label>
                <input type="text" id="note-title-modal-input" class="modal-input" required maxlength="255" placeholder="Contoh: Diskusi Fitur Chat, Snippet Auth...">
            </div>
            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-size:11px;color:var(--muted);text-transform:uppercase;">Visibilitas</label>
                <select id="note-is-public-select" class="modal-input" style="background:var(--panel-2);">
                    <option value="0">&#128274; Pribadi (Hanya Anda yang dapat melihat)</option>
                    <option value="1">&#127760; Publik (Dapat dilihat siapa saja dengan tautan)</option>
                </select>
            </div>
            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-size:11px;color:var(--muted);text-transform:uppercase;">Folder (Opsional)</label>
                <select id="note-folder-select" class="modal-input" style="background:var(--panel-2);">
                    <option value="">-- Tanpa Folder (Catatan Utama) --</option>
                    @foreach ($flatFolderTree as $f)
                        <option value="{{ $f->id }}" data-folder-name="{{ $f->name }}">
                            {!! str_repeat('&nbsp;&nbsp;&nbsp;', $f->depth - 1) !!}{{ $f->depth > 1 ? '└─ ' : '' }}{{ $f->name }}
                        </option>
                    @endforeach
                </select>
            </div>
            <div class="modal-actions">
                <button type="button" class="icon-btn" onclick="closeModal('newNoteModal')">Batal</button>
                <button type="submit" class="icon-btn btn-primary">Buat Catatan</button>
            </div>
        </form>
    </div>
</div>

@include('workspace.partials.share_modal')
@include('workspace.partials.confirm_modal')
@include('workspace.partials.folder_choice_modal')

@php
    $workspaceConfig = [
        'currentNote' => $activeNote,
        'initialMessages' => $activeNote ? $activeNote->messages : [],
    ];
@endphp
<script id="workspace-config" type="application/json">@json($workspaceConfig)</script>

@vite(['resources/js/workspace/index.js'])
@endsection

