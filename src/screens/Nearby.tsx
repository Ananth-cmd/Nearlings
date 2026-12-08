/** Nearby: radar of quest beacons from people around you. */
import { useEffect, useMemo, useState } from 'react';
import { getCoarsePosition } from '../ai/context';
import { useGame } from '../game/store';
import { closeness, fetchBeacons, geohash, lightBeacon, sampleBeacons, type Beacon } from '../net/beacons';
import { sfx } from '../ui/feedback';
import { Btn, Icon, MODE_EMOJI, MODE_LABEL, toast } from '../ui/kit';
import { setUI } from '../ui/nav';

export function Nearby() {
  const game = useGame();
  const server = game.settings.beaconUrl;
  const [gh, setGh] = useState<string | null>(null);
  const [beacons, setBeacons] = useState<Beacon[]>([]);
  const [status, setStatus] = useState<'locating' | 'ready' | 'nolocation' | 'error'>('locating');
  const [lit, setLit] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const pos = game.settings.useLocation ? await getCoarsePosition() : undefined;
      if (!alive) return;
      const cell = pos ? geohash(pos.lat, pos.lon, 6) : null;
      setGh(cell);
      if (!server) {
        setBeacons(sampleBeacons(cell ?? undefined));
        setStatus(cell ? 'ready' : 'nolocation');
        return;
      }
      if (!cell) return setStatus('nolocation');
      try {
        setBeacons(await fetchBeacons(server, cell));
        setStatus('ready');
      } catch {
        setStatus('error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [server, game.settings.useLocation]);

  // Stable pseudo-random radar positions per beacon id.
  const blips = useMemo(() => beacons.map((b, i) => {
    let h = 0;
    for (const c of b.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const ang = ((h % 360) / 180) * Math.PI;
    const near = gh ? closeness(gh, b.gh) : 'nearby';
    const r = near === 'very close' ? 18 : near === 'in your area' ? 29 : 36;
    return { b, x: 50 + Math.cos(ang) * r, y: 50 + Math.sin(ang) * r, near, delay: i * 120 };
  }), [beacons, gh]);

  const join = (b: Beacon) => {
    sfx.pop();
    const q = game.daily?.quests.find((x) => x.title === b.title);
    if (q) setUI({ tab: 'island', detail: q });
    else toast(`Say hi to ${b.nick} at a ${b.title} spot! Ask for the quest on your board.`);
  };

  const light = async () => {
    if (!game.active || !gh) return;
    const payload = { nick: game.profile.nick, color: game.profile.buddyColor, emoji: game.active.quest.emoji, title: game.active.quest.title, mode: game.active.quest.mode, gh, until: Date.now() + 60 * 60 * 1000 };
    if (!server) {
      setLit(true);
      toast('Demo mode: add a beacon server in Me > Connections to go live.');
      return;
    }
    try {
      await lightBeacon(server, payload);
      setLit(true);
      sfx.lantern();
      toast('🏮 Beacon lit for 1 hour');
    } catch {
      toast('Could not reach the beacon server');
    }
  };

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <div className="eyebrow">Nearby</div>
          <h1>Quest beacons</h1>
        </div>
        <span className="pill">{server ? '🟢 Live' : '🧪 Sample'}</span>
      </div>

      {!server && (
        <div className="callout warn" style={{ marginBottom: 14 }}>
          <span className="ico">🧪</span>
          <p>These are <b>sample beacons</b> so you can try the screen. Connect a beacon server in <b>Me → Connections</b> to see real people nearby.</p>
        </div>
      )}

      <div className="radar" aria-label="Radar of nearby beacons">
        <div className="ring" style={{ inset: '22%' }} />
        <div className="ring" style={{ inset: '8%' }} />
        <div className="me" style={{ background: game.profile.buddyColor }} title="You" />
        {blips.map(({ b, x, y, delay }) => (
          <button key={b.id} className="blip" style={{ left: `${x}%`, top: `${y}%`, ['--c' as string]: b.color, animationDelay: `${delay}ms` }} onClick={() => join(b)} aria-label={`${b.nick}: ${b.title}`}>
            {b.emoji}
          </button>
        ))}
      </div>
      <p className="tiny center">
        {status === 'locating' && 'Finding your rough area...'}
        {status === 'nolocation' && 'Location is off, so distances are approximate.'}
        {status === 'error' && 'Could not reach the beacon server.'}
        {status === 'ready' && 'Positions are rough on purpose. Nobody sees your exact location.'}
      </p>

      <div className="section-title"><h3>Happening around you</h3><span className="tiny">{beacons.length} beacons</span></div>
      <div className="col" style={{ gap: 10 }}>
        {blips.map(({ b, near }) => (
          <button key={b.id} className="card row" style={{ border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--ink)' }} onClick={() => join(b)}>
            <span style={{ width: 48, height: 48, borderRadius: 16, display: 'grid', placeItems: 'center', fontSize: '1.6rem', background: `color-mix(in srgb, ${b.color} 22%, transparent)` }}>{b.emoji}</span>
            <span className="grow">
              <h3>{b.title}</h3>
              <span className="tiny">{b.nick} · {MODE_EMOJI[b.mode]} {MODE_LABEL[b.mode]} · {near}{b.sample ? ' · sample' : ''}</span>
            </span>
            <span className="pill">Join</span>
          </button>
        ))}
        {beacons.length === 0 && status === 'ready' && (
          <div className="card center col">
            <span style={{ fontSize: '2.2rem' }}>🌌</span>
            <h3>Quiet around here</h3>
            <p className="muted">Be the first! Start a quest and light a beacon so others can find you.</p>
          </div>
        )}
      </div>

      <div className="section-title"><h3>Your beacon</h3></div>
      <div className="card col">
        {game.active ? (
          <>
            <p>Let people nearby know you're doing <b>{game.active.quest.emoji} {game.active.quest.title}</b>. Shows your nickname and rough area for 1 hour.</p>
            <Btn block kind={lit ? 'ghost' : 'butter'} disabled={lit || !gh} onClick={light}>{lit ? '🏮 Beacon is lit' : 'Light my beacon'}</Btn>
          </>
        ) : (
          <>
            <p className="muted">Start a quest first, then you can light a beacon for it.</p>
            <Btn block kind="sky" onClick={() => setUI({ tab: 'island', sheet: 'quests' })}><Icon name="spark" size={18} /> Pick a quest</Btn>
          </>
        )}
      </div>
    </div>
  );
}
