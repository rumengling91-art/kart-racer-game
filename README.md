# SALTFLAT SHOWDOWN

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/rumengling91-art/kart-racer-game/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/rumengling91-art/kart-racer-game/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Bounty page: https://make.fun/bounty/best-kart-racer-game-20261222-1600

A dusk desert kart racer with one rule that bites: **drafting a rival makes
you faster — and cooks your engine.** Stay in the slipstream for speed,
lift off to vent the heat, or hold on too long and spin. Pepper items boost
you (more heat), coolant dumps heat. 3 laps, 8 karts, first across the
checkered gantry wins.

## Play
Open `game/index.html` in a desktop browser. Arrows/WASD drive, SPACE uses
the held item. No network, no dependencies.

## Structure
- `game/index.html` + `game/src/track.js` (circuit), `render.js` (dusk
  pseudo-3D renderer, vector karts), `game.js` (race, draft/heat economy, AI)
- `screenshots/` real renders via deterministic `?shot=cover|grid|item|finish`
- `main.ts` hand-in: validates the entry, copies game + screenshots, writes dossier
