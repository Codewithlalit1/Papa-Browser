import { ProviderSettings } from './ProviderSettings';
import { ShortcutSettings } from './ShortcutSettings';

export function AssistantSettingsPage({ onClose }: { onClose: () => void }) {
  return (
    <section className="h-full w-full max-w-2xl self-start p-8" aria-labelledby="assistant-settings-title">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h1 id="assistant-settings-title" className="text-2xl font-semibold">Assistant & shortcuts</h1>
        <button type="button" className="rounded-md border border-stone-300 px-3 py-1 text-sm" onClick={onClose}>
          Back to browser
        </button>
      </div>
      <p className="text-sm text-stone-600">
        Use your own OpenAI or Gemini API key. Choose the provider when creating a conversation.
        That provider handles messages, screenshots you submit, and recordings you choose to transcribe.
        API usage is billed by your provider. Windows protects your saved keys.
      </p>
      <ProviderSettings />
      <ShortcutSettings />
    </section>
  );
}
