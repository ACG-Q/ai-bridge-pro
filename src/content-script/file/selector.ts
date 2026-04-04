import type { FileEntry, SelectedFileData } from '@/types';

export const selectedFiles = new Map<string, SelectedFileData>();

export async function toggleFile(file: FileEntry): Promise<void> {
  if (selectedFiles.has(file.path)) {
    selectedFiles.delete(file.path);
  } else {
    const f = await file.handle.getFile();
    const content = await f.text();
    selectedFiles.set(file.path, { content, size: f.size, name: file.name });
  }
  window.dispatchEvent(new CustomEvent('bridge-selection-changed'));
}

export async function selectAllFiles(files: FileEntry[]): Promise<void> {
  const filesToSelect = files.filter((file) => !selectedFiles.has(file.path));
  for (const file of filesToSelect) {
    try {
      const f = await file.handle.getFile();
      const content = await f.text();
      selectedFiles.set(file.path, { content, size: f.size, name: file.name });
    } catch (err) {
      console.error('读取文件失败:', file.name, err);
    }
  }
  window.dispatchEvent(new CustomEvent('bridge-selection-changed'));
}

export function clearAllFiles(): void {
  selectedFiles.clear();
  window.dispatchEvent(new CustomEvent('bridge-selection-changed'));
}

export function getSelectedCount(): number {
  return selectedFiles.size;
}
