/**
 * 消息类型定义
 * 统一管理所有 action 的请求参数和响应数据
 */

import type { Theme, VirtualFile, VirtualConfig } from '@/types';

// ========== 消息请求参数映射 ==========
export interface MessageRequestMap {
  captureDOM: { dom: string; title: string; url: string };
  getVirtualFiles: void;
  getVirtualFilesMeta: void;
  deleteVirtualFile: { id: string };
  getVirtualConfig: void;
  updateVirtualConfig: { config: Partial<VirtualConfig> };
  getGlobalStatus: void;
  getIgnoreList: void;
  updateIgnoreList: { ignoreList: string[] };
  setTheme: { theme: Theme };
  toggleBar: { value: boolean };
}

// ========== 消息响应数据映射 ==========
export interface MessageResponseMap {
  captureDOM: { id: string; name: string; size: number; url: string };
  getVirtualFiles: VirtualFile[];
  getVirtualFilesMeta: Array<Omit<VirtualFile, 'content'>>;
  deleteVirtualFile: void;
  getVirtualConfig: VirtualConfig;
  updateVirtualConfig: void;
  getGlobalStatus: { visible: boolean; enabled: boolean };
  getIgnoreList: { ignoreList: string[] };
  updateIgnoreList: void;
  setTheme: void;
  toggleBar: void;
}

// ========== 所有支持的 action 类型 ==========
export type MessageAction = keyof MessageRequestMap;

// ========== API 响应包装类型 ==========
export interface MessageResponse<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp?: number;
}

// ========== 消息发送选项 ==========
export interface SendOptions {
  retryCount?: number;
  retryDelay?: number;
  timeout?: number;
}
