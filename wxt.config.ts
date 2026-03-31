import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: 'AI Code Bridge Pro',
    version: '1.6.0',
    description: '将本地项目代码快速注入到 AI 对话中',
    permissions: ['storage', 'activeTab', 'contextMenus', 'scripting'],
    host_permissions: ['<all_urls>'],
  },
});
