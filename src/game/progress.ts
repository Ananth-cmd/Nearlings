/** Levelling, streak and reward maths. Pure functions, unit tested. */

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return 100 + (level - 1) * 50;
}

export function levelInfo(totalXp: number): { level: number; into: number; need: number; pct: number } {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalXp));
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  const need = xpToNext(level);
  return { level, into: rest, need, pct: rest / need };
}

/** Buddy growth stage 0..4 (sprout, leaves, bud, bloom, glow). */
export function buddyStage(level: number): number {
  if (level >= 12) return 4;
  if (level >= 8) return 3;
  if (level >= 5) return 2;
  if (level >= 3) return 1;
  return 0;
}

export const STAGE_NAMES = ['Sprout', 'Leafling', 'Budding', 'Blooming', 'Radiant'];

/** Local calendar day key, YYYY-MM-DD. */
export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function nextStreak(prevStreak: number, lastDay: string, today: string): number {
  if (lastDay === today) return Math.max(1, prevStreak);
  const y = new Date(today + 'T12:00:00');
  y.setDate(y.getDate() - 1);
  return lastDay === dayKey(y) ? prevStreak + 1 : 1;
}

/**
 * Final XP for a finished quest.
 * People met add 40% each (max 3), a photo adds 10, a streak adds 5 per day (max 25).
 */
export function rewardXp(baseXp: number, metCount: number, hasPhoto: boolean, streak: number): number {
  const people = Math.min(3, metCount) * 0.4;
  return Math.round(baseXp * (1 + people) + (hasPhoto ? 10 : 0) + Math.min(25, Math.max(0, streak - 1) * 5));
}

/** Island props unlocked by level. Order matters for the "unlocked" toast. */
export const UNLOCKS: { level: number; id: string; label: string }[] = [
  { level: 2, id: 'flowers', label: 'Flower patch' },
  { level: 3, id: 'bench', label: 'Cosy bench' },
  { level: 4, id: 'tree2', label: 'Second tree' },
  { level: 5, id: 'mushrooms', label: 'Mushroom ring' },
  { level: 6, id: 'pond', label: 'Little pond' },
  { level: 8, id: 'hut', label: 'Lantern hut' },
  { level: 10, id: 'windmill', label: 'Windmill' },
];

export function unlockedAt(level: number): string[] {
  return UNLOCKS.filter((u) => u.level <= level).map((u) => u.id);
}
