<script lang="ts" setup>
import { ref, onMounted } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import type { Theme } from '@/types';
import { getIgnoreList, setIgnoreList, getTheme, setTheme as setThemeStorage, getDefaultIgnoreList } from '@/core/storage/config';
import {
  getVirtualFilesMeta,
  getVirtualConfig,
  updateVirtualConfig,
  deleteVirtualFile as _deleteVirtualFile,
  setTheme
} from '@/core/message/store';
import { showToast } from '@/utils/browserToast';

const activeTab = ref('filter');
const ignoreInput = ref('');
const ignoreList = ref<string[]>([]);
const virtualFiles = ref<any[]>([]);
const virtualConfig = ref({ maxCount: 10, expiryDays: 2, maxTotalSizeMB: 5 });
const theme = ref<Theme>('system');
const version = import.meta.env.VITE_APP_VERSION || '1.0.0';

onMounted(async () => {
  await loadIgnoreList();
  await loadVirtualFiles();
  await loadVirtualConfig();
  await loadTheme();
});

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'light') {
    root.classList.add('theme-light');
    root.classList.remove('theme-dark');
  } else if (theme === 'dark') {
    root.classList.add('theme-dark');
    root.classList.remove('theme-light');
  } else {
    root.classList.remove('theme-light', 'theme-dark');
  }
}

async function loadIgnoreList() {
  ignoreList.value = await getIgnoreList();
}

async function loadVirtualFiles() {
  try {
    virtualFiles.value = await getVirtualFilesMeta();
  } catch (error) {
    console.error('Failed to load virtual files:', error);
  }
}

async function loadVirtualConfig() {
  try {
    virtualConfig.value = await getVirtualConfig();
  } catch (error) {
    console.error('Failed to load virtual config:', error);
  }
}

async function loadTheme() {
  theme.value = await getTheme();
  applyTheme(theme.value);
}

async function addIgnoreRule() {
  const value = ignoreInput.value.trim();
  if (!value) return;

  if (ignoreList.value.includes(value)) {
    showToast('规则已存在', { type: 'warning' });
    return;
  }

  ignoreList.value.push(value);
  ignoreInput.value = '';
  await saveIgnoreList();
}

async function removeIgnoreRule(rule: string) {
  if (!confirm(`确定要删除规则「${rule}」吗？`)) return;

  ignoreList.value = ignoreList.value.filter((r) => r !== rule);
  await saveIgnoreList();
}

async function saveIgnoreList() {
  await setIgnoreList(ignoreList.value);
  showToast('设置已保存', { type: 'success' });
  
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
  ignoreList.value = getDefaultIgnoreList();
  await saveIgnoreList();
}

async function saveVirtualConfig() {
  try {
    await updateVirtualConfig({ config: virtualConfig.value });
    showToast('虚拟文件设置已保存', { type: 'success' });
    await loadVirtualFiles();
  } catch (error) {
    showToast('保存虚拟文件设置失败', { type: 'error' });
    console.error('Failed to save virtual config:', error);
  }
}

async function deleteVirtualFile(id: string) {
  if (!confirm('确定要删除这个虚拟文件吗？')) return;

  try {
    await _deleteVirtualFile({ id });
    await loadVirtualFiles();
    showToast('虚拟文件已删除', { type: 'success' });
  } catch (error) {
    showToast('删除虚拟文件失败', { type: 'error' });
    console.error('Failed to delete virtual file:', error);
  }
}

