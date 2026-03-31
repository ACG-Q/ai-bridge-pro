// entrypoints/content.ts - 主内容脚本入口
import inject from './content/inject';
import capture from './content/capture';
import './content/styles.css';

export default defineContentScript({
  matches: ['https://gemini.google.com/*', 'https://chat.deepseek.com/*', 'https://chatgpt.com/*'],
  main(ctx) {
    inject.main(ctx);
    capture.main(ctx);
  },
});

export { capture };
