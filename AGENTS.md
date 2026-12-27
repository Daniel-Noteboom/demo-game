# Working on The Arena

A single-player survival game in the browser: plain JavaScript and Phaser 3, with no build step. [README.md](README.md) covers how it plays, the file layout and debug options.

- **Words:** use the terms in [GLOSSARY.md](GLOSSARY.md), in the game's text, code and docs.
- **Decisions:** read [docs/adr](docs/adr) before changing how the game behaves or is built. Record a new one there when it is hard to reverse and would surprise a later reader.
- **Two versions, one game:** there will be a 3D and an improved 2D version, chosen in the menu ([0004](docs/adr/0004-one-game-two-views.md)). Only 2D exists so far, in `js/view2d.js`. Rules never draw: put what a view needs in the arena's state, or call `this.view` with what happened (`struck`, `died`). Keep the arena's seeded `this.rnd` out of drawing.
- **Tuning:** numbers belong in `js/config.js`, not in the rules.
- **Tests:** run `node test/complaints.mjs rules` and `node test/crafting.mjs` for any change to the game, and all of `node test/complaints.mjs` before shipping a change to balance or rivals. A new complaint becomes a new check ([0002](docs/adr/0002-complaints-are-playtests.md)).
