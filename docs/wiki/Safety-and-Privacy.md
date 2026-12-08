# Safety and Privacy

Meeting strangers is the point of the app, so safety is designed in at every layer, not bolted on.

## Quest content

- **Prompt rules**: public, busy places only; no alcohol, gambling, money exchange, homes, vehicles, contact-detail swaps or physical contact beyond a high five; sheltered spots in rain; well-lit spots after dark.
- **Second filter**: `isSafeQuest()` rejects any AI quest that mentions blocked topics, whatever the prompt said.
- **Offline pool** is hand-written and reviewed.
- Every quest shows a **safety tip**, and ending a quest early costs nothing.

## Teen mode (13 to 17)

- Daytime, busy-place quests only.
- One-on-one quests are turned into group quests, with a "bring a friend" tip.
- Under 13 is not supported.

## Location

| Use | Precision | Where it goes |
|---|---|---|
| Weather and area name | Rounded to 2 decimals (~1.1 km) **on the device** | Open-Meteo, BigDataCloud (no keys, no accounts) |
| LLM prompt | Area *name* only, e.g. "Tampines, Singapore" | Groq or your provider |
| Beacons | Geohash precision 6 (~1.2 × 0.6 km cell) | Your worker's KV, expires within 2 hours |

Android requests `ACCESS_COARSE_LOCATION` only. Location can be switched off in **Me → Settings**; quests still work.

## People you meet

- A Quest Pass QR holds a nickname, a buddy colour and a quest id. Nothing else.
- The list of people met, photos, moods and notes never leave the device.
- There are no profiles, followers, chats or DMs, by design: the app gets you to *talk in person*, then gets out of the way.

## Keys

- Direct mode stores the user's own API key in local storage on their device only.
- Public builds should use the worker, which keeps the key as a Cloudflare secret and only accepts structured context (it cannot be used as an open LLM proxy).

## Help

The Safety centre (Me → Safety centre) lists tips and emergency numbers. Edit `src/screens/Me.tsx` to localise them for your country.
