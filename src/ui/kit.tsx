/** Small shared UI pieces: icons, buttons, modal, ticket, level ring, confetti, toast. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Quest } from '../game/types';
import { feedback } from './feedback';

type IconName = 'island' | 'radar' | 'quest' | 'book' | 'me' | 'close' | 'clock' | 'users' | 'spark' | 'camera' | 'qr' | 'scan' | 'refresh' | 'shield' | 'back';

const PATHS: Record<IconName, ReactNode> = {
  island: <><path d="M3 15c3 2 15 2 18 0" /><path d="M5 15l3 5h8l3-5" /><path d="M12 15V6" /><path d="M12 6c-2-3-6-2-7 0 3-1 5 0 7 0zM12 6c2-3 6-2 7 0-3-1-5 0-7 0z" /></>,
  radar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><path d="M12 12l6-6" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /></>,
  quest: <><path d="M8 3h8l-1 3h-6z" fill="#fff" stroke="none" /><rect x="6" y="6" width="12" height="13" rx="5" fill="#fff" stroke="none" /><path d="M10 19v2h4v-2" stroke="#fff" /><path d="M12 9.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 11.6l2-.3z" fill="#ff8a3c" stroke="none" /></>,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /><path d="M9 8h6" /></>,
  me: <><circle cx="12" cy="9" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  back: <><path d="M15 5l-7 7 7 7" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  users: <><circle cx="9" cy="9" r="3.5" /><path d="M2.5 20c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5" /><circle cx="17" cy="8" r="2.8" /><path d="M17 13.5c2.4 0 4.2 1.5 4.8 4" /></>,
  spark: <><path d="M12 2l2.2 6.3L20 10l-5.8 1.7L12 18l-2.2-6.3L4 10l5.8-1.7z" /></>,
  camera: <><rect x="3" y="7" width="18" height="13" rx="3" /><circle cx="12" cy="13.5" r="3.5" /><path d="M9 7l1.5-3h3L15 7" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" /></>,
  scan: <><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="M4 12h16" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" /><path d="M20 20v-4h-4" /></>,
  shield: <><path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
};

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  );
}

export function Btn({ children, onClick, kind = '', size = '', block, disabled, ariaLabel }: {
  children: ReactNode;
  onClick?: () => void;
  kind?: '' | 'mint' | 'sky' | 'lilac' | 'butter' | 'ghost';
  size?: '' | 'sm';
  block?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      className={['btn', kind, size, block ? 'block' : ''].filter(Boolean).join(' ')}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={() => {
        feedback();
        onClick?.();
      }}
    >
      {children}
    </button>
  );
}

/** Modal rendered into #modal-root so it stacks above sheets and the tab bar. */
export function Modal({ children, onClose, middle }: { children: ReactNode; onClose?: () => void; middle?: boolean }) {
  const el = (
    <div className={`scrim${middle ? ' middle' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose?.()} role="dialog" aria-modal>
      <div className="modal">{children}</div>
    </div>
  );
  const root = document.getElementById('modal-root');
  return root ? createPortal(el, root) : el;
}

export function ModalHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="row" style={{ marginBottom: 12 }}>
      <h2 className="grow">{title}</h2>
      <button className="icon-btn glass" onClick={onClose} aria-label="Close">
        <Icon name="close" size={20} />
      </button>
    </div>
  );
}

export function Pips({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="pips" aria-label={`${n} of ${of}`}>
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
    </span>
  );
}

export const ENERGY_LABEL = ['', 'Low-key', 'Chatty', 'Bold'];
export const MODE_LABEL: Record<string, string> = { solo: 'Solo', pair: 'Duo', group: 'Group' };
export const MODE_EMOJI: Record<string, string> = { solo: '🙂', pair: '🤝', group: '🎉' };

export function QuestMeta({ q }: { q: Quest }) {
  return (
    <div className="meta">
      <span className="pill">⏱ {q.minutes} min</span>
      <span className="pill">{MODE_EMOJI[q.mode]} {MODE_LABEL[q.mode]}</span>
      <span className="pill"><Pips n={q.energy} /> {ENERGY_LABEL[q.energy]}</span>
    </div>
  );
}

export function Ticket({ q, onClick, delay = 0, state }: { q: Quest; onClick: () => void; delay?: number; state?: 'active' | 'done' }) {
  return (
    <button className={`ticket cat-${q.category} ${state ?? ''}`} style={{ animationDelay: `${delay}ms` }} onClick={() => { feedback(); onClick(); }}>
      <div className="main">
        <div className="emoji">{q.emoji}</div>
        <div className="info">
          <h3>{q.title}</h3>
          <p>{q.blurb}</p>
          <QuestMeta q={q} />
        </div>
      </div>
      <div className="stub">
        <b>+{q.xp}</b>
        <small>XP</small>
        {state === 'active' && <small style={{ color: 'var(--coral)' }}>ACTIVE</small>}
      </div>
    </button>
  );
}

export function LevelRing({ level, pct, size = 36, color = 'var(--coral)' }: { level: number; pct: number; size?: number; color?: string }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <span className="level-ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={4} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)' }} />
      </svg>
      <b>{level}</b>
    </span>
  );
}

/** Canvas confetti burst. Re-fires whenever `fire` changes to a new truthy value. */
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!fire || !ref.current) return;
    const cv = ref.current;
    const dpr = Math.min(2, window.devicePixelRatio);
    cv.width = cv.clientWidth * dpr;
    cv.height = cv.clientHeight * dpr;
    const g = cv.getContext('2d')!;
    const colors = ['#ff6b57', '#ffc93c', '#2ed3a6', '#4fa9ff', '#a98bff', '#ff7fb0'];
    const parts = Array.from({ length: 140 }, () => ({
      x: cv.width / 2,
      y: cv.height * 0.45,
      vx: (Math.random() - 0.5) * 18 * dpr,
      vy: (-Math.random() * 16 - 6) * dpr,
      r: (4 + Math.random() * 5) * dpr,
      a: Math.random() * Math.PI,
      va: (Math.random() - 0.5) * 0.4,
      c: colors[(Math.random() * colors.length) | 0],
      shape: Math.random() < 0.5 ? 0 : 1,
    }));
    let raf = 0;
    let life = 0;
    const tick = () => {
      life++;
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of parts) {
        p.vy += 0.5 * dpr;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.a += p.va;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        g.fillStyle = p.c;
        g.globalAlpha = Math.max(0, 1 - life / 140);
        if (p.shape) g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        else {
          g.beginPath();
          g.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      if (life < 140) raf = requestAnimationFrame(tick);
      else g.clearRect(0, 0, cv.width, cv.height);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [fire]);
  return <canvas ref={ref} className="confetti" style={{ width: '100%', height: '100%' }} />;
}

let toastSetter: ((t: { id: number; text: string } | null) => void) | null = null;

export function toast(text: string) {
  toastSetter?.({ id: Date.now(), text });
}

export function ToastHost() {
  const [t, setT] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    toastSetter = setT;
    return () => {
      toastSetter = null;
    };
  }, []);
  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => setT(null), 3300);
    return () => clearTimeout(h);
  }, [t]);
  return t ? <div key={t.id} className="toast glass" role="status">{t.text}</div> : null;
}

/** Typewriter text, used in the buddy speech bubble. */
export function Typewriter({ text, speed = 22 }: { text: string; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const h = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(h), x) : x + 1)), speed);
    return () => clearInterval(h);
  }, [text, speed]);
  return (
    <span aria-label={text}>
      {text.slice(0, n)}
      <span style={{ opacity: 0 }}>{text.slice(n)}</span>
    </span>
  );
}
