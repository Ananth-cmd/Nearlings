import { describe, expect, it } from 'vitest';
import { buildQuestMessages, extractJson, isSafeQuest, parseQuestReply, questXp, type QuestAsk } from '../shared/quest';

const ask: QuestAsk = { energy: 2, mode: 'any', minutes: 30, interests: ['food'], ageBand: 'adult', count: 3 };

const good = {
  title: 'Hawker Hunt',
  emoji: '🍜',
  blurb: 'Find someone trying a new dish and compare.',
  steps: ['Go to a hawker centre', 'Ask a neighbour for a tip'],
  minutes: 25,
  energy: 2,
  mode: 'pair',
  category: 'food',
  place: 'hawker centre',
  icebreaker: 'Which stall is your favourite?',
  safety: 'Stay in the open seating area.',
};

describe('extractJson', () => {
  it('parses plain JSON', () => expect(extractJson('{"a":1}')).toEqual({ a: 1 }));
  it('strips code fences and preamble', () => expect(extractJson('Sure!\n```json\n{"a":2}\n```')).toEqual({ a: 2 }));
  it('returns null for garbage', () => expect(extractJson('no json here')).toBeNull());
});

describe('parseQuestReply', () => {
  it('accepts a valid quest and computes XP locally', () => {
    const [q] = parseQuestReply(JSON.stringify({ quests: [{ ...good, xp: 99999 }] }), ask);
    expect(q.title).toBe('Hawker Hunt');
    expect(q.xp).toBe(questXp(25, 2, 'pair'));
    expect(q.source).toBe('ai');
  });

  it('accepts a bare array', () => {
    expect(parseQuestReply(JSON.stringify([good]), ask)).toHaveLength(1);
  });

  it('falls back on invalid enums and clamps minutes', () => {
    const [q] = parseQuestReply(JSON.stringify({ quests: [{ ...good, mode: 'party', category: 'zzz', minutes: 500, energy: 9 }] }), ask);
    expect(q.mode).toBe('pair');
    expect(q.category).toBe('explore');
    expect(q.minutes).toBe(60);
    expect(q.energy).toBe(2);
  });

  it('drops quests with fewer than two steps', () => {
    expect(parseQuestReply(JSON.stringify({ quests: [{ ...good, steps: ['one'] }] }), ask)).toHaveLength(0);
  });

  it('drops unsafe quests', () => {
    const bad = { ...good, title: 'Pub Crawl', blurb: 'Grab a beer with a stranger at a bar.' };
    expect(parseQuestReply(JSON.stringify({ quests: [bad, good] }), ask).map((q) => q.title)).toEqual(['Hawker Hunt']);
  });

  it('replaces a non-emoji icon', () => {
    const [q] = parseQuestReply(JSON.stringify({ quests: [{ ...good, emoji: 'food' }] }), ask);
    expect(q.emoji).toBe('✨');
  });

  it('never returns more than requested', () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ ...good, title: `Quest ${i}` }));
    expect(parseQuestReply(JSON.stringify({ quests: many }), { ...ask, count: 3 })).toHaveLength(3);
  });
});

describe('isSafeQuest', () => {
  it('allows ordinary words containing blocked substrings', () => {
    expect(isSafeQuest({ title: 'Barbecue Buddies', blurb: 'Share a barbecue tip.', steps: ['a', 'b'], icebreaker: 'hi', place: 'park' })).toBe(true);
  });
  it('blocks contact-detail swaps', () => {
    expect(isSafeQuest({ title: 'Swap', blurb: 'Ask for their phone number', steps: ['a', 'b'], icebreaker: 'hi', place: 'park' })).toBe(false);
  });
});

describe('buildQuestMessages', () => {
  it('never includes coordinates and asks for the right count', () => {
    const msgs = buildQuestMessages({ localTime: 'Tue 18:00', dayPart: 'evening', place: 'Tampines, Singapore' }, ask);
    expect(msgs).toHaveLength(2);
    expect(msgs[1].content).toContain('Write 3 different quests');
    expect(msgs[1].content).not.toMatch(/lat|lon/i);
  });
});
