# Some Games start on a lake, and balance is part of steering

The centre isn't always the same: the seed decides whether the Cornucopia stands on open ground or on an island in a lake (`startsOnLake` in `js/lake.js`). Everything else about the arena stays, so the Careers' camp, the feast and the landmines work on both.

Falling off a beam could have been a dice roll, or a narrow path you must steer along. A roll leaves nothing to learn, and a path is unfair from above, where the keys only know eight directions. So a beam carries you along its line, and whatever you press across it goes into your balance instead. That is the same in every view and for every beam.

## Consequences

- You can pick the centre in training. That only looks for a seed with that centre (`newSeed`), so the seed alone still says what an arena is, and retries and saved runs need nothing more.
- Being on a beam follows from where you stand, as with crags (0007), with one exception to keep track of: whoever fell in swims under it (`t.swims`) until they reach a bank or climb back on (`mountBeam`).
- Ask `isWading(t)` whether someone is in the water, and `inPond(x, y)` whether a spot is wet. A beam is a wet spot, so nothing can be put down on one.
- Rivals balance by the same rules and sometimes don't notice that they sway. Nothing decides beforehand that they fall.
- Whatever moves a rival goes through `walkTo`, which finds the way over the water.
- A new kind of centre keeps `PACK_CAMP` and the pile on dry ground that people can walk to.
