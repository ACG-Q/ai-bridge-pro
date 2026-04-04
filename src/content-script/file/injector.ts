import type { SelectedFileData } from '@/types';
import { estimateTokens } from '@/utils/helpers';

export function setupSubmitHijacker(
  selectedFiles: Map<string, SelectedFileData>,
  isEnabled: () => boolean,
  injector: (context: string) => void,
  getActiveConfig: () => any
) {
  const config = getActiveConfig();

  const hijackSend = () => {
    const btn = config?.sendBtn();
    if (btn && !(btn as any)._bridgeHijacked) {
      btn.addEventListener('click', (e: Event) => {
        if (selectedFiles.size > 0 && isEnabled()) {
          injector(buildContext(selectedFiles));
        }
      }, true);
      (btn as any)._bridgeHijacked = true;
    }
  };

  const hijackEnter = () => {
    const editor = config?.editor() as HTMLElement | null | undefined;
    if (editor && !(editor as HTMLElement & { _bridgeEnterHijacked?: boolean })._bridgeEnterHijacked) {
      editor.addEventListener('keydown', (e: Event) => {
        const ke = e as KeyboardEvent;
        if (ke.key === 'Enter' && !ke.shiftKey && !(ke as unknown as { isComposing?: boolean }).isComposing && selectedFiles.size > 0 && isEnabled()) {
          e.preventDefault();
          injector(buildContext(selectedFiles));
        }
      }, true);
      (editor as HTMLElement & { _bridgeEnterHijacked?: boolean })._bridgeEnterHijacked = true;
    }
  };

  setInterval(() => {
    hijackSend();
    hijackEnter();
  }, 1000);
}

export function injectContextToEditor(
  selectedFiles: Map<string, SelectedFileData>,
  getActiveConfig: () => any,
  testText?: string
): boolean {
  const config = getActiveConfig();
  const editor = config?.editor() as HTMLElement | null;
  if (!editor) return false;

  let contextText = '';

  if (testText) {
    contextText = testText;
  } else if (selectedFiles.size > 0) {
    contextText = buildContext(selectedFiles);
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
      editor.innerHTML += contextText;
    }

    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }

  console.log(`[Bridge] 已注入 ${selectedFiles.size} 个文件，约 ${estimateTokens(contextText)} Tokens`);
  return true;
}

function buildContext(selectedFiles: Map<string, SelectedFileData>): string {
  let text = '\n\n---\n【项目代码附件】\n';
  for (const [path, data] of selectedFiles) {
    const ext = path.split('.').pop();
    text += `\n### 文件：${path}\n\`\`\`${ext}\n${data.content}\n\`\`\`\n`;
  }
  text += '---\n';
  return text;
}
