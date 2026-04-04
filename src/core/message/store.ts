/**
 * React Store 风格的消息包装器
 * 提供 a(payload) 风格的调用方式
 */

import { sendMessageAsync } from './dispatcher';
import type { MessageAction, MessageRequestMap, MessageResponseMap } from './types';

/**
 * 创建单个 action 包装器
 * 
 * @example
 * const captureDOM = createAction('captureDOM')
 * const result = await captureDOM({ dom, title, url })
 */
export function createAction<T extends MessageAction>(
  action: T
): MessageRequestMap[T] extends void
  ? () => Promise<MessageResponseMap[T]>
  : (payload: MessageRequestMap[T]) => Promise<MessageResponseMap[T]> {
  return ((payload?: MessageRequestMap[T]) => {
    return sendMessageAsync(action, payload as MessageRequestMap[T]);
  }) as any;
}

/**
 * 批量创建 actions
 * 
 * @example
 * const actions = createActions({
 *   capture: 'captureDOM',
 *   getFiles: 'getVirtualFiles',
 *   deleteFile: 'deleteVirtualFile',
 * })
 * 
 * await actions.capture({ dom, title, url })
 * const files = await actions.getFiles()
 */
export function createActions<TActions extends Record<string, MessageAction>>(
  actions: TActions
): {
  [K in keyof TActions]: TActions[K] extends MessageAction
    ? MessageRequestMap[TActions[K]] extends void
      ? () => Promise<MessageResponseMap[TActions[K]]>
      : (payload: MessageRequestMap[TActions[K]]) => Promise<MessageResponseMap[TActions[K]]>
    : never
} {
  const result = {} as any;
  for (const [key, actionName] of Object.entries(actions)) {
    result[key] = createAction(actionName as MessageAction);
  }
  return result;
}

/**
 * 创建完整的消息 Store（Proxy 版本）
 * 最接近 React Store 的体验
 * 
 * @example
 * const store = createMessageStore()
 * 
 * const result = await store.captureDOM({ dom, title, url })
 * const files = await store.getVirtualFiles()
 * await store.deleteVirtualFile({ id: '123' })
 */
export function createMessageStore() {
  return new Proxy({} as MessageStore, {
    get(_, action: string) {
      return (payload?: any) => sendMessageAsync(action as MessageAction, payload);
    },
  });
}

/**
 * MessageStore 类型定义
 * 自动从 MessageRequestMap 推导
 */
export type MessageStore = {
  [K in MessageAction]: MessageRequestMap[K] extends void
    ? () => Promise<MessageResponseMap[K]>
    : (payload: MessageRequestMap[K]) => Promise<MessageResponseMap[K]>
};

/**
 * 预定义的 messageStore 实例
 * 可以直接导入使用
 */
export const messageStore = createMessageStore();

/**
 * 预定义的独立 actions（推荐使用）
 * 
 * @example
 * import { captureDOM, getVirtualFiles, deleteVirtualFile } from '@/core/message/store'
 * 
 * const result = await captureDOM({ dom, title, url })
 * const files = await getVirtualFiles()
 */
export const captureDOM = createAction('captureDOM');
export const getVirtualFiles = createAction('getVirtualFiles');
export const getVirtualFilesMeta = createAction('getVirtualFilesMeta');
export const deleteVirtualFile = createAction('deleteVirtualFile');
export const getVirtualConfig = createAction('getVirtualConfig');
export const updateVirtualConfig = createAction('updateVirtualConfig');
export const getGlobalStatus = createAction('getGlobalStatus');
export const getIgnoreList = createAction('getIgnoreList');
export const updateIgnoreList = createAction('updateIgnoreList');
export const setTheme = createAction('setTheme');
export const toggleBar = createAction('toggleBar');
