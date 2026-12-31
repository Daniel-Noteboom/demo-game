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

## A third view: full 3D

Since 2026-12-28 there is a third choice, full 3D, with the camera close over your shoulder. We considered a separate repository, and decided against it for the reasons above. It is the 3D view with another camera (`js/cameras3d.js`), so models, light and effects are shared.

It plays differently, though: you face the way you walk, where the other two have you face the pointer. So a view now brings its controls as well as its picture (`js/controls.js`). They answer two questions, which way you're steering and which way you turn to face, and are the only part of the rules that depends on the view. Anything else about playing that should differ between views belongs there. The rules still never ask which view is on.

- Given the same controls, a seed plays out the same in all three, and `test/views.mjs` checks it.
- Full 3D sees farther ahead than the others, and nothing behind you. That bends the rule that no version may tell more than another, and we accept it as what looking through a forest is like. Hiding, mist and the dark hide the same things in all three.
- Since you can't see behind you there, Tab turns you on whoever is already attacking you from close by (`js/lockon.js`). It finds nobody else, so it is no way to look for hidden people.
