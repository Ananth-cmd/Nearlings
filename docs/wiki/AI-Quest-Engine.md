# AI Quest Engine

## Provider choice

The engine speaks the **OpenAI-compatible** `/chat/completions` API, so any provider that implements it works. Presets in **Me → AI quest engine**:

| Provider | Default model | Why |
|---|---|---|
| **Groq** (default) | `openai/gpt-oss-20b` | Free tier with no card, very fast inference, browser CORS allowed. `openai/gpt-oss-120b` gives richer quests. |
| Google Gemini | `gemini-2.5-flash` | Generous free tier through Google AI Studio. |
| OpenRouter | `openai/gpt-oss-20b:free` | One key, many models, `:free` variants. |
| Custom | any | Local Ollama or LM Studio (`http://localhost:11434/v1`). |

Model ids and free limits change. They are plain text fields in the app and `MODEL` in `worker/wrangler.toml`, so swapping needs no code change. Check https://console.groq.com/docs/models for the current list.

## Order of attempts

1. **Proxy** (`VITE_QUEST_PROXY_URL` or the setting): the worker builds the prompt and holds the key.
2. **Direct**: the user's own key, stored on device.
3. **Offline**: hand-written templates.

Any failure (timeout after 25 s, HTTP error, unreadable JSON) falls through to the next option, and the player sees a small toast. The buddy never comes back empty-handed.

## What the model receives

Only coarse, non-identifying context:

```json
{
  "place": "Tampines, Singapore",
  "localTime": "Tue 18:40",
  "dayPart": "evening",
  "weather": "light rain, 27°C",
  "raining": true,
  "energy": 2,
  "mode": "mix of solo, pair and group",
  "maxMinutes": 30,
  "interests": ["food", "photography"],
  "ageBand": "adult",
  "count": 3,
  "avoidTitles": ["Hawker Hunt"]
}
```

No coordinates, no nickname, no journal content.

## The prompt

The system prompt (in `shared/quest.ts`) sets hard rules: public places only; no alcohol, money, homes, vehicles or contact-detail swaps; match the social energy level; adapt to rain and darkness; teen mode is daytime-only with a friend; plain language for ages 10 to 70; local flavour without inventing business names. It ends with a strict JSON schema plus one worked example (few-shot), and requests `response_format: json_object` (retried without it if a provider rejects that field).

## Validation

`parseQuestReply()`:

- extracts JSON even if wrapped in prose or code fences
- clamps every string, checks enums, requires 2 to 4 steps, keeps only a real emoji
- computes XP itself
- runs a blocklist safety filter (`isSafeQuest`) as a second line of defence
- returns at most the number asked for; the engine tops up from templates if fewer come back

## Offline generator

`src/ai/offlineQuests.ts` holds 28 hand-written quests tagged `outdoor`, `night`, `rainOnly`, `sg` and interests. It filters by weather, time, country, age band, mode and duration, scores by energy distance and interests, and picks a category-diverse set with a seeded PRNG (same day + same reroll = same quests).
