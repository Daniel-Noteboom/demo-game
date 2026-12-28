# One game, drawn in 2D or 3D

The player chooses between two versions in the menu: a 3D world and an improved version of the 2D one. Both are the same game: one set of rules, rivals, physics and saves, with two ways of drawing it. We chose this over replacing 2D with 3D, and over two separate games, where every rule would have to be written and balanced twice.

Phaser keeps running the rules, physics, sound, menus and HUD in both. In 3D, three.js draws the world beneath a transparent Phaser canvas, from a tilted camera. Models are built in code, as the 2D art is, so there are still no art files and no build step.

## Consequences

- The rules never draw, and never ask which view is on. Each frame the view reads the arena's state, as the HUD already does. Moments such as a hit, a death or a fire being lit reach it as calls named for what happened, not for how it looks.
- What you can see is a rule, not a drawing choice: who is hidden, how far light reaches, and which signs show. Neither version may tell the player more than the other (see 0001).
- The two cameras show different ground, so the view turns the pointer into a point in the arena, and only the rules decide what is within reach.
- Drawing never uses the arena's seeded random numbers, so a seed plays out the same in both.
- A feature isn't finished until both versions show it. That is the price of keeping two.
- `js/view2d.js` and `js/view3d.js` offer the same public methods, and `test/views.mjs` checks it, and that a seed plays out the same in both. People, animals and arrows are invisible circles as far as the rules go, so how they are drawn can't change what they bump into.
- `?view=behind` is a trial of full 3D, not a third version: the same 3D view with another camera (`js/cameras3d.js`). A camera that turns also decides which way is ahead, so the rules ask the view for its `heading()`, as they ask where you `aim()`. It sees farther ahead than the others and nothing behind you, which bends the rule that neither may tell more, so settle that before it goes in the menu.
