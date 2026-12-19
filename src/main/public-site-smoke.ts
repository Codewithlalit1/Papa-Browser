import { setTimeout } from 'node:timers/promises';
import type { BrowserWindow } from 'electron';
import type { BrowserTabs } from './browser-tabs';
import type { TabPages } from './tab-pages';

const sites = [
  { label: 'Google Search', input: 'desktop browser', expectedHost: 'google.com' },
  { label: 'ChatGPT', input: 'https://chatgpt.com/', expectedHost: 'chatgpt.com' },
];

export async function verifyPublicSites(window: BrowserWindow, tabs: BrowserTabs, pages: TabPages): Promise<void> {
  for (const site of sites) {
    const load = window.webContents.executeJavaScript(`(async () => {
      await window.papa.openTab();
      return window.papa.navigate(${JSON.stringify(site.input)});
    })()`).then((error: unknown) => !error, () => false);
    const loaded = await Promise.race([load, setTimeout(12500, false, { ref: false })]);
    if (!loaded) pages.control(tabs.active, 'stop');
    const active = tabs.snapshot().tabs.find((tab) => tab.id === tabs.active);
    const host = URL.parse(active?.url ?? '')?.hostname ?? '';
    const title = active?.title ?? '';
    const expected = host === site.expectedHost || host.endsWith(`.${site.expectedHost}`);
    const challenge = /just a moment|before you continue|verify you are human|attention required|checking your browser/i.test(title);
    const outcome = !loaded || !expected || active?.error ? 'unavailable' : challenge ? 'challenge' : 'loaded';
    console.log('PUBLIC_SITE', JSON.stringify({ site: site.label, outcome, host, title }));
  }
}
