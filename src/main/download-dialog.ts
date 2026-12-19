import { app, type DownloadItem, type Session, type WebContents } from 'electron';
import { join, win32 } from 'node:path';

export function downloadName(suggested: string): string {
  const clean = win32.basename(suggested).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '');
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(clean)) return `_${clean}`;
  return clean || 'Download';
}

export function installDownloadDialog(
  profile: Session, ownsPage: (contents: WebContents) => boolean, onStart: (item: DownloadItem) => void,
): void {
  profile.on('will-download', (event, item, contents) => {
    if (!ownsPage(contents)) {
      event.preventDefault();
      return;
    }
    item.setSaveDialogOptions({
      title: 'Save download',
      defaultPath: join(app.getPath('downloads'), downloadName(item.getFilename())),
    });
    onStart(item);
  });
}
