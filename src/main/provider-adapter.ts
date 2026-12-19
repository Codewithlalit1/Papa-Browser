export type ChatTurn = { role: 'user' | 'assistant'; text: string };
export type ChatRequest = { key: string; turns: ChatTurn[]; signal: AbortSignal; image?: string };
export type ChatAdapter = (request: ChatRequest) => AsyncIterable<string>;
export type SpeechRequest = { key: string; wav: ArrayBuffer; signal: AbortSignal };
export type SpeechAdapter = (request: SpeechRequest) => Promise<string>;
