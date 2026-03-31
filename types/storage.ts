/**
 * Storage 类型定义
 * 用于 browser.storage.local.get 的类型注解
 */

import type { Theme } from './theme';

// 虚拟文件相关类型
export interface VirtualFile {
  id: string;
  name: string;
  content: string;
  size: number;
  url: string;
  createdAt: number;
  expiresAt: number;
  isApiCapture?: boolean;
  requestCount?: number;
}

export interface VirtualConfig {
  maxCount: number;
  expiryDays: number;
  maxTotalSizeMB: number;
}

/**
 * 浏览器扩展本地存储的完整数据结构
 */
export interface StorageItems {
  // 虚拟文件相关
  virtualFiles: VirtualFile[];
  virtualConfig: VirtualConfig;
  
  // 主题相关
  theme: Theme;
  
  // 忽略规则
  ignoreList: string[];
  
  // 工具栏状态
  bridgeVisible: boolean;
  bridgeEnabled: boolean;
}

/**
 * 获取虚拟文件和配置的返回类型
 */
export interface GetVirtualFilesAndConfigResult {
  virtualFiles: VirtualFile[];
  virtualConfig: VirtualConfig;
}

/**
 * 获取虚拟文件的返回类型
 */
export interface GetVirtualFilesResult {
  virtualFiles: VirtualFile[];
}

/**
 * 获取虚拟配置的返回类型
 */
export interface GetVirtualConfigResult {
  virtualConfig: VirtualConfig;
}

/**
 * 获取忽略规则的返回类型
 */
export interface GetIgnoreListResult {
  ignoreList: string[];
}



/**
 * 获取工具栏状态的返回类型
 */
export interface GetBridgeStatusResult {
  bridgeVisible: boolean;
  bridgeEnabled: boolean;
}

/**
 * 捕获 DOM 的响应类型
 */
export interface CaptureDOMFile {
  id: string;
  name: string;
  size: number;
  url: string;
}

export interface GetCaptureDOMResponse {
  success: boolean;
  file?: CaptureDOMFile;
  error?: string;
}
