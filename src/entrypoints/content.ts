import { main as injectMain } from '@/content-script/index';
import { main as captureMain } from '@/content-script/capture/capture';

export default defineContentScript({
  matches: ['https://gemini.google.com/*', 'https://chat.deepseek.com/*', 'https://chatgpt.com/*'],
  main(ctx) {
    injectMain(ctx);   // 传入 ctx
    captureMain();
  },
});