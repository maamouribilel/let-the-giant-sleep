# Let the Giant Sleep

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/maamouribilel/let-the-giant-sleep/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/maamouribilel/let-the-giant-sleep/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

She is the whole world, over a kilometre of her, and she is having a bad night. You are Pim, the night warden, and
the open world you look after is a giant asleep under a patchwork quilt of fields: the map is her
portrait. Cross her on foot or in a brass bed with a sheet for a sail, driven by her own breath, and
settle the five things that are troubling her. Wake her, and the map moves.

![Pim on foot beside the sail-bed, three ways lit up toward the giant's sleeping face, and her hand in the air, about to come down on a road](screenshots/1-cover.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser with WebGL 2. There is nothing to install or
build: Node 22 or newer runs the little server, and `game/` is plain static files that work offline.

## How it plays

- **Three ways to anywhere, each with its price.** The quiet way keeps to felt roads and quilt. The
  quick way cuts across bare skin, and she feels it. Or let her itch and ride there on the back of her
  hand. Every way says what it takes, in time and in sleep, and what you would find along it.
- **Face to face.** Halfway through a ride her hand stops before her own sleeping face. Hum to her until
  the moon is full, let go in time, and she sleeps a moon deeper.
- **Look, and you know it.** Rest your eyes on a far landmark or a lost button for a moment, and it is
  named, flagged with how far off it is, and on your map for good.
- **Her hand is part of the land.** Make too much noise and she reaches for the itch: her arm comes
  down somewhere else, shuts the road under it and opens the one it lay on. There are seven places
  where it rests, and the planner, the map and the trails follow it at once.
- **Five moons of sleep.** A reach costs her one, a ride on her hand two, and the hall clock one every
  hour, unless you have settled something since it last struck. Settle a trouble and she sleeps a moon
  deeper. With none left she turns over, and you are back in the village.
- **Her breath is the wind.** Out for five seconds, away from her mouth; in again, back toward it.
  Raise the sheet when it runs your way and the bed flies along; the dial shows when it turns.
- **Five troubles, in any order.** Warm milk to carry without spilling, a dandelion under her nose, a
  slipped quilt to haul back over her toes, five sheep she has lost count of, three alarm clocks down
  her ear. Each one settled makes the evening an hour darker and lights its charm on the great mobile
  over her bed, and the last sends you up into the sky.
- **The night post.** Seven people are still up, and each has written to somebody on the far side of
  her, who writes back. Whoever reads a letter shows you two lost buttons on your map.
- **Plenty that nobody asks you to do.** 60 lost buttons that buy eight things, from a bigger sheet to a
  nightcap for the clock; four bedposts to go up, each lighting a quarter of the map and good for a long
  glide down under a dandelion seed; 40 places to find. The night is saved as you go.

| Key | |
| --- | --- |
| W A S D, mouse | walk, or pedal and steer; look around |
| Space | jump, and hold it to glide under a dandelion seed; on the bed, hold it to raise the sail |
| Shift | tiptoe; on the bed, hop once it has springs |
| E, F, Q | do things, hum to her, whistle for the bed |
| 1, 2, 3 | take the quiet way, the quick way, or a ride on her hand |
| M, L, Esc, N | map, logbook, pause, sound |

## Where things are

| Folder | What it does |
| --- | --- |
| `game/src/main.js` | opens the page and runs the frame loop |
| `game/src/play/` | the rules of the night, what happened so far, where you have been, camera, input, saving |
| `game/src/giant/` | her body and her free arm written as land, the hand that shuts roads and its seven rests, humming to her, her breath, how noise stirs her, the striking clock |
| `game/src/route/` | the planner, the three ways and what each costs, the ride on her hand, the lights that show them |
| `game/src/errands/`, `game/src/finds/` | the night post; what you notice, lost buttons, places and bedpost lamps |
| `game/src/troubles/` | the five troubles, what settling one brings, and the long sigh |
| `game/src/actors/` | the warden and the dandelion seed, the sail-bed and its fittings, the sheep, the villagers |
| `game/src/world/` | terrain, roads, plants, landmarks, everything that ever fell into the bed, sky, and the evening getting darker |
| `game/src/ui/`, `game/src/audio/` | interface, paper map and logbook; every sound, made in code |
| `tools/capture.mjs` | drives the game in Chrome to take `screenshots/` and run play-tests |

Everything in the world, sounds included, is made in code: no model, image or audio files. The one
library is [three.js](https://threejs.org) (MIT), copied into `game/vendor/`. The game is MIT too.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
