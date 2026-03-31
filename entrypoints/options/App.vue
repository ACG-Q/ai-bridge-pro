<script lang="ts" setup>
import { ref, onMounted } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import { GetThemeResult, GetIgnoreListResult, Theme } from '@/types';

const activeTab = ref('filter');
const ignoreInput = ref('');
const ignoreList = ref<string[]>([]);
const virtualFiles = ref<any[]>([]);
const virtualConfig = ref({ maxCount: 10, expiryDays: 2, maxTotalSizeMB: 5 });
const theme = ref<Theme>('system');
const saveStatus = ref('');

onMounted(async () => {
  await loadIgnoreList();
  await loadVirtualFiles();
  await loadVirtualConfig();
  await loadTheme();
});


async function loadIgnoreList() {
  const result = await browser.storage.local.get(['ignoreList']) as GetIgnoreListResult;
  ignoreList.value = result.ignoreList ||  [
            '.git', 'node_modules', '.ico', '.svg', '.map',
            '.png', '.jpg', '.jpeg', '.gif', '.webp',
            '.zip', '.tar', '.gz', '.rar', '.7z',
            'dist', 'build', '.vs', '.vscode', '.idea',
            '.dart_tool', '.cache', 'coverage', '.next', '.nuxt'
          ];
}

async function loadVirtualFiles() {
  const response = await browser.runtime.sendMessage({ action: 'getVirtualFilesMeta' });
  if (response.success) {
    virtualFiles.value = response.files;
  }
}

async function loadVirtualConfig() {
  const response = await browser.runtime.sendMessage({ action: 'getVirtualConfig' });
  if (response.success) {
    virtualConfig.value = response.config;
  }
}

async function loadTheme() {
  const result = await browser.storage.local.get(['theme']) as GetThemeResult;
  theme.value = result.theme || 'system';
  applyTheme(theme.value);
}

function applyTheme(newTheme: Theme) {
  const root = document.documentElement;
  if (newTheme === 'light') {
    root.classList.add('theme-light');
    root.classList.remove('theme-dark');
  } else if (newTheme === 'dark') {
    root.classList.add('theme-dark');
    root.classList.remove('theme-light');
  } else {
    root.classList.remove('theme-light', 'theme-dark');
  }
}

function addIgnoreRule() {
  const value = ignoreInput.value.trim();
  if (value && !ignoreList.value.includes(value)) {
    ignoreList.value.push(value);
    ignoreInput.value = '';
  }
}

function removeIgnoreRule(rule: string) {
  ignoreList.value = ignoreList.value.filter((r) => r !== rule);
}

async function saveIgnoreList() {
  await browser.storage.local.set({ ignoreList: ignoreList.value });
  showSaveStatus('设置已保存', 'success');
  
  // 通知内容脚本刷新
  const tabs = await browser.tabs.query({});
  tabs.forEach(tab => {
    if (tab.url && (tab.url.includes('gemini') || tab.url.includes('deepseek') || tab.url.includes('chatgpt'))) {
      if (tab.id) {
        browser.tabs.sendMessage(tab.id, { action: 'refreshIgnoreList' }).catch(() => {});
      }
    }
  });
}

async function resetIgnoreList() {
  ignoreList.value =  [
            '.git', 'node_modules', '.ico', '.svg', '.map',
            '.png', '.jpg', '.jpeg', '.gif', '.webp',
            '.zip', '.tar', '.gz', '.rar', '.7z',
            'dist', 'build', '.vs', '.vscode', '.idea',
            '.dart_tool', '.cache', 'coverage', '.next', '.nuxt'
          ];
  await saveIgnoreList();
}

async function saveVirtualConfig() {
  await browser.runtime.sendMessage({
    action: 'updateVirtualConfig',
    config: virtualConfig.value,
  });
  showSaveStatus('虚拟文件设置已保存', 'success');
  await loadVirtualFiles();
}

async function deleteVirtualFile(id: string) {
  if (!confirm('确定要删除这个虚拟文件吗？')) return;
  
  await browser.runtime.sendMessage({ action: 'deleteVirtualFile', id });
  await loadVirtualFiles();
  showSaveStatus('虚拟文件已删除', 'success');
}

async function saveTheme() {
  applyTheme(theme.value);
  await browser.storage.local.set({ theme: theme.value });
  
  // 通知 background 和 content scripts
  browser.runtime.sendMessage({ action: 'setTheme', theme: theme.value }).catch(() => {});
  showSaveStatus('主题已更新', 'success');
}

function showSaveStatus(message: string, type: 'success' | 'error') {
  saveStatus.value = message;
  setTimeout(() => {
    saveStatus.value = '';
  }, 3000);
}

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleString('zh-CN');
}

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
</script>

