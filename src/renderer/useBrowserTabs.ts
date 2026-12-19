import { useEffect, useState } from 'react';
import type { BrowserSnapshot } from '../shared/shell-api';

export function useBrowserTabs(): BrowserSnapshot | undefined {
  const [snapshot, setSnapshot] = useState<BrowserSnapshot>();
  useEffect(() => {
    const receive = (next: BrowserSnapshot) => {
      setSnapshot((current) => current && current.revision > next.revision ? current : next);
    };
    const remove = window.papa.onTabsChanged(receive);
    void window.papa.getTabs().then(receive);
    return remove;
  }, []);
  return snapshot;
}
