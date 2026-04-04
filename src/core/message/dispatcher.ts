/**
 * Content Script 消息分发器
 * 向 Background 发送消息
 */

import type { MessageAction, MessageRequestMap, MessageResponseMap, MessageResponse, SendOptions } from './types';

declare const browser: any;

const DEFAULT_OPTIONS: Required<SendOptions> = {
  retryCount: 1,
  retryDelay: 300,
  timeout: 10000,
};

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 发送消息（带重试和超时）
 */
export async function sendMessage<T extends MessageAction>(
  action: T,
  payload: MessageRequestMap[T],
  options: SendOptions = {}
): Promise<MessageResponse<MessageResponseMap[T]>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const message = { action, ...payload };
  
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= opts.retryCount; attempt++) {
    try {
      const response = await sendMessageWithTimeout(message, opts.timeout);
      
      if (browser.runtime.lastError) {
        lastError = new Error(browser.runtime.lastError.message);
        if (attempt < opts.retryCount) {
          await delay(opts.retryDelay);
          continue;
        }
        return {
          success: false,
          error: lastError.message,
          timestamp: Date.now(),
        };
      }
      
      return response as MessageResponse<MessageResponseMap[T]>;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < opts.retryCount) {
        await delay(opts.retryDelay);
        continue;
      }
      return {
        success: false,
        error: lastError.message,
        timestamp: Date.now(),
      };
    }
  }
  
  return {
    success: false,
    error: lastError?.message || '未知错误',
    timestamp: Date.now(),
  };
}

/**
 * 发送消息（异步版本，失败时抛出异常）
 */
export async function sendMessageAsync<T extends MessageAction>(
  action: T,
  payload: MessageRequestMap[T],
  options?: SendOptions
): Promise<MessageResponseMap[T]> {
  const response = await sendMessage(action, payload, options);
  if (!response.success) {
    throw new Error(response.error || '请求失败');
  }
  return response.data as MessageResponseMap[T];
}

/**
 * 带超时的消息发送
 */
function sendMessageWithTimeout(message: any, timeout: number): Promise<any> {
  return Promise.race([
    new Promise((resolve, reject) => {
      try {
        browser.runtime.sendMessage(message, (response: any) => {
          if (browser.runtime.lastError) {
            reject(new Error(browser.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      } catch (error) {
        reject(error);
      }
    }),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`消息 "${message.action}" 超时 (${timeout}ms)`)), timeout);
    }),
  ]);
}
