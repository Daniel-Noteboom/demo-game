# Demo Game — The Arena

A top-down survival game inspired by the Hunger Games, built as a browser game with plain JavaScript and [Phaser 3](https://phaser.io).

Twelve tributes (you, a four-strong Career pack, two lone hunters and five hiders) fight it out over as many days as it takes. Survive by finding food and water, gathering wood to build a shelter, and avoiding or hunting wild animals. Each day ends at nightfall; the fallen appear in the sky, and Retry Day restarts from that day's dawn.

## Play

Open `index.html` through any static web server, or play the GitHub Pages build.

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

| Control | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim |
| Click | Attack (fists, or knife once you have one) |
| E | Pick up items, eat berries; hold at a tree to gather wood |
| B | Build a shelter (6 wood) |
| Hold E by water | Drink |
| Hold Shift | Sneak |
| Esc or P | Pause (resume, How to Play, restart day, quit) |

## Survival

- **Shelter:** hold E at a tree for wood (twice as fast with an axe), then press B with 6 wood to build a lean-to. Inside it you're hard to spot and heal 3x faster. Sleep in it at nightfall for +30 health; sleeping in the open costs 20.
- **Food:** scarce. Bushes hold two handfuls and regrow slowly, so plan routes and hunt.
- **Animals:** rabbits flee and drop meat; boars charge if you get close or hit them; wolves hunt in threes and see farther at dusk, but killing one drives the others off.
- **Dawn:** each bush regrows one handful, rabbits return, and a few supplies are dropped around the arena.

## Hiding

Tree canopies and tall grass are cover. Keep still or sneak in cover and rivals only notice you up close; running or attacking gives you away. Rivals have a field of view, build up suspicion (`?`) before attacking (`!`), search where they last saw you, then give up. They use cover too.

Ponds are for drinking from the bank: you can't attack in water, and standing in it chills, slows and then hurts you.

## Weapons

| Weapon | Feel |
| --- | --- |
| Fists | Weak, always available |
| Knife | Quick and reliable |
| Spear | Longest melee reach, narrow thrust |
| Axe | Slow, heavy, wide swing, big knockback |
| Bow | Ranged; comes with 6 arrows, more in arrow bundles |

The Cornucopia holds one of each, and more are scattered around the arena. Press E on a weapon to swap; you drop the one you were holding. Weapon stats live in `WEAPONS` in `js/config.js`.

Rivals wind up before they strike, showing the area they will hit in red: step out of it, then hit back. A blade does double damage to anyone who hasn't noticed you.

## Rivals

- **Career pack:** rushes the Cornucopia, scouts in pairs by day and regroups at a campfire there at dusk. An arrow at the edge of the screen shows which way they are when they're near. Kill one and the rest fall back for a while.
- **Lone hunters:** the best fighters, and slightly faster than the rest. They arm themselves away from the Cornucopia, then patrol water and supplies.
- **Hiders:** go to ground and only come out for food and water.

## Playtests

`node test/playtest.mjs` plays full days headlessly with scripted players (idle, water camper, hider, brawler, tactician) and prints how long each lasts and who is left. Add `--deaths` for the cause of every death, `--days 3` for longer runs. Needs Playwright.

## Debug URL options

- `?autoplay`: skip the title screen and countdown
- `?seed=abc`: use a fixed arena layout
- `?day=60`: set the day length in seconds (default 300)
- `?debug`: show physics bodies
- `?howto`: open the How to Play guide directly

## Layout

All art is drawn in code on HTML canvas at startup, so there are no image files. Characters have 8-frame walk cycles and 4-frame attack swings, rendered at 2x for sharpness.

- `index.html`: page shell
- `js/config.js`: tuning values and the tribute roster
- `js/art.js`: procedural art (characters, portraits, trees, rocks, water, ground, icons)
- `js/arena.js`: the arena scene (world, tribute AI and the Career pack, combat, shelter, days and Retry Day snapshots)
- `js/animals.js`: wild animal behaviour
- `js/hud.js`: on-screen HUD, in its own scene so the camera can zoom
- `js/menus.js`: title, How to Play, pause and end-of-day screens
- `js/ui.js`, `js/audio.js`: buttons and panels, synthesized sound effects
- `js/main.js`: boot and game config
- `vendor/phaser.min.js`: Phaser 3.90.0, vendored so there's no build step
