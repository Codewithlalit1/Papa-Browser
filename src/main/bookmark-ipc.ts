import type { Bookmarks } from './bookmarks';
import type { BrowserTabs } from './browser-tabs';
import type { ShellHandler } from './shell-ipc';

export function registerBookmarks(handle: ShellHandler, bookmarks: Bookmarks, tabs: BrowserTabs): void {
  handle('papa:bookmarks', 0, () => bookmarks.list());
  handle('papa:is-bookmarked', 1, (url) => {
    if (typeof url !== 'string' || url.length > 8192) throw new Error('Invalid bookmark URL.');
    return bookmarks.has(url);
  });
  handle('papa:toggle-bookmark', 0, () => {
    const active = tabs.snapshot().tabs.find(({ id }) => id === tabs.active);
    return active?.url ? bookmarks.toggle(active.url, active.title) : false;
  });
  handle('papa:edit-bookmark', 3, (before, url, title) => {
    if (typeof before !== 'string' || typeof url !== 'string' || typeof title !== 'string'
      || before.length > 8192 || url.length > 8192 || title.length > 512) throw new Error('Invalid bookmark.');
    try {
      bookmarks.edit(before, url, title);
    } catch {
      return 'Use a valid website address that is not already bookmarked.';
    }
  });
  handle('papa:remove-bookmark', 1, (url) => {
    if (typeof url !== 'string' || url.length > 8192) throw new Error('Invalid bookmark URL.');
    bookmarks.remove(url);
  });
}
