/** Mounts the 3D world once and overlays the buddy's speech bubble. */
import { useEffect, useRef } from 'react';
import { TAP_LINES } from '../game/buddyLines';
import { buddyStage, levelInfo, unlockedAt } from '../game/progress';
import { useGame } from '../game/store';
import { IslandWorld } from '../three/world';
import { haptic, sfx } from './feedback';
import { Btn, Typewriter } from './kit';
import { hush, say, setUI, setWorld, useUI } from './nav';

export function WorldView({ insetTop, insetBottom, active, focus }: { insetTop: number; insetBottom: number; active: boolean; focus: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<IslandWorld | null>(null);
  const game = useGame();
  const ui = useUI();
  const tapCount = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const w = new IslandWorld(canvas, game.profile.buddyColor);
    worldRef.current = w;
    setWorld(w);
    const ro = new ResizeObserver(() => w.resize(canvas.clientWidth, canvas.clientHeight));
    ro.observe(canvas);
    w.resize(canvas.clientWidth, canvas.clientHeight);
    w.setCallbacks({
      onBuddyTap: () => {
        sfx.pop();
        haptic('light');
        tapCount.current++;
        say(TAP_LINES[(tapCount.current - 1) % TAP_LINES.length]);
      },
      onFrame: (x, y, visible) => {
        const a = anchorRef.current;
        if (a) {
          a.style.transform = `translate(${x}px, ${y}px)`;
          a.style.opacity = visible ? '1' : '0';
        }
      },
    });
    return () => {
      ro.disconnect();
      w.dispose();
      setWorld(null);
      worldRef.current = null;
    };
    // World is created once; later prop changes go through the setters below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => worldRef.current?.setBuddyColor(game.profile.buddyColor), [game.profile.buddyColor]);

  const level = levelInfo(game.progress.xp).level;
  const lanternKey = game.progress.lanterns.map((l) => l.color).join(',');
  useEffect(() => {
    const w = worldRef.current;
    if (!w) return;
    w.setStage(buddyStage(level));
    w.setGarden(game.progress.questsDone, game.progress.lanterns.map((l) => l.color), unlockedAt(level));
  }, [level, game.progress.questsDone, lanternKey]);

  useEffect(() => worldRef.current?.setInsets(insetTop, insetBottom), [insetTop, insetBottom]);
  useEffect(() => worldRef.current?.setPaused(!active), [active]);
  useEffect(() => worldRef.current?.setFocus(focus), [focus]);
  useEffect(() => worldRef.current?.setRaining(/rain|drizzle|shower|thunder/i.test(game.daily?.weather ?? '')), [game.daily?.weather]);
  useEffect(() => {
    if (worldRef.current) worldRef.current.reducedMotion = game.settings.reducedMotion;
  }, [game.settings.reducedMotion]);
  useEffect(() => worldRef.current?.hasActiveMarker(!game.active && (game.daily?.quests.length ?? 1) > 0), [game.active, game.daily?.quests.length]);

  // Auto-dismiss plain speech after a few seconds.
  useEffect(() => {
    if (!ui.say || ui.say.thinking || ui.say.cta) return;
    const h = setTimeout(hush, 3500 + ui.say.text.length * 35);
    return () => clearTimeout(h);
  }, [ui.say]);

  const showBubble = active && ui.say && !ui.detail && !ui.reward && !ui.finishing;

  return (
    <>
      <canvas ref={canvasRef} className="world" aria-label="Your island. Tap your buddy or the ground." />
      <div ref={anchorRef} className="bubble-anchor" style={{ visibility: showBubble ? 'visible' : 'hidden' }}>
        {showBubble && ui.say && (
          <div key={ui.say.id} className={`bubble${ui.say.thinking ? ' thinking' : ''}`} onClick={() => !ui.say?.cta && !ui.say?.thinking && hush()}>
            <span className="name">{game.profile.buddyName}</span>
            {ui.say.thinking ? (
              <span className="row" style={{ gap: 10 }}>
                <span>{ui.say.text}</span>
                <span className="dots"><span /><span /><span /></span>
              </span>
            ) : (
              <Typewriter text={ui.say.text} />
            )}
            {ui.say.cta === 'quests' && (
              <div className="actions">
                <Btn size="sm" kind="butter" onClick={() => { hush(); setUI({ sheet: 'quests' }); }}>See quests</Btn>
                <Btn size="sm" kind="ghost" onClick={hush}>Later</Btn>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