<template>
  <div class="dashboard-container">
    <!-- 侧边栏 -->
    <aside class="sidebar">
      <div class="logo">
        <span class="logo-icon">🚀</span>
        <span class="logo-text">AI Code Bridge</span>
      </div>
      <nav class="nav">
        <div
          :class="['nav-item', { active: activeTab === 'filter' }]"
          @click="activeTab = 'filter'"
        >
          <span class="nav-icon">⚙️</span>
          <span class="nav-text">文件过滤</span>
        </div>
        <div
          :class="['nav-item', { active: activeTab === 'virtual' }]"
          @click="activeTab = 'virtual'"
        >
          <span class="nav-icon">📄</span>
          <span class="nav-text">虚拟文件</span>
        </div>
        <div
          :class="['nav-item', { active: activeTab === 'appearance' }]"
          @click="activeTab = 'appearance'"
        >
          <span class="nav-icon">🎨</span>
          <span class="nav-text">外观设置</span>
        </div>
        <div
          :class="['nav-item', { active: activeTab === 'about' }]"
          @click="activeTab = 'about'"
        >
          <span class="nav-icon">ℹ️</span>
          <span class="nav-text">关于插件</span>
        </div>
      </nav>
      <div class="sidebar-footer">
        <div class="version">v1.6.0</div>
      </div>
    </aside>

    <!-- 主内容区 -->
    <main class="content">
      <!-- 文件过滤页面 -->
      <div v-show="activeTab === 'filter'" class="page active">
        <div class="page-header">
          <h1>文件过滤配置</h1>
          <p class="description">设置扫描项目目录时需要忽略的文件或文件夹</p>
        </div>

        <div class="input-section">
          <div class="input-group">
            <Input
              v-model="ignoreInput"
              placeholder="例如：.exe, node_modules, dist"
              @keyup.enter="addIgnoreRule"
            />
            <Button @click="addIgnoreRule">➕ 添加规则</Button>
          </div>
          <p class="input-hint">支持文件夹名称或文件后缀，如：node_modules、.log、dist</p>
        </div>

        <div class="tags-section">
          <div class="tags-header">
            <span class="tags-title">忽略规则列表</span>
            <span class="tags-count">{{ ignoreList.length }} 条规则</span>
          </div>
          <div class="tags-container">
            <div v-if="ignoreList.length === 0" class="empty-state">
              <span class="empty-icon">📂</span>
              <p>暂无过滤规则</p>
              <p class="empty-hint">点击上方输入框添加需要忽略的文件或文件夹</p>
            </div>
            <div v-else class="tags-cloud">
              <span
                v-for="rule in ignoreList"
                :key="rule"
                class="tag"
              >
                {{ rule }}
                <button class="tag-remove" @click="removeIgnoreRule(rule)">×</button>
              </span>
            </div>
          </div>
        </div>

        <div class="action-bar">
          <Button variant="secondary" @click="resetIgnoreList">🔄 恢复默认</Button>
          <Button variant="primary" @click="saveIgnoreList">💾 保存更改</Button>
          <span v-if="saveStatus" class="status-message">{{ saveStatus }}</span>
        </div>
      </div>

      <!-- 虚拟文件管理页面 -->
      <div v-show="activeTab === 'virtual'" class="page">
        <div class="page-header">
          <h1>虚拟文件管理</h1>
          <p class="description">从网页捕获的 DOM 快照，可注入到 AI 对话中</p>
        </div>

        <div class="settings-group">
          <div class="config-row">
            <div>
              <label>最大保存数量</label>
              <input
                v-model.number="virtualConfig.maxCount"
                type="number"
                min="1"
                max="50"
                class="config-input"
              />
            </div>
            <div>
              <label>有效期（天）</label>
              <input
                v-model.number="virtualConfig.expiryDays"
                type="number"
                min="1"
                max="30"
                class="config-input"
              />
            </div>
            <Button @click="saveVirtualConfig">保存设置</Button>
          </div>
        </div>

        <div class="tags-section">
          <div class="tags-header">
            <span class="tags-title">已保存的虚拟文件</span>
            <span class="tags-count">{{ virtualFiles.length }} 个文件</span>
          </div>
          <div class="virtual-list">
            <div v-if="virtualFiles.length === 0" class="empty-state">
              <span class="empty-icon">📄</span>
              <p>暂无虚拟文件</p>
              <p class="empty-hint">在 Popup 中点击「捕获」保存网页快照</p>
            </div>
            <div v-else class="file-list">
              <div
                v-for="file in virtualFiles"
                :key="file.id"
                class="file-item"
              >
                <div class="file-info">
                  <div class="file-name">
                    {{ file.isApiCapture ? '📊' : '📸' }} {{ file.name }}
                  </div>
                  <div class="file-meta">
                    <span>大小：{{ formatSize(file.size) }}</span>
                    <span>捕获时间：{{ formatDate(file.createdAt) }}</span>
                    <span v-if="file.isApiCapture">请求数：{{ file.requestCount }}</span>
                  </div>
                </div>
                <Button variant="danger" size="small" @click="deleteVirtualFile(file.id)">删除</Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 外观设置页面 -->
      <div v-show="activeTab === 'appearance'" class="page">
        <div class="page-header">
          <h1>外观设置</h1>
          <p class="description">自定义插件界面主题</p>
        </div>

        <div class="settings-group">
          <label class="setting-label">主题</label>
          <select v-model="theme" class="theme-select">
            <option value="system">跟随系统</option>
            <option value="light">浅色</option>
            <option value="dark">深色</option>
          </select>
          <p class="input-hint">改变主题后，所有已打开的页面会自动更新</p>
          <Button @click="saveTheme" style="margin-top: 16px;">保存主题设置</Button>
        </div>
      </div>

      <!-- 关于页面 -->
      <div v-show="activeTab === 'about'" class="page">
        <div class="page-header">
          <h1>关于插件</h1>
          <p class="description">AI Code Bridge 使用指南</p>
        </div>

        <div class="about-content">
          <div class="about-card">
            <div class="card-icon">🎯</div>
            <h3>快速开始</h3>
            <ol class="guide-list">
              <li>打开支持的 AI 平台（Gemini、DeepSeek、ChatGPT）</li>
              <li>点击工具栏的「挂载项目代码」按钮</li>
              <li>选择您的项目目录</li>
              <li>在文件列表中选择需要注入的代码文件</li>
              <li>发送消息时，选中的代码会自动添加到输入框</li>
            </ol>
          </div>

          <div class="about-card">
            <div class="card-icon">✨</div>
            <h3>核心功能</h3>
            <ul class="feature-list">
              <li>📂 一键挂载项目目录</li>
              <li>🔍 智能搜索过滤文件</li>
              <li>🌳 树状/列表双视图切换</li>
              <li>📊 实时 Token 估算</li>
              <li>🎨 文件类型图标识别</li>
              <li>⚡ 自动注入代码到对话</li>
              <li>📸 捕获网页为虚拟文件</li>
            </ul>
          </div>

          <div class="about-card">
            <div class="card-icon">🔧</div>
            <h3>支持平台</h3>
            <div class="platform-list">
              <span class="platform-badge">Gemini</span>
              <span class="platform-badge">DeepSeek</span>
              <span class="platform-badge">ChatGPT</span>
            </div>
          </div>

          <div class="about-card">
            <div class="card-icon">💡</div>
            <h3>使用技巧</h3>
            <ul class="tips-list">
              <li>💡 点击工具栏的「诊断」按钮可测试插件是否正常工作</li>
              <li>💡 在文件列表中可搜索文件名快速定位</li>
              <li>💡 支持全选/清空所有选中的文件</li>
              <li>💡 工具栏可随时隐藏，通过插件图标恢复显示</li>
              <li>💡 使用「捕获」保存网页快照为虚拟文件</li>
            </ul>
          </div>

          <div class="about-footer">
            <p>© 2024 AI Code Bridge Team</p>
            <p>开源项目 | 持续更新中</p>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.dashboard-container {
  display: flex;
  min-height: 100vh;
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  font-family: var(--font-family);
}

