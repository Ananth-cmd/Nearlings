/** Active quest sheet, Quest Pass (QR) exchange, reflection and reward. */
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { abandonQuest, addMet, finishQuest, removeMet, setActivePhoto, toggleStep } from '../game/actions';
import { celebrateLine, cheer } from '../game/buddyLines';
import { levelInfo, STAGE_NAMES, buddyStage } from '../game/progress';
import { BUDDY_COLORS, useGame } from '../game/store';
import { haptic, sfx } from '../ui/feedback';
import { Btn, Icon, Modal, ModalHead, toast } from '../ui/kit';
import { say, setUI, useSheetHeight, useUI, world } from '../ui/nav';

const PASS_TAG = 'nl1';

interface PassPayload {
  a: string;
  n: string;
  c: string;
  q: string;
}

/** Downscales a camera photo to a small JPEG data URL for local storage. */
async function compressPhoto(file: File, max = 640): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

function useElapsed(since: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function ActiveSheet() {
  const game = useGame();
  const a = game.active!;
  const q = a.quest;
  const ref = useRef<HTMLDivElement>(null);
  useSheetHeight(ref);
  const elapsed = useElapsed(a.startedAt);
  const [modal, setModal] = useState<null | 'pass' | 'scan' | 'end'>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const done = a.stepsDone.filter(Boolean).length;

  return (
    <div className={`sheet tall cat-${q.category}`} ref={ref} role="region" aria-label="Active quest">
      <div className="grip" />
      <div className="sheet-body">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="ticket-emoji" style={{ fontSize: '2.4rem', lineHeight: 1 }}>{q.emoji}</div>
          <div className="grow">
            <div className="eyebrow">Quest in progress</div>
            <h2>{q.title}</h2>
            <div className="meta"><span className="pill">⏱ {elapsed} / {q.minutes} min</span><span className="pill" style={{ color: 'var(--coral)' }}>+{q.xp} XP</span></div>
          </div>
          <button className="icon-btn glass" onClick={() => setUI({ sheet: null })} aria-label="Minimise quest"><Icon name="close" size={20} /></button>
        </div>
        <div className="progress" style={{ margin: '12px 0 14px' }}><i style={{ width: `${(done / q.steps.length) * 100}%` }} /></div>

        <div className="steps">
          {q.steps.map((s, i) => (
            <button key={i} className={`step${a.stepsDone[i] ? ' on' : ''}`} aria-pressed={a.stepsDone[i]} onClick={() => {
              toggleStep(i);
              if (!a.stepsDone[i]) {
                sfx.check();
                haptic('light');
                const nd = done + 1;
                say(cheer(nd, q.steps.length));
                if (nd === q.steps.length) world()?.buddy.jump(2);
              }
            }}>
              <span className="tick">{a.stepsDone[i] ? '✓' : i + 1}</span>
              <span>{s}</span>
            </button>
          ))}
        </div>

        <div className="callout say" style={{ marginTop: 14 }}>
          <span className="ico">💬</span>
          <div><b>Icebreaker</b><p>"{q.icebreaker}"</p></div>
        </div>

        <div className="section-title"><h3>Met someone? Swap Quest Passes</h3></div>
        <div className="card flat col" style={{ gap: 12 }}>
          <p className="muted" style={{ fontSize: '.92rem' }}>Scan each other's pass to both get <b>+40% XP</b> and a lantern on your islands. Only nicknames are shared.</p>
          <div className="row">
            <Btn kind="sky" size="sm" onClick={() => setModal('pass')}><Icon name="qr" size={18} /> My pass</Btn>
            <Btn kind="mint" size="sm" onClick={() => setModal('scan')}><Icon name="scan" size={18} /> Scan theirs</Btn>
          </div>
          {a.met.length > 0 && (
            <div className="chips">
              {a.met.map((m) => (
                <button key={m.nick} className="choice on" onClick={() => removeMet(m.nick)} aria-label={`Remove ${m.nick}`}>
                  <span className="avatar" style={{ background: m.color, marginLeft: 0 }}>{m.nick[0]?.toUpperCase()}</span>{m.nick} ✕
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="section-title"><h3>Memory photo (optional)</h3></div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            setActivePhoto(await compressPhoto(f));
            sfx.pop();
          } catch {
            toast('Could not read that photo');
          }
        }} />
        {a.photo ? (
          <div style={{ position: 'relative' }}>
            <img src={a.photo} alt="Quest memory" style={{ width: '100%', borderRadius: 20, display: 'block', maxHeight: 260, objectFit: 'cover' }} />
            <button className="icon-btn glass" style={{ position: 'absolute', top: 8, right: 8 }} onClick={() => setActivePhoto(undefined)} aria-label="Remove photo"><Icon name="close" size={18} /></button>
          </div>
        ) : (
          <Btn kind="ghost" block onClick={() => fileRef.current?.click()}><Icon name="camera" size={20} /> Add a photo (+10 XP)</Btn>
        )}

        <div className="callout safe" style={{ marginTop: 14 }}>
          <span className="ico">🛡️</span>
          <div><b>Safety first</b><p>{q.safety} You can stop anytime, no XP lost.</p></div>
        </div>

        <div className="col" style={{ marginTop: 18, gap: 6 }}>
          <Btn block kind="mint" disabled={done === 0} onClick={() => setUI({ finishing: true })}>Finish quest ✨</Btn>
          <button className="link" onClick={() => setModal('end')}>End quest without finishing</button>
        </div>
      </div>

      {modal === 'pass' && <PassModal questId={q.id} onClose={() => setModal(null)} />}
      {modal === 'scan' && <ScanModal onClose={() => setModal(null)} />}
      {modal === 'end' && (
        <Modal middle onClose={() => setModal(null)}>
          <div className="col center">
            <span style={{ fontSize: '2.6rem' }}>🌙</span>
            <h2>Call it a day?</h2>
            <p className="muted">That's totally okay. Showing up already counts. The quest goes back on the board.</p>
            <Btn block kind="ghost" onClick={() => setModal(null)}>Keep going</Btn>
            <Btn block onClick={() => { abandonQuest(); setModal(null); setUI({ sheet: null }); say('No worries! We can try again anytime. 💛'); }}>End quest</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PassModal({ questId, onClose }: { questId: string; onClose: () => void }) {
  const game = useGame();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const payload: PassPayload = { a: PASS_TAG, n: game.profile.nick, c: game.profile.buddyColor, q: questId };
    if (ref.current) void QRCode.toCanvas(ref.current, JSON.stringify(payload), { margin: 1, width: 440, color: { dark: '#2a2140', light: '#ffffff' } });
  }, [game.profile.nick, game.profile.buddyColor, questId]);
  return (
    <Modal onClose={onClose}>
      <ModalHead title="My Quest Pass" onClose={onClose} />
      <p className="muted center">Let your quest buddy scan this. It only contains your nickname and buddy colour.</p>
      <div className="qr"><canvas ref={ref} /></div>
      <p className="center" style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', fontWeight: 600 }}>
        <span className="avatar" style={{ background: game.profile.buddyColor, display: 'inline-grid', width: 30, height: 30, verticalAlign: 'middle', marginRight: 8 }}>{game.profile.nick[0]?.toUpperCase()}</span>
        {game.profile.nick}
      </p>
    </Modal>
  );
}

function ScanModal({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  const [manual, setManual] = useState('');

  const accept = (nick: string, color: string, via: 'scan' | 'manual') => {
    const n = nick.trim().slice(0, 16);
    if (!n) return;
    if (addMet({ nick: n, color, via })) {
      sfx.lantern();
      haptic('medium');
      toast(`🏮 You met ${n}! A lantern is waiting for you.`);
      world()?.buddy.jump(2);
      onClose();
    } else toast(`${n} is already on this quest`);
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        let last = 0;
        const tick = (t: number) => {
          raf = requestAnimationFrame(tick);
          if (t - last < 200 || v.readyState < 2) return;
          last = t;
          const w = 360;
          const h = Math.round((v.videoHeight / v.videoWidth) * w) || w;
          canvas.width = w;
          canvas.height = h;
          g.drawImage(v, 0, 0, w, h);
          const code = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
          if (!code) return;
          try {
            const p = JSON.parse(code.data) as PassPayload;
            if (p.a !== PASS_TAG || typeof p.n !== 'string') throw new Error('not a pass');
            cancelAnimationFrame(raf);
            accept(p.n, /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : BUDDY_COLORS[3], 'scan');
          } catch {
            setErr('That QR is not a Quest Pass.');
          }
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setErr('Camera unavailable. You can add their nickname below instead.');
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal onClose={onClose}>
      <ModalHead title="Scan a Quest Pass" onClose={onClose} />
      <div className="scanner">
        <video ref={video} playsInline muted />
        <div className="frame" />
      </div>
      {err && <p className="tiny center" style={{ marginTop: 8 }}>{err}</p>}
      <div className="section-title"><h3>Or add by nickname</h3></div>
      <div className="row">
        <input className="input grow" value={manual} maxLength={16} onChange={(e) => setManual(e.target.value)} placeholder="Their nickname" aria-label="Their nickname" />
        <Btn size="sm" kind="mint" disabled={!manual.trim()} onClick={() => accept(manual, BUDDY_COLORS[Math.floor(Math.random() * BUDDY_COLORS.length)], 'manual')}>Add</Btn>
      </div>
    </Modal>
  );
}

const MOODS = ['😖', '😕', '🙂', '😊', '🤩'];

export function FinishModal() {
  const game = useGame();
  const [mood, setMood] = useState(3);
  const [note, setNote] = useState('');
  const a = game.active;
  if (!a) return null;
  return (
    <Modal onClose={() => setUI({ finishing: false })}>
      <ModalHead title="How did that feel?" onClose={() => setUI({ finishing: false })} />
      <p className="muted">No wrong answers. This stays in your journal, just for you.</p>
      <div className="row" style={{ justifyContent: 'space-between', margin: '16px 0' }}>
        {MOODS.map((m, i) => (
          <button key={m} onClick={() => { setMood(i + 1); sfx.tap(); }} aria-label={`Mood ${i + 1} of 5`}
            style={{ fontSize: '2.2rem', background: 'none', border: 'none', cursor: 'pointer', transform: mood === i + 1 ? 'scale(1.3)' : 'scale(1)', filter: mood === i + 1 ? 'none' : 'grayscale(.6) opacity(.6)', transition: 'all .25s cubic-bezier(.34,1.56,.64,1)' }}>{m}</button>
        ))}
      </div>
      <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} placeholder="A tiny note for future you (optional)" />
      <div style={{ marginTop: 16 }}>
        <Btn block kind="mint" onClick={() => {
          const r = finishQuest(mood, note);
          if (!r) return;
          sfx.success();
          if (r.levelAfter > r.levelBefore) setTimeout(() => sfx.levelUp(), 500);
          haptic('heavy');
          setUI((u) => ({ finishing: false, sheet: null, reward: r, confetti: u.confetti + 1 }));
        }}>Light it up! 🏮</Btn>
      </div>
    </Modal>
  );
}

export function RewardModal() {
  const game = useGame();
  const [shown, setShown] = useState(0);
  const r = useUI().reward;
  useEffect(() => {
    if (!r) return;
    let v = 0;
    const h = setInterval(() => {
      v = Math.min(r.xp, v + Math.ceil(r.xp / 30));
      setShown(v);
      if (v >= r.xp) clearInterval(h);
    }, 30);
    return () => clearInterval(h);
  }, [r]);
  if (!r) return null;
  const lv = levelInfo(game.progress.xp);
  const leveled = r.levelAfter > r.levelBefore;
  const stageChanged = buddyStage(r.levelAfter) !== buddyStage(r.levelBefore);
  const close = () => {
    setUI({ reward: null });
    world()?.celebrate();
    if (r.newLanterns) world()?.popLantern();
    say(celebrateLine(r.newLanterns));
  };
  return (
    <Modal middle onClose={close}>
      <div className="reward">
        <svg className="lantern" viewBox="0 0 120 150" aria-hidden>
          <defs>
            <radialGradient id="lg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="60%" stopColor="#ffc93c" />
              <stop offset="100%" stopColor="#ff8a3c" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="80" r="56" fill="#ffc93c" opacity=".25"><animate attributeName="r" values="44;58;44" dur="2.4s" repeatCount="indefinite" /></circle>
          <rect x="48" y="18" width="24" height="10" rx="3" fill="#6c5a8a" />
          <path d="M60 6v12" stroke="#6c5a8a" strokeWidth="3" />
          <ellipse cx="60" cy="78" rx="38" ry="48" fill="url(#lg)" />
          <path d="M38 50c8 18 8 38 0 56M82 50c-8 18-8 38 0 56M60 30v96" stroke="#ff6b57" strokeWidth="2.5" opacity=".5" fill="none" />
          <rect x="48" y="124" width="24" height="10" rx="3" fill="#6c5a8a" />
        </svg>
        <div className="eyebrow">Quest complete</div>
        <h2 style={{ margin: '4px 0 8px' }}>{r.entry.quest.title}</h2>
        <div className="xp">+{shown} XP</div>
        <div className="stat-row">
          <div className="stat"><b>🔥 {r.streak}</b><small>day streak</small></div>
          <div className="stat"><b>🏮 {r.newLanterns}</b><small>new lanterns</small></div>
          <div className="stat"><b>Lv {lv.level}</b><small>{lv.into}/{lv.need} XP</small></div>
        </div>
        {leveled && (
          <div className="callout warn" style={{ textAlign: 'left', marginBottom: 10 }}>
            <span className="ico">⭐</span>
            <div>
              <b>Level up! You're level {r.levelAfter}.</b>
              {stageChanged && <p>{game.profile.buddyName} grew into a {STAGE_NAMES[buddyStage(r.levelAfter)]}!</p>}
              {r.unlocked.length > 0 && <p>New on your island: {r.unlocked.join(', ')}</p>}
            </div>
          </div>
        )}
        <Btn block kind="butter" onClick={close}>Back to my island</Btn>
      </div>
    </Modal>
  );
}
