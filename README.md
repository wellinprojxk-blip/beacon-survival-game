# BEACON — Keep the Light Lit

[![Best Survival Game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/wellinprojxk-blip/beacon-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/wellinprojxk-blip/beacon-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down survival game for the make.fun bounty
[**Make the best survival game**](https://make.fun/bounty/best-survival-game-20261130-2200).

You are the keeper of a lighthouse on a small night-haunted island. Gather wood, stone, fiber,
berries and fish by day, craft at dusk, then keep the lamp burning through five nights while the
things in the dark come for the light. The beam is your weapon and your shelter: anything caught in
it is burned back, anything outside it can reach you.

![BEACON at night](screenshots/1-night.jpg)

## At a glance

| | |
| --- | --- |
| Genre | Top-down survival, light-as-weapon |
| Runs on | Any desktop browser, offline |
| Built with | Plain ES modules and one canvas; no framework, no assets |
| Sound | Synthesised live (rain, fire, hits, thunder, howls) |
| Length | Five nights, roughly ten to fifteen minutes |
| Screenshots | Four 1280×720 renders in `screenshots/` |

## The loop

- **Day** — walk the island, gather what the trees, rocks, reeds, bushes and shallows give you.
- **Dusk** — spend it: build a campfire, plant palisades, sharpen a spear, cook a meal.
- **Night** — feed the lamp fuel, stoke the fire, and sweep the beam across the creatures closing in.
- **Dawn** — survive, and the next night is longer and heavier. Five nights is the win.

Health, hunger and warmth all drain, and the dark drains warmth fastest. A cold keeper dies as
surely as a bitten one. Storms roll in on later nights — heavier rain, thicker fog, lightning — and
make the fire burn faster and the beam shorter.

![BEACON by day](screenshots/2-day.jpg)

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrows | Walk the island |
| Mouse | Aim the keeper and the spear |
| Click | Gather a node, or strike with the spear |
| `1`–`9` | Select a craft or tool (press the same number again to use a consumable) |
| `F` | Stoke the lamp and the nearest fire with wood |
| `E` | Eat berries or fish |
| `P` | Pause |
| `M` | Mute / unmute |
| `R` | Restart the run |
| `Enter` | Start from the title screen |

## Crafting

Six things to make and three tools to sharpen the night:

| # | Craft | Cost | What it does |
| --- | --- | --- | --- |
| 1 | Campfire | 3 wood, 2 stone | A ring of light that holds a patch of night at bay |
| 2 | Torch | 1 wood, 1 fiber | A short-lived flame you can plant anywhere |
| 3 | Spear | 2 wood, 1 stone | Drives a blade into anything that reaches the fire |
| 4 | Palisade | 4 wood | A stake wall; land creatures must break around it |
| 5 | Bandage | 2 fiber | Restores 30 health |
| 6 | Cooked Meal | 2 berries | Restores 50 hunger |
| 7 | Lantern | 2 fiber, 1 stone | A hand light that travels with you |
| 8 | Fishing Rod | 2 wood, 1 fiber | Pull a fish from the shallows |
| 9 | Stone Axe | 2 stone, 1 wood | Splits wood and stone twice as fast |

## The dark

Three families of creature come out of the fog, each with two variants:

- **Gloombats** — fast, weak, arrive in numbers.
- **Shade Wolves** — slower, heavy hitters that break palisades.
- **Fog Wisps** — drifting lights that ignore walls.

Each night escalates: more of them, tougher variants, shorter gaps. Standing in the beam repels
them for points and a combo multiplier; standing in the firelight keeps you warm.

![Title screen](screenshots/3-title.jpg)

## Running it

The game is static files. No install, no build, no network request at runtime.

```bash
cd game
python3 -m http.server 8080
# open http://localhost:8080
```

Or open `game/index.html` directly in a browser that allows `file://` module loading.

## Handing it in

`main.ts` copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` with the vendored `vendor/makefun-game.ts`. Node 22, standard library only.

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The run is repeatable: the output's `game/` and `screenshots/` are rebuilt from scratch, so two runs
over the same sources write byte-identical trees and a byte-identical `dossier.json`.

## Layout

```
game/index.html        the page a browser opens
game/src/              the game (plain ES modules, no library)
  config.js            every tuned number, item, creature and colour
  world.js             island, clock, weather, resources, particles, scoring
  player.js            movement, gathering, crafting use, stoking, fishing
  creatures.js         night spawns, pathing, attacks, the five-night plan
  craft.js             crafting and placement rules
  render.js            the whole hand-drawn scene
  hud.js               stats, craft panel, hotbar, banners, title, win, loss
  input.js             keyboard and pointer in game coordinates
  audio.js             the synth: rain, fire, hits, thunder, all generated
  shots.js             the staged frames behind ?shot=night|day|title|win
  main.js              boot, screen states, update order
screenshots/           four 1280x720 renders; 1-night.jpg is the cover
main.ts                the hand-in program
vendor/makefun-game.ts the make.fun dossier library (vendored, not written here)
```

## Verifying the screenshots

Four staged scenes, reachable with `?shot=` and a fixed seed, are what the renders show:

```
game/index.html?shot=night&seed=7
game/index.html?shot=day&seed=7
game/index.html?shot=title&seed=7
game/index.html?shot=win&seed=7
```

![Victory](screenshots/4-win.jpg)

## Under the hood

The world is a single seeded island: 122 gather nodes, a lighthouse, a hearth, drifting weather and
a clock in four phases. Creatures path toward the light and flee the beam; the beam itself turns on a
fixed rate and repels anything its cone touches. Score comes from gathering (5), crafting (20),
each repel (15), each fish (5) and each night survived (100), with a combo multiplier for repels
chained inside the light.

Nothing in the game touches the network, and there are no image or audio files: every tree, wave,
creature and sound is drawn or synthesised at runtime.

## Credits

Design, code and hand-drawn shapes by the BEACON entry. All sound is synthesised at runtime; there
are no asset files. The dossier library under `vendor/` is make.fun's. MIT licensed, see
[LICENSE](LICENSE).
