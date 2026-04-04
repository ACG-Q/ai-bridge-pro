export interface FileEntry {
  name: string;
  path: string;
  handle: FileSystemFileHandle;
  size: number;
  isVirtual?: boolean;
  virtualId?: string;
  content?: string;
}

export interface SelectedFileData {
  content: string;
  size: number;
  name: string;
}

export interface BackgroundScanState {
  isScanning: boolean;
  isPaused: boolean;
  allFiles: FileEntry[];
  displayedCount: number;
  totalFound: number;
  context: any;
}
