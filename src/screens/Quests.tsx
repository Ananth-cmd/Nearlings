/** Quest board sheet and quest detail modal. */
import { useEffect, useRef, useState } from 'react';
import { MAX_REROLLS, refreshDaily, startQuest } from '../game/actions';
import { questPitch, THINKING_LINES } from '../game/buddyLines';
import { getState, useGame } from '../game/store';
import type { Energy, Mode, Quest } from '../game/types';
import { haptic, sfx } from '../ui/feedback';
import { Btn, Icon, Modal, QuestMeta, Ticket, toast } from '../ui/kit';
import { say, setUI, useSheetHeight, useUI, world } from '../ui/nav';

let loadingFlag = false;

/** Generates quests with buddy "thinking" feedback. Safe to call repeatedly; concurrent calls are ignored. */
export async function loadQuests(opts: Parameters<typeof refreshDaily>[0] = {}, announce = true): Promise<void> {
  if (loadingFlag) return;
  loadingFlag = true;
  setUI({});
  world()?.think(true);
  say(THINKING_LINES[Math.floor(Math.random() * THINKING_LINES.length)], { thinking: true });
  try {
    const err = await refreshDaily(opts);
    if (err) toast(`Using offline quests (${err.slice(0, 60)})`);
  } finally {
    loadingFlag = false;
    world()?.think(false);
    world()?.goToBoard();
    sfx.chirp();
    const d = getState().daily;
    if (announce) say(questPitch(d?.quests.length ?? 0, d?.place), { cta: 'quests' });
    else say(questPitch(d?.quests.length ?? 0, d?.place));
    setUI({});
  }
}

export function isLoadingQuests() {
  return loadingFlag;
}

const MINUTES = [10, 20, 45];

export function QuestsSheet() {
  const game = useGame();
  useUI();
  const ref = useRef<HTMLDivElement>(null);
  useSheetHeight(ref);
  const [energy, setEnergy] = useState<Energy>(game.profile.energy);
  const [mode, setMode] = useState<Mode | 'any'>('any');
  const [minutes, setMinutes] = useState(20);
  const loading = isLoadingQuests();
  const d = game.daily;
  const rerollsLeft = MAX_REROLLS - (d?.rerolls ?? 0);

  return (
    <div className="sheet tall" ref={ref} role="region" aria-label="Quest board">
      <div className="grip" />
      <div className="sheet-body">
        <div className="row" style={{ marginBottom: 6 }}>
          <div className="grow">
            <div className="eyebrow">Quest board</div>
            <h2>Today's quests</h2>
          </div>
          <button className="icon-btn glass" onClick={() => setUI({ sheet: null })} aria-label="Close quest board"><Icon name="close" size={20} /></button>
        </div>
        <div className="meta" style={{ marginBottom: 14 }}>
          {d?.place && <span className="pill">📍 {d.place.split(',').slice(0, 2).join(',')}</span>}
          {d?.weather && <span className="pill">🌤️ {d.weather}</span>}
          {d && <span className="pill">{d.source === 'ai' ? '✨ Made by AI' : '📦 Offline picks'}</span>}
        </div>

        <div className="col" style={{ gap: 10 }}>
          {loading && [0, 1, 2].map((i) => <div key={i} className="ticket" style={{ height: 112, opacity: 0.5, animationDelay: `${i * 80}ms` }} />)}
          {!loading && d?.quests.map((q, i) => (
            <Ticket key={q.id} q={q} delay={i * 90} state={game.active?.quest.id === q.id ? 'active' : undefined} onClick={() => setUI({ detail: q })} />
          ))}
          {!loading && d && d.quests.length === 0 && (
            <div className="card center col">
              <span style={{ fontSize: '2.4rem' }}>🏆</span>
              <h3>Board cleared!</h3>
              <p className="muted">You finished every quest today. Ask for more below, or rest up. Your island remembers.</p>
            </div>
          )}
        </div>

        <div className="section-title"><h3>Tune your next quests</h3></div>
        <div className="col" style={{ gap: 10 }}>
          <div className="seg" role="radiogroup" aria-label="Social energy">
            {([1, 2, 3] as Energy[]).map((e) => (
              <button key={e} className={energy === e ? 'on' : ''} onClick={() => { sfx.tap(); setEnergy(e); }}>{['', '🌱 Low-key', '💬 Chatty', '🔥 Bold'][e]}</button>
            ))}
          </div>
          <div className="seg" role="radiogroup" aria-label="Group size">
            {(['any', 'solo', 'pair', 'group'] as const).map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => { sfx.tap(); setMode(m); }}>{{ any: '✨ Any', solo: '🙂 Solo', pair: '🤝 Duo', group: '🎉 Group' }[m]}</button>
            ))}
          </div>
          <div className="seg" role="radiogroup" aria-label="Time available">
            {MINUTES.map((m) => (
              <button key={m} className={minutes === m ? 'on' : ''} onClick={() => { sfx.tap(); setMinutes(m); }}>⏱ {m} min</button>
            ))}
          </div>
          <Btn block kind="lilac" disabled={loading || rerollsLeft <= 0} onClick={() => { haptic(); void loadQuests({ energy, mode, minutes, reroll: true }, false); }}>
            <Icon name="refresh" size={20} /> Ask {game.profile.buddyName} for new ones ({Math.max(0, rerollsLeft)} left)
          </Btn>
        </div>
        <p className="tiny center" style={{ marginTop: 14 }}>
          Quests use your rough area, time and weather. Your exact location never leaves your phone.
        </p>
      </div>
    </div>
  );
}

