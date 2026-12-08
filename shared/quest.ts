/**
 * Quest data model, LLM prompt builder and reply parser.
 * Shared by the app (direct provider calls) and the Cloudflare Worker proxy,
 * so both produce and validate quests the same way.
 */

export type Energy = 1 | 2 | 3;
export type Mode = 'solo' | 'pair' | 'group';
export type AgeBand = 'teen' | 'adult';
export type Category = 'food' | 'explore' | 'create' | 'move' | 'kindness' | 'learn' | 'play';

export const CATEGORIES: Category[] = ['food', 'explore', 'create', 'move', 'kindness', 'learn', 'play'];
export const MODES: Mode[] = ['solo', 'pair', 'group'];

export interface Quest {
  id: string;
  title: string;
  emoji: string;
  blurb: string;
  steps: string[];
  minutes: number;
  energy: Energy;
  mode: Mode;
  category: Category;
  place: string;
  icebreaker: string;
  safety: string;
  xp: number;
  source: 'ai' | 'offline';
}

/** Situational input. Location is coarse (city / district), never coordinates. */
export interface QuestContext {
  place?: string;
  country?: string;
  localTime: string;
  dayPart: 'morning' | 'afternoon' | 'evening' | 'night';
  weather?: string;
  raining?: boolean;
}

/** Player preferences for one generation request. */
export interface QuestAsk {
  energy: Energy;
  mode: Mode | 'any';
  minutes: number;
  interests: string[];
  ageBand: AgeBand;
  count: number;
  avoid?: string[];
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const SYSTEM_PROMPT = `You are the quest-giver in a mobile game that helps people feel less lonely by doing small real-world activities with others nearby. You write short, warm, specific quests.

Hard rules:
- Every quest happens in a busy public place (park, library, hawker centre, food court, community centre, cafe, museum, market, beach, sports court, bookshop, playground for families).
- Never involve alcohol, bars, clubs, gambling, money changing hands between strangers, going to anyone's home, getting into anyone's vehicle, asking for phone numbers, addresses or social media, or physical contact beyond a high five.
- Quests take 5 to 45 minutes and cost nothing or very little.
- Match the social energy level:
  1 = low-key: a smile, a wave, a compliment, a tiny shared moment. No long conversation needed.
  2 = chatty: a short conversation, asking for a recommendation, swapping a fun fact.
  3 = bold: doing an activity together with someone new or with a small group.
- "solo" quests are done alone but still include one light human touch. "pair" quests need exactly one other person. "group" quests need 3 to 5 people.
- Use the place, local time and weather. When raining, choose indoor or sheltered spots. In the evening or at night choose busy, well-lit places.
- If ageBand is "teen": daytime only, busy public spaces, suggest bringing a friend, never suggest meeting an adult one-on-one.
- Use local flavour when the place is known (for Singapore: hawker centres, void decks, kopi, MRT, park connectors) but never invent specific business names.
- Plain friendly language that a 10-year-old and a 70-year-old can both follow. No hashtags. No markdown.

Reply with JSON only, shaped as {"quests":[...]}. Each quest object has:
title (max 5 words), emoji (exactly one emoji), blurb (one sentence, max 22 words), steps (2 to 4 short imperative steps), minutes (integer), energy (1, 2 or 3), mode ("solo", "pair" or "group"), category (one of food, explore, create, move, kindness, learn, play), place (kind of place, max 4 words), icebreaker (one line the player can actually say out loud, max 16 words), safety (one short tip, max 12 words).`;

const EXAMPLE = {
  quests: [
    {
      title: 'Hawker Hunt',
      emoji: '🍜',
      blurb: "Find someone else trying today's hawker challenge and compare your picks.",
      steps: ['Go to a nearby hawker centre', 'Order a dish you have never tried', 'Ask a table neighbour what they recommend', 'Swap one-word reviews'],
      minutes: 25,
      energy: 2,
      mode: 'pair',
      category: 'food',
      place: 'hawker centre',
      icebreaker: "Sorry to bother you, what's the best stall here in your opinion?",
      safety: 'Stay in the open seating area.',
    },
  ],
};

/** Builds the chat messages for an OpenAI-compatible /chat/completions call. */
export function buildQuestMessages(ctx: QuestContext, ask: QuestAsk): ChatMessage[] {
  const input = {
    place: ctx.place ?? 'unknown city',
    country: ctx.country ?? 'unknown',
    localTime: ctx.localTime,
    dayPart: ctx.dayPart,
    weather: ctx.weather ?? 'unknown',
    raining: !!ctx.raining,
    energy: ask.energy,
    mode: ask.mode === 'any' ? 'mix of solo, pair and group' : ask.mode,
    maxMinutes: ask.minutes,
    interests: ask.interests.slice(0, 6),
    ageBand: ask.ageBand,
    count: ask.count,
    avoidTitles: (ask.avoid ?? []).slice(0, 12),
  };
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `Example of the format:\n${JSON.stringify(EXAMPLE)}\n\nPlayer situation:\n${JSON.stringify(input)}\n\nWrite ${ask.count} different quests.` },
  ];
}

