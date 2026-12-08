/**
 * Quest beacons: "I'm doing this quest around here, join me".
 * Location is reduced to a geohash cell (precision 6, about 1.2 x 0.6 km)
 * before it leaves the device. Without a beacon server the app shows
 * clearly-labelled sample beacons.
 */

export interface Beacon {
  id: string;
  nick: string;
  color: string;
  emoji: string;
  title: string;
  mode: 'solo' | 'pair' | 'group';
  /** Geohash cell, precision 6. */
  gh: string;
  /** Expiry, ms since epoch. */
  until: number;
  sample?: boolean;
}

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function geohash(lat: number, lon: number, precision = 6): string {
  let latR = [-90, 90];
  let lonR = [-180, 180];
  let hash = '';
  let bit = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    const r = even ? lonR : latR;
    const v = even ? lon : lat;
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) {
      ch |= 1 << (4 - bit);
      r[0] = mid;
    } else r[1] = mid;
    if (even) lonR = r;
    else latR = r;
    even = !even;
    if (++bit === 5) {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
}

/** "Very close" when cells match at precision 6, "in your area" at precision 5. */
export function closeness(mine: string, theirs: string): 'very close' | 'in your area' | 'nearby' {
  if (mine.slice(0, 6) === theirs.slice(0, 6)) return 'very close';
  if (mine.slice(0, 5) === theirs.slice(0, 5)) return 'in your area';
  return 'nearby';
}

export async function fetchBeacons(server: string, gh: string): Promise<Beacon[]> {
  const r = await fetch(`${server.replace(/\/+$/, '')}/beacons?gh=${encodeURIComponent(gh.slice(0, 5))}`);
  if (!r.ok) throw new Error(`beacons ${r.status}`);
  const j = (await r.json()) as { beacons?: Beacon[] };
  return (j.beacons ?? []).filter((b) => b.until > Date.now());
}

export async function lightBeacon(server: string, b: Omit<Beacon, 'id'>): Promise<Beacon> {
  const r = await fetch(`${server.replace(/\/+$/, '')}/beacons`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  if (!r.ok) throw new Error(`beacon ${r.status}`);
  return (await r.json()) as Beacon;
}

/** Demo data so the screen is explorable without a server. Always marked `sample`. */
export function sampleBeacons(gh = 'w21z7m'): Beacon[] {
  const until = Date.now() + 45 * 60 * 1000;
  return [
    { id: 's1', nick: 'Mochi', color: '#FF8FB8', emoji: '🍜', title: 'Hawker Hunt', mode: 'pair', gh, until, sample: true },
    { id: 's2', nick: 'Ravi', color: '#5DB3FF', emoji: '🏀', title: 'Court Crasher', mode: 'group', gh: gh.slice(0, 5) + 'x', until, sample: true },
    { id: 's3', nick: 'Aunty Lin', color: '#FFC93C', emoji: '🌿', title: 'Plant Doctor', mode: 'pair', gh, until, sample: true },
    { id: 's4', nick: 'Jun', color: '#A98BFF', emoji: '✏️', title: 'Sketch Duel', mode: 'pair', gh: gh.slice(0, 5) + 'q', until, sample: true },
  ];
}
