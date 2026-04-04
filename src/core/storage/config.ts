import type { Theme } from '@/types';

export async function getIgnoreList(): Promise<string[]> {
  const result = await browser.storage.local.get(['ignoreList']);
  const ignoreList = result.ignoreList;
  if (Array.isArray(ignoreList)) {
    return ignoreList;
  }
  return [...DEFAULT_IGNORE_LIST];
}

export async function setIgnoreList(ignoreList: string[]): Promise<void> {
  await browser.storage.local.set({ ignoreList });
}

export async function getTheme(): Promise<Theme> {
  const result = await browser.storage.local.get(['theme']);
  return (result.theme as Theme) || 'system';
}

export async function setTheme(theme: Theme): Promise<void> {
  await browser.storage.local.set({ theme });
}

export async function getBarVisibility(): Promise<boolean> {
  const result = await browser.storage.local.get(['bridgeVisible']);
  return result.bridgeVisible !== false;
}

export async function setBarVisibility(visible: boolean): Promise<void> {
  await browser.storage.local.set({ bridgeVisible: visible });
}

export async function getEnabled(): Promise<boolean> {
  const result = await browser.storage.local.get(['bridgeEnabled']);
  return result.bridgeEnabled !== false;
}

export async function setEnabled(enabled: boolean): Promise<void> {
  await browser.storage.local.set({ bridgeEnabled: enabled });
}

const DEFAULT_IGNORE_LIST = [
  '.git/', 'node_modules/', 'dist/', 'build/', '.vs/', '.vscode/', '.idea/',
  '*.ico', '*.svg', '*.map', '*.png', '*.jpg', '*.jpeg', '*.gif', '*.webp',
  '*.zip', '*.tar', '*.gz', '*.rar', '*.7z', '.dart_tool/', '.cache/',
  'coverage/', '.next/', '.nuxt/',
];

export function getDefaultIgnoreList(): string[] {
  return [...DEFAULT_IGNORE_LIST];
}
