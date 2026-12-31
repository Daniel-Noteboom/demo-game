# The river is swum or gone round

One area, the forest, has a river from the arena's edge to its pond, so there is always a way round and never a bridge. A bridge would have made it a wall with a door. Swimming is what the river is for, and it goes with the speed you chose in training.

Whether an arrow hits a swimmer could have been a chance. Fights are read, not rolled (0005), so instead only the head counts: an arrow must pass within a few pixels of their middle (`arrowMeets`). Rivals aim with some spread, so they miss far more often, and a steady shot still lands.

## Consequences

- Hunters swim after someone only at speed 4 or more. The others run round, which makes the river a way to escape that you can judge by who is chasing you.
- Rivals swim to get away too. When nothing presses them, they weigh a cold swim against the walk.
- Animals hunting someone stay out of it.
- `swims` means being in deep water, in the river or the lake, with the same rules in both (`js/river.js`).
- The river is dug after everything has grown, so the rest of an arena is what its seed always gave. What stood in its way moves to the banks, and whatever asks `inPond` later keeps clear of it.
