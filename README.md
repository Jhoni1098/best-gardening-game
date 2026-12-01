# Petalbrook Garden — a year in the soil

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Jhoni1098/best-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Jhoni1098/best-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A complete 2D gardening game that runs in a desktop browser from static files, no network request. You are the gardener of Petalbrook: twelve beds, six crops, four seasons, one watering can, and forty days to the Harvest Festival.

## The game

- **Twelve beds, six crops** — peas, lettuce, tomatoes, sunflowers, pumpkins and carrots, each drawn through five growth stages from seed dots to ripe produce, with a moisture bar under every bed.
- **A watering can in hand** — the gardener carries it everywhere; click a thirsty bed (or press Space beside it) and the can tips, droplets falling. A bed under 25 moisture shows a blue thirst droplet and barely grows.
- **Seed and harvest inventories** — the sidebar always shows your seed pouch (counts and prices, keys 1–6) and your harvest basket (counts and value, V sells it all).
- **The season's calendar on screen** — four rows of ten days in the sidebar, the current day lit gold, past days filled in; the top bar names the season, the day and the weather.
- **Seasons matter** — tomatoes love summer, pumpkins love autumn, lettuce only spring; winter stops every crop but carrots, and a summer crop left out in winter may wilt outright.
- **Bees** — a sunflower in bloom calls a bee, and the bee makes the beds beside it grow 1.5× faster.
- **Weather** — every day rolls sunny, cloudy, rain or snow. Rain waters every bed for free; a sunny spell means a watering round every day.
- **A shop and a festival** — press B to buy seeds with coins; the year ends on day 40 at the Harvest Festival, which ranks your run by coins earned (150+ is Master Gardener).

## Seasons and crops

| Crop | Seed | Sells for | Days to ripe | Loves | Notes |
|---|---|---|---|---|---|
| Pea | 3c | 8c | 3 | Spring, Autumn | The reliable early crop |
| Lettuce | 2c | 6c | 2 | Spring | Fastest, but only in spring |
| Tomato | 5c | 14c | 4 | Summer | Best summer earner |
| Sunflower | 4c | 12c | 4 | Summer | In bloom it calls bees that boost neighbouring beds 1.5× |
| Pumpkin | 6c | 18c | 5 | Autumn | Slowest, richest, the festival crop |
| Carrot | 3c | 9c | 3 | Autumn, Winter | The only crop that grows in winter |

Out-of-season crops grow at half speed; in winter every crop but carrot stops growing and
may wilt. A bed with moisture under 25 grows at 0.15× speed, rain adds 45 moisture to
every bed, and a sunny day dries 30.

## How to play

WASD or arrow keys walk the gardener; click a bed (or press Space beside it) to plant the picked seed, water a growing crop, harvest a ripe one, or clear a wilted bed. Keys 1–6 pick a seed, Q cycles, B opens the seed shop, V sells the basket, P pauses. Sounds are synthesised (WebAudio, no files).

## Files

- `game/index.html` — the page; `game/src/main.js` boots the loop, `world.js` holds the rules, `render.js` draws everything, `input.js` reads keyboard and mouse, `sound.js` synthesises the blips, `shots.js` stages the four screenshot scenes, `config.js` holds the tuning, `random.js` the seeded generator.
- `main.ts` — the hand-in program: preflights the game and screenshots, copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `screenshots/` — four real renders of the game's own code (see above).
- `DOSSIER.md` — the full dossier: how to play, controls, what makes it fun, playtest.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no dependencies, no network.

Playtested headlessly (Chrome DevTools Protocol, `shoot.mjs`): live play — start, walk,
plant — plus the four staged screenshots, with no page errors. `main.ts` preflights the
game and screenshots and writes `dossier.json` on a local run.

## Screenshots

![Title — a spring garden at every growth stage](screenshots/1-start.jpg)
![Spring — watering a thirsty bed](screenshots/2-spring.jpg)
![Summer — ripe tomatoes and sunflowers, bees at work](screenshots/3-summer.jpg)
![Harvest Festival — the year's results](screenshots/4-festival.jpg)
