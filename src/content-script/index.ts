import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { FileEntry, Theme } from '@/types';
import { getActiveConfig } from './core/config';
import { buildToolBar, updateBarVisibility, updateMountButtons } from './ui/ToolBar';
import { buildPickerPanel, showPicker, hidePicker, renderPickerContent, createFileListItem } from './ui/FilePicker';
import { updateCapsules } from './ui/CapsuleList';
import { showToast } from './ui/Toast';
import { initScanner, getScanState } from './file/scanner';
import { selectedFiles, toggleFile, selectAllFiles, clearAllFiles } from './file/selector';
import { setupSubmitHijacker, injectContextToEditor } from './file/injector';
import { getIgnoreList, getTheme } from '@/core/storage/config';
import { estimateTokens } from '@/utils/helpers';
import { getVirtualFiles } from '@/core/message/store';
import '@/styles/main.scss';

// 扩展 Window 接口，添加 File System Access API 类型
declare global {
  interface Window {
    showDirectoryPicker(options?: DirectoryPickerOptions): Promise<FileSystemDirectoryHandle>;
  }

  interface DirectoryPickerOptions {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: FileSystemHandle | string;
  }
}

// 全局状态
let ctx: ContentScriptContext;
let allFiles: FileEntry[] = [];
let isTreeMode = false;
let isVisible = true;
let isEnabled = true;
let currentDirHandle: FileSystemDirectoryHandle | null = null;
let animationFrameId: number | null = null;
let searchQuery = '';

// UI 元素引用（位于 Shadow DOM 内部）
let uiElements: {
  bar: HTMLElement | null;
  panel: HTMLElement | null;
  mask: HTMLElement | null;
  capsuleContainer: HTMLElement | null;
  statInfo: HTMLElement | null;
  viewToggle: HTMLElement | null;
  openPickerBtn: HTMLElement | null;
  unmountBtn: HTMLElement | null;
} = {
  bar: null,
  panel: null,
  mask: null,
  capsuleContainer: null,
  statInfo: null,
  viewToggle: null,
  openPickerBtn: null,
  unmountBtn: null,
};

