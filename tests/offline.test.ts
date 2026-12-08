import { describe, expect, it } from 'vitest';
import { offlineQuests, OFFLINE_TEMPLATE_COUNT } from '../src/ai/offlineQuests';
import { isSafeQuest, type QuestAsk, type QuestContext } from '../shared/quest';

const ctx: QuestContext = { localTime: 'Sat 10:00', dayPart: 'morning', country: 'SG', place: 'Tampines, Singapore' };
const ask: QuestAsk = { energy: 2, mode: 'any', minutes: 30, interests: ['food'], ageBand: 'adult', count: 3 };

describe('offlineQuests', () => {
  it('has a healthy template pool', () => expect(OFFLINE_TEMPLATE_COUNT).toBeGreaterThan(20));

  it('is deterministic for the same seed', () => {
    expect(offlineQuests(ctx, ask, 'a').map((q) => q.id)).toEqual(offlineQuests(ctx, ask, 'a').map((q) => q.id));
  });

  it('returns the requested count of unique, safe quests', () => {
    const qs = offlineQuests(ctx, ask, 'seed');
    expect(qs).toHaveLength(3);
    expect(new Set(qs.map((q) => q.title)).size).toBe(3);
    qs.forEach((q) => expect(isSafeQuest(q)).toBe(true));
  });

  it('avoids outdoor quests in the rain', () => {
    for (let i = 0; i < 20; i++) {
      const qs = offlineQuests({ ...ctx, raining: true }, ask, `r${i}`);
      expect(qs.some((q) => ['Golden Hour Snap', 'Court Crasher', 'Pet Parade'].includes(q.title))).toBe(false);
    }
  });

  it('keeps Singapore-only quests out of other countries', () => {
    for (let i = 0; i < 20; i++) {
      const qs = offlineQuests({ ...ctx, country: 'GB', place: 'Leeds, UK' }, { ...ask, mode: 'any' }, `g${i}`);
      expect(qs.some((q) => /hawker|kopi|void deck|MRT/i.test(q.title + q.blurb))).toBe(false);
    }
  });

  it('gives teens group quests instead of one-on-one', () => {
    const qs = offlineQuests(ctx, { ...ask, ageBand: 'teen' }, 'teen');
    expect(qs.every((q) => q.mode !== 'pair')).toBe(true);
  });

  it('respects a mode filter', () => {
    expect(offlineQuests(ctx, { ...ask, mode: 'group', energy: 3 }, 'm').every((q) => q.mode === 'group')).toBe(true);
  });
});
