# AI Code Bridge Pro

一个浏览器扩展，将本地项目代码快速注入到 AI 对话中。支持 Gemini、DeepSeek、ChatGPT 等主流 AI 平台。

## 功能特性

- **📂 项目代码挂载** - 通过目录选择器选择本地项目文件夹
- **📄 虚拟文件** - 创建和管理虚拟代码文件
- **🔍 智能过滤** - 自动忽略不需要的文件（node_modules、.git 等）
- **📸 DOM 捕获** - 捕获当前页面的 DOM 结构
- **🎨 主题切换** - 支持浅色、深色和跟随系统主题
- **📊 Token 统计** - 实时显示已选文件的 Token 数量

## 支持的平台

- Google Gemini (gemini.google.com)
- DeepSeek Chat (chat.deepseek.com)
- ChatGPT (chatgpt.com)

## 技术栈

- **框架**: WXT (基于 Vite 的浏览器扩展开发框架)
- **前端**: Vue 3 + TypeScript
- **样式**: Material Design 3
- **打包**: Vite

## 项目结构

```
entrypoints/
├── content.ts          # 内容脚本入口
├── content/
│   ├── inject.ts       # 代码注入逻辑
│   ├── capture.ts      # DOM 捕获逻辑
│   └── styles.css      # 内容脚本样式
├── popup/
│   └── App.vue         # 弹出窗口
├── options/
│   └── App.vue         # 选项设置页面
└── background.ts       # 后台 Service Worker

utils/
├── virtual-files.ts     # 虚拟文件管理
└── theme.ts            # 主题管理

types/
└── *.ts                # 类型定义
```

## 开发

```bash
# 安装依赖
pnpm install

# 开发模式
pnpm dev

# 构建生产版本
pnpm build
```

## 使用方法

1. 点击扩展图标打开弹出窗口
2. 点击"挂载项目代码"选择本地项目目录
3. 在文件列表中选择要注入的文件
4. 在 AI 对话页面，代码将自动注入到输入框中

## License

MIT
