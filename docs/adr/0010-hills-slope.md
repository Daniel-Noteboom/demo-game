# Hills slope, and the ground under your feet is still flat to physics

[0007](0007-where-you-stand-is-how-high-you-are.md) turned down a height for every spot, because every rule about sight, reach, walking and arrows would have to weigh it. Daniel then asked for a real hill, where high ground helps in a fight. So a hill does have a height at every spot, but only as a function of place: `riseAt` in `js/hills.js`, from 0 at the foot to 1 on top. Physics stays flat, nothing is saved, and height is still never kept on a tribute.

`heightAt` joins the two: 1 on a crag, 2 on a double crag, and in between on a hillside. Tables with one value for each height, such as `CRAG_VIEW`, are read through `byHeight`, so a hilltop counts as a crag's top for how far you see and are seen.

## Consequences

- A rule about reach asks about crags (`apart`, `beyondReach`): nobody on a hillside is out of reach. A rule about sight or the strength of a blow asks for `heightAt`.
- High ground changes the damage of every blow and arrow, by everyone and against everyone, animals too. There is no chance in it (see [0005](0005-fights-are-read-not-rolled.md)).
- The views turn `riseAt` into a slope. Whatever 3D lays on the ground must follow it: use `groundAt`, or `overHills` for something wide and flat.

## What you jump over

Height by place doesn't cover walls and logs: nobody stands on one, so they have no height to the rules. Each is a row of low, solid pieces (`js/hurdles.js`) that only a leap crosses. A long one is meant to cost seconds to go round, so whoever moves someone to a spot must ask `hurdleBetween` first: tributes through `wayPast`, wolves through `wolfJumps` and other animals through `roundHurdle`. Steering a step at a time, as round a tree, would leave them walking along it.