// 应用主题到文档根元素
function applyThemeToDocument(theme: Theme) {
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

export async function main(contentCtx: ContentScriptContext) {
  ctx = contentCtx;
  initUI();
  setupEventListeners();
  startPositionSync();
  setupSubmitHijacker(
    selectedFiles,
    () => isEnabled,
    (context) => injectContextToEditor(selectedFiles, getActiveConfig, context),
    getActiveConfig
  );
  loadInitialState();
  setupSelectionListener();

  // 初始化时加载并应用保存的主题
  const savedTheme = await getTheme();
  applyThemeToDocument(savedTheme);
}

async function initUI() {
  if (uiElements.bar) return; // 已初始化

  // 直接创建 UI 容器，挂载到 body
  const container = document.createElement('div');
  container.id = 'ai-code-bridge-container';
  container.style.all = 'initial';
  container.style.position = 'relative';
  container.style.zIndex = '2147483647';

  // 构建 DOM 元素
  const bar = buildToolBar();
  const panel = buildPickerPanel();
  const mask = document.createElement('div');
  mask.className = 'acb-picker-mask';

  container.append(bar, panel, mask);
  document.body.append(container);

  // 保存元素引用
  uiElements = {
    bar,
    panel,
    mask,
    capsuleContainer: bar.querySelector('#capsule-container'),
    statInfo: bar.querySelector('#stat-info'),
    viewToggle: bar.querySelector('#view-toggle-btn'),
    openPickerBtn: bar.querySelector('#btn-open-picker'),
    unmountBtn: bar.querySelector('#btn-unmount'),
  };

  // 初始化胶囊区域
  updateCapsules(
    uiElements.capsuleContainer,
    selectedFiles,
    uiElements.statInfo,
    renderCurrentPickerContent
  );
  updateMountButtons(currentDirHandle, allFiles, uiElements.openPickerBtn, uiElements.unmountBtn);
}

function setupSelectionListener() {
  window.addEventListener('bridge-selection-changed', () => {
    updateCapsules(
      uiElements.capsuleContainer,
      selectedFiles,
      uiElements.statInfo,
      renderCurrentPickerContent
    );
    renderCurrentPickerContent();
  });
}

function renderCurrentPickerContent() {
  const container = uiElements.panel?.querySelector('#picker-content') as HTMLElement;
  const scanState = getScanState();
  renderPickerContent(
    container,
    searchQuery,
    allFiles,
    scanState || { isScanning: false, isPaused: false, allFiles: [], displayedCount: 0, totalFound: 0, context: null },
    (file: FileEntry) => createFileListItem(file, selectedFiles, toggleFile)
  );
}

function setupEventListeners() {
  if (!uiElements.bar || !uiElements.panel) return;

  // 辅助函数：在 Shadow DOM 中查找元素
  const getBarEl = (selector: string) => uiElements.bar?.querySelector(selector) as HTMLElement;
  const getPanelEl = (selector: string) => uiElements.panel?.querySelector(selector) as HTMLElement;

  getBarEl('#btn-open-picker')?.addEventListener('click', togglePicker);
  getBarEl('#btn-unmount')?.addEventListener('click', unmountProject);
  getBarEl('#btn-run-test')?.addEventListener('click', runSelfCheck);
  getBarEl('#btn-hide-bar')?.addEventListener('click', hideToolBar);
  getBarEl('#btn-virtual-files')?.addEventListener('click', showVirtualPicker);
  uiElements.viewToggle?.addEventListener('click', switchView);

  getPanelEl('#picker-panel-close')?.addEventListener('click', () => hidePicker(uiElements.panel!, uiElements.mask!));
  getPanelEl('#picker-search-input')?.addEventListener('input', (e) => {
    searchQuery = (e.target as HTMLInputElement).value;
    renderCurrentPickerContent();
  });
  getPanelEl('#picker-refresh-files')?.addEventListener('click', () => refreshFileList(false));
  getPanelEl('#picker-select-all')?.addEventListener('click', async () => {
    await selectAllFiles(allFiles);
    showToast(`已选择 ${selectedFiles.size} 个文件`, 'success');
  });
  getPanelEl('#picker-clear-all')?.addEventListener('click', () => {
    clearAllFiles();
    showToast('已清空所有文件', 'info');
  });
}

async function togglePicker() {
  if (!uiElements.panel) return;

  if (!currentDirHandle) {
    try {
      currentDirHandle = await window.showDirectoryPicker();
      const ignoreList = await getIgnoreList();

      showPicker(uiElements.panel, uiElements.mask!);
      setPickerContent('<div class="acb-picker-loading">📁 正在扫描目录...</div>');

      await initScanner(currentDirHandle, '', ignoreList, (files) => {
        allFiles = files;
        renderCurrentPickerContent();
        updateFileCount();
        updateMountButtons(currentDirHandle, allFiles, uiElements.openPickerBtn, uiElements.unmountBtn);
      });

      setTimeout(() => {
        const searchInput = uiElements.panel?.querySelector('#picker-search-input') as HTMLInputElement;
        if (searchInput) searchInput.focus();
      }, 100);
    } catch (e: unknown) {
      hidePicker(uiElements.panel, uiElements.mask!);
      if ((e as Error).name !== 'AbortError') {
        showToast('目录选择失败', 'error');
      }
    }
  } else {
    if (uiElements.panel.classList.contains('active')) {
      hidePicker(uiElements.panel, uiElements.mask!);
    } else {
      showPicker(uiElements.panel, uiElements.mask!);
      renderCurrentPickerContent();
    }
  }
}

function unmountProject() {
  currentDirHandle = null;
  allFiles = [];
  clearAllFiles();
  hidePicker(uiElements.panel!, uiElements.mask!);
  updateMountButtons(currentDirHandle, allFiles, uiElements.openPickerBtn, uiElements.unmountBtn);
  showToast('已退出挂载，项目代码已清空', 'info');
}

async function refreshFileList(silent = false) {
  if (!currentDirHandle) {
    if (!silent) showToast('请先挂载项目目录', 'warning');
    return;
  }

  try {
    setPickerContent('<div class="acb-picker-loading">📁 正在刷新目录...</div>');
    await initScanner(currentDirHandle, '', await getIgnoreList(), (files) => {
      allFiles = files;
      renderCurrentPickerContent();
      updateFileCount();
    });
    if (!silent) showToast('刷新完成', 'success');
  } catch (err) {
    console.error('刷新失败:', err);
    if (!silent) showToast('刷新失败', 'error');
  }
}

function updateFileCount() {
  const countEl = uiElements.panel?.querySelector('#picker-file-count');
  if (countEl) countEl.textContent = `${allFiles.length} 个文件`;
}

function switchView() {
  isTreeMode = !isTreeMode;
  if (uiElements.viewToggle) {
    uiElements.viewToggle.innerHTML = !isTreeMode ? '📋 列表视图' : '🌳 树状视图';
  }
  renderCurrentPickerContent();
}

function hideToolBar() {
  isVisible = false;
  updateBarVisibility(uiElements.bar!, isVisible);
  browser.storage.local.set({ bridgeVisible: false });
  showToast('工具栏已隐藏', 'info');
}

async function showVirtualPicker() {
  try {
    const files = await getVirtualFiles();
    if (!files || files.length === 0) {
      showToast('暂无虚拟文件', 'info');
      return;
    }

    searchQuery = '';
    allFiles = files.map((vf: any) => ({
      name: vf.name,
      path: `[虚拟文件] ${vf.name}`,
      size: vf.size,
      isVirtual: true,
      virtualId: vf.id,
      content: vf.content,
      handle: null as unknown as FileSystemFileHandle,
    }));
    renderCurrentPickerContent();

    if (uiElements.panel && !uiElements.panel.classList.contains('active')) {
      showPicker(uiElements.panel, uiElements.mask!);
    }
  } catch (error) {
    console.error('Failed to load virtual files:', error);
    showToast('加载虚拟文件失败', 'error');
  }
}

function startPositionSync() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);

  const sync = () => {
    if (!uiElements.bar) return;

    const config = getActiveConfig();
    const anchorEl = config?.anchor();
    const shouldBeVisible = isVisible && anchorEl && document.contains(anchorEl);

    if (shouldBeVisible) {
      const rect = anchorEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const offsetTop = uiElements.bar.offsetHeight + 8;
        const targetX = rect.left;
        const targetY = Math.max(8, rect.top - offsetTop);

        uiElements.bar.style.setProperty('--x', `${targetX}px`);
        uiElements.bar.style.setProperty('--y', `${targetY}px`);
        uiElements.bar.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
        uiElements.bar.style.width = `${Math.max(280, rect.width)}px`;
        uiElements.bar.classList.remove('hidden');
      } else {
        uiElements.bar.classList.add('hidden');
      }
    } else {
      uiElements.bar.classList.add('hidden');
    }

    animationFrameId = requestAnimationFrame(sync);
  };

  sync();
}

