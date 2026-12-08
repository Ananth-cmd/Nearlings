<div align="center">

# 🌱 Nearlings

**Tiny quests. Real people. Light up your island.**

An open-source mobile game that fights loneliness with small, AI-generated real-world quests you do with people nearby.
A 3D buddy called a *Nearling* lives on your floating island, hands out quests, and every person you meet lights a lantern.

<img src="docs/screenshots/island-day.jpg" width="240" alt="Island by day" />
<img src="docs/screenshots/quest-board.jpg" width="240" alt="Quest board" />
<img src="docs/screenshots/island-night.jpg" width="240" alt="Island at night" />

</div>

---

## Why

The WHO Commission on Social Connection (June 2025) estimates loneliness is linked to about **871,000 deaths a year**, roughly 100 every hour.
Around **1 in 6 people** feel lonely, and young people are hit hardest.
Research also shows we badly underestimate how much we will enjoy talking to strangers.
Nearlings turns that first awkward step into a cosy game loop: small, safe, specific, and rewarded.

## Features

| | |
|---|---|
| 🌱 **3D buddy** | A procedurally animated Nearling (walk cycle, squash and stretch, blinking, spring-driven sprout) that wanders, reacts to taps, sleeps at night and grows as you level up. |
| 🏝️ **Living island** | Floating diorama with real-time sky (dawn, day, dusk, stars), weather-driven rain, fireflies, and props that unlock with level. Each finished quest grows flowers; each person met adds a lantern. |
| ✨ **AI quests** | Quests are written by a free LLM (Groq by default) using your rough area, local time, weather, interests and *social energy* (Low-key / Chatty / Bold). |
| 📦 **Works offline** | No key or no signal? A hand-written quest generator with weather, night and teen filters takes over instantly. |
| 🤝 **Quest Pass** | Met someone? Swap QR passes (nickname + buddy colour only) for a duo bonus and a lantern on both islands. |
| 📡 **Nearby beacons** | Light a beacon so people in your area can join your quest. Location is reduced to a ~1 km cell first. |
| 📔 **Journal** | Photos, moods and who you met, kept only on your device. |
| 🛡️ **Safety first** | Public places only, contact-detail swaps are filtered out, teen mode, leave-anytime with no penalty. |

## Tech

- **React 19 + TypeScript + Vite** for the UI
- **three.js** with **custom GLSL shaders**: three-band cel shading with rim light, inverted-hull outlines, gradient sky with procedural stars, GPU-animated rain and fireflies, instanced flowers and grass
- **Capacitor** to ship the same code as an Android and iOS app
- **Groq** (OpenAI-compatible API) for quest generation, with Gemini, OpenRouter or a local Ollama as drop-in alternatives
- **Cloudflare Workers + KV** (free tier) for the optional key-hiding proxy and beacon board
- **Vitest** unit tests for quest parsing, safety filter, progression, geohash and the worker

## Quick start

```bash
npm install
npm run dev          # open http://localhost:5173 (use your browser's phone view)
npm test             # 41 unit tests
```

Quests work immediately with the offline generator. To turn on AI quests:

1. Get a free key at [console.groq.com/keys](https://console.groq.com/keys).
2. In the app go to **Me → AI quest engine**, paste the key, press **Test connection**.

> The key is stored only on your device. For a public release, deploy the worker in [`worker/`](worker/README.md) so no key ships inside the app.

## Run on a phone

```bash
npm run android      # builds, syncs and opens Android Studio, then press Run
npm run ios          # macOS + Xcode only
```

See the [Build for Android and iOS](docs/wiki/Build-for-Android-and-iOS.md) wiki page for first-time setup.

## Project layout

```
shared/quest.ts         Quest model, LLM prompt, reply parser, safety filter (used by app and worker)
src/three/              3D: GLSL materials, buddy, island, world (renderer, camera, input)
src/ai/                 Context (time, weather, area), provider calls, offline generator
src/game/               Save state, progression maths, actions, buddy dialogue
src/screens/            Onboarding, quest board, active quest, nearby, journal, me
src/ui/                 Design-system pieces, feedback (WebAudio sounds, haptics), navigation
worker/                 Cloudflare Worker: /quests proxy and /beacons board
docs/wiki/              Source of the GitHub wiki pages
android/                Capacitor Android project
tests/                  Vitest suites
```

## Documentation

Full docs live in the [wiki](https://github.com/Ananth-cmd/Nearlings/wiki): architecture, the AI quest engine, the 3D buddy and shaders, the design language, safety and privacy, research, and the roadmap.

## Contributing

Issues and pull requests are welcome. Please run `npm test` and `npm run typecheck` before opening a PR. Quest ideas for the offline pool are especially welcome in [`src/ai/offlineQuests.ts`](src/ai/offlineQuests.ts).

## Licence

[MIT](LICENSE). Fonts: Fredoka and Nunito (SIL Open Font Licence). All 3D models are built from code in this repository.

*If you are struggling with loneliness, you are not alone. In Singapore, the SOS 24-hour hotline is 1767.*
