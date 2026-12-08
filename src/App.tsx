/** App shell: 3D world behind, HUD and tab bar on top, screens and sheets as layers. */
import { useEffect, useRef } from 'react';
import { needsDaily } from './game/actions';
import { greeting, questPitch } from './game/buddyLines';
import { levelInfo } from './game/progress';
import { getState, useGame } from './game/store';
import { ActiveSheet, FinishModal, RewardModal } from './screens/ActiveQuest';
import { Journal } from './screens/Journal';
import { Me } from './screens/Me';
import { Nearby } from './screens/Nearby';
import { Onboarding } from './screens/Onboarding';
import { QuestDetail, QuestsSheet, loadQuests } from './screens/Quests';
import { feedback } from './ui/feedback';
import { Confetti, Icon, LevelRing, ToastHost } from './ui/kit';
import { hush, say, setUI, useUI, type Tab } from './ui/nav';
import { WorldView } from './ui/WorldView';

const HUD_H = 72;

function Hud() {
  const game = useGame();
  const lv = levelInfo(game.progress.xp);
  return (
    <div className="hud">
      <button className="chip glass level-chip" onClick={() => { feedback(); setUI({ tab: 'me' }); }} aria-label={`Level ${lv.level}, ${lv.into} of ${lv.need} XP`}>
        <LevelRing level={lv.level} pct={lv.pct} />
        <span className="xp-text">{game.profile.buddyName}<small>{lv.into}/{lv.need} XP</small></span>
      </button>
      <span className="grow" />
      <span className="chip glass" aria-label={`${game.progress.streak} day streak`}>🔥 {game.progress.streak}</span>
      <button className="chip glass" onClick={() => { feedback(); setUI({ tab: 'journal' }); }} aria-label={`${game.progress.lanterns.length} lanterns`}>🏮 {game.progress.lanterns.length}</button>
    </div>
  );
}

function TabBar() {
  const ui = useUI();
  const game = useGame();
  const left = game.daily?.quests.length ?? 0;
  const tab = (id: Tab, icon: Parameters<typeof Icon>[0]['name'], label: string) => (
    <button className={`tab${ui.tab === id ? ' on' : ''}`} onClick={() => { feedback(); setUI({ tab: id, sheet: null }); }} aria-current={ui.tab === id}>
      <Icon name={icon} />
      {label}
    </button>
  );
  return (
    <nav className="tabbar glass" aria-label="Main">
      {tab('island', 'island', 'Island')}
      {tab('nearby', 'radar', 'Nearby')}
      <button
        className={`tab-quest${!game.active && left > 0 && !ui.sheet ? ' pulse' : ''}`}
        aria-label={game.active ? 'Open active quest' : 'Open quest board'}
        onClick={() => {
          feedback();
          hush();
          setUI({ tab: 'island', sheet: game.active ? 'active' : 'quests' });
        }}
      >
        <Icon name="quest" />
        {!game.active && left > 0 && <span className="badge">{left}</span>}
        {game.active && <span className="badge" style={{ background: 'var(--mint)' }}>!</span>}
      </button>
      {tab('journal', 'book', 'Journal')}
      {tab('me', 'me', 'Me')}
    </nav>
  );
}

function ActiveBanner() {
  const game = useGame();
  const a = game.active!;
  const done = a.stepsDone.filter(Boolean).length;
  return (
    <button className="active-banner glass" onClick={() => { feedback(); hush(); setUI({ sheet: 'active' }); }}>
      <span className="emoji">{a.quest.emoji}</span>
      <span className="grow">
        <span className="eyebrow" style={{ fontSize: '.68rem' }}>Active quest</span>
        <h3 style={{ fontSize: '1rem' }}>{a.quest.title}</h3>
        <span className="progress" style={{ display: 'block' }}><i style={{ width: `${(done / a.quest.steps.length) * 100}%` }} /></span>
      </span>
      <span className="pill">{done}/{a.quest.steps.length}</span>
    </button>
  );
}

export default function App() {
  const game = useGame();
  const ui = useUI();
  const greeted = useRef(false);
  const onboarded = game.profile.onboarded;

  // Greet once per launch; generate quests if today's board is empty.
  useEffect(() => {
    if (!onboarded || greeted.current) return;
    greeted.current = true;
    const t = setTimeout(() => {
      if (needsDaily()) void loadQuests();
      else {
        const d = getState().daily;
        say(game.active ? `Ready to continue "${game.active.quest.title}"?` : `${greeting(game.profile.nick)} ${questPitch(d?.quests.length ?? 0)}`, game.active ? {} : { cta: 'quests' });
      }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboarded]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', game.settings.reducedMotion);
  }, [game.settings.reducedMotion]);

  const onIsland = ui.tab === 'island' || !onboarded;
  const bottom = ui.sheetHeight > 0 ? ui.sheetHeight : onboarded ? (game.active ? 190 : 100) : 0;

  return (
    <div className="app">
      <WorldView insetTop={onboarded && !ui.sheet ? HUD_H : 0} insetBottom={bottom} active={onIsland} focus={!!ui.sheet} />
      <div className="layer">
        {!onboarded ? (
          <Onboarding onDone={() => setTimeout(() => void loadQuests(), 1600)} />
        ) : (
          <>
            {ui.tab === 'island' && !ui.sheet && <Hud />}
            {ui.tab === 'island' && game.active && !ui.sheet && <ActiveBanner />}
            {ui.tab === 'island' && ui.sheet === 'quests' && <QuestsSheet />}
            {ui.tab === 'island' && ui.sheet === 'active' && game.active && <ActiveSheet />}
            {ui.tab === 'nearby' && <Nearby />}
            {ui.tab === 'journal' && <Journal />}
            {ui.tab === 'me' && <Me />}
            <TabBar />
            {ui.detail && <QuestDetail q={ui.detail} />}
            {ui.finishing && <FinishModal />}
            {ui.reward && <RewardModal />}
          </>
        )}
        <div id="modal-root" />
        <Confetti fire={ui.confetti} />
        <ToastHost />
      </div>
    </div>
  );
}
