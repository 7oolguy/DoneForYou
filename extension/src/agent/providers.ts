// AI providers for agent mode. None is registered yet: until one is, the panel runs typed
// commands (commands.ts) through the same actions and confirm cards.
// A provider turns the conversation + tool definitions into the model's next step.
import type { Action } from './protocol';
import type { TOOLS } from './protocol';

export type ChatTurn =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text?: string; calls?: ToolCall[] }
  | { role: 'tool'; results: { callId: string; content: string; isError?: boolean }[] };

export type ToolCall = { callId: string; action: Action };
export type Step = { text?: string; calls: ToolCall[] };

export interface Provider {
  id: string;
  name: string;
  /** Next step for the conversation. `key` is the user's API key for this provider. */
  next(input: { system: string; turns: ChatTurn[]; tools: typeof TOOLS; key: string; signal: AbortSignal }): Promise<Step>;
}

export const PROVIDERS: Provider[] = [];

// ---- API keys: on this device only (chrome.storage.local, never synced), one per provider --
const KEYS = 'agentKeys';
export async function getKey(provider: string) {
  const all = (await chrome.storage.local.get({ [KEYS]: {} }))[KEYS] as Record<string, string>;
  return all[provider] ?? '';
}
export async function setKey(provider: string, key: string) {
  const all = (await chrome.storage.local.get({ [KEYS]: {} }))[KEYS] as Record<string, string>;
  if (key) all[provider] = key; else delete all[provider];
  await chrome.storage.local.set({ [KEYS]: all });
}