.sidebar {
  width: 260px;
  background: var(--color-bg-secondary);
  border-right: var(--border-width) solid var(--color-border);
  padding: var(--spacing-4xl);
  display: flex;
  flex-direction: column;
}

.logo {
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
  margin-bottom: var(--spacing-5xl);
  padding-bottom: var(--spacing-2xl);
  border-bottom: var(--border-width) solid var(--color-border);
}

.logo-icon {
  font-size: var(--font-size-4xl);
}

.logo-text {
  font-size: var(--font-size-xl);
  font-weight: 600;
  background: linear-gradient(135deg, var(--color-white), var(--color-accent));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
  padding: var(--spacing-lg) var(--spacing-xl);
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: all var(--transition-base);
  color: var(--color-text-secondary);
}

.nav-item:hover {
  background: var(--color-bg-tertiary);
  color: var(--color-text-primary);
}

.nav-item.active {
  background: var(--color-accent-bg);
  color: var(--color-accent);
  font-weight: 500;
}

.nav-icon {
  font-size: var(--font-size-xl);
}

.sidebar-footer {
  padding-top: var(--spacing-2xl);
  border-top: var(--border-width) solid var(--color-border);
  text-align: center;
}

.version {
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.content {
  flex: 1;
  padding: var(--spacing-5xl);
  overflow-y: auto;
}

.page {
  max-width: 900px;
}

.page-header {
  margin-bottom: var(--spacing-5xl);
}

.page-header h1 {
  font-size: var(--font-size-3xl);
  font-weight: 600;
  margin-bottom: var(--spacing-lg);
  color: var(--color-text-primary);
}

.description {
  font-size: var(--font-size-base);
  color: var(--color-text-secondary);
}

.input-section {
  margin-bottom: var(--spacing-5xl);
}

.input-group {
  display: flex;
  gap: var(--spacing-lg);
  margin-bottom: var(--spacing-lg);
}

.input-group input {
  flex: 1;
}

.input-hint {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.tags-section {
  margin-bottom: var(--spacing-5xl);
}

.tags-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--spacing-xl);
}

