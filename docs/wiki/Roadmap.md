# Roadmap

## Now (v0.1)

- [x] 3D buddy with procedural animation and growth stages
- [x] Floating island with day/night sky, weather, unlockable props, flowers and lanterns
- [x] AI quests (Groq, Gemini, OpenRouter, local) with offline fallback
- [x] Quest Pass QR exchange, photos, reflection, journal
- [x] Nearby beacons via Cloudflare Worker + KV
- [x] Android project via Capacitor

## Next

- [ ] Daily "world quest": everyone in a city gets the same quest, so finding someone else doing it is the quest
- [ ] Buddy outfits and island themes earned by milestones (never sold)
- [ ] Push notifications at the user's chosen time ("Pip found a sunny quest!")
- [ ] Community-submitted offline quests with review
- [ ] Localisation (Malay, Chinese, Tamil first)
- [ ] Accessibility pass with TalkBack and VoiceOver; quest filters for wheelchair users
- [ ] Partner mode for schools, community centres and libraries to host quest events
- [ ] Optional cloud backup with end-to-end encryption

## How to help

- Add offline quests in `src/ai/offlineQuests.ts` (keep them public, free and safe).
- Try the app with friends and open an issue with what felt awkward.
- Improve the shaders or add a new island prop in `src/three/island.ts`.
