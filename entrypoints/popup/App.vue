<script lang="ts" setup>
import { ref, onMounted, computed } from 'vue';
import Switch from '@/components/Switch.vue';
import Button from '@/components/Button.vue';
import Card from '@/components/Card.vue';
import Modal from '@/components/Modal.vue';
import Toast from '@/components/Toast.vue';
import type { GetThemeResult, GetCaptureDOMResponse, Theme } from '@/types';


// 状态
const isVisible = ref(true);
const isEnabled = ref(true);
const currentTheme = ref<Theme>('system');
const toastMessage = ref('');
const toastType = ref<'success' | 'warning' | 'error' | 'info'>('info');
const showAboutModal = ref(false);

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
  showToast('主题已更新', 'success');
}

// 捕获 DOM
async function captureDOM() {
  const tab = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab[0]?.id) {
    showToast('无法获取当前标签页', 'error');
    return;
  }
  
  try {
    let response = await browser.tabs.sendMessage(tab[0].id, { action: 'captureDOM' }) as GetCaptureDOMResponse;
    
    if (response?.success) {
      showToast(`已捕获页面：${response.file?.name || '未知'}`, 'success');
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
        showToast(`已捕获页面：${response.file?.name || '未知'}`, 'success');
      } else {
        showToast(`捕获失败：${response?.error || '未知错误'}`, 'error');
      }
    } catch (injErr: any) {
      showToast('捕获失败：无法注入脚本', 'error');
    }
  }
}

// 打开 Dashboard
function openDashboard() {
  browser.runtime.openOptionsPage();
}

// Toast 通知
function showToast(message: string, type: 'success' | 'warning' | 'error' | 'info' = 'info') {
  toastMessage.value = message;
  toastType.value = type;
  setTimeout(() => {
    toastMessage.value = '';
  }, 2000);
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
      <span>v1.6.0</span>
      <span>|</span>
      <span>支持多款在线 AI</span>
      <span>|</span>
      <a class="footer-link" @click="showAboutModal = true">关于</a>
    </div>

    <!-- 关于模态框 -->
    <Modal v-model="showAboutModal" title="AI Code Bridge Pro">
      <div class="about-content">
        <p><strong>版本</strong> 1.6.0</p>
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

    <!-- Toast 通知 -->
    <Teleport to="body">
      <Toast
        v-if="toastMessage"
        :message="toastMessage"
        :type="toastType"
        @close="toastMessage = ''"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.popup-container {
  width: 320px;
  padding: var(--spacing-4xl);
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  font-family: var(--font-family);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--spacing-5xl);
  padding-bottom: var(--spacing-2xl);
  border-bottom: var(--border-width) solid var(--color-border);
}

.header-left {
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
}

.header-icon {
  font-size: var(--font-size-4xl);
}

.header-title {
  font-size: var(--font-size-xl);
  font-weight: 600;
  background: linear-gradient(135deg, var(--color-white), var(--color-accent));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.header-badge {
  font-size: var(--font-size-xs);
  background: var(--color-accent-bg);
  padding: var(--spacing-xxs) var(--spacing-md);
  border-radius: var(--radius-2xl);
  color: var(--color-accent);
}

.settings-section {
  margin-bottom: var(--spacing-5xl);
}

.setting-item {
  margin-bottom: var(--spacing-4xl);
}

.setting-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--spacing-md);
}

.setting-label {
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
  font-size: var(--font-size-md);
  font-weight: 500;
}

.setting-icon {
  font-size: var(--font-size-xl);
}

.setting-desc {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  padding-left: var(--spacing-6xl);
}

.status-indicator {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-sm);
  font-size: var(--font-size-sm);
}

.status-indicator.active {
  color: var(--color-success);
}

.status-indicator.inactive {
  color: var(--color-warning);
}

.theme-select {
  background: var(--color-bg-secondary);
  color: var(--color-text-primary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--spacing-xs) var(--spacing-sm);
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.divider {
  height: var(--border-width);
  background: var(--color-border);
  margin: var(--spacing-4xl) 0;
}

.action-buttons {
  display: flex;
  gap: var(--spacing-lg);
  margin: var(--spacing-2xl) 0;
}

.footer {
  margin-top: var(--spacing-4xl);
  padding-top: var(--spacing-2xl);
  border-top: var(--border-width) solid var(--color-border);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  text-align: center;
  display: flex;
  justify-content: center;
  gap: var(--spacing-2xl);
}

.footer-link {
  color: var(--color-text-secondary);
  text-decoration: none;
  cursor: pointer;
  transition: color var(--transition-base);
}

.footer-link:hover {
  color: var(--color-accent);
}

.about-content {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.about-content p {
  margin: var(--spacing-md) 0;
}

.about-content hr {
  margin: var(--spacing-2xl) 0;
  border-color: var(--color-border);
}

.about-content ul {
  margin: var(--spacing-lg) 0;
  padding-left: var(--spacing-5xl);
}

.about-content li {
  margin: var(--spacing-sm) 0;
}
</style>
