<script lang="ts" setup>
import { ref, onMounted, computed } from 'vue';
import Switch from '@/components/Switch.vue';
import Button from '@/components/Button.vue';
import Card from '@/components/Card.vue';
import Modal from '@/components/Modal.vue';
import type { GetThemeResult, GetCaptureDOMResponse, Theme } from '@/types';
import { showToast } from '@/utils/browserToast';


// 状态
const isVisible = ref(true);
const isEnabled = ref(true);
const currentTheme = ref<Theme>('system');
const showAboutModal = ref(false);
const version = import.meta.env.VITE_APP_VERSION || '1.0.0';

// 加载设置
onMounted(async () => {
  await loadSettings();
  await loadTheme();
});

async function loadSettings() {
  const result = await browser.storage.local.get(['bridgeVisible', 'bridgeEnabled']);
  isVisible.value = result.bridgeVisible !== false;
  isEnabled.value = result.bridgeEnabled !== false;
}

async function loadTheme() {
  const result = await browser.storage.local.get(['theme']) as GetThemeResult;
  currentTheme.value = result.theme || 'system';
  applyTheme(currentTheme.value);
}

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

// 处理开关变化
async function handleVisibleChange(value: boolean) {
  isVisible.value = value;
  await browser.storage.local.set({ bridgeVisible: value });
  const tab = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab[0]?.id) {
    browser.tabs.sendMessage(tab[0].id, { action: 'toggleBar', value }).catch(() => {});
  }
}

async function handleEnabledChange(value: boolean) {
  isEnabled.value = value;
  await browser.storage.local.set({ bridgeEnabled: value });
  const tab = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab[0]?.id) {
    browser.tabs.sendMessage(tab[0].id, { action: 'toggleEnabled', value }).catch(() => {});
  }
}

// 主题变化
async function handleThemeChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  const newTheme = target.value as Theme;
  currentTheme.value = newTheme;
  applyTheme(newTheme);
  await browser.storage.local.set({ theme: newTheme });
  
  // 通知 background 和 content scripts
  browser.runtime.sendMessage({ action: 'setTheme', theme: newTheme }).catch(() => {});
  showToast('主题已更新', { type: 'success' });
}

// 捕获 DOM
async function captureDOM() {
  const tab = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab[0]?.id) {
    showToast('无法获取当前标签页', { type: 'error' });
    return;
  }
  
  try {
    let response = await browser.tabs.sendMessage(tab[0].id, { action: 'captureDOM' }) as GetCaptureDOMResponse;
    
    if (response?.success) {
      showToast(`已捕获页面：${response.file?.name || '未知'}`, { type: 'success' });
    } else {
      throw new Error(response?.error || '未知错误');
    }
  } catch (err: any) {
    console.log('尝试动态注入...', err);
    try {
      await browser.scripting.executeScript({
        target: { tabId: tab[0].id! },
        files: ['content-scripts/content.js' as any],
      });
      
      const response = await browser.tabs.sendMessage(tab[0].id!, { action: 'captureDOM' }) as GetCaptureDOMResponse;
      if (response?.success) {
        showToast(`已捕获页面：${response.file?.name || '未知'}`, { type: 'success' });
      } else {
        showToast(`捕获失败：${response?.error || '未知错误'}`, { type: 'error' });
      }
    } catch (injErr: any) {
      showToast('捕获失败：无法注入脚本', { type: 'error' });
    }
  }
}

// 打开 Dashboard
function openDashboard() {
  browser.runtime.openOptionsPage();
}


</script>

<template>
  <div class="popup-container">
    <!-- 头部 -->
    <div class="header">
      <div class="header-left">
        <span class="header-icon">🚀</span>
        <span class="header-title">AI Code Bridge</span>
      </div>
      <span class="header-badge">Pro</span>
    </div>

    <!-- 设置区域 -->
    <div class="settings-section">
      <!-- 工具栏显示开关 -->
      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-label">
            <span class="setting-icon">👁️</span>
            <span>工具栏显示</span>
          </div>
          <Switch v-model="isVisible" @change="handleVisibleChange" />
        </div>
        <div class="setting-desc">控制是否在页面显示工具栏</div>
      </div>

      <!-- 注入功能开关 -->
      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-label">
            <span class="setting-icon">⚡</span>
            <span>代码注入功能</span>
            <span :class="['status-indicator', isEnabled ? 'active' : 'inactive']">
              {{ isEnabled ? '✅' : '⏸️' }}
            </span>
          </div>
          <Switch v-model="isEnabled" @change="handleEnabledChange" />
        </div>
        <div class="setting-desc">关闭后，选中的文件不会自动添加到消息中</div>
      </div>

      <!-- 主题选择 -->
      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-label">
            <span class="setting-icon">🌓</span>
            <span>主题</span>
          </div>
          <select
            :value="currentTheme"
            class="theme-select"
            @change="handleThemeChange"
          >
            <option value="system">跟随系统</option>
            <option value="light">浅色</option>
            <option value="dark">深色</option>
          </select>
        </div>
        <div class="setting-desc">选择插件界面主题</div>
      </div>
    </div>

    <!-- 分割线 -->
    <div class="divider"></div>

    <!-- 操作按钮 -->
    <div class="action-buttons">
      <Button variant="secondary" @click="captureDOM">📸 捕获</Button>
      <Button variant="secondary" @click="openDashboard">⚙️ 设置</Button>
    </div>

    <!-- 页脚 -->
    <div class="footer">
      <span>v{{ version }}</span>
      <span>|</span>
      <span>支持多款在线 AI</span>
      <span>|</span>
      <a class="footer-link" @click="showAboutModal = true">关于</a>
    </div>

    <!-- 关于模态框 -->
    <Modal v-model="showAboutModal" title="AI Code Bridge Pro">
      <div class="about-content">
        <p><strong>版本</strong> {{ version }}</p>
        <p><strong>功能</strong> 将本地项目代码快速注入到 AI 对话中</p>
        <p><strong>支持平台</strong> Gemini | DeepSeek | ChatGPT</p>
        <hr />
        <p><strong>使用技巧</strong></p>
        <ul>
          <li>点击「挂载项目代码」选择项目目录</li>
          <li>支持搜索过滤文件，快速定位</li>
          <li>选中文件后自动注入到消息中</li>
          <li>可在高级设置中自定义忽略规则</li>
          <li>右键菜单可快速隐藏/显示工具栏</li>
          <li>点击「捕获」可保存网页快照为虚拟文件</li>
        </ul>
      </div>
      <template #footer>
        <Button @click="showAboutModal = false">知道了</Button>
      </template>
    </Modal>
