{{-- Quick Commands --}}
<div class="ws-section">
    <div class="ws-section-header">
        <span class="ws-section-title">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
            Quick Commands
        </span>
        <button class="icon-btn" onclick="openNewCommandModal({{ $activeTodo->id }})" style="height:26px;padding:0 10px;font-size:11px;">
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Add
        </button>
    </div>

    <div id="commands-container">
        @php $commands = $activeTodo->items->where('type', 'command'); @endphp
        @forelse($commands as $cmd)
            <div class="cmd-box" data-item-id="{{ $cmd->id }}">
                <code class="cmd-box-code">{{ $cmd->content }}</code>
                <div class="cmd-box-actions">
                    <button class="cmd-btn" onclick="copyToClipboard('{{ addslashes($cmd->content) }}', this)">Copy</button>
                    <button class="cmd-btn danger" onclick="deleteItem({{ $cmd->id }})">&times;</button>
                </div>
            </div>
        @empty
            <div class="cmd-empty">
                Save daily shell commands here (e.g. <code style="font-family:'JetBrains Mono',monospace;font-size:11px;background:var(--panel);padding:1px 4px;border-radius:3px;">git branch</code>, <code style="font-family:'JetBrains Mono',monospace;font-size:11px;background:var(--panel);padding:1px 4px;border-radius:3px;">php artisan migrate</code>) for one-click copy.
            </div>
        @endforelse
    </div>
</div>
