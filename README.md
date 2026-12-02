[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/wzqdurl/makefun-arcade-game/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/wzqdurl/makefun-arcade-game/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

# NOVA DRIFT

A neon arena shooter with a twist: every shot you fire bends around the
gravity star at the centre of the arena. Slingshot your bullets around the
star to hit enemies hiding behind it — and don't fly into it yourself.

Built for the [best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000)
on [make.fun](https://make.fun).

## How to play

- **WASD / arrows** — thrust (inertia + drift, bounce off the arena ring)
- **Mouse** — aim
- **Click / Space** — fire (hold to keep firing)
- **P** — pause · **M** — mute · **R** — restart after game over

## The loop

Enemies stream in over the arena ring in waves: **drifters** chase you,
**spinners** orbit the star and fire back, **splitters** break into two
fast minis, **comets** streak straight at you. Kill fast to build a
**combo multiplier (up to ×6)**; let an enemy bullet skim past your ship
for a **graze bonus**; grab drops for a **shield**, **rapid fire** or
**spread shot**. You have 3 lives. The star burns anything that touches
it — ships, enemies and bullets alike.

Score is at the top, lives in the top-left corner, wave in the top-right.
Game over shows your final score, the wave you reached and your best.

## Sound

All sound is synthesized live with WebAudio — laser zaps, explosions,
pickup chimes and a bass-line loop. No audio files, no network: the game
runs entirely offline from its own files.

## Run it

Serve `game/` with any static server and open `index.html`, for example:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 — no build step, no dependencies.

## Layout

- `game/index.html` — the page (canvas + guard script)
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio synth SFX + music sequencer
- `game/src/world.js` — rules: physics, gravity, waves, collisions, score
- `game/src/render.js` — all drawing: space, star, ships, HUD, screens
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|play|end`)
- `game/src/main.js` — boot and main loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` (run it with `MAKEFUN_OUTPUT_DIR=out`)
- `screenshots/` — three frames of the game running (start, play, game over)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
