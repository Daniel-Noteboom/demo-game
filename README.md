# Demo Game — The Arena

A top-down survival game inspired by the Hunger Games, built as a browser game with plain JavaScript and [Phaser 3](https://phaser.io).

**Milestone 1 (playable slice):** one day in a small arena with you and 4 AI tributes, hunger and thirst meters, one weapon (a knife), and a cannon plus sky portraits for the fallen.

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
| E | Pick up items, eat berries |
| Hold E in water | Drink |
| Esc or P | Pause (resume, How to Play, restart day, quit) |

## Weapons

| Weapon | Feel |
| --- | --- |
| Fists | Weak, always available |
| Knife | Quick and reliable |
| Spear | Longest melee reach, narrow thrust |
| Axe | Slow, heavy, wide swing, big knockback |
| Bow | Ranged; comes with 6 arrows, more in arrow bundles |

The Cornucopia holds one of each, and more are scattered around the arena. Press E on a weapon to swap; you drop the one you were holding. Weapon stats live in `WEAPONS` in `js/config.js`.

Tree canopies hide you from other tributes. Hunters (Rowan, Cole) rush the Cornucopia; hiders (Mira, Ash) run for cover.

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
- `js/arena.js`: the arena scene (world, AI, combat, survival)
- `js/hud.js`: on-screen HUD, in its own scene so the camera can zoom
- `js/menus.js`: title, How to Play, pause and end-of-day screens
- `js/ui.js`, `js/audio.js`: buttons and panels, synthesized sound effects
- `js/main.js`: boot and game config
- `vendor/phaser.min.js`: Phaser 3.90.0, vendored so there's no build step