function runSelfCheck() {
  console.log('%c🔍 AI Code Bridge 诊断开始', 'color: #0a84ff; font-size: 14px; font-weight: bold;');

  const config = getActiveConfig();
  const results: string[] = [];

  const highlight = (el: Element | null, color: string) => {
    if (!el) return;
    const original = (el as HTMLElement).style.outline;
    (el as HTMLElement).style.outline = `3px solid ${color}`;
    el.classList.add('acb-diagnostic-highlight');
    setTimeout(() => {
      (el as HTMLElement).style.outline = original;
      el.classList.remove('acb-diagnostic-highlight');
    }, 2000);
  };

  const anchor = config?.anchor();
  const editor = config?.editor();
  const sendBtn = config?.sendBtn();

  results.push(anchor ? '✅ 锚点元素：已找到' : '❌ 锚点元素：未找到');
  if (anchor) highlight(anchor, 'var(--color-accent)');

  results.push(editor ? '✅ 编辑器元素：已找到' : '❌ 编辑器元素：未找到');
  if (editor) highlight(editor, 'var(--color-success)');

  results.push(sendBtn ? '✅ 发送按钮：已找到' : '⚠️ 发送按钮：未找到');
  if (sendBtn) highlight(sendBtn, 'var(--color-warning)');

  if (editor) {
    const testSuccess = injectContextToEditor(selectedFiles, getActiveConfig, '\n\n[Bridge 诊断] 插件工作正常 ✓\n');
    results.push(testSuccess ? '✅ 注入测试：成功' : '⚠️ 注入测试：可能需要手动输入');
  }

  results.push(`📊 插件状态：${isEnabled ? '启用' : '禁用'} | 工具栏：${isVisible ? '显示' : '隐藏'}`);
  results.push(`📁 已选文件：${selectedFiles.size} 个`);

  alert('🔍 诊断完成！\n\n' + results.join('\n') + '\n\n详细日志请查看控制台 (F12)');
  console.table(results);
}

async function loadInitialState() {
  const result = await browser.storage.local.get(['bridgeVisible', 'bridgeEnabled']);
  isVisible = result.bridgeVisible !== false;
  isEnabled = result.bridgeEnabled !== false;
  if (uiElements.bar) updateBarVisibility(uiElements.bar, isVisible);
}

browser.runtime.onMessage.addListener((msg: any, _sender, sendResponse: any) => {
  const handlers: Record<string, () => any> = {
    toggleBar: () => {
      isVisible = typeof msg.value === 'boolean' ? msg.value : isVisible;
      if (uiElements.bar) updateBarVisibility(uiElements.bar, isVisible);
      return { success: true };
    },
    toggleEnabled: () => {
      isEnabled = typeof msg.value === 'boolean' ? msg.value : isEnabled;
      console.log(`[Bridge] 注入功能已${isEnabled ? '启用' : '禁用'}`);
      return { success: true };
    },
    getStatus: () => {
      let totalTokens = 0;
      for (const [, fileData] of selectedFiles) {
        totalTokens += estimateTokens(fileData.content);
      }
      return {
        success: true,
        enabled: isEnabled,
        visible: isVisible,
        fileCount: selectedFiles.size,
        host: window.location.hostname,
        tokenCount: totalTokens,
      };
    },
    themeChanged: () => {
      const { theme } = msg;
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
      return { success: true };
    },
  };

  if (handlers[msg.action]) {
    const result = handlers[msg.action]();
    sendResponse?.(result);
  }

  return true;
});

// 辅助函数：设置 picker 内容（在 Shadow DOM 内）
function setPickerContent(html: string) {
  const content = uiElements.panel?.querySelector('#picker-content');
  if (content) content.innerHTML = html;
}

// 清理动画帧
window.addEventListener('beforeunload', () => {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
});