// Topics rejected after generation regardless of what the model returns.
const BLOCKED = /\b(alcohol|beer|wine|booze|bars?|pubs?|night ?clubs?|clubbing|casinos?|bet|betting|gambl\w*|drunk|vap(e|ing)|smok\w*|weed|address(es)?|phone numbers?|instagram|whatsapp|telegram|snapchat|tiktok|dm|your home|their home|his home|her home|apartment|car ride|lift home|hitchhik\w*|cash|venmo|paynow|kiss\w*|hug\w*|dating|tinder)\b/i;

export function isSafeQuest(q: Pick<Quest, 'title' | 'blurb' | 'steps' | 'icebreaker' | 'place'>): boolean {
  const text = [q.title, q.blurb, q.place, q.icebreaker, ...q.steps].join(' ');
  return !BLOCKED.test(text);
}

/** XP is computed locally so a model cannot hand out arbitrary rewards. */
export function questXp(minutes: number, energy: Energy, mode: Mode): number {
  const base = 20 + minutes * 1.2 + (energy - 1) * 20 + (mode === 'pair' ? 15 : mode === 'group' ? 25 : 0);
  return Math.round(base / 5) * 5;
}

/** FNV-1a 32-bit, used for stable quest ids. */
export function hash32(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function clampText(v: unknown, max: number, fallback = ''): string {
  if (typeof v !== 'string') return fallback;
  const s = v.replace(/[\r\n\t]+/g, ' ').replace(/[*_#`]/g, '').trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

function firstEmoji(v: unknown): string {
  if (typeof v !== 'string' || !v.trim()) return '✨';
  const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(v.trim())].map((x) => x.segment)
    : [...v.trim()];
  const g = seg[0] ?? '✨';
  return /\p{Extended_Pictographic}/u.test(g) ? g : '✨';
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v.toLowerCase()) ? (v.toLowerCase() as T) : fallback;
}

/** Extracts the first JSON object or array from a model reply (tolerates code fences and preamble). */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.search(/[[{]/);
    if (start < 0) return null;
    const open = cleaned[start];
    const close = open === '{' ? '}' : ']';
    const end = cleaned.lastIndexOf(close);
    if (end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

/**
 * Validates and normalises a raw model reply into quests.
 * Invalid fields fall back to defaults; unsafe or empty quests are dropped.
 */
export function parseQuestReply(text: string, ask: QuestAsk, seed = ''): Quest[] {
  const data = extractJson(text) as { quests?: unknown } | unknown[] | null;
  const list = Array.isArray(data) ? data : Array.isArray((data as { quests?: unknown })?.quests) ? (data as { quests: unknown[] }).quests : [];
  const out: Quest[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const title = clampText(r.title, 40);
    const blurb = clampText(r.blurb, 160);
    if (!title || !blurb) continue;
    const steps = (Array.isArray(r.steps) ? r.steps : []).map((s) => clampText(s, 90)).filter(Boolean).slice(0, 4);
    if (steps.length < 2) continue;
    const energyNum = Number(r.energy);
    const energy = (energyNum === 1 || energyNum === 2 || energyNum === 3 ? energyNum : ask.energy) as Energy;
    const mode = pick(r.mode, MODES, ask.mode === 'any' ? 'pair' : ask.mode);
    const minutes = Math.max(5, Math.min(60, Math.round(Number(r.minutes) || 20)));
    const q: Quest = {
      id: hash32(`${seed}|${title}|${blurb}`),
      title,
      emoji: firstEmoji(r.emoji),
      blurb,
      steps,
      minutes,
      energy,
      mode,
      category: pick(r.category, CATEGORIES, 'explore'),
      place: clampText(r.place, 40, 'somewhere public'),
      icebreaker: clampText(r.icebreaker, 120, 'Hi! I am doing a little side quest today, want to join?'),
      safety: clampText(r.safety, 90, 'Stay somewhere public and leave anytime.'),
      xp: questXp(minutes, energy, mode),
      source: 'ai',
    };
    if (isSafeQuest(q)) out.push(q);
  }
  return out.slice(0, Math.max(1, ask.count));
}