export function QuestDetail({ q }: { q: Quest }) {
  const game = useGame();
  const isActive = game.active?.quest.id === q.id;
  const otherActive = game.active && !isActive;
  const close = () => setUI({ detail: null });
  useEffect(() => sfx.pop(), []);
  return (
    <Modal onClose={close}>
      <div className={`cat-${q.category}`}>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="icon-btn glass" onClick={close} aria-label="Close"><Icon name="close" size={20} /></button>
        </div>
        <div className="hero-emoji">{q.emoji}</div>
        <h1 className="center">{q.title}</h1>
        <p className="center muted" style={{ margin: '6px 8px 8px' }}>{q.blurb}</p>
        <div className="meta" style={{ justifyContent: 'center' }}>
          <QuestMeta q={q} />
          <span className="pill">📍 {q.place}</span>
          <span className="pill" style={{ color: 'var(--coral)' }}>+{q.xp} XP</span>
        </div>
        <div className="section-title"><h3>Steps</h3></div>
        <ol className="steps" style={{ padding: 0, margin: 0, listStyle: 'none' }}>
          {q.steps.map((s, i) => (
            <li key={i} className="step" style={{ cursor: 'default' }}>
              <span className="tick">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <div className="col" style={{ marginTop: 14, gap: 10 }}>
          <div className="callout say"><span className="ico">💬</span><div><b>Try saying</b><p>"{q.icebreaker}"</p></div></div>
          <div className="callout safe"><span className="ico">🛡️</span><div><b>Stay safe</b><p>{q.safety}</p></div></div>
        </div>
        <div style={{ marginTop: 18 }}>
          {isActive ? (
            <Btn block kind="mint" onClick={() => setUI({ detail: null, sheet: 'active' })}>Continue quest</Btn>
          ) : (
            <Btn block onClick={() => {
              startQuest(q);
              sfx.success();
              haptic('medium');
              world()?.celebrate();
              say(`${q.title}! Let's do this together!`);
              setUI({ detail: null, sheet: 'active' });
            }}>{otherActive ? 'Switch to this quest' : 'Start quest'} →</Btn>
          )}
          {otherActive && <p className="tiny center" style={{ marginTop: 8 }}>This replaces your current quest "{game.active?.quest.title}".</p>}
        </div>
      </div>
    </Modal>
  );
}
