/** First-run flow: meet the buddy, name and colour it, set up profile and social energy. */
import { useEffect, useRef, useState } from 'react';
import { APP_NAME, TAGLINE } from '../config';
import { BUDDY_COLORS, update, useGame } from '../game/store';
import type { AgeBand, Energy } from '../game/types';
import { haptic, sfx } from '../ui/feedback';
import { Btn } from '../ui/kit';
import { say, setUI, useSheetHeight, world } from '../ui/nav';

export const INTERESTS: [string, string][] = [
  ['food', '🍜 Food'], ['nature', '🌿 Nature'], ['art', '🎨 Art'], ['music', '🎧 Music'], ['sports', '🏀 Sports'], ['games', '🎲 Games'],
  ['books', '📚 Books'], ['pets', '🐶 Pets'], ['photography', '📸 Photos'], ['dance', '🕺 Dance'], ['volunteering', '🤲 Helping'], ['history', '🏛️ History'],
  ['languages', '🗣️ Languages'], ['gardening', '🌻 Gardening'], ['fashion', '👟 Style'], ['tech', '🤖 Tech'],
];

export const ENERGIES: { e: Energy; emoji: string; title: string; text: string }[] = [
  { e: 1, emoji: '🌱', title: 'Low-key', text: 'Smiles, waves and tiny hellos. Perfect for shy days.' },
  { e: 2, emoji: '💬', title: 'Chatty', text: 'Short chats, asking for tips, swapping fun facts.' },
  { e: 3, emoji: '🔥', title: 'Bold', text: 'Join a game, start a group, do things together.' },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const game = useGame();
  const p = game.profile;
  const [step, setStep] = useState(0);
  const [promise, setPromise] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useSheetHeight(panel);
  useEffect(() => panel.current?.scrollTo({ top: 0 }), [step]);

  const set = (patch: Partial<typeof p>) => update((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  const next = () => {
    sfx.chirp();
    setStep((s) => s + 1);
  };

  return (
    <div className="onboard">
      {step === 0 && (
        <div className="brand">
          <h1>{APP_NAME}</h1>
          <p>{TAGLINE}</p>
        </div>
      )}
      <div className="panel" ref={panel}>
        <div className="dots-progress" aria-label={`Step ${step + 1} of 4`}>
          {[0, 1, 2, 3].map((i) => <i key={i} className={i === step ? 'on' : ''} />)}
        </div>

        {step === 0 && (
          <div className="col center">
            <h2>A Nearling landed on your island!</h2>
            <p className="muted">It feeds on good moments with other people. Do tiny real-world quests together, and every person you meet lights a lantern here.</p>
            <Btn block onClick={() => { world()?.wave(); say('Hi hi! I\'m so happy to meet you!'); next(); }}>Say hi 👋</Btn>
            <p className="tiny">Tip: tap your buddy anytime. Drag to spin the island.</p>
          </div>
        )}

        {step === 1 && (
          <div className="col">
            <h2>Name your buddy</h2>
            <input className="input" value={p.buddyName} maxLength={14} onChange={(e) => set({ buddyName: e.target.value })} placeholder="Pip" aria-label="Buddy name" />
            <p className="muted" style={{ fontWeight: 800 }}>Pick a colour</p>
            <div className="swatches">
              {BUDDY_COLORS.map((c) => (
                <button key={c} className={`swatch${p.buddyColor === c ? ' on' : ''}`} style={{ background: c }} aria-label={`Colour ${c}`}
                  onClick={() => { set({ buddyColor: c }); sfx.pop(); haptic(); world()?.buddy.jump(); }} />
              ))}
            </div>
            <Btn block disabled={!p.buddyName.trim()} onClick={() => { say(`${p.buddyName.trim()}! I love it!`); next(); }}>That's me!</Btn>
          </div>
        )}

        {step === 2 && (
          <div className="col">
            <h2>And who are you?</h2>
            <div className="field">
              <label htmlFor="nick">Your nickname (shown to people you meet)</label>
              <input id="nick" className="input" value={p.nick} maxLength={16} onChange={(e) => set({ nick: e.target.value })} placeholder="e.g. Sunny" />
            </div>
            <div className="field">
              <label>Age</label>
              <div className="seg">
                {([['teen', '13 – 17'], ['adult', '18+']] as [AgeBand, string][]).map(([v, l]) => (
                  <button key={v} className={p.ageBand === v ? 'on' : ''} onClick={() => set({ ageBand: v })}>{l}</button>
                ))}
              </div>
              {p.ageBand === 'teen' && <p className="tiny">Teen mode: daytime quests in busy places, and we'll suggest bringing a friend.</p>}
            </div>
            <div className="field">
              <label>What do you enjoy? (pick a few)</label>
              <div className="chips">
                {INTERESTS.map(([id, label]) => {
                  const on = p.interests.includes(id);
                  return (
                    <button key={id} className={`choice${on ? ' on' : ''}`} onClick={() => { sfx.tap(); set({ interests: on ? p.interests.filter((x) => x !== id) : [...p.interests, id] }); }}>{label}</button>
                  );
                })}
              </div>
            </div>
            <Btn block disabled={!p.nick.trim()} onClick={next}>Next</Btn>
          </div>
        )}

        {step === 3 && (
          <div className="col">
            <h2>How brave are you feeling?</h2>
            <p className="muted">You can change this any day. Start small; it gets easier!</p>
            {ENERGIES.map((x) => (
              <button key={x.e} className={`energy${p.energy === x.e ? ' on' : ''}`} onClick={() => { set({ energy: x.e }); sfx.pop(); }}>
                <span className="big">{x.emoji}</span>
                <span><h3>{x.title}</h3><span className="muted" style={{ fontSize: '.9rem' }}>{x.text}</span></span>
              </button>
            ))}
            <label className="toggle" style={{ borderBottom: 'none' }}>
              <span style={{ fontWeight: 700 }}>I'll meet people in public places, keep my details private, and leave anytime something feels off.</span>
              <input type="checkbox" className="switch" checked={promise} onChange={(e) => setPromise(e.target.checked)} />
            </label>
            <Btn block kind="mint" disabled={!promise} onClick={() => {
              update((s) => ({ ...s, profile: { ...s.profile, onboarded: true, nick: s.profile.nick.trim(), buddyName: s.profile.buddyName.trim() } }));
              sfx.success();
              haptic('medium');
              world()?.celebrate();
              setUI((u) => ({ confetti: u.confetti + 1 }));
              onDone();
            }}>Let's go! ✨</Btn>
          </div>
        )}
      </div>
    </div>
  );
}
