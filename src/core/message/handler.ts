/**
 * Background 消息处理器
 * 将 background.ts 中的消息处理逻辑抽离出来
 */

import type { MessageAction, MessageRequestMap, MessageResponseMap } from './types';
import type { Theme } from '@/types';
import {
  initVirtualStorage,
  addVirtualFile,
  deleteVirtualFile,
  getVirtualFiles,
  getVirtualFilesMeta,
  updateVirtualConfig,
  getVirtualConfig,
} from '@/core/storage/virtual-files';
import { initThemeListener, applyTheme } from '@/core/theme/manager';
import {
  getIgnoreList,
  setIgnoreList,
  getTheme,
  setTheme as setThemeStorage,
  getBarVisibility,
  setBarVisibility,
} from '@/core/storage/config';

declare const browser: any;

// 消息处理器类型
type MessageHandler<T extends MessageAction> = (
  payload: MessageRequestMap[T],
  sender: any
) => Promise<MessageResponseMap[T]>;

// 所有消息处理器
const handlers: {
  [K in MessageAction]?: MessageHandler<K>;
} = {
  captureDOM: async ({ dom, title, url }) => {
    if (!dom) throw new Error('DOM 内容为空');
    const newFile = await addVirtualFile(dom, title, url);
    console.log(`📄 捕获 DOM: ${newFile.name}`);
    return {
      id: newFile.id,
      name: newFile.name,
      size: newFile.size,
      url: newFile.url,
    };
  },

  getVirtualFiles: async () => {
    const files = await getVirtualFiles();
    return files;
  },

  getVirtualFilesMeta: async () => {
    const files = await getVirtualFilesMeta();
    return files;
  },

  deleteVirtualFile: async ({ id }) => {
    await deleteVirtualFile(id);
    console.log(`🗑️ 删除虚拟文件: ${id}`);
  },

  getVirtualConfig: async () => {
    return await getVirtualConfig();
  },

  updateVirtualConfig: async ({ config }) => {
    await updateVirtualConfig(config);
    console.log('⚙️ 更新虚拟文件配置');
  },

  getGlobalStatus: async () => {
    const visible = await getBarVisibility();
    const enabled = (await browser.storage.local.get(['bridgeEnabled'])).bridgeEnabled !== false;
    return { visible, enabled };
  },

  getIgnoreList: async () => {
    const ignoreList = await getIgnoreList();
    return { ignoreList };
  },

  updateIgnoreList: async ({ ignoreList }) => {
    await setIgnoreList(ignoreList);
    console.log(`🚫 更新忽略列表: ${ignoreList.length} 条规则`);
  },

  setTheme: async ({ theme }) => {
    await setThemeStorage(theme);
    await applyTheme(theme);
    console.log(`🎨 设置主题: ${theme}`);
  },

  toggleBar: async ({ value }) => {
    await setBarVisibility(value);
    console.log(`👁️ 工具栏${value ? '显示' : '隐藏'}`);
  },
};

/**
 * 创建消息监听器
 * 用于 browser.runtime.onMessage.addListener
 */
export function createMessageListener() {
  return async (msg: any, sender: any, sendResponse: (response: any) => void) => {
    const action = msg.action as MessageAction;
    const handler = handlers[action];

    if (!handler) {
      console.warn(`未知的 action: ${action}`);
      sendResponse({
        success: false,
        error: `未知的 action: ${action}`,
        timestamp: Date.now(),
      });
      return false;
    }

    try {
      const { action: _, ...payload } = msg;
      const data = await handler(payload, sender);
      sendResponse({
        success: true,
        data,
        timestamp: Date.now(),
      });
    } catch (error: any) {
      console.error(`处理消息 ${action} 失败:`, error);
      sendResponse({
        success: false,
        error: error.message,
        timestamp: Date.now(),
      });
    }

    return true;
  };
}

/**
 * 初始化消息系统
 * 在 background.ts 中调用
 */
export function initMessageSystem() {
  initVirtualStorage().catch(console.error);
  initThemeListener();
  browser.runtime.onMessage.addListener(createMessageListener());
  console.log('📨 消息系统初始化完成');
}
