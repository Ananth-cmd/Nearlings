# Architecture

```
┌──────────────── Phone (Capacitor WebView or browser) ────────────────┐
│  React UI (screens, sheets, HUD)                                      │
│     │  useGame() / useUI()                                            │
│  game/store.ts  ── localStorage (profile, progress, journal)         │
│     │                                                                │
│  three/world.ts ── IslandWorld: renderer, camera, input, sky         │
│     ├─ three/island.ts  (props, flowers, lanterns)                   │
│     └─ three/buddy.ts   (procedural creature)                        │
│                                                                      │
│  ai/context.ts ── time + Open-Meteo weather + coarse area name       │
│  ai/questEngine.ts ── proxy │ direct provider │ offline templates     │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTPS (structured context only)
                    ┌──────────────▼──────────────┐
                    │ Cloudflare Worker (optional)│── Groq API
                    │ /quests  /beacons  (KV)     │
                    └─────────────────────────────┘
```

## Key decisions

- **One shared quest module.** `shared/quest.ts` holds the data model, prompt, parser and safety filter. Both the app and the worker import it, so validation is identical whichever path generated the quest.
- **XP is computed locally** from minutes, energy and group size, never taken from the model.
- **Local-first.** Profile, journal, photos and people met stay in local storage. The only network calls are weather, a reverse geocode of rounded coordinates, the LLM call and optional beacons.
- **The 3D world is created once** and kept alive across tabs. It pauses rendering on non-island tabs to save battery. React talks to it through a small imperative API (`setGarden`, `celebrate`, `setFocus`...).
- **No game engine.** Plain three.js keeps the bundle small (~315 KB gzipped in total) and gives full control over shaders.

## State

| Store | File | Persisted |
|---|---|---|
| Game state | `src/game/store.ts` | Yes, `localStorage` key `nearlings.save.v1` |
| UI state (tab, sheet, bubble) | `src/ui/nav.ts` | No |

Both are tiny `useSyncExternalStore` stores, no Redux or Zustand needed.

## Quest lifecycle

```
refreshDaily() → getQuestContext() → generateQuests()
   → daily.quests (3)
startQuest(q) → active {stepsDone, met[], photo}
addMet() via QR scan or manual
finishQuest(mood, note) → XP, streak, lanterns, journal entry, unlocks
```
