import { defineConfig } from 'wxt';
import path from 'path';
import sass from 'sass';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageJson = JSON.parse(readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  srcDir: 'src',
  manifest: {
    name: 'AI Code Bridge Pro',
    version: packageJson.version,
    description: '将本地项目代码快速注入到 AI 对话中',
    permissions: ['storage', 'activeTab', 'contextMenus', 'scripting', 'notifications'],
    host_permissions: ['<all_urls>'],
  },
  alias: {
    '@': path.resolve(__dirname, 'src'),
  },
  vite: () => ({
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version),
    },
    plugins: [
      {
        name: 'scss-raw-loader',
        transform(code, id) {
          if (id.endsWith('.scss?raw')) {
            const filePath = id.replace(/\?raw$/, '');
            try {
              const result = sass.compile(filePath, { style: 'compressed' });
              const cssString = JSON.stringify(result.css);
              return {
                code: `export default ${cssString};`,
                map: null,
              };
            } catch (err: any) {
              console.error(`编译 SCSS 失败: ${filePath}`, err);
              return {
                code: `export default "";`,
                map: null,
              };
            }
          }
        },
      },
    ],
  }),
});