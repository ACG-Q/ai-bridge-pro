import type { FileEntry } from '@/types';
import { escapeHtml } from '@/utils/helpers';

export function buildPickerPanel(): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'acb-picker-panel';
  panel.innerHTML = `
    <div class="acb-picker-panel__header">
      <input type="text" id="picker-search-input" class="acb-picker-panel__search" placeholder="🔍 搜索文件..." autocomplete="off">
      <div id="picker-panel-close" class="acb-picker-panel__close">✕</div>
    </div>
    <div id="picker-content" class="acb-picker-panel__content"></div>
    <div class="acb-picker-panel__footer">
      <span id="picker-file-count" class="acb-picker-panel__file-count">0 个文件</span>
      <div class="acb-picker-panel__actions">
        <button id="picker-refresh-files" class="acb-picker-panel__btn-small">刷新</button>
        <button id="picker-select-all" class="acb-picker-panel__btn-small">全选</button>
        <button id="picker-clear-all" class="acb-picker-panel__btn-small">清空</button>
      </div>
    </div>
  `;
  return panel;
}

export function showPicker(panel: HTMLElement, mask?: HTMLElement | null) {
  panel.classList.add('active');
  if (mask) mask.classList.add('active');
}

export function hidePicker(panel: HTMLElement, mask?: HTMLElement | null) {
  panel.classList.remove('active');
  if (mask) mask.classList.remove('active');
  const searchInput = document.getElementById('picker-search-input');
  if (searchInput) (searchInput as HTMLInputElement).value = '';
}

export function renderPickerContent(
  container: HTMLElement | null,
  query: string,
  allFiles: FileEntry[],
  backgroundScanState: any,
  createFileListItem: (file: FileEntry) => HTMLElement
) {
  if (!container) return;

  const fragment = document.createDocumentFragment();
  const displayFiles = backgroundScanState.isScanning ? backgroundScanState.allFiles : allFiles;

  if (backgroundScanState.isScanning && displayFiles.length === 0) {
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'acb-picker-loading';
    loadingDiv.innerHTML = '📁 正在扫描目录...';
    fragment.appendChild(loadingDiv);
  } else if (displayFiles.length === 0) {
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'acb-picker-empty';
    emptyDiv.innerHTML = '📂 暂无文件';
    fragment.appendChild(emptyDiv);
  } else {
    const filtered = displayFiles.filter((f: FileEntry) =>
      f.path.toLowerCase().includes(query.toLowerCase()) || f.name.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 100);

    if (filtered.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'acb-picker-empty';
      emptyDiv.innerHTML = '🔍 未找到匹配的文件';
      fragment.appendChild(emptyDiv);
    } else {
      for (const file of filtered) {
        const item = createFileListItem(file);
        fragment.appendChild(item);
      }
    }
  }

  container.innerHTML = '';

  if (backgroundScanState.isScanning && displayFiles.length > 0) {
    const scanStatus = document.createElement('div');
    scanStatus.className = 'acb-scan-status';
    const displayed = displayFiles.length;
    const total = backgroundScanState.totalFound;
    scanStatus.innerHTML = `📊 已显示 ${displayed} / 正在后台扫描... (已发现 ${total} 个文件)`;
    container.appendChild(scanStatus);
  }

  container.appendChild(fragment);
}

export function createFileListItem(
  file: FileEntry,
  selectedFiles: Map<string, any>,
  toggleFile: (file: FileEntry) => void
): HTMLElement {
  const item = document.createElement('div');
  const isSelected = selectedFiles.has(file.path);
  item.className = `acb-picker-item ${isSelected ? 'acb-picker-item--selected' : ''}`;

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  let icon = '📄';
  if (['js', 'ts', 'jsx', 'tsx'].includes(ext)) icon = '🟨';
  else if (['css', 'scss', 'less'].includes(ext)) icon = '🎨';
  else if (['html', 'vue', 'htm'].includes(ext)) icon = '🌐';
  else if (['json', 'xml', 'yaml'].includes(ext)) icon = '⚙️';
  else if (['md', 'txt'].includes(ext)) icon = '📝';

  const sizeStr = file.size ? ` (${(file.size / 1024).toFixed(1)} KB)` : '';

  item.innerHTML = `
    <div class="acb-picker-item__icon">${icon}</div>
    <div class="acb-picker-item__info">
      <span class="acb-picker-item__name">${escapeHtml(file.name)}</span>
      <small class="acb-picker-item__path">${escapeHtml(file.path)}${sizeStr}</small>
    </div>
    <div class="acb-picker-item__check">${isSelected ? '✓' : ''}</div>
  `;

  item.onclick = (e: Event) => {
    e.stopPropagation();
    toggleFile(file);
  };

  return item;
}