async function selectTheme(newTheme: Theme) {
  theme.value = newTheme;
  applyTheme(newTheme);
  await setThemeStorage(newTheme);

  try {
    await setTheme({ theme: newTheme });
  } catch (error) {
    console.error('Failed to set theme:', error);
  }
  showToast('主题已更新', { type: 'success' });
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
        <div class="version">v{{ version }}</div>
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
            <div>
              <label>最大总大小 (MB)</label>
              <input
                v-model.number="virtualConfig.maxTotalSizeMB"
                type="number"
                min="1"
                max="50"
                step="0.5"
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
          <label class="setting-label">选择主题</label>
          <div class="theme-cards">
            <div
              :class="['theme-card', { active: theme === 'system' }]"
              @click="selectTheme('system')"
            >
              <span class="theme-icon">🌓</span>
              <span class="theme-name">跟随系统</span>
            </div>
            <div
              :class="['theme-card', { active: theme === 'light' }]"
              @click="selectTheme('light')"
            >
              <span class="theme-icon">☀️</span>
              <span class="theme-name">浅色</span>
            </div>
            <div
              :class="['theme-card', { active: theme === 'dark' }]"
              @click="selectTheme('dark')"
            >
              <span class="theme-icon">🌙</span>
              <span class="theme-name">深色</span>
            </div>
          </div>
          <p class="input-hint">选择主题后，所有已打开的页面会自动更新</p>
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
            <p>© 2026 AI Code Bridge Team</p>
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
  width: 280px;
  background: linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-primary) 100%);
  border-right: var(--border-width) solid var(--color-border);
  padding: var(--spacing-5xl);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
}

.logo {
  display: flex;
  align-items: center;
  gap: var(--spacing-xl);
  margin-bottom: var(--spacing-6xl);
  padding: var(--spacing-3xl);
  background: var(--color-bg-primary);
  border-radius: var(--radius-2xl);
  border: var(--border-width) solid var(--color-border);
  transition: all var(--transition-base);
}

.logo:hover {
  border-color: var(--color-accent-border);
  box-shadow: var(--shadow-focus);
}

.logo-icon {
  font-size: var(--font-size-5xl);
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
  transition: transform var(--transition-base);
}

.logo:hover .logo-icon {
  transform: scale(1.1);
}

.logo-text {
  font-size: var(--font-size-lg);
  font-weight: 700;
  background: linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-dark) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: -0.3px;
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
  gap: var(--spacing-xl);
  padding: var(--spacing-xl) var(--spacing-2xl);
  border-radius: var(--radius-xl);
  cursor: pointer;
  transition: all var(--transition-base);
  color: var(--color-text-secondary);
  font-weight: 500;
  border: var(--border-width) solid transparent;
}

.nav-item:hover {
  background: var(--color-bg-tertiary);
  color: var(--color-text-primary);
  transform: translateX(4px);
}

.nav-item.active {
  background: linear-gradient(135deg, var(--color-accent-bg) 0%, var(--color-accent-light) 100%);
  color: var(--color-accent);
  font-weight: 600;
  border-color: var(--color-accent-border);
  box-shadow: var(--shadow-focus);
}

.nav-icon {
  font-size: var(--font-size-2xl);
  transition: transform var(--transition-base);
}

.nav-item:hover .nav-icon {
  transform: scale(1.15);
}

.sidebar-footer {
  padding-top: var(--spacing-3xl);
  margin-top: var(--spacing-3xl);
  border-top: 1px solid var(--color-border);
  text-align: center;
}

.version {
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  font-weight: 500;
  letter-spacing: 0.5px;
}

.content {
  flex: 1;
  padding: var(--spacing-6xl);
  overflow-y: auto;
  background: var(--color-bg-primary);
}

.page {
  max-width: 1000px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: var(--spacing-6xl);
  padding-bottom: var(--spacing-3xl);
  border-bottom: 1px solid var(--color-border);
}

