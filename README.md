# House of Stones — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/cashonly1nly/house-of-stones-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/cashonly1nly/house-of-stones-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete, original top-down curling game for the browser. You skip the red
stones against a yellow AI skip over four ends, eight stones each per end.
Draw to the button, lay guards, freeze on shot rock, or throw the takeout —
then sweep your stone home. Real curl, friction, stone-on-stone collisions,
hog-line and back-line rules, hammer passing to the team that did not score,
and proper end scoring (one point per stone closer than the opponent's best).

Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

## How to play

- **Aim** with the mouse (or ↑ / ↓). The dotted line previews the curl.
- **Turn** (curl direction and amount) with **A / D** or ← / →.
- **Deliver**: hold **Space** or the mouse button to charge the weight
  meter, release to throw. A gentle draw sits in the house; full weight is
  a takeout.
- **Sweep**: while your stone slides, hold the mouse button or **S** (or
  mash either) to brush the ice — sweeping cuts friction and straightens
  the curl, and the brush trail shows where you have worked.
- **H** help, **M** mute, **R** restart the match, **1 / 2 / 3** difficulty.

The scoreboard always shows the end, who holds the hammer (last stone),
stones remaining, and the running match score.

## Run it

Open `game/index.html` in a desktop browser — it plays fully offline from
static files, no network needed. Or serve it locally:

```sh
node serve.ts        # then visit the local address it prints, port 8080
```

`main.ts` (Node 22+, standard library only) assembles the submission output:
it copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR` (default
`/output`) and writes `dossier.json` there.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — sheet geometry and tuning
- `game/src/physics.js` — friction, curl, collisions, scoring
- `game/src/ai.js` — the yellow skip's shot selection
- `game/src/render.js` — canvas drawing: ice, house, stones, brush, HUD
- `game/src/input.js` — keyboard and mouse
- `game/src/sound.js` — WebAudio bleeps, no audio files
- `game/src/main.js` — match state machine and screenshot presets

MIT licensed. Original code, art and names.
