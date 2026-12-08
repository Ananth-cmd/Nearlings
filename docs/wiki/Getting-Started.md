# Getting Started

## Requirements

- Node.js 20 or newer (developed on Node 24)
- For phone builds: Android Studio (Android) or Xcode on macOS (iOS)

## Run in the browser

```bash
git clone https://github.com/Ananth-cmd/Nearlings.git
cd Nearlings
npm install
npm run dev
```

Open http://localhost:5173 and switch your browser's dev tools to a phone viewport. On a real phone on the same Wi-Fi, open the "Network" URL Vite prints.

## Turn on AI quests

Without a key the app uses its offline quest pool, so everything works out of the box. For AI-written quests:

1. Create a free key at https://console.groq.com/keys (no card needed).
2. In the app: **Me → AI quest engine → API key**, then **Test connection**.

The key is saved only in the device's local storage. Do not ship a build with a key inside it; use the [worker](Deploy-the-Worker) for public releases.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Vitest unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Type-check and build to `dist/` |
| `npm run android` | Build, sync and open Android Studio |
| `npm run ios` | Build, sync and open Xcode |

## Environment variables

Copy `.env.example` to `.env.local` (git-ignored).

| Variable | Meaning |
|---|---|
| `VITE_QUEST_PROXY_URL` | URL of your deployed worker. When set, the app asks the worker for quests instead of calling a provider directly. |
