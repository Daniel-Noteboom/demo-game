# Tutorials run in the arena

A tutorial is a lesson in the real arena scene, with the real rules and controls, rather than a scene of its own with scripted moves. What you learn is then what the game does, in every view, and a change to fighting reaches the tutorial by itself. `js/lessons.js` says what is taught and `js/tutorial.js` runs it, so a tutorial on another subject is another entry in `TUTORIALS`.

## Consequences

- The sparring partner goes through the same blows, guards and wounds as any rival. Only where they stand and what they try next comes from the tutorial (`footwork`).
- While it waits for a key the arena stands still, but its scene goes on, so the camera and the locked mouse keep working. The arena's clock leaves that time out, and time spent paused too: count in `arena.time.now`.
- Nothing is saved: not the run, only which lessons you have finished.
- What a step needs besides, such as a boar or a pond close by, is found or put out on the practice ground (`js/practice-ground.js`). The animals and items then follow their own rules, and a step nudges them only so that you needn't wait for what it teaches.
- A new weapon, item, recipe or animal needs a lesson, and `test/tutorial.mjs` plays each one to its end.
