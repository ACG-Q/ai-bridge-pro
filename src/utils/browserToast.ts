import { PublicPath } from "wxt/browser";

export type ToastType = 'success' | 'warning' | 'error' | 'info';

interface ToastOptions {
  type?: ToastType;
  duration?: number;
}

const TOAST_ICONS: Record<ToastType, string> = {
  success: '✅',
  warning: '⚠️',
  error: '❌',
  info: 'ℹ️',
};

const TOAST_TITLES: Record<ToastType, string> = {
  success: '成功',
  warning: '警告',
  error: '错误',
  info: '提示',
};

let toastId = 0;

export function showToast(message: string, options: ToastOptions = {}) {
  const { type = 'info', duration = 3000 } = options;

  const id = `toast-${++toastId}`;

  try {
    browser.notifications.create(id, {
      type: 'basic',
      iconUrl: browser.runtime.getURL(`icon/48.png` as PublicPath),
      title: TOAST_TITLES[type],
      message: `${TOAST_ICONS[type]} ${message}`,
      priority: type === 'error' ? 2 : type === 'warning' ? 1 : 0,
    });

    setTimeout(() => {
      browser.notifications.clear(id);
    }, duration);
  } catch (error) {
    console.error('Failed to show browser notification:', error);
  }
}
