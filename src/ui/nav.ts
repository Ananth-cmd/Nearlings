/** Navigation and transient UI state (not persisted). */
import { useEffect, useSyncExternalStore } from 'react';
import type { RewardSummary } from '../game/actions';
import type { Quest } from '../game/types';
import type { IslandWorld } from '../three/world';

export type Tab = 'island' | 'nearby' | 'journal' | 'me';
export type Sheet = null | 'quests' | 'active';

export interface UIState {
  tab: Tab;
  sheet: Sheet;
  detail: Quest | null;
  finishing: boolean;
  reward: RewardSummary | null;
  say: { text: string; id: number; thinking?: boolean; cta?: 'quests' } | null;
  confetti: number;
  /** Height in px covered by the current bottom panel, so the 3D view can recentre. */
  sheetHeight: number;
}

let ui: UIState = { tab: 'island', sheet: null, detail: null, finishing: false, reward: null, say: null, confetti: 0, sheetHeight: 0 };
const ls = new Set<() => void>();

export function setUI(p: Partial<UIState> | ((u: UIState) => Partial<UIState>)) {
  ui = { ...ui, ...(typeof p === 'function' ? p(ui) : p) };
  ls.forEach((l) => l());
}

export function getUI() {
  return ui;
}

export function useUI(): UIState {
  return useSyncExternalStore((l) => (ls.add(l), () => ls.delete(l)), () => ui);
}

/** Buddy speech helper. */
export function say(text: string, opts: { thinking?: boolean; cta?: 'quests' } = {}) {
  setUI({ say: { text, id: Date.now() + Math.random(), ...opts } });
}

export function hush() {
  setUI({ say: null });
}

let worldRef: IslandWorld | null = null;
export function setWorld(w: IslandWorld | null) {
  worldRef = w;
}
export function world(): IslandWorld | null {
  return worldRef;
}

/** Reports an element's height as the covered bottom area while mounted. */
export function useSheetHeight(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setUI({ sheetHeight: el.getBoundingClientRect().height }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      setUI({ sheetHeight: 0 });
    };
  }, [ref]);
}