.page-header h1 {
  font-size: var(--font-size-4xl);
  font-weight: 700;
  margin-bottom: var(--spacing-lg);
  color: var(--color-text-primary);
  background: linear-gradient(135deg, var(--color-text-primary) 0%, var(--color-accent) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.description {
  font-size: var(--font-size-base);
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.input-section {
  margin-bottom: var(--spacing-5xl);
}

.input-group {
  display: flex;
  gap: var(--spacing-lg);
  margin-bottom: var(--spacing-xl);
}

.input-group input {
  flex: 1;
}

.input-hint {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  margin-top: var(--spacing-sm);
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
  font-weight: 600;
  color: var(--color-text-primary);
}

.tags-count {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  padding: var(--spacing-xxs) var(--spacing-md);
  background: var(--color-bg-secondary);
  border-radius: var(--radius-full);
}

.tags-container {
  background: var(--color-bg-secondary);
  border-radius: var(--radius-2xl);
  padding: var(--spacing-3xl);
  border: var(--border-width) solid var(--color-border);
  min-height: 120px;
  transition: all var(--transition-base);
}

.tags-container:hover {
  border-color: var(--color-accent-border);
}

.tags-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-md);
  background: linear-gradient(135deg, var(--color-bg-primary) 0%, var(--color-bg-secondary) 100%);
  border: 1px solid var(--color-border);
  border-radius: 9999px;
  padding: var(--spacing-sm) var(--spacing-xl);
  padding-right: var(--spacing-lg);
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
  font-weight: 500;
  transition: all var(--transition-base);
  box-shadow: var(--shadow-sm), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  position: relative;
  overflow: hidden;
}

.tag::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
  opacity: 0;
  transition: opacity var(--transition-base);
}

.tag:hover {
  border-color: var(--color-accent-border);
  transform: translateY(-2px) scale(1.02);
  box-shadow: var(--shadow-md), inset 0 1px 0 rgba(255, 255, 255, 0.15);
  background: linear-gradient(135deg, var(--color-bg-secondary) 0%, var(--color-bg-tertiary) 100%);
}

.tag:hover::before {
  opacity: 1;
}

.tag-remove {
  background: none;
  border: none;
  color: var(--color-text-tertiary);
  cursor: pointer;
  font-size: var(--font-size-base);
  padding: 0;
  transition: all var(--transition-base);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  margin-left: var(--spacing-xs);
  position: relative;
  opacity: 0.6;
}

.tag-remove:hover {
  opacity: 1;
  color: var(--color-danger);
  background: rgba(255, 69, 58, 0.15);
  transform: scale(1.1);
}

.tag-remove:active {
  transform: scale(0.95);
}

.empty-state {
  text-align: center;
  padding: var(--spacing-6xl);
  color: var(--color-text-secondary);
}

.empty-icon {
  font-size: var(--font-size-6xl);
  display: block;
  margin-bottom: var(--spacing-xl);
  opacity: 0.5;
}

.empty-hint {
  font-size: var(--font-size-sm);
  margin-top: var(--spacing-md);
  color: var(--color-text-tertiary);
}

.action-bar {
  display: flex;
  gap: var(--spacing-lg);
  align-items: center;
  margin-top: var(--spacing-5xl);
  padding-top: var(--spacing-3xl);
  border-top: 1px solid var(--color-border);
}

.status-message {
  font-size: var(--font-size-sm);
  color: var(--color-success);
  margin-left: var(--spacing-lg);
  font-weight: 500;
}

.settings-group {
  background: var(--color-bg-secondary);
  border-radius: var(--radius-2xl);
  padding: var(--spacing-4xl);
  margin-bottom: var(--spacing-5xl);
  border: var(--border-width) solid var(--color-border);
  transition: all var(--transition-base);
}

.settings-group:hover {
  border-color: var(--color-accent-border);
  box-shadow: var(--shadow-focus);
}

.config-row {
  display: flex;
  gap: var(--spacing-3xl);
  align-items: flex-end;
  flex-wrap: wrap;
}

.config-input {
  width: 100px;
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-md) var(--spacing-xl);
  font-size: var(--font-size-base);
  font-weight: 500;
  transition: all var(--transition-base);
}

.config-input:hover {
  border-color: var(--color-accent-border);
}

.config-input:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: var(--shadow-focus);
}

.setting-label {
  display: block;
  margin-bottom: var(--spacing-lg);
  font-weight: 600;
  font-size: var(--font-size-md);
  color: var(--color-text-primary);
}

.theme-select {
  width: 100%;
  padding: var(--spacing-xl);
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-xl);
  font-size: var(--font-size-base);
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition-base);
}

.theme-select:hover {
  border-color: var(--color-accent-border);
}

