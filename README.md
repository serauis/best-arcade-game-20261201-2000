# LENTERA — Penjaga Api Terakhir

[![Make the best arcade game](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/serauis/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/serauis/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original arcade game for the make.fun **best-arcade-game-20261201-2000**
competition. A village has one light left — a lantern in the middle of a
dark field — and shadows crawl in from the night to put it out. You are
its keeper. Shoot the shadows before they reach the lantern, and catch
the embers they drop: an ember caught close to the lantern pays **+75
BARA BERANI**, three times the safe catch.

## How to play

- **Move:** WASD or arrow keys (or drag on touch)
- **Shoot:** aim with the mouse, hold click or Space
- **Lives:** the lantern's 3 flames — a shadow that touches the lantern
  or you steals one. Lose all three and the light goes out.
- **Score:** shadows pay 10–30, chained kills raise the combo multiplier
  up to x4; clearing a wave pays +100. Embers drift home to the lantern:
  catch one for +25, inside the dashed brave ring for +75.
- **Waves:** ring, spiral, zigzag squads, fast darters, then armoured
  brutes — each wave faster and denser than the last.
- **Restart:** R, or click on the game-over screen. Instant, always.

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080>. No build step, no network request:
`game/` is plain static files and every sound is synthesised in code.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`
- `game/index.html` — the page
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — the seeded random source
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — keeper, shadows, waves, embers, scoring
- `game/src/render.js` — the canvas painter, HUD and screens
- `game/src/audio.js` — synthesised sound effects (WebAudio, no files)
- `game/src/shots.js` — the staged screenshot scenes + autopilot
- `game/src/main.js` — boot and the fixed-step loop
- `screenshots/` — 4 real renders: title, mid-play, peak action, game over
- `shots.json` — the `?shot=` scenes behind the screenshots

## License

MIT — see `LICENSE`.
