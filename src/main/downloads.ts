import { shell, type DownloadItem } from 'electron';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import type { DownloadEntry, DownloadStatus } from '../shared/library';
import { downloadName } from './download-dialog';

export class Downloads {
  private readonly records = new Map<string, DownloadEntry>();
  private readonly active = new Map<string, DownloadItem>();

  constructor(private readonly onChange: (entries: DownloadEntry[]) => void) {}

  list(): DownloadEntry[] {
    return [...this.records.values()].reverse().map((entry) => ({ ...entry }));
  }

  start(item: DownloadItem): void {
    const id = randomUUID();
    const entry: DownloadEntry = {
      id, name: downloadName(item.getFilename()), path: '', status: 'progressing', received: 0,
      total: item.getTotalBytes(), startedAt: Date.now(),
    };
    this.records.set(id, entry);
    this.active.set(id, item);
    const update = (status: DownloadStatus) => {
      entry.status = status;
      entry.path = item.getSavePath();
      entry.received = item.getReceivedBytes();
      entry.total = item.getTotalBytes();
      this.onChange(this.list());
    };
    item.on('updated', (_event, status) => update(status));
    item.once('done', (_event, status) => {
      this.active.delete(id);
      update(status);
    });
    this.onChange(this.list());
  }

  cancel(id: string): void {
    this.active.get(id)?.cancel();
  }

  reveal(id: string): boolean {
    const record = this.records.get(id);
    if (record?.status !== 'completed' || !isAbsolute(record.path) || !existsSync(record.path)) return false;
    shell.showItemInFolder(record.path);
    return true;
  }
}
