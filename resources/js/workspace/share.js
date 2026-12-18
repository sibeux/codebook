import { showConfirmModal } from './confirm-modal.js';
import { getCsrfToken } from './state.js';

export function updateActiveNoteVisibilityUI(note) {
    if (!note) return;
    const badge = document.getElementById('active-note-visibility-badge');
    if (badge) {
        if (note.is_public) {
            badge.textContent = 'Publik';
            badge.style.background = 'rgba(34,197,94,0.18)';
            badge.style.color = '#22c55e';
            badge.style.borderColor = 'rgba(34,197,94,0.3)';
        } else {
            badge.textContent = 'Pribadi';
            badge.style.background = 'var(--panel-2)';
            badge.style.color = 'var(--muted)';
            badge.style.borderColor = 'var(--border)';
        }
    }

    const treeIcon = document.getElementById(`tree-note-public-${note.id}`);
    if (treeIcon) {
        treeIcon.style.display = note.is_public ? 'inline' : 'none';
    }
}

export function updateShareModalVisibilityUI(isPublic) {
    const privBtn = document.getElementById('share-visibility-private');
    const pubBtn = document.getElementById('share-visibility-public');
    const desc = document.getElementById('share-visibility-desc');

    if (isPublic) {
        if (pubBtn) {
            pubBtn.style.background = 'rgba(34,197,94,0.15)';
            pubBtn.style.color = '#22c55e';
            pubBtn.style.borderColor = 'rgba(34,197,94,0.35)';
            pubBtn.style.fontWeight = '600';
        }
        if (privBtn) {
            privBtn.style.background = 'var(--panel-2)';
            privBtn.style.color = 'var(--muted)';
            privBtn.style.borderColor = 'var(--border)';
            privBtn.style.fontWeight = 'normal';
        }
        if (desc) {
            desc.innerHTML = '<strong style="color:#22c55e;">&#127760; Publik:</strong> Siapa saja yang memiliki tautan ini dapat melihat seluruh catatan dan pesan tanpa perlu login.';
        }
    } else {
        if (privBtn) {
            privBtn.style.background = 'rgba(234,179,8,0.15)';
            privBtn.style.color = '#eab308';
            privBtn.style.borderColor = 'rgba(234,179,8,0.35)';
            privBtn.style.fontWeight = '600';
        }
        if (pubBtn) {
            pubBtn.style.background = 'var(--panel-2)';
            pubBtn.style.color = 'var(--muted)';
            pubBtn.style.borderColor = 'var(--border)';
            pubBtn.style.fontWeight = 'normal';
        }
        if (desc) {
            desc.innerHTML = '<strong style="color:#eab308;">&#128274; Pribadi:</strong> Hanya Anda yang dapat melihat catatan ini. Pengguna lain tanpa login atau akun lain tidak dapat melihatnya.';
        }
    }
}

export function openShareModal() {
    if (!window.CURRENT_NOTE) return;
    const note = window.CURRENT_NOTE;

    const titleEl = document.getElementById('share-modal-note-title');
    if (titleEl) titleEl.textContent = `Catatan: "${note.title}"`;

    const shareUrl = note.share_url || (`${window.location.origin}/share/${note.share_token || ''}`);
    const input = document.getElementById('share-url-input');
    if (input) input.value = shareUrl;

    const openLink = document.getElementById('open-share-link');
    if (openLink) openLink.href = shareUrl;

    updateShareModalVisibilityUI(note.is_public);

    const modal = document.getElementById('shareModal');
    if (modal) modal.classList.add('active');
}

export async function setNoteVisibility(isPublic) {
    if (!window.CURRENT_NOTE) return;
    const noteId = window.CURRENT_NOTE.id;

    updateShareModalVisibilityUI(isPublic);

    try {
        const res = await fetch(`/notes/${noteId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ is_public: isPublic }),
        });
        const data = await res.json();
        if (data.success && data.note) {
            window.CURRENT_NOTE.is_public = Boolean(isPublic);
            updateActiveNoteVisibilityUI(window.CURRENT_NOTE);
        } else {
            updateShareModalVisibilityUI(window.CURRENT_NOTE.is_public);
            alert('Gagal mengubah visibilitas catatan.');
        }
    } catch {
        updateShareModalVisibilityUI(window.CURRENT_NOTE.is_public);
        alert('Gagal mengubah visibilitas catatan.');
    }
}

export function copyShareUrl() {
    const input = document.getElementById('share-url-input');
    if (!input || !input.value) return;

    const copyBtnText = document.getElementById('copy-btn-text');

    function showDone() {
        if (copyBtnText) copyBtnText.textContent = '✓ Tersalin!';
        setTimeout(() => {
            if (copyBtnText) copyBtnText.textContent = 'Salin Tautan';
        }, 2000);
    }

    function fallback() {
        input.select();
        try {
            document.execCommand('copy');
            showDone();
        } catch {
            alert(`Silakan salin tautan secara manual: ${input.value}`);
        }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(input.value).then(showDone).catch(fallback);
    } else {
        fallback();
    }
}

export async function regenerateShareLink() {
    if (!window.CURRENT_NOTE) return;
    const noteId = window.CURRENT_NOTE.id;

    const confirmed = await showConfirmModal({
        title: 'Buat Ulang Tautan Share',
        message: 'Tautan lama akan langsung tidak berlaku dan diganti dengan tautan baru yang acak. Apakah Anda yakin?',
        confirmText: 'Buat Ulang',
        cancelText: 'Batal',
        danger: false,
    });

    if (!confirmed) return;

    try {
        const res = await fetch(`/notes/${noteId}/share-token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
        });
        const data = await res.json();
        if (data.success && data.share_url) {
            window.CURRENT_NOTE.share_token = data.share_token;
            window.CURRENT_NOTE.share_url = data.share_url;

            const input = document.getElementById('share-url-input');
            if (input) input.value = data.share_url;

            const openLink = document.getElementById('open-share-link');
            if (openLink) openLink.href = data.share_url;

            const copyBtnText = document.getElementById('copy-btn-text');
            if (copyBtnText) {
                copyBtnText.textContent = '✓ Tautan Baru Dibuat!';
                setTimeout(() => {
                    copyBtnText.textContent = 'Salin Tautan';
                }, 2000);
            }
        }
    } catch {
        alert('Gagal membuat ulang tautan share.');
    }
}
