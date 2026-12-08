/**
 * Game state. One object, persisted to localStorage, exposed to React through
 * useSyncExternalStore. All mutations go through `update`.
 */
import { useSyncExternalStore } from 'react';
import type { SaveState, Settings } from './types';

const KEY = 'nearlings.save.v1';
const MAX_JOURNAL = 60;
const MAX_PHOTOS = 30;

export const BUDDY_COLORS = ['#FF8A5B', '#FFC93C', '#5FD39A', '#5DB3FF', '#A98BFF', '#FF8FB8'];

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  haptics: true,
  reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  useLocation: true,
  beaconUrl: '',
  ai: {
    provider: 'groq',
    apiKey: '',
    model: 'openai/gpt-oss-20b',
    baseUrl: 'https://api.groq.com/openai/v1',
    proxyUrl: (import.meta.env.VITE_QUEST_PROXY_URL as string | undefined) ?? '',
  },
};

function fresh(): SaveState {
  return {
    version: 1,
    profile: { nick: '', buddyName: 'Pip', buddyColor: BUDDY_COLORS[0], interests: [], energy: 1, ageBand: 'adult', onboarded: false },
    progress: { xp: 0, streak: 0, bestStreak: 0, lastDay: '', questsDone: 0, lanterns: [] },
    settings: DEFAULT_SETTINGS,
    daily: null,
    active: null,
    journal: [],
  };
}

function load(): SaveState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw) as SaveState;
    if (s.version !== 1) return fresh();
    const base = fresh();
    // Merge so fields added in later builds get defaults.
    return {
      ...base,
      ...s,
      profile: { ...base.profile, ...s.profile },
      progress: { ...base.progress, ...s.progress },
      settings: { ...base.settings, ...s.settings, ai: { ...base.settings.ai, ...s.settings?.ai } },
    };
  } catch {
    return fresh();
  }
}

let state: SaveState = load();
const listeners = new Set<() => void>();

function persist() {
  // Drop oldest photos first if storage is tight.
  const trimmed: SaveState = {
    ...state,
    journal: state.journal.slice(0, MAX_JOURNAL).map((j, i) => (i < MAX_PHOTOS ? j : { ...j, photo: undefined })),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...trimmed, journal: trimmed.journal.map((j) => ({ ...j, photo: undefined })) }));
    } catch {
      /* storage unavailable (private mode); state stays in memory */
    }
  }
}

export function getState(): SaveState {
  return state;
}

export function update(fn: (s: SaveState) => SaveState): void {
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useGame(): SaveState {
  return useSyncExternalStore(subscribe, getState);
}

export function resetAll(): void {
  localStorage.removeItem(KEY);
  state = fresh();
  listeners.forEach((l) => l());
}
