/** State transitions used by the screens. */
import { hash32, type Quest, type QuestAsk } from '../../shared/quest';
import { getQuestContext } from '../ai/context';
import { generateQuests } from '../ai/questEngine';
import { dayKey, levelInfo, nextStreak, rewardXp, UNLOCKS } from './progress';
import { getState, update } from './store';
import type { Energy, JournalEntry, Met, Mode } from './types';

export const MAX_REROLLS = 3;

export interface DailyOptions {
  energy?: Energy;
  mode?: Mode | 'any';
  minutes?: number;
  reroll?: boolean;
}

/** Generates today's quests (or rerolls them). Returns an error note when AI failed and templates were used. */
export async function refreshDaily(opts: DailyOptions = {}): Promise<string | undefined> {
  const s = getState();
  const today = dayKey();
  const sameDay = s.daily?.day === today;
  const rerolls = sameDay ? (s.daily?.rerolls ?? 0) + (opts.reroll ? 1 : 0) : 0;

  const ctx = await getQuestContext(s.settings.useLocation);
  const recent = s.journal.slice(0, 10).map((j) => j.quest.title);
  const ask: QuestAsk = {
    energy: opts.energy ?? s.profile.energy,
    mode: opts.mode ?? 'any',
    minutes: opts.minutes ?? 30,
    interests: s.profile.interests,
    ageBand: s.profile.ageBand,
    count: 3,
    avoid: [...recent, ...(opts.reroll ? s.daily?.quests.map((q) => q.title) ?? [] : [])],
  };
  const { coarse: _coarse, ...llmCtx } = ctx;
  void _coarse;
  const res = await generateQuests(s.settings.ai, llmCtx, ask, `${today}#${rerolls}#${s.profile.nick}`);
  update((st) => ({
    ...st,
    daily: { day: today, quests: res.quests, rerolls, source: res.source, place: ctx.place, weather: ctx.weather },
  }));
  return res.error;
}

export function needsDaily(): boolean {
  const d = getState().daily;
  return !d || d.day !== dayKey() || d.quests.length === 0;
}

export function startQuest(q: Quest): void {
  update((s) => ({ ...s, active: { quest: q, startedAt: Date.now(), stepsDone: q.steps.map(() => false), met: [] } }));
}

export function toggleStep(i: number): void {
  update((s) => {
    if (!s.active) return s;
    const stepsDone = s.active.stepsDone.slice();
    stepsDone[i] = !stepsDone[i];
    return { ...s, active: { ...s.active, stepsDone } };
  });
}

/** Adds a person met on the active quest. Duplicate nicknames within 10 minutes are ignored. */
export function addMet(m: Omit<Met, 'at'>): boolean {
  const s = getState();
  if (!s.active) return false;
  const dupe = s.active.met.some((x) => x.nick.toLowerCase() === m.nick.toLowerCase());
  if (dupe) return false;
  update((st) => (st.active ? { ...st, active: { ...st.active, met: [...st.active.met, { ...m, at: Date.now() }] } } : st));
  return true;
}

export function removeMet(nick: string): void {
  update((s) => (s.active ? { ...s, active: { ...s.active, met: s.active.met.filter((m) => m.nick !== nick) } } : s));
}

export function setActivePhoto(photo: string | undefined): void {
  update((s) => (s.active ? { ...s, active: { ...s.active, photo } } : s));
}

export function abandonQuest(): void {
  update((s) => ({ ...s, active: null }));
}

export interface RewardSummary {
  xp: number;
  levelBefore: number;
  levelAfter: number;
  streak: number;
  newLanterns: number;
  unlocked: string[];
  entry: JournalEntry;
}

export function finishQuest(mood: number, note: string): RewardSummary | null {
  const s = getState();
  const a = s.active;
  if (!a) return null;
  const today = dayKey();
  const streak = nextStreak(s.progress.streak, s.progress.lastDay, today);
  const xp = rewardXp(a.quest.xp, a.met.length, !!a.photo, streak);
  const levelBefore = levelInfo(s.progress.xp).level;
  const levelAfter = levelInfo(s.progress.xp + xp).level;
  const entry: JournalEntry = {
    id: hash32(a.quest.id + Date.now()),
    quest: a.quest,
    finishedAt: Date.now(),
    met: a.met,
    photo: a.photo,
    mood,
    note: note.trim().slice(0, 280),
    xpGained: xp,
  };
  const lanterns = a.met.map((m) => ({ color: m.color, label: m.nick, at: m.at }));
  const unlocked = UNLOCKS.filter((u) => u.level > levelBefore && u.level <= levelAfter).map((u) => u.label);

  update((st) => ({
    ...st,
    active: null,
    journal: [entry, ...st.journal],
    progress: {
      ...st.progress,
      xp: st.progress.xp + xp,
      streak,
      bestStreak: Math.max(st.progress.bestStreak, streak),
      lastDay: today,
      questsDone: st.progress.questsDone + 1,
      lanterns: [...st.progress.lanterns, ...lanterns],
    },
    daily: st.daily ? { ...st.daily, quests: st.daily.quests.filter((q) => q.id !== a.quest.id) } : st.daily,
  }));
  return { xp, levelBefore, levelAfter, streak, newLanterns: lanterns.length, unlocked, entry };
}
