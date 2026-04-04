import type { Theme } from '@/types';
import { getTheme } from '@/core/storage/config';

export async function applyTheme(theme: Theme): Promise<void> {
  // 通知所有标签页应用主题
  const tabs = await browser.tabs.query({});
  tabs.forEach(tab => {
    if (tab.url && (
      tab.url.includes('gemini') ||
      tab.url.includes('deepseek') ||
      tab.url.includes('chatgpt')
    )) {
      browser.tabs.sendMessage(tab.id as number, { action: 'themeChanged', theme }).catch(() => {});
    }
  });

  // 同时通知 popup 和 options 页面
  // popup 和 options 是特殊页面，它们会收到消息并自己应用主题
}

export function initThemeListener() {
  browser.storage.onChanged.addListener((changes: Record<string, Record<string, any>>, area) => {
    if (area === 'local' && changes.theme) {
      applyTheme(changes.theme.newValue as Theme || 'system');
    }
  });
}
