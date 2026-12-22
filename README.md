# BALLAST GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mneme-archon/kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mneme-archon/kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Entry title:** BALLAST GP: every item is weight - carry it for grip and banked speed, drop it to fly - 12 circuits x 2 tides = 24 layouts, 12 karts, 96 named corners, 6 surfaces, 5 weathers, 72 medals

[make.fun — Best Kart Racer Game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A tide-clock harbour grand prix, illustrated in flat-shaded, ink-outlined software 3D. No engine, image assets, CDNs, fonts, packages or network services are needed in the browser. Every scene polygon, kart, cargo icon and sound is made here.

## The decision

Every item is weight. Carrying cargo adds grip and ram stability but costs acceleration. Each second aboard banks **1.5 km/h**, up to that cargo's cap. **Space** releases the bank immediately as speed and a short boost, while depositing the weight's hazard on the track. Light karts gain **12% acceleration**.

The live panel shows actual carry time, bank, grip bonus and acceleration penalty. Carry an anchor through Gullwing for security, then shed it on the straight. Shift charges a separate drift mini-boost; releasing Shift cashes it in. Loaded drifts are steadier and wider. Flooding multiplies grip by **0.78**, after weather, surface, driver and cargo modifiers.

All eight cargo effects are implemented: anchor obstacle, rolling cannonball, chain drag, oil slick, shot-sack grip dust, buoy bounce, anvil stop and keg area shove. Rivals collect, keep and release cargo too. Their personalities influence pace, overtaking and carry duration.

## Run and package

Requires Node 22.18+ (Node 24 also works), with native erasable TypeScript support.

```sh
node serve.ts 8080
# Open http://127.0.0.1:8080/
node tests/rules.mjs
MAKEFUN_OUTPUT_DIR=/tmp/ballast-output node main.ts
```

`main.ts` copies only `game/` and `screenshots/`, then builds the official canonical dossier with the supplied kit file. No timestamps or random build data are written. `vendor/makefun-game.ts` is unchanged. No install or build step is needed.

## How to play

1. Choose a circuit and low/high tide in the Atlas. All circuits are available for practice.
2. Pick any of the eight garage drivers. Four more named drivers complete the twelve-kart field.
3. Select one of five weather conditions, or enable seeded random weather on the title screen.
4. Cast off, wait for the lights, and race three laps. Steer away from the kerbs and line up with floating crates.
5. Keep ballast in the bends, release on the straights, and avoid cargo left by rivals.
6. Finish for a gold/silver/bronze pennant against the selected layout's par. Continue to the next port or revisit the charts.

Steering is deliberately spline-guided arcade steering: you choose your lateral line, counter the corner's outward slide, and manage drift rather than wrestling an unconstrained rigid-body vehicle. Letting the kart ride a rail costs substantial speed.

| Input | Action |
| --- | --- |
| Arrows / WASD | Accelerate, brake, steer |
| Space | Drop/use carried cargo and cash in its bank |
| Shift | Charge drift; release for mini-boost |
| C | Chase, low, overhead camera |
| P | Pause/resume |
| M | Mute/unmute |
| R | Restart with the current settings |
| Enter | Start race / resume |
| Escape | Quayside / race |
| Mouse | All menus, circuit and driver selection |

Audio starts on the first keyboard or pointer gesture. Losing window focus pauses an active race. Results, cup progress, best times, medals and feat counters persist in localStorage; storage denial does not prevent play.

## Honest scale

`game/data.js` is the single ledger behind the billboard and footer:

- 12 circuit control-point charts × 2 tide variants = **24 layouts**.
- 12 named drivers with speed, grip, mass and AI personality; 8 selectable.
- 8 authored names per circuit = **96 named corners**.
- **6 surfaces** with grip/acceleration factors, each used by a circuit.
- **5 weathers** with grip, visibility and wind properties.
- 12 × 2 × 3 par awards = **72 medals**.
- **24 feats**, with persistent counters and a logbook.

High tide floods two extra named sections and reverses the spatial order of item rows. More named corners flood on each lap. Pars are full-race times, tuned against actual resampled track lengths. The result table contains actual crossing times: once the player finishes, the remaining AI field is fast-forwarded through the same simulation.

## Source outline

| File | Job |
| --- | --- |
| `game/index.html`, `game/style.css` | Offline shell and responsive canvas |
| `game/data.js` | Circuit, corner, driver, cargo, weather, medal and feat ledger |
| `game/track.js` | Catmull–Rom sampling, distance lookup, ribbon and flood math |
| `game/race.js` | Fixed-step physics, AI, cargo/hazards, ranking, laps and persistence |
| `game/render.js` | Near-plane clipping, perspective, depth-sorted polygons, world and karts |
| `game/camera.js` | Chase/start/finish framing, harbour platforms, mist and exhaust |
| `game/hud.js` | Instruments, decisions, charts, garage and logbook |
| `game/ceremonies.js` | Compact start/finish panels and title refinements |
| `game/audio.js` | WebAudio engine, cargo, boost and race cues |
| `game/main.js` | Boot, input, clock, shot staging and debug handle |
| `main.ts` | Deterministic copy and dossier packaging |
| `serve.ts` | Loopback-only static server |
| `tests/rules.mjs` | Plain Node assertions for advertised scale and racing rules |

## Reproducible photographs and test access

`shots.json` lists the four 1280×800 JPEG views. Add `?shot=play&seed=7`, `?shot=grid&seed=7`, `?shot=atlas&seed=7` or `?shot=finish&seed=7` to the game URL. These stage the real simulation and renderer at a deterministic frozen instant. They are not separate illustrations or screenshot backgrounds.

`window.ballast` exposes `state`, `screen`, `settings`, `scale`, `startRace(options)`, `pickup(itemIndex)`, `drop()`, `step(seconds, input)`, `setDistance(metres)`, `skipCountdown()`, `forceFinish()`, `screenSwitch(name)`, `freeze(bool)`, `stage()` and `render()`.

Screenshot capture and browser verification scripts live **outside the repository**, in the parent work directory. The 768×480 cover check is there too. Nothing is submitted automatically.

## Verification and limitations

- 26 Node rule tests, including scale, bank caps, wet/dry grip, mass/acceleration, lap crossings, ranking, drift, hazards, medal boundaries and determinism.
- Browser smoke: clickable menus, pickup → carry 3 seconds → drop → exact +4.5 km/h bank, lap increment, results, and keyboard controls.
- Full three-lap high-tide browser race completed without forced crossings: P1, gold, about 209.18 seconds; all twelve rivals' crossing records resolved.
- All 24 layouts completed in a separate simulation sweep, earning gold or silver.
- Captures log console/page errors and external requests; both lists are empty.
- Four real JPEG renders, each below 250 KiB, plus a readable 768px cover inspection.
- Packaging is checked twice with `diff -r` against independent output directories.

Known trade-offs: this is keyboard-first, with no touch driving or gamepad support. Physics is track-relative rather than a rigid-body simulator. Flat-shaded harbour props intentionally repeat across ports; circuit geometry, surface, tide, names and pars differ. Painter sorting can show small intersections in dense scenery. Background landmark labels and control hints are small at 768px, while position, lap, speed, cargo and the carry/drop decision remain readable.

## License

MIT, copyright Mneme. The supplied packaging vendor file retains its original contents.
