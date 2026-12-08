/**
 * Sound and haptic feedback. Sounds are synthesised with WebAudio (no audio
 * files); haptics use Capacitor on device and navigator.vibrate on the web.
 */
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { getState } from '../game/store';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!getState().settings.sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Plays one enveloped oscillator note. `at` is seconds from now. */
function note(freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, slideTo?: number) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  tap: () => note(660, 0, 0.07, 'triangle', 0.08),
  pop: () => note(420, 0, 0.12, 'sine', 0.14, 880),
  boop: () => note(520, 0, 0.1, 'sine', 0.1, 300),
  check: () => {
    note(784, 0, 0.09, 'triangle', 0.1);
    note(1175, 0.07, 0.12, 'triangle', 0.1);
  },
  chirp: () => {
    [880, 1100, 990].forEach((f, i) => note(f, i * 0.06, 0.08, 'sine', 0.07));
  },
  success: () => {
    [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.25, 'triangle', 0.11));
  },
  levelUp: () => {
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.08, 0.3, 'square', 0.05));
    note(1568, 0.5, 0.6, 'triangle', 0.09);
  },
  lantern: () => note(300, 0, 0.6, 'sine', 0.1, 900),
};

export function haptic(kind: 'light' | 'medium' | 'heavy' = 'light') {
  if (!getState().settings.haptics) return;
  if (Capacitor.isNativePlatform()) {
    const style = kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
    void Haptics.impact({ style }).catch(() => undefined);
  } else if ('vibrate' in navigator) {
    navigator.vibrate(kind === 'heavy' ? 30 : kind === 'medium' ? 18 : 8);
  }
}

/** Tap feedback used by buttons. */
export function feedback() {
  sfx.tap();
  haptic('light');
}
