export const SiteConfig: Record<string, any> = {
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

export function getActiveConfig(): any {
  const host = window.location.hostname;
  const entry = Object.entries(SiteConfig).find(([domain]) => host.includes(domain));
  return entry ? entry[1] : null;
}
