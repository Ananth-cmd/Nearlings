# Deploy the Worker

The optional Cloudflare Worker (free plan) keeps your Groq key off phones and hosts the Nearby beacon board.

```bash
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create BEACONS    # paste the id into wrangler.toml
npx wrangler secret put GROQ_API_KEY
npx wrangler deploy
```

Paste the printed `https://nearlings.<you>.workers.dev` into **Me → Connections** (both fields), or set `VITE_QUEST_PROXY_URL` in `.env.local` before building.

For the GitHub Pages demo, add a repository variable `QUEST_PROXY_URL` (Settings → Secrets and variables → Actions → Variables) and set `ALLOWED_ORIGINS` in `wrangler.toml` to `https://ananth-cmd.github.io`.

Routes, limits and local testing are documented in `worker/README.md`.
