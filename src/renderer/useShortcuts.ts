import { useEffect, type RefObject } from 'react';
import type { BrowserSnapshot } from '../shared/shell-api';

export function useShortcuts(
  browser: BrowserSnapshot | undefined,
  address: RefObject<HTMLInputElement | null>,
  returnToPage: () => void,
  clearAddress: () => void,
  toggleAssistant: () => void,
): void {
  useEffect(() => window.papa.onShortcut((action) => {
    switch (action) {
      case 'focus-address':
        address.current?.focus();
        address.current?.select();
        break;
      case 'new-tab':
        returnToPage();
        clearAddress();
        void window.papa.openTab().then(() => address.current?.focus());
        break;
      case 'close-tab':
        if (browser) {
          clearAddress();
          void window.papa.closeTab(browser.activeId);
        }
        break;
      case 'reopen-tab':
        returnToPage();
        clearAddress();
        void window.papa.reopenTab();
        break;
      case 'next-tab':
      case 'previous-tab': {
        if (!browser?.tabs.length) break;
        const index = browser.tabs.findIndex((tab) => tab.id === browser.activeId);
        const direction = action === 'next-tab' ? 1 : -1;
        const target = browser.tabs[(index + direction + browser.tabs.length) % browser.tabs.length];
        if (target) {
          returnToPage();
          clearAddress();
          void window.papa.selectTab(target.id);
        }
        break;
      }
      case 'back':
      case 'forward':
      case 'reload':
        void window.papa.navigation(action);
        break;
      case 'assistant':
        toggleAssistant();
        break;
    }
  }), [address, browser, returnToPage, clearAddress, toggleAssistant]);
}
