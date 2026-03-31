import {
  initVirtualStorage,
  addVirtualFile,
  deleteVirtualFile,
  getVirtualFiles,
  getVirtualFilesMeta,
  updateVirtualConfig,
  getVirtualConfig,
} from '@/utils/virtual-files';
import { initThemeListener, applyTheme } from '@/utils/theme';
import type { Theme } from '@/types';

export default defineBackground(() => {
  console.log('Hello background!', { id: browser.runtime.id });

  // 初始化虚拟文件存储
  initVirtualStorage();

  // 初始化主题监听器
  initThemeListener();

  // 应用保存的主题
  browser.storage.local.get(['theme'], (result) => {
    const savedTheme = result.theme as Theme || 'system';
    if (savedTheme !== 'system') {
      applyTheme(savedTheme);
    }
  });

  // 创建右键菜单
  browser.runtime.onInstalled.addListener(() => {
    browser.storage.local.get(['bridgeVisible', 'bridgeEnabled'], (result) => {
      if (result.bridgeVisible === undefined) {
        browser.storage.local.set({ bridgeVisible: true });
      }
      if (result.bridgeEnabled === undefined) {
        browser.storage.local.set({ bridgeEnabled: true });
      }
    });

    browser.contextMenus.create({
      id: 'show-bar',
      title: '显示代码挂载工具',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'hide-bar',
      title: '隐藏代码挂载工具',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'separator',
      type: 'separator',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'open-dashboard',
      title: '⚙️ 高级设置',
      contexts: ['all'],
    });
  });

  // 处理右键菜单点击
  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab?.id) return;

    if (info.menuItemId === 'show-bar') {
      browser.storage.local.set({ bridgeVisible: true });
      sendMessageToTab(tab.id, { action: 'toggleBar', value: true });
    } else if (info.menuItemId === 'hide-bar') {
      browser.storage.local.set({ bridgeVisible: false });
      sendMessageToTab(tab.id, { action: 'toggleBar', value: false });
    } else if (info.menuItemId === 'open-dashboard') {
      browser.runtime.openOptionsPage();
    }
  });

  // 标签页更新监听
  browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url) {
      const supported = ['gemini.google.com', 'chat.deepseek.com', 'chatgpt.com'];
      if (supported.some(domain => tab.url?.includes(domain))) {
        browser.storage.local.get(['bridgeVisible'], (result) => {
          sendMessageToTab(tabId, {
            action: 'toggleBar',
            value: result.bridgeVisible !== false,
          });
        });
      }
    }
  });

  // 消息监听
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    // 捕获 DOM
    if (msg.action === 'captureDOM') {
      (async () => {
        try {
          const { dom, title, url } = msg;
          if (!dom) throw new Error('DOM 内容为空');
          const newFile = await addVirtualFile(dom, title, url);
          sendResponse({
            success: true,
            file: {
              id: newFile.id,
              name: newFile.name,
              size: newFile.size,
              url: newFile.url,
            },
          });
        } catch (err: any) {
          console.error('保存虚拟文件失败:', err);
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    // 获取虚拟文件列表
    if (msg.action === 'getVirtualFiles') {
      (async () => {
        const files = await getVirtualFiles();
        sendResponse({ success: true, files });
      })();
      return true;
    }

    // 获取虚拟文件元数据
    if (msg.action === 'getVirtualFilesMeta') {
      (async () => {
        const files = await getVirtualFilesMeta();
        sendResponse({ success: true, files });
      })();
      return true;
    }

    // 删除虚拟文件
    if (msg.action === 'deleteVirtualFile') {
      (async () => {
        await deleteVirtualFile(msg.id);
        sendResponse({ success: true });
      })();
      return true;
    }

    // 获取虚拟文件配置
    if (msg.action === 'getVirtualConfig') {
      (async () => {
        const config = await getVirtualConfig();
        sendResponse({ success: true, config });
      })();
      return true;
    }

    // 更新虚拟文件配置
    if (msg.action === 'updateVirtualConfig') {
      (async () => {
        await updateVirtualConfig(msg.config);
        sendResponse({ success: true });
      })();
      return true;
    }

    // 获取全局状态
    if (msg.action === 'getGlobalStatus') {
      browser.storage.local.get(['bridgeVisible', 'bridgeEnabled'], (result) => {
        sendResponse({
          visible: result.bridgeVisible !== false,
          enabled: result.bridgeEnabled !== false,
        });
      });
      return true;
    }

    // 获取忽略规则
    if (msg.action === 'getIgnoreList') {
      browser.storage.local.get(['ignoreList'], (result) => {
        sendResponse({
          ignoreList: result.ignoreList || [
            '.git', 'node_modules', '.ico', '.svg', '.map',
            '.png', '.jpg', '.jpeg', '.gif', '.webp',
            '.zip', '.tar', '.gz', '.rar', '.7z',
            'dist', 'build', '.vs', '.vscode', '.idea',
            '.dart_tool', '.cache', 'coverage', '.next', '.nuxt'
          ],
        });
      });
      return true;
    }

    // 更新忽略规则
    if (msg.action === 'updateIgnoreList') {
      (async () => {
        await browser.storage.local.set({ ignoreList: msg.ignoreList });
        sendResponse({ success: true });
      })();
      return true;
    }

    // 设置主题
    if (msg.action === 'setTheme') {
      (async () => {
        const theme = msg.theme as Theme;
        await browser.storage.local.set({ theme });
        await applyTheme(theme);
        sendResponse({ success: true });
      })();
      return true;
    }
  });

  function sendMessageToTab(tabId: number, message: any) {
    browser.tabs.sendMessage(tabId, message).catch(() => {
      // 静默处理错误
    });
  }
});
