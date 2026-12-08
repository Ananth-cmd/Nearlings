/**
 * Quest generation front door. Order of attempts:
 *   1. Proxy (Cloudflare Worker holding the API key), if a proxy URL is set.
 *   2. Direct OpenAI-compatible provider call, if the user saved an API key.
 *   3. Offline templates.
 * Any failure falls through to the next option so the player always gets quests.
 */
import { buildQuestMessages, parseQuestReply, type Quest, type QuestAsk, type QuestContext } from '../../shared/quest';
import type { AISettings, ProviderId } from '../game/types';
import { offlineQuests } from './offlineQuests';

export interface ProviderPreset {
  id: ProviderId;
  label: string;
  baseUrl: string;
  model: string;
  keyUrl: string;
  note: string;
}

/** Model ids change over time; all of these are editable in the app. */
export const PROVIDERS: ProviderPreset[] = [
  { id: 'groq', label: 'Groq (recommended)', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-20b', keyUrl: 'https://console.groq.com/keys', note: 'Free tier, no card, very fast. Alt model: openai/gpt-oss-120b.' },
  { id: 'gemini', label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey', note: 'Free tier via Google AI Studio.' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-oss-20b:free', keyUrl: 'https://openrouter.ai/keys', note: 'Many models; ":free" variants cost nothing.' },
  { id: 'custom', label: 'Custom / local (Ollama, LM Studio)', baseUrl: 'http://localhost:11434/v1', model: 'llama3.2', keyUrl: '', note: 'Any OpenAI-compatible endpoint.' },
];

export interface QuestResult {
  quests: Quest[];
  source: 'ai' | 'offline';
  error?: string;
}

const TIMEOUT_MS = 25000;

async function postJson(url: string, body: unknown, headers: Record<string, string>, signal: AbortSignal) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    throw new Error(`${r.status} ${text.slice(0, 160)}`);
  }
  return r.json();
}

/** Calls an OpenAI-compatible chat endpoint and returns the assistant text. */
export async function chatCompletion(ai: AISettings, messages: ReturnType<typeof buildQuestMessages>, signal: AbortSignal): Promise<string> {
  const url = ai.baseUrl.replace(/\/+$/, '') + '/chat/completions';
  const headers: Record<string, string> = {};
  if (ai.apiKey) headers.Authorization = `Bearer ${ai.apiKey}`;
  const body: Record<string, unknown> = {
    model: ai.model,
    messages,
    temperature: 0.9,
    max_tokens: 2000,
    response_format: { type: 'json_object' },
  };
  let j: { choices?: { message?: { content?: string } }[] };
  try {
    j = await postJson(url, body, headers, signal);
  } catch (e) {
    // Some models/providers reject response_format; retry once without it.
    if (String(e).startsWith('400')) {
      delete body.response_format;
      j = await postJson(url, body, headers, signal);
    } else throw e;
  }
  return j.choices?.[0]?.message?.content ?? '';
}

export async function generateQuests(ai: AISettings, ctx: QuestContext, ask: QuestAsk, seed: string): Promise<QuestResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let error: string | undefined;
  try {
    if (ai.proxyUrl) {
      const j = await postJson(ai.proxyUrl.replace(/\/+$/, '') + '/quests', { ctx, ask }, {}, ctrl.signal);
      const quests = (j.quests ?? []) as Quest[];
      if (quests.length) return { quests: quests.slice(0, ask.count), source: 'ai' };
      error = 'Proxy returned no quests';
    } else if (ai.apiKey || ai.provider === 'custom') {
      const text = await chatCompletion(ai, buildQuestMessages(ctx, ask), ctrl.signal);
      const quests = parseQuestReply(text, ask, seed);
      if (quests.length) {
        // Top up from templates if the model returned fewer than asked.
        if (quests.length < ask.count) quests.push(...offlineQuests(ctx, { ...ask, count: ask.count - quests.length, avoid: quests.map((q) => q.title) }, seed));
        return { quests, source: 'ai' };
      }
      error = 'AI reply could not be read';
    }
  } catch (e) {
    error = (e as Error).name === 'AbortError' ? 'AI took too long' : String((e as Error).message ?? e);
  } finally {
    clearTimeout(timer);
  }
  return { quests: offlineQuests(ctx, ask, seed), source: 'offline', error };
}

/** Sends a one-line prompt to check that the key and model work. */
export async function testProvider(ai: AISettings): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const text = await chatCompletion(ai, [{ role: 'user', content: 'Reply with the JSON {"ok":true} and nothing else.' }], ctrl.signal);
    return text.includes('ok') ? 'Connected' : `Unexpected reply: ${text.slice(0, 60)}`;
  } finally {
    clearTimeout(timer);
  }
}
