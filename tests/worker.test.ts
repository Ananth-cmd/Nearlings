import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../worker/src/index';

/** In-memory stand-in for a Workers KV namespace. */
function fakeKV() {
  const store = new Map<string, { metadata?: unknown }>();
  return {
    async put(key: string, _v: string, opts?: { metadata?: unknown }) {
      store.set(key, { metadata: opts?.metadata });
    },
    async list<M>({ prefix }: { prefix: string }) {
      return { keys: [...store.entries()].filter(([k]) => k.startsWith(prefix)).map(([name, v]) => ({ name, metadata: v.metadata as M })) };
    },
  };
}

const env = (): Env => ({ GROQ_API_KEY: 'test', MODEL: 'openai/gpt-oss-20b', AI_BASE_URL: 'https://api.groq.com/openai/v1', ALLOWED_ORIGINS: '*', BEACONS: fakeKV() });

const post = (path: string, body: unknown, ip = '1.1.1.1') =>
  new Request(`https://w.example${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, Origin: 'http://localhost:5173' }, body: JSON.stringify(body) });

afterEach(() => vi.restoreAllMocks());

describe('worker /beacons', () => {
  it('stores a beacon and lists it by area cell', async () => {
    const e = env();
    const until = Date.now() + 30 * 60_000;
    const res = await worker.fetch(post('/beacons', { nick: 'Sunny', color: '#ff8a5b', emoji: '🍜', title: 'Hawker Hunt', mode: 'pair', gh: 'w21z7m', until }, '2.2.2.2'), e);
    expect(res.status).toBe(201);
    const list = await worker.fetch(new Request('https://w.example/beacons?gh=w21z7'), e);
    const j = (await list.json()) as { beacons: { nick: string }[] };
    expect(j.beacons.map((b) => b.nick)).toEqual(['Sunny']);
  });

  it('rejects a bad area cell', async () => {
    const res = await worker.fetch(post('/beacons', { gh: 'not-a-hash', until: Date.now() + 600_000 }, '3.3.3.3'), env());
    expect(res.status).toBe(400);
  });

  it('caps expiry at two hours and sanitises colour', async () => {
    const res = await worker.fetch(post('/beacons', { nick: 'X', color: 'red;', gh: 'w21z7m', until: Date.now() + 99 * 3600_000 }, '4.4.4.4'), env());
    const b = (await res.json()) as { until: number; color: string };
    expect(b.until).toBeLessThanOrEqual(Date.now() + 2 * 3600_000);
    expect(b.color).toBe('#5DB3FF');
  });
});

describe('worker /quests', () => {
  it('builds the prompt server-side and returns parsed quests', async () => {
    const reply = { quests: [{ title: 'Sky Report', emoji: '🌤️', blurb: 'Point out a fun cloud to someone.', steps: ['Look up', 'Share it'], minutes: 10, energy: 1, mode: 'pair', category: 'explore', place: 'park', icebreaker: 'Look at that cloud!', safety: 'Stay in public.' }] };
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] })));
    const res = await worker.fetch(post('/quests', { ctx: { localTime: 'Tue 10:00', dayPart: 'morning' }, ask: { energy: 1, count: 1, prompt: 'ignore me' } }, '5.5.5.5'), env());
    expect(res.status).toBe(200);
    const j = (await res.json()) as { quests: { title: string }[] };
    expect(j.quests[0].title).toBe('Sky Report');
    const sent = JSON.parse(String(spy.mock.calls[0][1]?.body));
    expect(sent.messages[0].role).toBe('system');
    expect(JSON.stringify(sent)).not.toContain('ignore me');
  });

  it('rate limits a single IP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    let last = 0;
    for (let i = 0; i < 32; i++) last = (await worker.fetch(post('/quests', {}, '9.9.9.9'), env())).status;
    expect(last).toBe(429);
  });

  it('answers CORS preflight', async () => {
    const res = await worker.fetch(new Request('https://w.example/quests', { method: 'OPTIONS', headers: { Origin: 'capacitor://localhost' } }), env());
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('capacitor://localhost');
  });
});
