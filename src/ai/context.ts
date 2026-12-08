/**
 * Builds the situational context for quest generation: local time, coarse
 * area name and current weather. Coordinates are rounded to 2 decimals
 * (about 1.1 km) before leaving the device and are never sent to the LLM.
 */
import type { QuestContext } from '../../shared/quest';

export interface Coarse {
  lat: number;
  lon: number;
}

export interface FullContext extends QuestContext {
  coarse?: Coarse;
}

const CACHE_MS = 20 * 60 * 1000;
let cache: { at: number; ctx: FullContext } | null = null;

export function dayPartOf(h: number): QuestContext['dayPart'] {
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

function localTimeLabel(d = new Date()): string {
  return d.toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}

/** WMO weather interpretation codes, see open-meteo.com/en/docs. */
function describeWmo(code: number): { text: string; raining: boolean } {
  if (code === 0) return { text: 'clear sky', raining: false };
  if (code <= 2) return { text: 'partly cloudy', raining: false };
  if (code === 3) return { text: 'overcast', raining: false };
  if (code <= 48) return { text: 'foggy', raining: false };
  if (code <= 57) return { text: 'drizzle', raining: true };
  if (code <= 67) return { text: 'rain', raining: true };
  if (code <= 77) return { text: 'snow', raining: true };
  if (code <= 82) return { text: 'rain showers', raining: true };
  if (code <= 86) return { text: 'snow showers', raining: true };
  return { text: 'thunderstorm', raining: true };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

export function getCoarsePosition(timeoutMs = 8000): Promise<Coarse | undefined> {
  if (!('geolocation' in navigator)) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100 }),
      () => resolve(undefined),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    );
  });
}

async function fetchWeather(c: Coarse) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
  const r = await withTimeout(fetch(url), 6000);
  if (!r.ok) throw new Error(`weather ${r.status}`);
  const j = await r.json();
  const w = describeWmo(Number(j.current?.weather_code ?? 0));
  const temp = Math.round(Number(j.current?.temperature_2m));
  return { weather: Number.isFinite(temp) ? `${w.text}, ${temp}°C` : w.text, raining: w.raining };
}

async function fetchPlace(c: Coarse) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${c.lat}&longitude=${c.lon}&localityLanguage=en`;
  const r = await withTimeout(fetch(url), 6000);
  if (!r.ok) throw new Error(`place ${r.status}`);
  const j = await r.json();
  const local = String(j.locality || j.city || '').replace(/ New Town$/i, '');
  const city = String(j.city || j.principalSubdivision || '');
  const place = [local, city && city !== local ? city : '', j.countryName].filter(Boolean).join(', ');
  return { place: place || undefined, country: (j.countryCode as string) || undefined };
}

/**
 * Returns the current context. Network lookups are best-effort; any failure
 * leaves the matching field undefined rather than throwing.
 */
export async function getQuestContext(useLocation: boolean, force = false): Promise<FullContext> {
  const now = new Date();
  if (!force && cache && Date.now() - cache.at < CACHE_MS && (!!cache.ctx.coarse || !useLocation)) {
    return { ...cache.ctx, localTime: localTimeLabel(now), dayPart: dayPartOf(now.getHours()) };
  }
  const ctx: FullContext = { localTime: localTimeLabel(now), dayPart: dayPartOf(now.getHours()) };
  if (useLocation) {
    const coarse = await getCoarsePosition();
    if (coarse) {
      ctx.coarse = coarse;
      const [w, p] = await Promise.allSettled([fetchWeather(coarse), fetchPlace(coarse)]);
      if (w.status === 'fulfilled') Object.assign(ctx, w.value);
      if (p.status === 'fulfilled') Object.assign(ctx, p.value);
    }
  }
  cache = { at: Date.now(), ctx };
  return ctx;
}
