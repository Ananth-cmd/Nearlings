/** Journal: stats and a timeline of finished quests with photos and people met. */
import { levelInfo } from '../game/progress';
import { useGame } from '../game/store';
import { Btn, Icon } from '../ui/kit';
import { setUI } from '../ui/nav';

const MOODS = ['', '😖', '😕', '🙂', '😊', '🤩'];

export function Journal() {
  const game = useGame();
  const p = game.progress;
  const lv = levelInfo(p.xp);
  const people = new Set(p.lanterns.map((l) => l.label.toLowerCase())).size;
  const avgMood = game.journal.length ? game.journal.reduce((s, j) => s + j.mood, 0) / game.journal.length : 0;

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <div className="eyebrow">Journal</div>
          <h1>Your story so far</h1>
        </div>
      </div>

      <div className="stat-row four">
        <div className="stat"><b>{p.questsDone}</b><small>quests</small></div>
        <div className="stat"><b>{people}</b><small>people met</small></div>
        <div className="stat"><b>🔥{p.bestStreak}</b><small>best streak</small></div>
        <div className="stat"><b>{lv.level}</b><small>level</small></div>
      </div>

      {avgMood > 0 && (
        <div className="callout say">
          <span className="ico">{MOODS[Math.round(avgMood)]}</span>
          <p>After quests you usually feel <b>{['', 'rough', 'meh', 'okay', 'good', 'amazing'][Math.round(avgMood)]}</b>. Research says we underestimate how much we will enjoy talking to strangers. Your journal agrees!</p>
        </div>
      )}

      <div className="section-title"><h3>Memories</h3></div>
      {game.journal.length === 0 ? (
        <div className="card center col">
          <span style={{ fontSize: '2.6rem' }}>📔</span>
          <h3>No memories yet</h3>
          <p className="muted">Finish your first quest and it will show up here with your photo and the people you met.</p>
          <Btn kind="sky" onClick={() => setUI({ tab: 'island', sheet: 'quests' })}><Icon name="spark" size={18} /> Find a quest</Btn>
        </div>
      ) : (
        <div className="col" style={{ gap: 10 }}>
          {game.journal.map((j) => (
            <div key={j.id} className={`card memory cat-${j.quest.category}`}>
              <div className="thumb" style={j.photo ? { backgroundImage: `url(${j.photo})` } : { background: 'color-mix(in srgb, var(--cat) 18%, var(--paper))' }}>
                {!j.photo && j.quest.emoji}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <h3 className="grow" style={{ fontSize: '1rem' }}>{j.quest.title}</h3>
                  <span style={{ fontSize: '1.2rem' }}>{MOODS[j.mood]}</span>
                </div>
                <p className="tiny">{new Date(j.finishedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · +{j.xpGained} XP</p>
                {j.note && <p style={{ fontSize: '.88rem', marginTop: 2 }} className="muted">"{j.note}"</p>}
                {j.met.length > 0 && (
                  <div className="row" style={{ marginTop: 6, gap: 6 }}>
                    <div className="avatars">
                      {j.met.slice(0, 5).map((m) => <span key={m.nick} className="avatar" style={{ background: m.color }}>{m.nick[0]?.toUpperCase()}</span>)}
                    </div>
                    <span className="tiny">with {j.met.map((m) => m.nick).join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
