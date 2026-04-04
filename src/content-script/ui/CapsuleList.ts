import type { SelectedFileData } from '@/types';
import { escapeHtml, estimateTokens } from '@/utils/helpers';

export function updateCapsules(
  container: HTMLElement | null,
  selectedFiles: Map<string, SelectedFileData>,
  statInfo: HTMLElement | null,
  renderPickerContent: (query?: string) => void
) {
  if (!container) return;

  container.innerHTML = '';
  let totalTokens = 0;

  for (const [path, fileData] of selectedFiles) {
    const tokens = estimateTokens(fileData.content);
    totalTokens += tokens;

    const card = document.createElement('div');
    card.className = 'file-card';
    card.innerHTML = `
      <div class="card-left">
        <div class="file-name" title="${escapeHtml(path)}">${escapeHtml(path.split('/').pop() || '')}</div>
        <div class="file-size">~${tokens} Tokens</div>
      </div>
      <div class="remove-icon" data-path="${escapeHtml(path)}">×</div>
    `;

    const removeBtn = card.querySelector('.remove-icon') as HTMLElement;
    if (!removeBtn) continue;
    removeBtn.onclick = (e: Event) => {
      e.stopPropagation();
      selectedFiles.delete(path);
      updateCapsules(container, selectedFiles, statInfo, renderPickerContent);
      renderPickerContent();
    };

    container.appendChild(card);
  }

  if (statInfo) {
    statInfo.textContent = `📊 ${totalTokens.toLocaleString()} Tokens | ${selectedFiles.size} 文件`;
  }
}
