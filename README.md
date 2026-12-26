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

Tree canopies hide you from other tributes. Hunters (Rowan, Cole) rush the Cornucopia; hiders (Mira, Ash) run for cover.

## Debug URL options

- `?autoplay`: skip the title screen and countdown
- `?seed=abc`: use a fixed arena layout
- `?day=60`: set the day length in seconds (default 300)
- `?debug`: show physics bodies

## Layout

- `index.html`: page shell
- `game.js`: the whole game (boot, title and arena scenes)
- `vendor/phaser.min.js`: Phaser 3.90.0, vendored so there's no build step
