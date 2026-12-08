/**
 * Nearlings Cloudflare Worker.
 *
 *   POST /quests   { ctx, ask }   -> { quests }   LLM call with the server-held key
 *   GET  /beacons?gh=<geohash5>   -> { beacons }  active beacons in that area cell
 *   POST /beacons  Beacon         -> Beacon        stores a beacon for up to 2 hours
 *
 * The client never sends a prompt, only structured context; the prompt is built
 * here from shared/quest.ts so the endpoint cannot be used as a general LLM proxy.
 */
import { buildQuestMessages, parseQuestReply, type QuestAsk, type QuestContext } from '../../shared/quest';

interface KVListKey<M> {
  name: string;
  metadata?: M;
}
interface KV {
  put(key: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
  list<M>(opts: { prefix: string; limit?: number }): Promise<{ keys: KVListKey<M>[] }>;
}

export interface Env {
  GROQ_API_KEY: string;
  MODEL: string;
  AI_BASE_URL: string;
  ALLOWED_ORIGINS: string;
  BEACONS?: KV;
}

interface Beacon {
  id: string;
  nick: string;
  color: string;
  emoji: string;
  title: string;
  mode: 'solo' | 'pair' | 'group';
  gh: string;
  until: number;
}

// Per-isolate request counter. Approximate (isolates are not shared) but stops casual abuse.
const hits = new Map<string, { n: number; reset: number }>();
const LIMIT_PER_HOUR = 30;

function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 3600_000 });
    return false;
  }
  h.n++;
  return h.n > LIMIT_PER_HOUR;
}

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  const ok = allowed.includes('*') || allowed.includes(origin) || origin.startsWith('capacitor://') || origin === 'https://localhost' || origin === 'http://localhost';
  return {
    'Access-Control-Allow-Origin': ok ? origin || '*' : allowed[0] ?? '',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function json(data: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Coerces untrusted input into a QuestContext/QuestAsk with bounded sizes. */
function sanitise(body: { ctx?: Partial<QuestContext>; ask?: Partial<QuestAsk> }): { ctx: QuestContext; ask: QuestAsk } {
  const c = body.ctx ?? {};
  const a = body.ask ?? {};
  const dayParts = ['morning', 'afternoon', 'evening', 'night'] as const;
  return {
    ctx: {
      place: str(c.place, 80) || undefined,
      country: str(c.country, 3) || undefined,
      localTime: str(c.localTime, 20) || 'unknown',
      dayPart: dayParts.includes(c.dayPart as never) ? (c.dayPart as QuestContext['dayPart']) : 'afternoon',
      weather: str(c.weather, 40) || undefined,
      raining: !!c.raining,
    },
    ask: {
      energy: ([1, 2, 3].includes(Number(a.energy)) ? Number(a.energy) : 1) as QuestAsk['energy'],
      mode: (['any', 'solo', 'pair', 'group'].includes(String(a.mode)) ? a.mode : 'any') as QuestAsk['mode'],
      minutes: Math.max(5, Math.min(60, Number(a.minutes) || 20)),
      interests: (Array.isArray(a.interests) ? a.interests : []).slice(0, 6).map((x) => str(x, 20)),
      ageBand: a.ageBand === 'teen' ? 'teen' : 'adult',
      count: Math.max(1, Math.min(4, Number(a.count) || 3)),
      avoid: (Array.isArray(a.avoid) ? a.avoid : []).slice(0, 12).map((x) => str(x, 40)),
    },
  };
}

async function quests(req: Request, env: Env, h: Record<string, string>): Promise<Response> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'anon';
  if (limited(ip)) return json({ error: 'Too many requests, try again later' }, 429, h);
  const body = (await req.json().catch(() => ({}))) as Parameters<typeof sanitise>[0];
  const { ctx, ask } = sanitise(body);
  const r = await fetch(env.AI_BASE_URL.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: JSON.stringify({ model: env.MODEL, messages: buildQuestMessages(ctx, ask), temperature: 0.9, max_tokens: 2000, response_format: { type: 'json_object' } }),
  });
  if (!r.ok) return json({ error: `Upstream ${r.status}` }, 502, h);
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  const list = parseQuestReply(j.choices?.[0]?.message?.content ?? '', ask, `${new Date().toISOString().slice(0, 10)}#${ip}`);
  if (!list.length) return json({ error: 'Empty reply' }, 502, h);
  return json({ quests: list }, 200, h);
}

const GH = /^[0-9b-hjkmnp-z]{5,6}$/;

async function getBeacons(url: URL, env: Env, h: Record<string, string>): Promise<Response> {
  const gh = (url.searchParams.get('gh') ?? '').slice(0, 5);
  if (!env.BEACONS || !GH.test(gh)) return json({ beacons: [] }, 200, h);
  const res = await env.BEACONS.list<Beacon>({ prefix: `b:${gh}:`, limit: 50 });
  const now = Date.now();
  const beacons = res.keys.map((k) => k.metadata).filter((b): b is Beacon => !!b && b.until > now);
  return json({ beacons }, 200, h);
}

async function postBeacon(req: Request, env: Env, h: Record<string, string>): Promise<Response> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'anon';
  if (limited(ip)) return json({ error: 'Too many requests' }, 429, h);
  if (!env.BEACONS) return json({ error: 'Beacons not configured' }, 501, h);
  const b = (await req.json().catch(() => ({}))) as Partial<Beacon>;
  const gh = str(b.gh, 6);
  if (!GH.test(gh) || gh.length !== 6) return json({ error: 'Bad area' }, 400, h);
  const until = Math.min(Date.now() + 2 * 3600_000, Number(b.until) || 0);
  if (until < Date.now() + 60_000) return json({ error: 'Bad expiry' }, 400, h);
  const beacon: Beacon = {
    id: crypto.randomUUID().slice(0, 8),
    nick: str(b.nick, 16) || 'Someone',
    color: /^#[0-9a-f]{6}$/i.test(String(b.color)) ? String(b.color) : '#5DB3FF',
    emoji: str(b.emoji, 8) || '✨',
    title: str(b.title, 40) || 'Side quest',
    mode: b.mode === 'solo' || b.mode === 'group' ? b.mode : 'pair',
    gh,
    until,
  };
  await env.BEACONS.put(`b:${gh.slice(0, 5)}:${beacon.id}`, '1', { expirationTtl: Math.max(60, Math.round((until - Date.now()) / 1000)), metadata: beacon });
  return json(beacon, 201, h);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const h = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/quests' && req.method === 'POST') return await quests(req, env, h);
      if (url.pathname === '/beacons' && req.method === 'GET') return await getBeacons(url, env, h);
      if (url.pathname === '/beacons' && req.method === 'POST') return await postBeacon(req, env, h);
      if (url.pathname === '/') return json({ ok: true, service: 'nearlings' }, 200, h);
      return json({ error: 'Not found' }, 404, h);
    } catch (e) {
      return json({ error: String((e as Error).message ?? e).slice(0, 120) }, 500, h);
    }
  },
};
