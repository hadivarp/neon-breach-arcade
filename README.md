# neon-breach-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hadivarp/neon-breach-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hadivarp/neon-breach-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**NEON BREACH** — a top-down arena shooter fought inside THE ARCHITECT's own blueprint.
**Graze red fire to raise RISK. Kills pay at RISK into the POT. One hit loses it.**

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

Everything a hostile is worth goes into an unbanked **POT**, multiplied by **RISK**:

```
BRUTE 330  ×  RISK 14  =  4,620
```

RISK climbs when you **graze** incoming fire and when you kill. It is capped at ×25.
Clearing a wave banks the pot whole. Dashing banks half of it early. **Any hit loses it all**
and drops RISK back to ×1. Playing safe scores nothing; playing close scores everything.

## What is in it

| | |
|---|---|
| Waves | 10, the last of them the boss |
| Hostile types | 6 — Drone, Sentinel, Hunter, Brute, Weaver, Prism |
| Elite | 1 — Warden (waves 5 and 9) |
| Guns | 2 — Pulse Blaster, Rail Lance |
| Refits | 12, three offered after waves 2, 4, 6, 8 and 9 |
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
  config.js      every tuning number                 run.js       run state and the RISK economy
  player.js      the pilot, dash and damage          weapons.js   the two guns and the shot pool
  enemies.js     one brain per hostile archetype     boss.js      THE ARCHITECT's three phases
  waves.js       what spawns, when                   upgrades.js  the twelve refits
  hazards.js     mines, shockwaves, beams            pickups.js   what hostiles leave behind
  arena.js       the blueprint sheet                 sprites.js   every silhouette
  hud.js         score, lives, wave, RISK            threats.js   name · distance · state callouts
  radar.js       the plan view                       screens.js   refit, pause and end reports
  render.js      draw order                          effects.js   shake, rings, damage numbers
  particles.js   the pooled particle system          neon.js      the drawing vocabulary
  audio.js       the synthesiser                     input.js     keyboard and mouse
  palette.js     every colour, named                 mathx.js     scalar and vector helpers
  rng.js         seeded generator                    bot.js       autopilot (tests and captures)
  shots.js       staged scenes for the screenshots
```

Red is reserved for danger — hostile fire, live mines, boss telegraphs and threat callouts.
Nothing decorative is ever red.

## Screenshots

The four images in `screenshots/` are real renders of this code, captured in headless Chrome from
`game/index.html?shot=<scene>`. `shots.json` maps each file to the scene that produced it; the
scenes are defined in `game/src/shots.js` and run the real simulation under the autopilot.

## Licence

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
