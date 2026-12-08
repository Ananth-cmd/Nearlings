/** Scripted buddy dialogue. Quests come from the AI; small talk stays local and instant. */
import { dayPartOf } from '../ai/context';

const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function greeting(nick: string): string {
  const part = dayPartOf(new Date().getHours());
  const n = nick || 'friend';
  const lines = {
    morning: [`Morning, ${n}! The world's extra friendly before lunch.`, `Rise and shine, ${n}! I found quests while you slept.`],
    afternoon: [`Hey ${n}! Perfect hour for a tiny adventure.`, `Afternoon, ${n}! My sprout says it's quest o'clock.`],
    evening: [`Evening, ${n}! Golden hour is great for meeting people.`, `Hi ${n}! One small quest before dinner?`],
    night: [`It's late, ${n}. Want a cosy low-key quest for tomorrow?`, `Psst, ${n}... the lanterns look so pretty at night.`],
  } as const;
  return pickOne([...lines[part]]);
}

export const TAP_LINES = [
  'Hehe, that tickles!',
  'Boing!',
  'Did you know? Chatting with a stranger usually feels better than people expect.',
  'Every person you meet becomes a lantern here. Let\'s make it glow!',
  'I believe in you. Even a wave counts!',
  'Small hellos add up to big friendships.',
  'Wanna see me jump again? Tap tap!',
  'I\'m a Nearling. We grow when you connect with people!',
  'Psst, the quest board has something for you.',
];

export function questPitch(count: number, place?: string): string {
  const where = place ? ` around ${place.split(',')[0]}` : ' nearby';
  if (count === 0) return 'You cleared today\'s board! Want me to look for more?';
  return pickOne([
    `I found ${count} quest${count > 1 ? 's' : ''}${where} for you!`,
    `${count} fresh quest${count > 1 ? 's' : ''}${where}. Pick one?`,
    `The quest board has new ideas${where}. Let's go!`,
  ]);
}

export const THINKING_LINES = ['Hmm, let me think...', 'Sniffing out quests nearby...', 'Asking the wind for ideas...', 'Checking the weather...'];

export function cheer(stepsDone: number, total: number): string {
  if (stepsDone === 0) return pickOne(['You\'ve got this! Start with step one.', 'Deep breath. Tiny steps!']);
  if (stepsDone < total) return pickOne(['Nice! Keep going!', 'Look at you go!', 'Halfway hero!']);
  return pickOne(['All steps done! Tap Finish to light it up!', 'You did it! Let\'s finish the quest!']);
}

export function celebrateLine(met: number): string {
  if (met > 0) return pickOne([`${met} new lantern${met > 1 ? 's' : ''} for our island!`, 'Look how bright it is now!']);
  return pickOne(['A new flower bloomed!', 'Our island grew a little today!']);
}
