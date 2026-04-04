import { initMessageSystem } from '@/core/message/handler';
import { applyTheme } from '@/core/theme/manager';
import { getTheme, getBarVisibility, setBarVisibility } from '@/core/storage/config';
import type { Theme } from '@/types';

declare const browser: any;

export default defineBackground(() => {
  console.log('🚀 Background service started', { id: browser.runtime.id });

  initMessageSystem();

  browser.storage.local.get(['theme'], (result: { theme?: Theme }) => {
    const savedTheme = result.theme || 'system';
    if (savedTheme !== 'system') {
      applyTheme(savedTheme);
    }
  });

  browser.runtime.onInstalled.addListener(async () => {
    const result = await browser.storage.local.get(['bridgeVisible', 'bridgeEnabled']);
    if (result.bridgeVisible === undefined) {
      await browser.storage.local.set({ bridgeVisible: true });
    }
    if (result.bridgeEnabled === undefined) {
      await browser.storage.local.set({ bridgeEnabled: true });
    }

    await browser.contextMenus.create({
      id: 'show-bar',
      title: '显示代码挂载工具',
      contexts: ['all'],
    });
    await browser.contextMenus.create({
      id: 'hide-bar',
      title: '隐藏代码挂载工具',
      contexts: ['all'],
    });
    await browser.contextMenus.create({
      id: 'separator',
      type: 'separator',
      contexts: ['all'],
    });
    await browser.contextMenus.create({
      id: 'open-dashboard',
      title: '⚙️ 高级设置',
      contexts: ['all'],
    });
  });

  browser.contextMenus.onClicked.addListener((info: any, tab: any) => {
    if (!tab?.id) return;

    if (info.menuItemId === 'show-bar') {
      setBarVisibility(true);
      sendMessageToTab(tab.id, { action: 'toggleBar', value: true });
    } else if (info.menuItemId === 'hide-bar') {
      setBarVisibility(false);
      sendMessageToTab(tab.id, { action: 'toggleBar', value: false });
    } else if (info.menuItemId === 'open-dashboard') {
      browser.runtime.openOptionsPage();
    }
  });

  browser.tabs.onUpdated.addListener((tabId: number, changeInfo: any, tab: any) => {
    if (changeInfo.status === 'complete' && tab.url) {
      const supportedDomains = ['gemini.google.com', 'chat.deepseek.com', 'chatgpt.com'];
      const isSupported = supportedDomains.some(domain => tab.url?.includes(domain));
      
      if (isSupported) {
        getBarVisibility().then(visible => {
          sendMessageToTab(tabId, {
            action: 'toggleBar',
            value: visible,
          });
        });
      }
    }
  });

  function sendMessageToTab(tabId: number, message: any) {
    browser.tabs.sendMessage(tabId, message).catch(() => {});
  }
});
