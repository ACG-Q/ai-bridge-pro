import { captureDOM } from '@/core/message/store';

export function main() {
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    if (msg.action === 'captureDOM') {
      (async () => {
        try {
          const cloneRoot = document.documentElement.cloneNode(true) as Element;

          const selectorsToRemove = [
            'script',
            'iframe',
            'link',
            'meta',
            'noscript',
            'style',
          ];

          selectorsToRemove.forEach((selector) => {
            const elements = cloneRoot.querySelectorAll(selector);
            elements.forEach((el) => el.remove());
          });

          const filteredDom = cloneRoot.outerHTML;
          const title = document.title || `page_${Date.now()}`;
          const url = window.location.href;

          const result = await captureDOM({ dom: filteredDom, title, url });
          sendResponse({ success: true, file: result });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }
  });
}
