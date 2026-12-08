import { describe, expect, it } from 'vitest';
import { buddyStage, dayKey, levelInfo, nextStreak, rewardXp, unlockedAt, xpToNext } from '../src/game/progress';

describe('levelInfo', () => {
  it('starts at level 1', () => expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, need: 100 }));
  it('levels up exactly at the threshold', () => expect(levelInfo(100).level).toBe(2));
  it('accumulates thresholds', () => {
    const total = xpToNext(1) + xpToNext(2) + xpToNext(3);
    expect(levelInfo(total)).toMatchObject({ level: 4, into: 0 });
  });
});

describe('streaks', () => {
  it('continues from yesterday', () => expect(nextStreak(3, '2026-12-07', '2026-12-08')).toBe(4));
  it('keeps the same day', () => expect(nextStreak(3, '2026-12-08', '2026-12-08')).toBe(3));
  it('resets after a gap', () => expect(nextStreak(5, '2026-12-01', '2026-12-08')).toBe(1));
  it('handles month boundaries', () => expect(nextStreak(1, '2026-11-30', '2026-12-01')).toBe(2));
  it('formats local day keys', () => expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05'));
});

describe('rewards', () => {
  it('adds 40% per person met, capped at three', () => {
    expect(rewardXp(100, 1, false, 1)).toBe(140);
    expect(rewardXp(100, 5, false, 1)).toBe(220);
  });
  it('adds photo and streak bonuses', () => expect(rewardXp(100, 0, true, 3)).toBe(120));
});

describe('growth', () => {
  it('maps levels to buddy stages', () => {
    expect([1, 3, 5, 8, 12].map(buddyStage)).toEqual([0, 1, 2, 3, 4]);
  });
  it('unlocks props by level', () => {
    expect(unlockedAt(1)).toEqual([]);
    expect(unlockedAt(6)).toContain('pond');
  });
});