.tags-title {
  font-size: var(--font-size-lg);
  font-weight: 500;
}

.tags-count {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.tags-container {
  background: var(--color-bg-secondary);
  border-radius: var(--radius-2xl);
  padding: var(--spacing-2xl);
  border: var(--border-width) solid var(--color-border);
}

.tags-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
  background: var(--color-bg-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-full);
  padding: var(--spacing-xs) var(--spacing-lg);
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

.tag-remove {
  background: none;
  border: none;
  color: var(--color-text-tertiary);
  cursor: pointer;
  font-size: var(--font-size-lg);
  padding: 0 var(--spacing-xxs);
  transition: color var(--transition-base);
}

.tag-remove:hover {
  color: var(--color-danger);
}

.empty-state {
  text-align: center;
  padding: var(--spacing-5xl);
  color: var(--color-text-secondary);
}

.empty-icon {
  font-size: var(--font-size-5xl);
  display: block;
  margin-bottom: var(--spacing-lg);
}

.empty-hint {
  font-size: var(--font-size-sm);
  margin-top: var(--spacing-md);
}

.action-bar {
  display: flex;
  gap: var(--spacing-lg);
  align-items: center;
  margin-top: var(--spacing-5xl);
}

.status-message {
  font-size: var(--font-size-sm);
  color: var(--color-success);
  margin-left: var(--spacing-lg);
}

.settings-group {
  background: var(--color-bg-secondary);
  border-radius: var(--radius-2xl);
  padding: var(--spacing-2xl);
  margin-bottom: var(--spacing-5xl);
  border: var(--border-width) solid var(--color-border);
}

.config-row {
  display: flex;
  gap: var(--spacing-2xl);
  align-items: flex-end;
  flex-wrap: wrap;
}

.config-input {
  width: 80px;
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--spacing-sm) var(--spacing-md);
  font-size: var(--font-size-base);
}

.setting-label {
  display: block;
  margin-bottom: var(--spacing-lg);
  font-weight: 500;
  font-size: var(--font-size-base);
}

.theme-select {
  width: 100%;
  padding: var(--spacing-md);
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--font-size-base);
}

.virtual-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
}

.file-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--spacing-lg);
  background: var(--color-bg-primary);
  border-radius: var(--radius-lg);
  border: var(--border-width) solid var(--color-border);
}

.file-info {
  flex: 1;
}

.file-name {
  font-weight: 500;
  margin-bottom: var(--spacing-sm);
  font-size: var(--font-size-base);
}

.file-meta {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  display: flex;
  gap: var(--spacing-xl);
}

.about-content {
  display: grid;
  gap: var(--spacing-5xl);
}

.about-card {
  background: var(--color-bg-secondary);
  border-radius: var(--radius-2xl);
  padding: var(--spacing-5xl);
  border: var(--border-width) solid var(--color-border);
}

.card-icon {
  font-size: var(--font-size-5xl);
  margin-bottom: var(--spacing-lg);
}

.about-card h3 {
  font-size: var(--font-size-xl);
  font-weight: 600;
  margin-bottom: var(--spacing-lg);
}

.guide-list,
.feature-list,
.tips-list {
  padding-left: var(--spacing-5xl);
  color: var(--color-text-secondary);
  line-height: 1.8;
}

.guide-list li,
.feature-list li,
.tips-list li {
  margin-bottom: var(--spacing-sm);
}

.platform-list {
  display: flex;
  gap: var(--spacing-lg);
}

.platform-badge {
  background: var(--color-accent-bg);
  color: var(--color-accent);
  padding: var(--spacing-sm) var(--spacing-xl);
  border-radius: var(--radius-full);
  font-size: var(--font-size-sm);
  font-weight: 500;
}

.about-footer {
  text-align: center;
  padding: var(--spacing-5xl);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-sm);
}

.about-footer p {
  margin: var(--spacing-sm) 0;
}
</style>
