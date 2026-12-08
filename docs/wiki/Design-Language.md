# Design Language: "Toybox Glass"

Nearlings should feel like a cosy game, not a productivity app, while staying as clear and calm as the best system UIs. The design borrows *principles* (not looks) from four places.

| Source | Principle taken | Where it shows |
|---|---|---|
| **Apple** (Human Interface Guidelines, Liquid Glass) | Controls float on translucent layers above content; content is the hero; springy motion | Glass HUD chips and tab bar with `backdrop-filter` blur; spring easing everywhere |
| **Samsung One UI** | Reachability: top is for viewing, bottom is for interacting | The 3D island fills the top; all actions, sheets and the main button live in the thumb zone |
| **Tesla** | One live visualisation as the centre of the interface, minimal chrome | The buddy and island are the home screen; UI overlays it, never replaces it |
| **Game UIs** (creature-collector and cosy-life games) | World as the home screen, a companion who talks to you, juicy feedback, visible progression | Speech bubble that follows the buddy, quest board, XP ring, confetti, lantern rewards |

## Rules

1. **The world is always there.** Sheets slide over the island; the camera re-frames to keep the buddy visible.
2. **Thumb first.** Primary actions sit in the bottom 40%, minimum 44 px targets, a big centre quest button.
3. **Chunky and pressable.** Buttons have a coloured base that compresses on press (`translateY(4px)`), plus a click sound and a haptic tick.
4. **Tickets, not cards.** Quests are perforated tickets with an XP stub: instantly game-like and scannable.
5. **One voice.** The buddy speaks in short, warm sentences that type out. No guilt, no streak shaming ("Showing up already counts").
6. **All ages.** Rounded type (Fredoka for display, Nunito for body), emoji as universal icons, plain words, light and dark themes, reduced-motion support.
7. **Calm by default.** Pastel palette on cream; bright colour is reserved for actions and rewards.

## Tokens

| Token | Light | Use |
|---|---|---|
| `--cream` | `#FFF7EC` | App background |
| `--ink` | `#2A2140` | Text, outlines |
| `--coral` | `#FF6B57` | Primary action, food quests |
| `--mint` | `#2ED3A6` | Success, finish, move quests |
| `--sky` | `#4FA9FF` | Info, explore quests |
| `--butter` | `#FFC93C` | Rewards, lanterns |
| `--lilac` | `#A98BFF` | Secondary action, create quests |

Dark mode swaps cream for deep indigo `#15112A` so the night sky and the UI feel like one place.

## Motion

- `--spring: cubic-bezier(.34, 1.56, .64, 1)` for things that appear (tickets, chips, swatches).
- `--ease-out: cubic-bezier(.22, 1, .36, 1)` for sheets.
- Everything collapses to near-instant with **Reduce motion** or the OS setting.

## Sound

All sounds are synthesised with WebAudio (no files): tap blip, pop, check chime, success arpeggio, level-up fanfare, lantern whoosh. They can be turned off in settings.