</div>
</template>

<style scoped>
.popup-container {
  width: 320px;
  min-height: 400px;
  padding: var(--spacing-4xl);
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  font-family: var(--font-family);
  display: flex;
  flex-direction: column;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--spacing-5xl);
  padding: var(--spacing-3xl) var(--spacing-4xl);
  background: linear-gradient(135deg, var(--color-bg-secondary) 0%, var(--color-bg-primary) 100%);
  border-radius: var(--radius-2xl);
  border: var(--border-width) solid var(--color-border);
}

.header-left {
  display: flex;
  align-items: center;
  gap: var(--spacing-xl);
}

.header-icon {
  font-size: var(--font-size-5xl);
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
  transition: transform var(--transition-base);
}

.header-icon:hover {
  transform: scale(1.1);
}

.header-title {
  font-size: var(--font-size-xl);
  font-weight: 700;
  background: linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-dark) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: -0.3px;
}

.header-badge {
  font-size: var(--font-size-xs);
  font-weight: 600;
  background: linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-dark) 100%);
  padding: var(--spacing-xxs) var(--spacing-lg);
  border-radius: var(--radius-full);
  color: var(--color-white);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  box-shadow: 0 2px 8px rgba(10, 132, 255, 0.3);
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3xl);
  margin-bottom: var(--spacing-4xl);
}

.setting-item {
  padding: var(--spacing-3xl);
  background: var(--color-bg-secondary);
  border-radius: var(--radius-xl);
  border: var(--border-width) solid var(--color-border);
  transition: all var(--transition-base);
}

.setting-item:hover {
  border-color: var(--color-accent-border);
  box-shadow: var(--shadow-focus);
}

.setting-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--spacing-sm);
}

.setting-label {
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
  font-size: var(--font-size-md);
  font-weight: 600;
  color: var(--color-text-primary);
}

.setting-icon {
  font-size: var(--font-size-2xl);
  transition: transform var(--transition-base);
}

.setting-item:hover .setting-icon {
  transform: scale(1.15);
}

.setting-desc {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  padding-left: calc(var(--spacing-lg) + var(--font-size-2xl));
  margin-top: var(--spacing-xs);
}

.status-indicator {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-sm);
  font-size: var(--font-size-sm);
  padding: var(--spacing-xxs) var(--spacing-md);
  border-radius: var(--radius-full);
  transition: all var(--transition-base);
}

.status-indicator.active {
  color: var(--color-success);
  background: rgba(48, 209, 88, 0.1);
}

.status-indicator.inactive {
  color: var(--color-warning);
  background: rgba(255, 159, 10, 0.1);
}

.theme-select {
  background: var(--color-bg-tertiary);
  color: var(--color-text-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-sm) var(--spacing-xl);
  font-size: var(--font-size-sm);
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition-base);
  min-width: 120px;
}

.theme-select:hover {
  border-color: var(--color-accent-border);
  background: var(--color-bg-secondary);
}

.theme-select:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: var(--shadow-focus);
}

.divider {
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--color-border), transparent);
  margin: var(--spacing-2xl) 0;
}

.action-buttons {
  display: flex;
  gap: var(--spacing-lg);
  margin: var(--spacing-2xl) 0;
}

.action-buttons :deep(.btn) {
  flex: 1;
  justify-content: center;
  padding: var(--spacing-lg) var(--spacing-xl);
  font-weight: 600;
  border-radius: var(--radius-xl);
  transition: all var(--transition-base);
}

.action-buttons :deep(.btn-secondary) {
  background: var(--color-bg-secondary);
  border: var(--border-width) solid var(--color-border);
}

.action-buttons :deep(.btn-secondary:hover) {
  background: var(--color-bg-tertiary);
  border-color: var(--color-accent-border);
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.footer {
  margin-top: auto;
  padding-top: var(--spacing-3xl);
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  text-align: center;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: var(--spacing-lg);
}

.footer span {
  transition: color var(--transition-base);
}

.footer-link {
  color: var(--color-text-secondary);
  text-decoration: none;
  cursor: pointer;
  font-weight: 500;
  transition: all var(--transition-base);
  padding: var(--spacing-xxs) var(--spacing-md);
  border-radius: var(--radius-md);
}

.footer-link:hover {
  color: var(--color-accent);
  background: var(--color-accent-bg);
}

.about-content {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  line-height: 1.8;
}

.about-content p {
  margin: var(--spacing-md) 0;
}

.about-content hr {
  margin: var(--spacing-3xl) 0;
  border: none;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--color-border), transparent);
}

.about-content ul {
  margin: var(--spacing-lg) 0;
  padding-left: var(--spacing-5xl);
  list-style: disc;
}

.about-content li {
  margin: var(--spacing-sm) 0;
  transition: color var(--transition-base);
}

.about-content li:hover {
  color: var(--color-text-primary);
}
</style>
