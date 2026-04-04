export function buildToolBar(): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'acb-toolbar';
  bar.innerHTML = `
    <div class="acb-toolbar__header">
      <div class="acb-capsule-container" id="capsule-container"></div>
    </div>
    <div class="acb-toolbar__bottom">
      <div class="acb-toolbar__left">
        <button id="btn-open-picker" class="acb-toolbar__btn--primary">📂 挂载项目代码</button>
        <button id="btn-unmount" class="acb-toolbar__btn--secondary" style="display: none;">🔌 退出挂载</button>
        <button id="btn-virtual-files" class="acb-toolbar__btn--secondary">📄 虚拟文件</button>
        <button id="btn-run-test" class="acb-toolbar__btn--secondary">🔍 诊断</button>
        <span id="stat-info" class="acb-toolbar__stat">⚡ 0 Token</span>
      </div>
      <div class="acb-toolbar__right">
        <span id="view-toggle-btn" class="acb-toolbar__toggle-view">📋 列表视图</span>
        <button id="btn-hide-bar" class="acb-toolbar__hide-btn" title="隐藏工具栏">✕</button>
      </div>
    </div>
  `;
  return bar;
}

export function updateBarVisibility(bar: HTMLElement, visible: boolean) {
  if (visible) {
    bar.classList.remove('hidden');
  } else {
    bar.classList.add('hidden');
  }
}

export function updateMountButtons(
  currentDirHandle: any,
  allFiles: any[],
  openPickerBtn: HTMLElement | null,
  unmountBtn: HTMLElement | null
) {
  const isMounted = currentDirHandle !== null && allFiles.length > 0;
  if (openPickerBtn) {
    openPickerBtn.textContent = isMounted ? '📂 文件列表' : '📂 挂载项目代码';
  }
  if (unmountBtn) {
    unmountBtn.style.display = isMounted ? 'inline-flex' : 'none';
  }
}
