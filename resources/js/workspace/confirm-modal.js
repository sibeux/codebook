let activeConfirmCallback = null;

export function showConfirmModal(options = {}) {
    const {
        title = 'Konfirmasi Hapus',
        message = 'Apakah Anda yakin ingin menghapus item ini? Tindakan ini tidak dapat dibatalkan.',
        confirmText = 'Hapus',
        cancelText = 'Batal',
        danger = true,
    } = options;

    return new Promise((resolve) => {
        if (activeConfirmCallback) {
            activeConfirmCallback(false);
            activeConfirmCallback = null;
        }

        const modal = document.getElementById('confirmModal');
        if (!modal) {
            resolve(window.confirm(message));
            return;
        }

        const titleEl = document.getElementById('confirm-modal-title');
        const msgEl = document.getElementById('confirm-modal-message');
        const confirmBtn = document.getElementById('confirm-modal-confirm-btn');
        const cancelBtn = document.getElementById('confirm-modal-cancel-btn');

        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (confirmBtn) {
            confirmBtn.textContent = confirmText;
            confirmBtn.className = danger ? 'icon-btn btn-danger' : 'icon-btn btn-primary';
        }
        if (cancelBtn) cancelBtn.textContent = cancelText;

        function finish(result) {
            modal.classList.remove('active');
            confirmBtn.removeEventListener('click', onConfirm);
            cancelBtn.removeEventListener('click', onCancel);
            modal.removeEventListener('click', onOverlayClick);
            document.removeEventListener('keydown', onKeyDown);
            activeConfirmCallback = null;
            resolve(result);
        }

        function onConfirm() {
            finish(true);
        }

        function onCancel() {
            finish(false);
        }

        function onOverlayClick(e) {
            if (e.target === modal) {
                finish(false);
            }
        }

        function onKeyDown(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                finish(false);
            } else if (e.key === 'Enter' && document.activeElement !== cancelBtn) {
                e.preventDefault();
                finish(true);
            }
        }

        activeConfirmCallback = finish;

        confirmBtn.addEventListener('click', onConfirm);
        cancelBtn.addEventListener('click', onCancel);
        modal.addEventListener('click', onOverlayClick);
        document.addEventListener('keydown', onKeyDown);

        modal.classList.add('active');
        setTimeout(() => {
            if (cancelBtn) cancelBtn.focus();
        }, 50);
    });
}
