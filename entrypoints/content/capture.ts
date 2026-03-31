export default defineContentScript({
  matches: ['*://*/*'],
  main() {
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

            const size = new Blob([filteredDom]).size;
            const MAX_SIZE = 2 * 1024 * 1024;
            if (size > MAX_SIZE) {
              throw new Error(`过滤后页面内容仍过大 (${(size / 1024 / 1024).toFixed(1)}MB)，超过 2MB 限制`);
            }

            const response = await browser.runtime.sendMessage({
              action: 'captureDOM',
              dom: filteredDom,
              title: title,
              url: url,
            });
            sendResponse(response);
          } catch (err: any) {
            sendResponse({ success: false, error: err.message });
          }
        })();
        return true;
      }
    });
  },
});
