// content/inject.ts - AI Code Bridge Pro 内容注入脚本
import { GetIgnoreListResult } from '@/types';

export default defineContentScript({
  matches: [
    'https://gemini.google.com/*',
    'https://chat.deepseek.com/*',
    'https://chatgpt.com/*',
  ],
  main(_ctx) {
    // 状态管理
    let allFiles: any[] = [];
    const selectedFiles = new Map<string, { content: string; size: number; name: string }>();
    let isTreeMode = false;
    let isVisible = true;
    let isEnabled = true;
    let currentDirHandle: any = null;
    let animationFrameId: number | null = null;
    let uiElements: any = {
      bar: null,
      panel: null,
      capsuleContainer: null,
      statInfo: null,
      viewToggle: null,
      openPickerBtn: null,
      unmountBtn: null,
    };

    // 站点配置
    const SiteConfig: any = {
      'gemini.google.com': {
        anchor: () => document.querySelector('fieldset.input-area-container') || document.querySelector('.input-area'),
        editor: () => document.querySelector('div[contenteditable="true"]'),
        sendBtn: () => document.querySelector('button[aria-label*="发送"]') || document.querySelector('button[aria-label*="Send"]'),
      },
      'chat.deepseek.com': {
        anchor: () => {
          const tx = document.querySelector('textarea');
          return tx ? tx.closest('.ds-input-area') || tx.parentElement?.parentElement : null;
        },
        editor: () => document.querySelector('textarea'),
        sendBtn: () => document.querySelector('button[type="submit"]') || document.querySelector('.ds-icon-button--primary'),
      },
      'chatgpt.com': {
        anchor: () => document.querySelector('#prompt-textarea')?.closest('form') || document.querySelector('#prompt-textarea')?.parentElement,
        editor: () => document.querySelector('#prompt-textarea'),
        sendBtn: () => document.querySelector('[data-testid="send-button"]') || document.querySelector('button[aria-label*="Send"]'),
      },
    };

    const getActiveConfig = () => {
      const host = window.location.hostname;
      const entry = Object.entries(SiteConfig).find(([domain]) => host.includes(domain));
      return entry ? (entry as any)[1] : null;
    };

    const estimateTokens = (text: string) => Math.ceil(text.length / 4);

    // 工具栏构建
    function buildToolBar() {
      const bar = document.createElement('div');
      bar.id = 'bridge-tool-bar';
      bar.innerHTML = `
        <div class="bar-header">
          <div class="capsule-container" id="capsule-container"></div>
        </div>
        <div class="bar-bottom">
          <div class="bar-left">
            <button id="btn-open-picker" class="bridge-btn-primary">📂 挂载项目代码</button>
            <button id="btn-unmount" class="bridge-btn-secondary" style="display: none;">🔌 退出挂载</button>
            <button id="btn-virtual-files" class="bridge-btn-secondary">📄 虚拟文件</button>
            <button id="btn-run-test" class="bridge-btn-secondary">🔍 诊断</button>
            <span id="stat-info" class="bridge-stat">⚡ 0 Token</span>
          </div>
          <div class="bar-right">
            <span id="view-toggle-btn" class="bridge-toggle-view">📋 列表视图</span>
            <button id="btn-hide-bar" class="bridge-hide-btn" title="隐藏工具栏">✕</button>
          </div>
        </div>
      `;
      return bar;
    }

    // 文件选择器面板构建
    function buildPickerPanel() {
      const panel = document.createElement('div');
      panel.id = 'quick-picker-panel';
      panel.innerHTML = `
        <div class="picker-header">
          <input type="text" id="picker-search-input" placeholder="🔍 搜索文件..." autocomplete="off">
          <div id="picker-panel-close" class="picker-close">✕</div>
        </div>
        <div id="picker-content" class="picker-content"></div>
        <div class="picker-footer">
          <span id="picker-file-count">0 个文件</span>
          <div class="picker-actions">
            <button id="picker-refresh-files" class="picker-btn-small">刷新</button>
            <button id="picker-select-all" class="picker-btn-small">全选</button>
            <button id="picker-clear-all" class="picker-btn-small">清空</button>
          </div>
        </div>
      `;
      return panel;
    }

    function updateMountButtons() {
      const isMounted = currentDirHandle !== null && allFiles.length > 0;
      if (uiElements.openPickerBtn) {
        uiElements.openPickerBtn.textContent = isMounted ? '📂 文件列表' : '📂 挂载项目代码';
      }
      if (uiElements.unmountBtn) {
        uiElements.unmountBtn.style.display = isMounted ? 'inline-flex' : 'none';
      }
    }

    function unmountProject() {
      currentDirHandle = null;
      allFiles = [];
      selectedFiles.clear();
      updateCapsules();
      hidePickerPanel();
      updateMountButtons();
      showToast('已退出挂载，项目代码已清空', 'info');
    }

    // 初始化 UI
    function initBridgeUI() {
      if (document.getElementById('bridge-tool-bar')) return;

      const mask = document.createElement('div');
      mask.className = 'picker-mask';
      document.body.appendChild(mask);

      mask.addEventListener('click', () => {
        hidePickerPanel();
      });

      const bar = buildToolBar();
      const panel = buildPickerPanel();
      document.body.appendChild(bar);
      document.body.appendChild(panel);

      uiElements.bar = bar;
      uiElements.panel = panel;
      uiElements.capsuleContainer = document.getElementById('capsule-container');
      uiElements.statInfo = document.getElementById('stat-info');
      uiElements.viewToggle = document.getElementById('view-toggle-btn');
      uiElements.openPickerBtn = document.getElementById('btn-open-picker');
      uiElements.unmountBtn = document.getElementById('btn-unmount');

      // 绑定事件
      setupEventListeners();
      startSyncLoop();
      setupSubmitHijacker();

      // 加载状态
      browser.storage.local.get(['bridgeVisible', 'bridgeEnabled'], (result) => {
        isVisible = result.bridgeVisible !== false;
        isEnabled = result.bridgeEnabled !== false;
        updateBarVisibility();
      });

      updateCapsules();
      updateMountButtons();
    }

    function setupEventListeners() {
      const openPickerBtn = document.getElementById('btn-open-picker');
      const unmountBtn = document.getElementById('btn-unmount');
      const diagnoseBtn = document.getElementById('btn-run-test');
      const closePanel = document.getElementById('picker-panel-close');
      const searchInput = document.getElementById('picker-search-input');
      const refreshPickerBtn = document.getElementById('picker-refresh-files');
      const selectAllBtn = document.getElementById('picker-select-all');
      const clearAllBtn = document.getElementById('picker-clear-all');
      const hideBarBtn = document.getElementById('btn-hide-bar');
      const viewToggle = document.getElementById('view-toggle-btn');
      const virtualFilesBtn = document.getElementById('btn-virtual-files');

      if (openPickerBtn) openPickerBtn.addEventListener('click', togglePicker);
      if (unmountBtn) unmountBtn.addEventListener('click', unmountProject);
      if (diagnoseBtn) diagnoseBtn.addEventListener('click', runSelfCheck);
      if (closePanel) closePanel.addEventListener('click', hidePickerPanel);
      if (searchInput) searchInput.addEventListener('input', (e) => debouncedRender((e.target as HTMLInputElement).value));
      if (refreshPickerBtn) refreshPickerBtn.addEventListener('click', () => refreshFileList(false));
      if (selectAllBtn) selectAllBtn.addEventListener('click', selectAllFiles);
      if (clearAllBtn) clearAllBtn.addEventListener('click', clearAllFiles);
      if (viewToggle) viewToggle.addEventListener('click', switchView);
      if (hideBarBtn) hideBarBtn.addEventListener('click', hideToolBar);
      if (virtualFilesBtn) virtualFilesBtn.addEventListener('click', showVirtualPicker);
    }

    let debounceTimer: any;
    function debouncedRender(query: string) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => renderPickerContent(query), 150);
    }

    function hidePickerPanel() {
      if (uiElements.panel) {
        uiElements.panel.classList.remove('active');
        const mask = document.querySelector('.picker-mask');
        if (mask) mask.classList.remove('active');
        const searchInput = document.getElementById('picker-search-input');
        if (searchInput) (searchInput as HTMLInputElement).value = '';
      }
    }

    function updateBarVisibility() {
      if (uiElements.bar) {
        if (isVisible) {
          uiElements.bar.classList.remove('bridge-bar-hidden');
        } else {
          uiElements.bar.classList.add('bridge-bar-hidden');
        }
      }
    }

    function hideToolBar() {
      isVisible = false;
      updateBarVisibility();
      browser.storage.local.set({ bridgeVisible: false });
      showToast('工具栏已隐藏', 'info');
    }

    async function togglePicker() {
      if (!uiElements.panel) return;

      if (!currentDirHandle) {
        try {
          const root = await (window as any).showDirectoryPicker();
          currentDirHandle = root;
          const data = await browser.storage.local.get(['ignoreList']) as GetIgnoreListResult;
          const ignoreList = data.ignoreList || [];

          uiElements.panel.classList.add('active');
          const mask = document.querySelector('.picker-mask');
          if (mask) mask.classList.add('active');

          const content = document.getElementById('picker-content');
          if (content) {
            content.innerHTML = '<div class="picker-loading">📁 正在扫描目录...</div>';
          }

          const onProgress = (count: number) => {
            const contentEl = document.getElementById('picker-content');
            if (contentEl && contentEl.querySelector('.picker-loading')) {
              (contentEl.querySelector('.picker-loading') as HTMLElement).innerHTML = `📁 正在扫描目录... (已发现 ${count} 个文件)`;
            }
          };

          allFiles = await scanDirectory(currentDirHandle, '', ignoreList, onProgress);
          renderPickerContent();
          updateFileCount();
          updateMountButtons();

          setTimeout(() => {
            const searchInput = document.getElementById('picker-search-input');
            if (searchInput) searchInput.focus();
          }, 100);
        } catch (e: any) {
          hidePickerPanel();
          if (e.name !== 'AbortError') {
            showToast('目录选择失败', 'error');
          }
        }
      } else {
        uiElements.panel.classList.toggle('active');
        const mask = document.querySelector('.picker-mask');
        if (mask) {
          if (uiElements.panel.classList.contains('active')) {
            mask.classList.add('active');
          } else {
            mask.classList.remove('active');
          }
        }
        if (uiElements.panel.classList.contains('active')) {
          renderPickerContent();
        }
      }
    }

    async function scanDirectory(dirHandle: any, path = '', ignoreList: string[] = [], onProgress: any = null) {
      let results: any[] = [];
      let fileCount = 0;

      for await (const [name, handle] of dirHandle.entries()) {
        const shouldIgnore = ignoreList.some((rule) => {
          if (rule.startsWith('.')) return name.startsWith(rule) || name.endsWith(rule);
          return name === rule || name.includes(rule);
        });

        if (shouldIgnore) continue;

        const fullPath = path + name;

        if (handle.kind === 'directory') {
          const subResults = await scanDirectory(handle, fullPath + '/', ignoreList, onProgress);
          results.push(...subResults);
        } else {
          const file = await handle.getFile();
          if (file.size <= 5 * 1024 * 1024) {
            results.push({
              name: name,
              path: fullPath,
              handle: handle,
              size: file.size,
            });
            fileCount++;
            if (onProgress && fileCount % 100 === 0) {
              onProgress(fileCount);
            }
          }
        }
      }

      if (onProgress) onProgress(fileCount);
      return results;
    }

    function updateFileCount() {
      const countEl = document.getElementById('picker-file-count');
      if (countEl) {
        countEl.textContent = `${allFiles.length} 个文件`;
      }
    }

    async function refreshFileList(silent = false) {
      if (!currentDirHandle) {
        if (!silent) showToast('请先挂载项目目录', 'warning');
        return;
      }

      const data = await browser.storage.local.get(['ignoreList']) as GetIgnoreListResult;
      const ignoreList = data.ignoreList || [];

      try {
        const newFiles = await scanDirectory(currentDirHandle, '', ignoreList);
        allFiles = newFiles;

        const newSelected = new Map();
        for (const [path, oldFileData] of selectedFiles) {
          const existingFile = allFiles.find((f) => f.path === path);
          if (existingFile) {
            try {
              const file = await existingFile.handle.getFile();
              const content = await file.text();
              newSelected.set(path, { content, size: file.size, name: existingFile.name });
            } catch (err) {
              console.warn(`刷新时读取文件失败：${path}`, err);
            }
          }
        }
        selectedFiles.clear();
        newSelected.forEach((v, k) => selectedFiles.set(k, v));

        updateCapsules();
        const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
        if (uiElements.panel?.classList.contains('active')) {
          renderPickerContent(searchInput?.value || '');
        }
        updateFileCount();
        if (!silent) showToast(`刷新完成，共 ${allFiles.length} 个文件`, 'success');
      } catch (err) {
        console.error('刷新失败:', err);
        if (!silent) showToast('刷新失败', 'error');
      }
    }

    function renderPickerContent(query = '') {
      const container = document.getElementById('picker-content');
      if (!container) return;

      const fragment = document.createDocumentFragment();

      if (allFiles.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'picker-empty';
        emptyDiv.innerHTML = '📂 暂无文件';
        fragment.appendChild(emptyDiv);
      } else {
        const filtered = allFiles.filter((f) =>
          f.path.toLowerCase().includes(query.toLowerCase()) || f.name.toLowerCase().includes(query.toLowerCase())
        ).slice(0, 100);

        if (filtered.length === 0) {
          const emptyDiv = document.createElement('div');
          emptyDiv.className = 'picker-empty';
          emptyDiv.innerHTML = '🔍 未找到匹配的文件';
          fragment.appendChild(emptyDiv);
        } else {
          for (const file of filtered) {
            const item = createFileListItem(file);
            fragment.appendChild(item);
          }
        }
      }

      container.innerHTML = '';
      container.appendChild(fragment);
    }

    function createFileListItem(file: any) {
      const item = document.createElement('div');
      item.className = `picker-item ${selectedFiles.has(file.path) ? 'selected' : ''}`;

      const ext = file.name.split('.').pop()?.toLowerCase();
      let icon = '📄';
      if (['js', 'ts', 'jsx', 'tsx'].includes(ext)) icon = '🟨';
      else if (['css', 'scss', 'less'].includes(ext)) icon = '🎨';
      else if (['html', 'vue', 'htm'].includes(ext)) icon = '🌐';
      else if (['json', 'xml', 'yaml'].includes(ext)) icon = '⚙️';
      else if (['md', 'txt'].includes(ext)) icon = '📝';

      const sizeStr = file.size ? ` (${(file.size / 1024).toFixed(1)} KB)` : '';

      item.innerHTML = `
        <div class="file-icon">${icon}</div>
        <div class="file-info">
          <span class="file-name">${escapeHtml(file.name)}</span>
          <small class="file-path">${escapeHtml(file.path)}${sizeStr}</small>
        </div>
        <div class="file-check">${selectedFiles.has(file.path) ? '✓' : ''}</div>
      `;

      item.onclick = (e) => {
        e.stopPropagation();
        toggleFile(file);
      };

      return item;
    }

    async function toggleFile(file: any) {
      if (selectedFiles.has(file.path)) {
        selectedFiles.delete(file.path);
      } else {
        try {
          const f = await file.handle.getFile();
          const content = await f.text();
          selectedFiles.set(file.path, { content, size: f.size, name: file.name });
        } catch (err) {
          console.error('读取文件失败:', err);
          showToast(`读取 ${file.name} 失败`, 'error');
          return;
        }
      }
      updateCapsules();
      const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
      renderPickerContent(searchInput?.value || '');
    }

    async function selectAllFiles() {
      const filesToSelect = allFiles.filter((file) => !selectedFiles.has(file.path));
      if (filesToSelect.length === 0) {
        showToast('所有文件已选中', 'info');
        return;
      }

      showToast(`正在读取 ${filesToSelect.length} 个文件...`, 'info');

      for (const file of filesToSelect) {
        try {
          const f = await file.handle.getFile();
          const content = await f.text();
          selectedFiles.set(file.path, { content, size: f.size, name: file.name });
        } catch (err) {
          console.error('读取文件失败:', file.name, err);
        }
      }

      updateCapsules();
      const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
      renderPickerContent(searchInput?.value || '');
      showToast(`已选择 ${selectedFiles.size} 个文件`, 'success');
    }

    function clearAllFiles() {
      selectedFiles.clear();
      updateCapsules();
      const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
      renderPickerContent(searchInput?.value || '');
      showToast('已清空所有文件', 'info');
    }

    function updateCapsules() {
      if (!uiElements.capsuleContainer) return;

      uiElements.capsuleContainer.innerHTML = '';
      let totalTokens = 0;

      for (const [path, fileData] of selectedFiles) {
        const tokens = estimateTokens(fileData.content);
        totalTokens += tokens;

        const card = document.createElement('div');
        card.className = 'file-card';
        card.innerHTML = `
          <div class="card-left">
            <div class="file-name" title="${escapeHtml(path)}">${escapeHtml(path.split('/').pop() || "")}</div>
            <div class="file-size">~${tokens} Tokens</div>
          </div>
          <div class="remove-icon" data-path="${escapeHtml(path)}">×</div>
        `;

        const removeBtn = card.querySelector('.remove-icon') as HTMLElement;
        if (!removeBtn) continue;
        removeBtn.onclick = (e: Event) => {
          e.stopPropagation();
          selectedFiles.delete(path);
          updateCapsules();
          const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
          renderPickerContent(searchInput?.value || '');
        };

        uiElements.capsuleContainer.appendChild(card);
      }

      if (uiElements.statInfo) {
        uiElements.statInfo.textContent = `📊 ${totalTokens.toLocaleString()} Tokens | ${selectedFiles.size} 文件`;
      }
    }

    function switchView() {
      isTreeMode = !isTreeMode;
      if (uiElements.viewToggle) {
        uiElements.viewToggle.innerHTML = !isTreeMode ? '📋 列表视图' : '🌳 树状视图';
      }
      const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
      renderPickerContent(searchInput?.value || '');
    }

    function escapeHtml(str: string) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    async function showVirtualPicker() {
      const response = await browser.runtime.sendMessage({ action: 'getVirtualFiles' });
      if (!response.success || response.files.length === 0) {
        showToast('暂无虚拟文件', 'info');
        return;
      }

      const originalAllFiles = allFiles;
      allFiles = response.files.map((vf: any) => ({
        name: vf.name,
        path: `[虚拟文件] ${vf.name}`,
        size: vf.size,
        isVirtual: true,
        virtualId: vf.id,
        content: vf.content,
      }));

      const searchInput = document.getElementById('picker-search-input') as HTMLInputElement;
      if (searchInput) searchInput.value = '';
      renderPickerContent('');

      if (!uiElements.panel.classList.contains('active')) {
        uiElements.panel.classList.add('active');
        document.querySelector('.picker-mask')?.classList.add('active');
      }
    }

    // 位置同步
    function startSyncLoop() {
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
            uiElements.bar.classList.remove('bridge-bar-hidden');
          } else {
            uiElements.bar.classList.add('bridge-bar-hidden');
          }
        } else {
          uiElements.bar.classList.add('bridge-bar-hidden');
        }

        animationFrameId = requestAnimationFrame(sync);
      };

      sync();
    }

    // 注入逻辑
    function setupSubmitHijacker() {
      const config = getActiveConfig();

      const hijackSend = () => {
        const btn = config?.sendBtn();
        if (btn && !(btn as any)._bridgeHijacked) {
          btn.addEventListener('click', (e: Event) => {
            if (selectedFiles.size > 0 && isEnabled) {
              injectContextToEditor();
            }
          }, true);
          (btn as any)._bridgeHijacked = true;
        }
      };

      const hijackEnter = () => {
        const editor = config?.editor();
        if (editor && !(editor as any)._bridgeEnterHijacked) {
          editor.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'Enter' && !e.shiftKey && !(e as any).isComposing && selectedFiles.size > 0 && isEnabled) {
              e.preventDefault();
              injectContextToEditor();
            }
          }, true);
          (editor as any)._bridgeEnterHijacked = true;
        }
      };

      setInterval(() => {
        hijackSend();
        hijackEnter();
      }, 1000);
    }

    function injectContextToEditor(testText?: string) {
      if (!isEnabled) return false;

      const config = getActiveConfig();
      const editor = config?.editor();
      if (!editor) return false;

      let contextText = '';

      if (testText) {
        contextText = testText;
      } else if (selectedFiles.size > 0) {
        contextText = '\n\n---\n【项目代码附件】\n';
        for (const [path, fileData] of selectedFiles) {
          const ext = path.split('.').pop();
          contextText += `\n### 文件：${path}\n\`\`\`${ext}\n${fileData.content}\n\`\`\`\n`;
        }
        contextText += '---\n';
      } else {
        return false;
      }

      if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
        const length = (editor as HTMLTextAreaElement).value.length;
        (editor as HTMLTextAreaElement).setSelectionRange(length, length);
        editor.focus();

        const dataTransfer = new DataTransfer();
        dataTransfer.setData('text/plain', contextText);
        const pasteEvent = new ClipboardEvent('paste', {
          clipboardData: dataTransfer,
          bubbles: true,
          cancelable: true,
        });
        editor.dispatchEvent(pasteEvent);

        if (!(editor as HTMLTextAreaElement).value.includes('【项目代码附件】')) {
          const nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
          nativeSetter?.call(editor, (editor as HTMLTextAreaElement).value + contextText);
          editor.dispatchEvent(new Event('input', { bubbles: true }));
          editor.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else if (editor.isContentEditable || editor.getAttribute('contenteditable') === 'true') {
        editor.focus();
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        selection?.removeAllRanges();
        selection?.addRange(range);

        if (range) {
          const textNode = document.createTextNode(contextText);
          range.insertNode(textNode);
          range.collapse(false);
          selection?.removeAllRanges();
          selection?.addRange(range);
        } else {
          (editor as HTMLElement).innerHTML += contextText;
        }

        editor.dispatchEvent(new Event('input', { bubbles: true }));
      }

      console.log(`[Bridge] 已注入 ${selectedFiles.size} 个文件，约 ${estimateTokens(contextText)} Tokens`);
      return true;
    }

    // 诊断功能
    function runSelfCheck() {
      console.log('%c🔍 AI Code Bridge 诊断开始', 'color: #0a84ff; font-size: 14px; font-weight: bold;');

      const config = getActiveConfig();
      const results: string[] = [];

      const highlight = (el: HTMLElement | null, color: string) => {
        if (!el) return;
        const original = el.style.outline;
        el.style.outline = `3px solid ${color}`;
        el.classList.add('bridge-diagnostic-highlight');
        setTimeout(() => {
          el.style.outline = original;
          el.classList.remove('bridge-diagnostic-highlight');
        }, 2000);
      };

      const anchor = config?.anchor();
      if (anchor) {
        results.push('✅ 锚点元素：已找到');
        highlight(anchor, 'var(--color-accent)');
      } else {
        results.push('❌ 锚点元素：未找到');
      }

      const editor = config?.editor();
      if (editor) {
        results.push('✅ 编辑器元素：已找到');
        highlight(editor, 'var(--color-success)');
      } else {
        results.push('❌ 编辑器元素：未找到');
      }

      const sendBtn = config?.sendBtn();
      if (sendBtn) {
        results.push('✅ 发送按钮：已找到');
        highlight(sendBtn, 'var(--color-warning)');
      } else {
        results.push('⚠️ 发送按钮：未找到');
      }

      if (editor) {
        const testSuccess = injectContextToEditor('\n\n[Bridge 诊断] 插件工作正常 ✓\n');
        results.push(testSuccess ? '✅ 注入测试：成功' : '⚠️ 注入测试：可能需要手动输入');
      }

      results.push(`📊 插件状态：${isEnabled ? '启用' : '禁用'} | 工具栏：${isVisible ? '显示' : '隐藏'}`);
      results.push(`📁 已选文件：${selectedFiles.size} 个`);

      alert('🔍 诊断完成！\n\n' + results.join('\n') + '\n\n详细日志请查看控制台 (F12)');
      console.table(results);
    }

    function showToast(message: string, type: 'success' | 'warning' | 'error' | 'info' = 'info') {
      const toast = document.createElement('div');
      toast.className = `bridge-toast bridge-toast-${type}`;
      toast.textContent = message;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 2000);
    }

    // 消息监听
    browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
      if (msg.action === 'toggleBar') {
        isVisible = msg.value;
        updateBarVisibility();
        sendResponse({ success: true });
      }

      if (msg.action === 'toggleEnabled') {
        isEnabled = msg.value;
        console.log(`[Bridge] 注入功能已${isEnabled ? '启用' : '禁用'}`);
        sendResponse({ success: true });
      }

      if (msg.action === 'getStatus') {
        let totalTokens = 0;
        for (const [, fileData] of selectedFiles) {
          totalTokens += estimateTokens(fileData.content);
        }

        sendResponse({
          enabled: isEnabled,
          visible: isVisible,
          fileCount: selectedFiles.size,
          host: window.location.hostname,
          tokenCount: totalTokens,
        });
      }

      if (msg.action === 'themeChanged') {
        const theme = msg.theme;
        if (theme === 'light') {
          document.documentElement.classList.add('theme-light');
          document.documentElement.classList.remove('theme-dark');
        } else if (theme === 'dark') {
          document.documentElement.classList.add('theme-dark');
          document.documentElement.classList.remove('theme-light');
        } else {
          document.documentElement.classList.remove('theme-light', 'theme-dark');
        }
        sendResponse({ success: true });
      }

      return true;
    });

    // 启动
    const initObserver = new MutationObserver(() => {
      if (!document.getElementById('bridge-tool-bar')) {
        initBridgeUI();
      }
    });
    initObserver.observe(document.body, { childList: true, subtree: false });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBridgeUI);
    } else {
      initBridgeUI();
    }

    window.addEventListener('beforeunload', () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    });
  },
});
