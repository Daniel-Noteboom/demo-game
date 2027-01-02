# Working on The Arena

A single-player survival game in the browser: plain JavaScript and Phaser 3, with no build step. [README.md](README.md) covers how it plays, the file layout and debug options.

- **Words:** use the terms in [GLOSSARY.md](GLOSSARY.md), in the game's text, code and docs.
- **Decisions:** read [docs/adr](docs/adr) before changing how the game behaves or is built. Record a new one there when it is hard to reverse and would surprise a later reader.
- **Three views, one game:** there is a 2D, a 3D and a full 3D view (3D from over your shoulder), chosen in the menu ([0004](docs/adr/0004-one-game-two-views.md)), in `js/view2d.js` and `js/view3d.js`. Show every feature in all of them. What a view changes about playing goes in its controls (`js/controls.js`), never in a check of which view is on. Rules never draw: put what a view needs in the arena's state, or call `this.view` with what happened (`struck`, `died`). Keep the arena's seeded `this.rnd` out of drawing.
- **Looks:** 3D can be drawn in two looks (`js/styles3d.js`). Build models from the shapes in `js/models.js` and they work in both; the classic look must not change.
- **Title pictures:** run `node tools/title-pictures.mjs` after changing how people, plants or the Cornucopia look, so the title screen still shows the real game.
- **One place each:** what an item does when used is in `USES` (`js/items.js`), what an animal is like in `ANIMALS` (`js/config.js`) and `INSTINCTS` (`js/animals.js`). Whatever knocks people out of what they're doing calls `interrupt` (`js/harm.js`), and whatever puts a slot of a pack on the ground calls `layDown`.
- **Tuning:** numbers belong in `js/config.js`, not in the rules.
- **Tests:** run `node test/complaints.mjs rules`, `node test/crafting.mjs` and `node test/ground.mjs` for any change to the game, `node test/views.mjs` for any change to what is drawn, `node test/tutorial.mjs` for any change to fighting, moving, crafting, items, animals, allies, closing ground, weather, sponsors or controls, `node test/hall.mjs` for any change to those or to the choices before the Games, and all of `node test/complaints.mjs` before shipping a change to balance or rivals. For a change that should leave play as it was, such as a refactoring, `node test/same.mjs` proves it. A new complaint becomes a new check ([0002](docs/adr/0002-complaints-are-playtests.md)).
