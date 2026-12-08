/** Profile, buddy, AI engine, connections, safety centre and app settings. */
import { useState } from 'react';
import { PROVIDERS, testProvider } from '../ai/questEngine';
import { APP_NAME, BUDDY_SPECIES, REPO_URL } from '../config';
import { buddyStage, levelInfo, STAGE_NAMES, UNLOCKS } from '../game/progress';
import { BUDDY_COLORS, resetAll, update, useGame } from '../game/store';
import type { Settings } from '../game/types';
import { sfx } from '../ui/feedback';
import { Btn, LevelRing, Modal, ModalHead, toast } from '../ui/kit';
import { setUI, world } from '../ui/nav';
import { ENERGIES, INTERESTS } from './Onboarding';

export function Me() {
  const game = useGame();
  const p = game.profile;
  const s = game.settings;
  const lv = levelInfo(game.progress.xp);
  const [testing, setTesting] = useState('');
  const [modal, setModal] = useState<null | 'safety' | 'reset' | 'about'>(null);

  const setProfile = (patch: Partial<typeof p>) => update((st) => ({ ...st, profile: { ...st.profile, ...patch } }));
  const setSettings = (patch: Partial<Settings>) => update((st) => ({ ...st, settings: { ...st.settings, ...patch } }));
  const setAI = (patch: Partial<Settings['ai']>) => update((st) => ({ ...st, settings: { ...st.settings, ai: { ...st.settings.ai, ...patch } } }));
  const preset = PROVIDERS.find((x) => x.id === s.ai.provider) ?? PROVIDERS[0];
  const aiMode = s.ai.proxyUrl ? 'Proxy server' : s.ai.apiKey || s.ai.provider === 'custom' ? `${preset.label.split(' (')[0]} · ${s.ai.model}` : 'Offline picks (no key yet)';

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <div className="eyebrow">Me</div>
          <h1>{p.nick || 'You'}</h1>
        </div>
        <LevelRing level={lv.level} pct={lv.pct} size={56} />
      </div>

      <div className="card col">
        <div className="row">
          <span style={{ width: 56, height: 56, borderRadius: 20, background: p.buddyColor, display: 'grid', placeItems: 'center', fontSize: '1.6rem', boxShadow: 'inset 0 -6px 0 rgba(0,0,0,.12)' }}>🌱</span>
          <div className="grow">
            <h3>{p.buddyName}</h3>
            <p className="tiny">{STAGE_NAMES[buddyStage(lv.level)]} {BUDDY_SPECIES} · {lv.into}/{lv.need} XP to level {lv.level + 1}</p>
          </div>
        </div>
        <div className="field">
          <label htmlFor="bn">Buddy name</label>
          <input id="bn" className="input" value={p.buddyName} maxLength={14} onChange={(e) => setProfile({ buddyName: e.target.value })} />
        </div>
        <div className="swatches">
          {BUDDY_COLORS.map((c) => (
            <button key={c} className={`swatch${p.buddyColor === c ? ' on' : ''}`} style={{ background: c }} aria-label={`Colour ${c}`} onClick={() => { setProfile({ buddyColor: c }); sfx.pop(); }} />
          ))}
        </div>
        <div className="field">
          <label htmlFor="nk">Your nickname</label>
          <input id="nk" className="input" value={p.nick} maxLength={16} onChange={(e) => setProfile({ nick: e.target.value })} />
        </div>
      </div>

      <div className="section-title"><h3>Island growth</h3></div>
      <div className="card col" style={{ gap: 8 }}>
        {UNLOCKS.map((u) => (
          <div key={u.id} className="row" style={{ opacity: lv.level >= u.level ? 1 : 0.5 }}>
            <span style={{ width: 28 }}>{lv.level >= u.level ? '✅' : '🔒'}</span>
            <span className="grow" style={{ fontWeight: 700 }}>{u.label}</span>
            <span className="tiny">Lv {u.level}</span>
          </div>
        ))}
      </div>

      <div className="section-title"><h3>Social energy</h3></div>
      <div className="col" style={{ gap: 8 }}>
        {ENERGIES.map((x) => (
          <button key={x.e} className={`energy${p.energy === x.e ? ' on' : ''}`} onClick={() => setProfile({ energy: x.e })}>
            <span className="big">{x.emoji}</span>
            <span><h3>{x.title}</h3><span className="muted" style={{ fontSize: '.88rem' }}>{x.text}</span></span>
          </button>
        ))}
      </div>

      <div className="section-title"><h3>Interests</h3></div>
      <div className="chips">
        {INTERESTS.map(([id, label]) => {
          const on = p.interests.includes(id);
          return <button key={id} className={`choice${on ? ' on' : ''}`} onClick={() => setProfile({ interests: on ? p.interests.filter((x) => x !== id) : [...p.interests, id] })}>{label}</button>;
        })}
      </div>

      <div className="section-title"><h3>AI quest engine</h3><span className="pill">{aiMode}</span></div>
      <div className="card col">
        <p className="muted" style={{ fontSize: '.9rem' }}>
          Quests are written by a free LLM. Paste your own key for testing; for a public release use the proxy server so no key ships inside the app.
        </p>
        <div className="field">
          <label htmlFor="prov">Provider</label>
          <select id="prov" className="input" value={s.ai.provider} onChange={(e) => {
            const pr = PROVIDERS.find((x) => x.id === e.target.value)!;
            setAI({ provider: pr.id, baseUrl: pr.baseUrl, model: pr.model });
          }}>
            {PROVIDERS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
          <p className="tiny">{preset.note} {preset.keyUrl && <>Get a key at <a href={preset.keyUrl} target="_blank" rel="noreferrer">{preset.keyUrl.replace('https://', '')}</a>.</>}</p>
        </div>
        <div className="field">
          <label htmlFor="key">API key (stored on this device only)</label>
          <input id="key" className="input" type="password" autoComplete="off" value={s.ai.apiKey} onChange={(e) => setAI({ apiKey: e.target.value.trim() })} placeholder="gsk_..." />
        </div>
        <div className="field">
          <label htmlFor="model">Model</label>
          <input id="model" className="input" value={s.ai.model} onChange={(e) => setAI({ model: e.target.value.trim() })} />
        </div>
        {s.ai.provider === 'custom' && (
          <div className="field">
            <label htmlFor="base">Base URL</label>
            <input id="base" className="input" value={s.ai.baseUrl} onChange={(e) => setAI({ baseUrl: e.target.value.trim() })} />
          </div>
        )}
        <div className="row">
          <Btn size="sm" kind="sky" disabled={!!testing && testing === '...'} onClick={async () => {
            setTesting('...');
            try {
              setTesting(await testProvider(s.ai));
            } catch (e) {
              setTesting(`Failed: ${String((e as Error).message).slice(0, 80)}`);
            }
          }}>Test connection</Btn>
          <span className="tiny grow">{testing === '...' ? 'Testing...' : testing}</span>
        </div>
      </div>

      <div className="section-title"><h3>Connections</h3></div>
      <div className="card col">
        <div className="field">
          <label htmlFor="proxy">Quest proxy URL (Cloudflare Worker)</label>
          <input id="proxy" className="input" value={s.ai.proxyUrl} onChange={(e) => setAI({ proxyUrl: e.target.value.trim() })} placeholder="https://nearlings.yourname.workers.dev" />
        </div>
        <div className="field">
          <label htmlFor="beacon">Beacon server URL</label>
          <input id="beacon" className="input" value={s.beaconUrl} onChange={(e) => setSettings({ beaconUrl: e.target.value.trim() })} placeholder="Same worker URL works" />
        </div>
        <p className="tiny">One free Cloudflare Worker can serve both. See worker/README.md in the repo.</p>
      </div>

      <div className="section-title"><h3>Settings</h3></div>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {([
          ['sound', 'Sounds'],
          ['haptics', 'Vibration'],
          ['reducedMotion', 'Reduce motion'],
          ['useLocation', 'Use my rough area for quests'],
        ] as [keyof Settings, string][]).map(([k, label]) => (
          <label key={k} className="toggle">
            <span style={{ fontWeight: 700 }}>{label}</span>
            <input type="checkbox" className="switch" checked={!!s[k]} onChange={(e) => setSettings({ [k]: e.target.checked } as Partial<Settings>)} />
          </label>
        ))}
        <div className="toggle">
          <span style={{ fontWeight: 700 }}>Preview sky</span>
          <div className="seg" style={{ padding: 2 }}>
            {([['Now', null], ['☀️', 12], ['🌇', 18.5], ['🌙', 22]] as [string, number | null][]).map(([l, h]) => (
              <button key={l} style={{ minHeight: 34, padding: '0 10px' }} onClick={() => { world()?.setHour(h); setUI({ tab: 'island' }); }}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="col" style={{ marginTop: 18, gap: 10 }}>
        <Btn block kind="mint" onClick={() => setModal('safety')}>🛡️ Safety centre</Btn>
        <Btn block kind="ghost" onClick={() => setModal('about')}>About {APP_NAME}</Btn>
        <button className="link" onClick={() => setModal('reset')}>Reset all data</button>
      </div>

      {modal === 'safety' && (
        <Modal onClose={() => setModal(null)}>
          <ModalHead title="Safety centre" onClose={() => setModal(null)} />
          <div className="col" style={{ gap: 10 }}>
            {[
              ['🏙️', 'Public places only', 'Every quest happens somewhere busy and open. Never go somewhere private with someone you just met.'],
              ['🙊', 'Share a nickname, nothing else', 'Quest Passes only carry your nickname and buddy colour. No numbers, handles or addresses.'],
              ['🚪', 'Leave anytime', 'Ending a quest early costs nothing. If something feels off, trust your gut and go.'],
              ['👫', 'Teens: bring a friend', 'Teen mode keeps quests daytime and suggests going with someone you know.'],
              ['📍', 'Rough location only', 'Your location is rounded to about 1 km on your phone before any lookup. Beacons use an area cell, not a pin.'],
              ['🆘', 'In an emergency', 'Call your local emergency number. In Singapore: 999 (police) or 995 (ambulance).'],
            ].map(([i, t, d]) => (
              <div key={t} className="callout safe"><span className="ico">{i}</span><div><b>{t}</b><p>{d}</p></div></div>
            ))}
            <div className="callout say">
              <span className="ico">💛</span>
              <div><b>Feeling lonely is common</b><p>About 1 in 6 people feel it. If it is weighing on you, talking to someone helps. In Singapore you can call the SOS 24-hour hotline at 1767.</p></div>
            </div>
          </div>
        </Modal>
      )}

      {modal === 'about' && (
        <Modal onClose={() => setModal(null)}>
          <ModalHead title={`About ${APP_NAME}`} onClose={() => setModal(null)} />
          <div className="col">
            <p>The WHO Commission on Social Connection (2025) estimates loneliness is linked to about <b>871,000 deaths a year</b>, and around 1 in 6 people feel lonely, with young people hit hardest.</p>
            <p>{APP_NAME} turns tiny, real-world social moments into a cosy game. Your {BUDDY_SPECIES} hands out quests; each person you meet lights a lantern on your island.</p>
            <p className="tiny">Open source, MIT licence. 3D made with three.js and custom GLSL shaders. Quests by a free LLM (Groq by default) with offline fallback.</p>
            <a className="btn ghost" href={REPO_URL} target="_blank" rel="noreferrer">View on GitHub</a>
          </div>
        </Modal>
      )}

      {modal === 'reset' && (
        <Modal middle onClose={() => setModal(null)}>
          <div className="col center">
            <span style={{ fontSize: '2.4rem' }}>⚠️</span>
            <h2>Reset everything?</h2>
            <p className="muted">This deletes your buddy, island, journal and settings on this device. It cannot be undone.</p>
            <Btn block kind="ghost" onClick={() => setModal(null)}>Cancel</Btn>
            <Btn block onClick={() => { resetAll(); setModal(null); setUI({ tab: 'island' }); toast('Fresh start!'); }}>Delete and restart</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
