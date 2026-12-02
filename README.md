# neon-breach-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hadivarp/neon-breach-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hadivarp/neon-breach-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**NEON BREACH** — a top-down arena shooter fought inside THE ARCHITECT's own blueprint.
**Kill close — every metre closer multiplies the payout. One hit erases it.**

Ten waves, six hostile types, one elite, two guns, twelve refits, a three-phase boss.
Runs offline in a desktop browser from static files. No build step, no network, no dependencies.

## Run it

```sh
node serve.ts     # then open http://localhost:8080
```

To rehearse the make.fun hand-in (writes `out/game`, `out/screenshots` and `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node.js 22.18 or later. Nothing is installed; `main.ts` uses the standard library only.

## Controls

| Input | Action |
|---|---|
| `W A S D` / arrows | Move |
| Mouse | Aim |
| Left mouse | Fire |
| `Space` | Dash — and bank half the POT |
| `Q` | Swap gun |
| `P` / `Esc` | Pause |
| `R` | Restart, instantly |
| `M` / `N` / `[` `]` | Mute / music / volume |

## The one rule

Every kill is **measured** from your ship, and the distance is the multiplier. The HUD already
prints every hostile's range, so the scoring system is the instrument panel:

| Band | Range | Pays |
|---|---|---|
| PRECISION | ≤ 2.1 m | **×10** |
| CLOSE | ≤ 3.6 m | ×6 |
| FINE | ≤ 5.6 m | ×3 |
| COARSE | beyond | ×1 |

```
BRUTE 330  ×  PRECISION ×10  ×  STREAK ×2.5  =  8,250
```

Payouts land in an unbanked **POT**. Consecutive kills inside FINE or better build a streak that
multiplies on top. Clearing a wave banks the pot whole; dashing banks half of it early.
**Any hit erases the pot and the streak.** Playing safe scores nothing; playing close scores
everything.

One grid square on the blueprint is one metre, and the tolerance bands are drawn on the floor
around your ship — so the rule is visible before it is ever explained.

## What is in it

| | |
|---|---|
| Waves | 10, the last of them the boss |
| Hostile kinds | 7 — Drone, Sentinel, Hunter, Brute, Weaver, Prism, and the Warden elite |
| Elite | 1 — Warden (waves 5 and 9) |
| Guns | 2 — Pulse Blaster, Rail Lance |
| Refits | 12, three offered after waves 2, 4, 6, 8 and 9 |
| Tolerance bands | 4 — PRECISION ×10, CLOSE ×6, FINE ×3, COARSE ×1 |
| Reach | an unskilled autopilot reaches the boss in 60% of runs and wins 50% (10 seeds, `tools/simtest.html`) |
| Boss | THE ARCHITECT, 3 telegraphed phases |

Every hostile has exactly one counter, and the HUD names it the first time you meet one:

| Hostile | Counter |
|---|---|
| DRONE | Strafe · any gun |
| SENTINEL | Dash the shot |
| HUNTER | Sidestep the lunge |
| BRUTE | Rail pierces armour |
| WEAVER | Kill it, not the mines |
| PRISM | Line up the shards |
| WARDEN | Break the ring, then burn |

## How it is built

Plain ES modules and one Canvas 2D context. No engine, no library, no asset file: every sprite is
a vector path drawn in code and every sound is synthesised at run time through the Web Audio API.
The simulation runs on a fixed 120 Hz step with an accumulator, so the game plays the same on any
monitor; rendering happens once per animation frame.

```
game/src/
  main.js        boot and the fixed-step loop        game.js      world, collisions, state machine
  config.js      every tuning number                 run.js       run state and the payout economy
  tolerance.js   the bands drawn on the floor        ledger.js    payouts made, lives lost
  briefing.js    what is coming, what you carry      hostiles.js  the seven hostile silhouettes
  player.js      the pilot, dash and damage          weapons.js   the two guns and the shot pool
  enemies.js     one brain per hostile archetype     boss.js      THE ARCHITECT's three phases
  waves.js       what spawns, when                   upgrades.js  the twelve refits
  hazards.js     mines, shockwaves, beams            pickups.js   what hostiles leave behind
  arena.js       the blueprint sheet                 sprites.js   every silhouette
  hud.js         score, lives, wave, tolerance       threats.js   name · distance · state callouts
  radar.js       the plan view                       screens.js   refit, pause and end reports
  render.js      draw order                          effects.js   shake, rings, damage numbers
  particles.js   the pooled particle system          neon.js      the drawing vocabulary
  sprites.js     the pilot, her shots and her loot
  audio.js       the synthesiser                     input.js     keyboard and mouse
  palette.js     every colour, named                 mathx.js     scalar and vector helpers
  rng.js         seeded generator
```

Red is reserved for danger — hostile fire, live mines, boss telegraphs and threat callouts.
Nothing decorative is ever red.

## Screenshots

The four images in `screenshots/` are real renders of this code at 1280×800:

```sh
node tools/capture.mjs            # all four, into tools/captures/
```

`tools/capture.mjs` serves `game/` the way any static host would, opens it in headless Chrome and
injects `tools/autopilot.js` and `tools/stage.js`, which drive the **shipped** game through the
public hooks on `window.NEON` and then hold the frame. Nothing in `tools/` ships under `game/`
and none of it runs in normal play; no pixel in a screenshot is drawn by anything but the game.
`shots.json` maps each image to the scene that produced it.

## Balance

`tools/simtest.html` plays the real game headlessly under the same autopilot over ten seeds and
reports how far it gets. `tools/perf.html` measures update and draw cost in a worst-case scene.

## Licence

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
