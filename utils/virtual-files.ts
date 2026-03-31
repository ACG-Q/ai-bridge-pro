import { GetVirtualFilesAndConfigResult, GetVirtualFilesResult, GetVirtualConfigResult, VirtualConfig, VirtualFile } from '@/types';

const DEFAULT_CONFIG: VirtualConfig = {
  maxCount: 10,
  expiryDays: 2,
  maxTotalSizeMB: 5,
};

export async function initVirtualStorage(): Promise<void> {
  const result = await browser.storage.local.get(['virtualFiles', 'virtualConfig']);
  if (!result.virtualFiles) {
    await browser.storage.local.set({ virtualFiles: [] });
  }
  if (!result.virtualConfig) {
    await browser.storage.local.set({ virtualConfig: DEFAULT_CONFIG });
  }
  await cleanExpiredVirtualFiles();
}

export async function cleanExpiredVirtualFiles(): Promise<void> {
  const { virtualFiles, virtualConfig } = await browser.storage.local.get(['virtualFiles', 'virtualConfig']) as GetVirtualFilesAndConfigResult;
  if (!virtualFiles?.length) return;
  
  const config = virtualConfig || DEFAULT_CONFIG;
  const now = Date.now();
  const expiryMs = config.expiryDays * 24 * 60 * 60 * 1000;
  
  const filtered = virtualFiles.filter((vf: VirtualFile) => (now - vf.createdAt) < expiryMs);
  
  if (filtered.length !== virtualFiles.length) {
    await browser.storage.local.set({ virtualFiles: filtered });
    console.log(`清理了 ${virtualFiles.length - filtered.length} 个过期虚拟文件`);
  }
  
  await enforceTotalSizeLimit();
}

async function enforceTotalSizeLimit(): Promise<void> {
  const { virtualFiles, virtualConfig } = await browser.storage.local.get(['virtualFiles', 'virtualConfig']) as GetVirtualFilesAndConfigResult;
  if (!virtualFiles?.length) return;
  
  const config = virtualConfig || DEFAULT_CONFIG;
  const maxSizeBytes = config.maxTotalSizeMB * 1024 * 1024;
  
  let totalSize = virtualFiles.reduce((sum: number, vf: VirtualFile) => sum + (vf.size || 0), 0);
  if (totalSize <= maxSizeBytes) return;
  
  const sorted = [...virtualFiles].sort((a: VirtualFile, b: VirtualFile) => a.createdAt - b.createdAt);
  let newFiles = [...sorted];
  
  while (totalSize > maxSizeBytes && newFiles.length > 0) {
    const removed = newFiles.shift();
    totalSize -= (removed?.size || 0);
  }
  
  await browser.storage.local.set({ virtualFiles: newFiles });
}

export async function addVirtualFile(domString: string, title: string, url: string): Promise<VirtualFile> {
  const { virtualFiles, virtualConfig } = await browser.storage.local.get(['virtualFiles', 'virtualConfig']) as GetVirtualFilesAndConfigResult;
  const config = virtualConfig || DEFAULT_CONFIG;
  const now = Date.now();
  
  const id = `${now}_${Math.random().toString(36).substr(2, 8)}`;
  const size = new Blob([domString]).size;
  const MAX_SINGLE_SIZE = 2 * 1024 * 1024; // 2MB
  
  if (size > MAX_SINGLE_SIZE) {
    throw new Error(`DOM 大小超过限制 (${(size / 1024 / 1024).toFixed(1)}MB > 2MB)`);
  }
  
  const newFile: VirtualFile = {
    id,
    name: `${title}_${new Date(now).toISOString().slice(0, 19).replace(/:/g, '-')}.html`,
    content: domString,
    size,
    url,
    createdAt: now,
    expiresAt: now + config.expiryDays * 24 * 60 * 60 * 1000,
  };
  
  let newList = [newFile, ...(virtualFiles || [])];
  if (newList.length > config.maxCount) {
    newList = newList.slice(0, config.maxCount);
  }
  
  await browser.storage.local.set({ virtualFiles: newList });
  await cleanExpiredVirtualFiles();
  
  return newFile;
}

export async function deleteVirtualFile(id: string): Promise<void> {
  const { virtualFiles } = await browser.storage.local.get(['virtualFiles']) as GetVirtualFilesResult;
  const newList = (virtualFiles || []).filter((vf: VirtualFile) => vf.id !== id);
  await browser.storage.local.set({ virtualFiles: newList });
}

export async function getVirtualFiles(): Promise<VirtualFile[]> {
  const { virtualFiles } = await browser.storage.local.get(['virtualFiles']) as GetVirtualFilesResult;
  return virtualFiles || [];
}

export async function getVirtualFilesMeta(): Promise<Omit<VirtualFile, 'content'>[]> {
  const { virtualFiles } = await browser.storage.local.get(['virtualFiles']) as GetVirtualFilesResult;
  return (virtualFiles || []).map((vf: VirtualFile) => ({
    id: vf.id,
    name: vf.name,
    size: vf.size,
    url: vf.url,
    createdAt: vf.createdAt,
    expiresAt: vf.expiresAt,
    isApiCapture: vf.isApiCapture,
    requestCount: vf.requestCount,
  }));
}

export async function updateVirtualConfig(config: Partial<VirtualConfig>): Promise<void> {
  const current = await browser.storage.local.get(['virtualConfig']) as GetVirtualConfigResult;
  const newConfig = { ...DEFAULT_CONFIG, ...current.virtualConfig, ...config };
  await browser.storage.local.set({ virtualConfig: newConfig });
  await cleanExpiredVirtualFiles();
  await enforceTotalSizeLimit();
}

export async function getVirtualConfig(): Promise<VirtualConfig> {
  const { virtualConfig } = await browser.storage.local.get(['virtualConfig']) as GetVirtualConfigResult;
  return { ...DEFAULT_CONFIG, ...virtualConfig };
}
