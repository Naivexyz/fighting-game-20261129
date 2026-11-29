[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Naivexyz/fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Naivexyz/fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ember vs Tide — 余烬对决浪潮

An original two-player fighting game. Two fighters on one screen, health bars,
moves with real reach, hitstop, blocking, a super meter, and a round that ends
with a winner. Best of 3 rounds, 60-second timer, first to 2 round wins.
Plays offline in desktop Chrome from static files — zero network requests,
all art drawn in Canvas, all sound synthesized with WebAudio.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no install.

| | P1 — EMBER 余烬 | P2 — TIDE 浪潮 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W (or Space) | ↑ |
| Block | S (hold) | ↓ (hold) |
| Punch | F | K |
| Kick | G | L |
| Special (50 meter) | H | . |

Menu: press `1` for vs CPU, `2` for two players (or click the buttons).
`R` rematch, `M` mute, `Esc` back to menu.

## The fighters

- **EMBER 余烬** — lean cinder brawler, flame crest. Faster on foot
  (walk 3.6), special **Cinder Rush**: a dash punch.
- **TIDE 浪潮** — broad surge grappler, wave crest. Taller and heavier
  (158px, jumps higher), special **Tide Breaker**: a wave slash.
  Both specials reach 168px — more than double a jab.

## Frame data (60fps, from `game/src/config.js` — the game reads the same table)

| Move | Startup | Active | Recovery | Total | Damage | Reach | Hitstop |
|---|---|---|---|---|---|---|---|
| Jab | 6 | 3 | 8 | 17 | 5 | 72px | 4 |
| Kick | 10 | 4 | 14 | 28 | 9 | 98px | 6 |
| Special | 14 | 6 | 22 | 42 | 16 | 168px | 8 |

Blocking turns any hit into 1 chip damage and builds a little meter.
Landing hits builds meter (jab +8, kick +12); taking a hit builds +6.
A special costs 50 meter. Hitstop freezes both fighters for 4–8 frames so
clean hits feel heavy; blocked hits flash a blue shield and a `BLOCK` tag.

## Why this game is strong — measured, not claimed

Headless probe (`node tools/probe.mjs`, imports the real engine modules):

- 12/12 checks pass: jab hits inside 72px and whiffs at 350px; the kick
  lands at an 80px gap where the jab whiffs; block reduces a jab to 1 chip;
  a special is refused below 50 meter and spends exactly 50 for 16 damage;
  a KO ends the round with a winner; a timeout awards the round to the
  healthier fighter.
- 5 seeded AI-vs-AI matches all finish with a winner, landing 305 hits
  in total, with no NaN and no stalls.
- Same seed reproduces the same match byte-for-byte
  (seed 42, 900 demo ticks: HP 12–2, 26 hits landed).

## Structure

| File | One job |
|---|---|
| `game/index.html` | Page shell: canvas + key legend, loads `src/main.js` |
| `game/src/config.js` | Constants, move frame data, seeded RNG |
| `game/src/fighter.js` | One fighter: physics, state machine, attacks |
| `game/src/engine.js` | Match: rounds, timer, hit resolution, hitstop, CPU brain |
| `game/src/render.js` | All drawing: arena, fighters, sparks, HUD |
| `game/src/input.js` | Keyboard + mouse input, edge-triggered attacks |
| `game/src/audio.js` | Synthesized SFX (WebAudio, no audio files) |
| `game/src/main.js` | Game loop, menus, deterministic screenshot scenes |
| `tools/probe.mjs` | Headless self-test of the real engine |
| `main.ts` | Entry program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |

## Screenshots

Four real renders of the game's own code (1280×480, taken headless in
Chromium from `?shot=` scenes with fixed seeds):

1. `1-cover.jpg` — mid-fight clash, both fighters healthy
2. `2-fight.jpg` — a kick landing clean, spark burst + damage floater
3. `3-ko.jpg` — K.O., Tide down, Ember in the win pose
4. `4-super.jpg` — Ember's Cinder Rush, meter full, aura ring out

## License

MIT — see `LICENSE`.
