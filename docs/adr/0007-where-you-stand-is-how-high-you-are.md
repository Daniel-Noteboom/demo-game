# Where you stand is how high you are

The arena is flat to the rules: positions are x and y, and physics has no height. To let people climb the landscape we put down six crags, ovals of bare rock, and made height a matter of place: anyone inside a crag's oval is on top of it (`cragAt` in `js/crags.js`). The edge is solid, and only a leap (`t.leap`: a jump, the last heave of a climb, letting yourself down, or being knocked off) gets someone across it.

We chose this over a height for every spot, which every rule about sight, reach, walking and arrows would have to weigh, and over a level kept on each tribute, which can come to disagree with where they stand. With place alone nothing is saved, and a run saved before crags loads as it was.

A double crag is a crag on a crag: the upper one names its `base`, and `cragAt` gives the highest one you're over.

## Consequences

- Ask `beyondReach` before letting a blade, a bite or a hand touch someone. It covers trees and crags. A tree keeps you from animals, and from people unless they are strong or climb, and stand beneath it where they can see you. Arrows always reach.
- A new way to move people must go round the edge or be a leap. Setting a velocity on `t` won't get them across.
- Each crag is a trade, not a refuge: you see farther and wolves can't follow, but people can, you're seen from farther, and a hard blow near the edge throws you off. `cragger` in `test/bots.mjs` camps on one, to check that it doesn't win.
- Anyone may climb a crag. The climbing skill makes it faster and lands you on your feet, and is still the only way up a tree.

Hills came later and do slope: see [0010](0010-hills-slope.md).
