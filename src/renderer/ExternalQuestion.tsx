import { useEffect, useState } from 'react';

export function ExternalQuestion() {
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const hide = () => { if (document.hidden) setEnabled(false); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      void window.papa.externalQuestion(false);
    };
  }, []);

  async function change(enable: boolean) {
    try {
      const active = await window.papa.externalQuestion(enable);
      setEnabled(active);
      setError(enable && !active);
    } catch { setError(true); }
  }

  return (
    <div className="mb-2 text-xs">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={enabled} onChange={(event) => { void change(event.target.checked); }} />
        Use Ctrl+Enter from other apps
      </label>
      {error && <p role="alert">Windows could not register Ctrl+Enter.</p>}
    </div>
  );
}
