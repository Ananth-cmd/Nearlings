# Nearlings Worker

A free Cloudflare Worker that does two jobs:

| Route | What it does |
|---|---|
| `POST /quests` | Takes `{ ctx, ask }` (place, time, weather, energy...), builds the prompt server-side, calls Groq with **your** key, validates the reply and returns `{ quests }`. Phones never see the key. |
| `GET /beacons?gh=<5 chars>` | Lists active beacons in a ~5 km geohash cell. |
| `POST /beacons` | Stores a beacon (nickname, quest title, emoji, ~1 km cell) for up to 2 hours in Workers KV. |

The client sends structured fields only, never a prompt, so the endpoint cannot be used as a free general-purpose LLM. There is also a per-IP limit of 30 requests per hour per isolate.

## Deploy (about 5 minutes, free)

```bash
cd worker
npm install
npx wrangler login                          # opens the browser once
npx wrangler kv namespace create BEACONS    # copy the printed id into wrangler.toml
npx wrangler secret put GROQ_API_KEY        # paste your key from console.groq.com/keys
npx wrangler deploy                         # prints https://nearlings.<you>.workers.dev
```

Then either:

- in the app, open **Me → Connections** and paste the URL into both fields, or
- put `VITE_QUEST_PROXY_URL=https://nearlings.<you>.workers.dev` in `.env.local` before `npm run build`.

## Local test

```bash
echo GROQ_API_KEY=gsk_your_key > .dev.vars   # .dev.vars is git-ignored
npx wrangler dev
curl -X POST http://localhost:8787/quests -H "Content-Type: application/json" \
  -d '{"ctx":{"localTime":"Sat 10:00","dayPart":"morning","place":"Tampines, Singapore"},"ask":{"energy":2,"count":3}}'
```

## Settings

`wrangler.toml` `[vars]`:

- `MODEL`: Groq model id, default `openai/gpt-oss-20b`. Use `openai/gpt-oss-120b` for richer quests.
- `AI_BASE_URL`: any OpenAI-compatible endpoint.
- `ALLOWED_ORIGINS`: comma-separated web origins, for example `https://ananth-cmd.github.io`. Capacitor app origins are always allowed.

Free-tier limits change over time; check the Groq console and the Cloudflare dashboard.
