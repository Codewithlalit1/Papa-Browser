import { useEffect, type RefObject } from 'react';

export function usePageBounds(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const sendBounds = () => {
      const { x, y, width, height } = element.getBoundingClientRect();
      void window.papa.setPageBounds({ x, y, width, height }).catch(() => {});
    };
    const observer = new ResizeObserver(sendBounds);
    observer.observe(element);
    window.addEventListener('resize', sendBounds);
    sendBounds();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', sendBounds);
    };
  }, [ref]);
}
