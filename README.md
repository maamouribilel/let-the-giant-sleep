# Let the Giant Sleep

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/maamouribilel/let-the-giant-sleep/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/maamouribilel/let-the-giant-sleep/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

She is the whole world, and she is having a bad night. You are Pim, the night warden, and the open
world you look after is a giant asleep under a patchwork quilt of fields: the map is her portrait.
Cross her on foot or in a brass bed with a sheet for a sail, driven by her own breath, settle the
five things that are troubling her, and do not wake her up.

![Sailing down off her knee with a churn of warm milk, her sleeping face ahead](screenshots/1-cover.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser with WebGL 2. There is nothing to install or
build: Node 22 or newer runs the little server, and `game/` is plain static files that work offline.

## How it plays

- **Her breath is the wind.** Out for five seconds, away from her mouth; in again, back toward it.
  Raise the sheet when it runs your way and the bed flies along; the dial shows when it turns.
- **There are often two ways.** The quiet way keeps to felt roads and quilt. The quick way cuts across
  bare skin, and she feels it: go too hard and she turns over.
- **Five troubles, in any order.** Warm milk to carry without spilling, a dandelion under her nose, a
  slipped quilt to haul back over her toes, five sheep she has lost count of, three alarm clocks down
  her ear. Each one settled makes the evening an hour darker and lights its charm on the great mobile
  over her bed, and the last sends you up into the sky.
- **The night post.** Seven people are still up, and each has written to somebody on the far side of
  her. Carry their letters, as many at once as you like: every one you hand over ties a pennant to
  your bed, and whoever reads it marks a lost button on your map.
- **Plenty that nobody asks you to do.** 24 lost buttons that buy the bed a bigger sheet, felt tyres,
  springs and an eiderdown; four bedpost lamps that fill in the map; 20 places to find. The logbook
  beside the map keeps count, and the night is saved as you go.

| Key | |
| --- | --- |
| W A S D, mouse | walk, or pedal and steer; look around |
| Space | jump and glide on foot; hold on the bed to raise the sail |
| Shift | tiptoe |
| E, F, Q | do things, hum to her, whistle for the bed |
| 1, 2 | follow the quiet way or the quick way |
| M, Esc, N | map, pause, sound |

## Where things are

| Folder | What it does |
| --- | --- |
| `game/src/main.js` | opens the page and runs the frame loop |
| `game/src/giant/` | her body written as land, her breathing, how restless she is |
| `game/src/world/` | terrain, roads, plants, landmarks, sky, and the evening getting darker |
| `game/src/actors/` | the warden, the sail-bed, the sheep, the villagers |
| `game/src/route/` | the planner for the quiet and quick ways, and the lights that show them |
| `game/src/troubles/` | the five troubles and the long sigh |
| `game/src/errands/`, `game/src/finds/` | the night post; lost buttons and bedpost lamps |
| `game/src/play/` | the rules of the night, camera, input, saving |
| `game/src/ui/`, `game/src/audio/` | interface, paper map and logbook; every sound, made in code |
| `tools/capture.mjs` | drives the game in Chrome to take `screenshots/` and run play-tests |

Everything in the world, sounds included, is made in code: no model, image or audio files. The one
library is [three.js](https://threejs.org) (MIT), copied into `game/vendor/`. The game is MIT too.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