.theme-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--spacing-xl);
  margin-bottom: var(--spacing-xl);
}

.theme-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-md);
  padding: var(--spacing-4xl) var(--spacing-2xl);
  background: var(--color-bg-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-2xl);
  cursor: pointer;
  transition: all var(--transition-base);
  min-height: 120px;
}

.theme-card:hover {
  border-color: var(--color-accent-border);
  transform: translateY(-4px);
  box-shadow: var(--shadow-lg);
}

.theme-card.active {
  background: linear-gradient(135deg, var(--color-accent-bg) 0%, var(--color-accent-light) 100%);
  border-color: var(--color-accent);
  border-width: 2px;
  box-shadow: var(--shadow-focus);
}

.theme-icon {
  font-size: var(--font-size-6xl);
  transition: transform var(--transition-base);
}

.theme-card:hover .theme-icon {
  transform: scale(1.2);
}

.theme-name {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--color-text-primary);
}

.theme-select:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: var(--shadow-focus);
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
  padding: var(--spacing-2xl);
  background: var(--color-bg-primary);
  border-radius: var(--radius-xl);
  border: var(--border-width) solid var(--color-border);
  transition: all var(--transition-base);
}

.file-item:hover {
  border-color: var(--color-accent-border);
  transform: translateX(4px);
  box-shadow: var(--shadow-md);
}

.file-info {
  flex: 1;
}

.file-name {
  font-weight: 600;
  margin-bottom: var(--spacing-sm);
  font-size: var(--font-size-base);
  color: var(--color-text-primary);
}

.file-meta {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  display: flex;
  gap: var(--spacing-2xl);
  flex-wrap: wrap;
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
  transition: all var(--transition-base);
}

.about-card:hover {
  border-color: var(--color-accent-border);
  transform: translateY(-4px);
  box-shadow: var(--shadow-lg);
}

.card-icon {
  font-size: var(--font-size-6xl);
  margin-bottom: var(--spacing-xl);
  transition: transform var(--transition-base);
}

.about-card:hover .card-icon {
  transform: scale(1.1);
}

.about-card h3 {
  font-size: var(--font-size-xl);
  font-weight: 700;
  margin-bottom: var(--spacing-xl);
  color: var(--color-text-primary);
}

.guide-list,
.feature-list,
.tips-list {
  padding-left: var(--spacing-5xl);
  color: var(--color-text-secondary);
  line-height: 2;
  list-style: none;
}

.guide-list li,
.feature-list li,
.tips-list li {
  margin-bottom: var(--spacing-md);
  padding-left: var(--spacing-2xl);
  position: relative;
  transition: color var(--transition-base);
}

.guide-list li:hover,
.feature-list li:hover,
.tips-list li:hover {
  color: var(--color-text-primary);
}

.guide-list li::before {
  content: counter(step);
  counter-increment: step;
  position: absolute;
  left: 0;
  width: 24px;
  height: 24px;
  background: var(--color-accent-bg);
  color: var(--color-accent);
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xs);
  font-weight: 600;
}

.feature-list li::before,
.tips-list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 8px;
  height: 8px;
  background: var(--color-accent);
  border-radius: var(--radius-full);
}

.guide-list {
  counter-reset: step;
}

.platform-list {
  display: flex;
  gap: var(--spacing-lg);
  flex-wrap: wrap;
}

.platform-badge {
  padding: var(--spacing-sm) var(--spacing-2xl);
  background: linear-gradient(135deg, var(--color-accent-bg) 0%, var(--color-accent-light) 100%);
  color: var(--color-accent);
  border-radius: var(--radius-full);
  font-weight: 600;
  font-size: var(--font-size-sm);
  border: var(--border-width) solid var(--color-accent-border);
  transition: all var(--transition-base);
}

.platform-badge:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.about-footer {
  text-align: center;
  padding-top: var(--spacing-4xl);
  margin-top: var(--spacing-4xl);
  border-top: 1px solid var(--color-border);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-sm);
}

.about-footer p {
  margin: var(--spacing-sm) 0;
}
</style>
