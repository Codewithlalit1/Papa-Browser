import type { Provider } from './providers';

export type Conversation = { id: string; provider: Provider; title: string; updatedAt: number };
export type MessageStatus = 'complete' | 'streaming' | 'cancelled' | 'failed' | 'interrupted';
export type AssistantMessage = {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  status: MessageStatus;
  error: string | null;
  hasImage: boolean;
};
export type AssistantEvent = { requestId: string; message: AssistantMessage };
export type CapturePreview = { id: string; dataUrl: string } | { error: string };
export type TranscriptResult = { text: string } | { error: string };
