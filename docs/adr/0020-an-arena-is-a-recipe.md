# An arena is a recipe

Every Games used to be held on the same kind of ground, with its five lands shuffled. Now there are several arenas, and each has to ask for a different way of playing, not only look different.

An arena is data in `js/arenas.js`: its lands and what each is like, how much grows there, its landmarks, and its weather. Rules ask what the ground is like (`landAt(point).soft`), never which arena or land it is. So a new arena is a new recipe, and a new rule works in all of them.

All arenas keep the centre, five wedges, ten zones, one cave and one cache. How the ground closes, and where rivals go and hide, rest on those.

The choice is made before the Games, or left to chance. Chance doesn't say which it drew: you see it as the plates rise. Someone's first Games are in the Wilds, where the tutorials are, unless they choose otherwise.

The seed ends in the arena's name, next to its plot's (0016). Retries and saved runs then keep it, and seeds without one are in the Wilds, as they always were.

## Consequences

- What is fixed in the Wilds may be missing elsewhere: the river, hills, mud, walls, or a pond in each wedge. Code that needs one has to ask.
- Each arena lists the plots that work there.
- Each is measured against the same target: a skilled player wins about one in four, and a careful one mostly sees the first night.
