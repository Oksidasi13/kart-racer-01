# Sunset Slipstream Grand Prix

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Oksidasi13/kart-racer-01/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Oksidasi13/kart-racer-01/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A top-down kart racer for desktop Chrome: 8 karts, 3 laps, one sunset circuit
with S-curves, a hairpin, boost pads and a dirt shortcut that cuts the infield
— shorter, but loose enough that it only pays with a clean entry or a boost.

You start fifth on the grid against seven rivals who take racing lines, drift
the tight corners and use their items when they can connect. Item boxes grant
a **Rocket Boost**, a homing **Comet Shot** that spins its victim exactly once,
an **Oil Slick** to drop behind you, or a **Bubble Shield** that eats one hit.
Trailing racers draw stronger items, so comebacks are always on.

## How to play

Serve the `game/` folder with any static HTTP server and open `index.html`
(no network requests, no build step):

- **WASD / Arrow keys** — drive, brake and reverse
- **Shift / Space + steer** — drift; release to fire the charged boost
  (blue tier, then orange for a longer hold)
- **E / Ctrl / mouse click** — use the held item
- **R** — restart the race

Grass slows you hard, dirt is in between, and chevron pads on corner exits
light you up. The HUD shows lap, position, timer, a live minimap, your item
and a drift-charge meter.

The four screenshots are real frozen frames of the game (`?shot=grid`,
`race`, `items`, `finish`): the eight-kart grid under the countdown lights,
a lap-2 pack fight beside the dirt shortcut with a Comet Shot in hand, a
Rocket Boost past a spun rival while a shielded leader takes the comet, and
the final lap in first place with the chequered line and gantry ahead.
Comebacks are built in — item odds favour trailing karts, a drift held
through a corner pays out in boost, and the shortcut rewards a brave line.

## Source layout

- `game/src/track.js` — circuit centreline, shortcut, surfaces, scenery
- `game/src/kart.js` — kart physics: grip, drift boost, spins, lap progress
- `game/src/ai.js` — rival racing lines, corner braking, item timing
- `game/src/items.js` — item boxes and the four pickups
- `game/src/render.js` — canvas drawing of the world, karts and particles
- `game/src/hud.js` — lap/position/minimap/item/speedometer/results
- `game/src/audio.js` — procedural WebAudio engine and effects
- `game/src/main.js` — race loop, input, camera, demo `?shot=` states
