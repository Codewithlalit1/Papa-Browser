export type HistoryEntry = { id: number; url: string; title: string; visitedAt: number };
export type Bookmark = { url: string; title: string };
export type DownloadStatus = 'progressing' | 'completed' | 'cancelled' | 'interrupted';
export type DownloadEntry = {
  id: string;
  name: string;
  path: string;
  status: DownloadStatus;
  received: number;
  total: number;
  startedAt: number;
};
