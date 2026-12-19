export type ChatTurn = { role: 'user' | 'assistant'; text: string };
export type ChatRequest = { key: string; turns: ChatTurn[]; signal: AbortSignal };
export type ChatAdapter = (request: ChatRequest) => AsyncIterable<string>;
