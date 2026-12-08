import type { AgeBand, Energy, Mode, Quest, QuestContext } from '../../shared/quest';

export type { AgeBand, Energy, Mode, Quest, QuestContext };

export interface Profile {
  nick: string;
  buddyName: string;
  buddyColor: string;
  interests: string[];
  energy: Energy;
  ageBand: AgeBand;
  onboarded: boolean;
}

/** Someone the player completed part of a quest with. Stored on device only. */
export interface Met {
  nick: string;
  color: string;
  at: number;
  via: 'scan' | 'manual';
}

export interface ActiveQuest {
  quest: Quest;
  startedAt: number;
  stepsDone: boolean[];
  met: Met[];
  photo?: string;
}

export interface JournalEntry {
  id: string;
  quest: Quest;
  finishedAt: number;
  met: Met[];
  photo?: string;
  mood: number;
  note: string;
  xpGained: number;
}

/** A lantern on the island. One per person met; colour comes from their buddy. */
export interface Lantern {
  color: string;
  label: string;
  at: number;
}

export interface Progress {
  xp: number;
  streak: number;
  bestStreak: number;
  lastDay: string;
  questsDone: number;
  lanterns: Lantern[];
}

export type ProviderId = 'groq' | 'gemini' | 'openrouter' | 'custom';

export interface AISettings {
  provider: ProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
  proxyUrl: string;
}

export interface Settings {
  sound: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  useLocation: boolean;
  beaconUrl: string;
  ai: AISettings;
}

export interface Daily {
  day: string;
  quests: Quest[];
  rerolls: number;
  source: 'ai' | 'offline';
  place?: string;
  weather?: string;
}

export interface SaveState {
  version: 1;
  profile: Profile;
  progress: Progress;
  settings: Settings;
  daily: Daily | null;
  active: ActiveQuest | null;
  journal: JournalEntry[];
}
