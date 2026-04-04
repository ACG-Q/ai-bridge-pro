import { parseIgnoreRules, matchesIgnore } from '@/core/ignore/parser';
import type { FileEntry, BackgroundScanState } from '@/types';

let scanState: BackgroundScanState | null = null;
let scanTimeoutId: ReturnType<typeof setTimeout> | null = null;
const scanBatchSize = 50;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function initScanner(
  dirHandle: FileSystemDirectoryHandle,
  path: string,
  ignoreList: string[],
  onUpdate: (files: FileEntry[]) => void
) {
  const directories: Array<{ handle: FileSystemDirectoryHandle; path: string }> = [];
  const results: FileEntry[] = [];
  let fileCount = 0;

  directories.push({ handle: dirHandle, path });

  const ignoreRules = parseIgnoreRules(ignoreList);

  const state: BackgroundScanState = {
    isScanning: true,
    isPaused: false,
    allFiles: [],
    displayedCount: 0,
    totalFound: 0,
    context: { dirHandle, path, ignoreRules, results, fileCount, directories },
  };
  scanState = state;

  await processBatch(state, onUpdate);
}

async function processBatch(
  state: BackgroundScanState,
  onUpdate: (files: FileEntry[]) => void
) {
  if (!state.isScanning || state.isPaused || !state.context) return;

  const ctx = state.context;
  let processed = 0;

  while (processed < scanBatchSize && ctx.directories.length > 0) {
    const { handle: dirHandleObj, path: dirPath } = ctx.directories.shift()!;
    try {
      for await (const [name, handle] of dirHandleObj.entries()) {
        if (!state.isScanning) break;

        const fullPath = dirPath + name;
        const isDirectory = handle.kind === 'directory';

        if (isDirectory) {
          if (!matchesIgnore(fullPath, ctx.ignoreRules, true)) {
            ctx.directories.push({ handle: handle as FileSystemDirectoryHandle, path: fullPath + '/' });
          }
        } else {
          if (matchesIgnore(fullPath, ctx.ignoreRules, false)) continue;

          try {
            const fileHandle = handle as FileSystemFileHandle;
            const file = await fileHandle.getFile();
            if (file.size <= MAX_FILE_SIZE) {
              ctx.results.push({ name, path: fullPath, handle: fileHandle, size: file.size });
              ctx.fileCount++;
            }
          } catch {}
        }
      }
    } catch {}
    processed++;
  }

  state.allFiles = [...ctx.results];
  state.totalFound = ctx.fileCount;
  state.displayedCount = Math.min(state.allFiles.length, scanBatchSize);

  onUpdate(state.allFiles);

  if (ctx.directories.length > 0 && state.isScanning) {
    scanTimeoutId = setTimeout(() => processBatch(state, onUpdate), 0);
  } else {
    state.isScanning = false;
  }
}

export function pauseScan() {
  if (scanState) scanState.isPaused = true;
  if (scanTimeoutId) {
    clearTimeout(scanTimeoutId);
    scanTimeoutId = null;
  }
}

export function resumeScan(
  onUpdate: (files: FileEntry[]) => void
) {
  if (!scanState || !scanState.context) return;
  scanState.isPaused = false;
  processBatch(scanState, onUpdate);
}

export function getScanState() {
  return scanState;
}
