# The Training Centre is the arena scene, and leaves a prelude

Before the Games you can visit the Training Centre, a hall to walk around in. It runs in the arena scene with the land cleared away and a hall in its place (`js/hall.js`), as a tutorial does ([0013](0013-tutorials-run-in-the-arena.md)), rather than in a scene of its own. You then walk, look and are drawn as in the Games, in every view, and the people training there are the very ones you will meet: the same seed deals them.

The hall changes nothing in the arena itself. All it leaves is a **prelude** (`js/promises.js`): a small record of who promised you what and whose skill you studied. The arena takes that with its seed, and brings it about before the gong.

## Consequences

- Games with the same seed but another prelude play out differently. So the prelude is saved with the run, and a retry of the first day keeps the promises again. Later days find what came of them in their snapshot.
- A promise starts something the arena already has, such as a pact, a debt or a grudge. Keep it that way: a rule that only works for people who visited can't be learnt in the Games.
- The visit is optional. Skipping it must leave you as likely to win, so each promise costs something, and says so where you make it.
- Training there gives no more than the choices screen does: the same points and one skill, put where you earned them. Your own picks come back for the next Games.
- On the choices screen, what would change who is in these Games is settled once you have visited. "Other Games instead" gives that up.
- Nobody can be hurt in the hall. Rivals there are moved by `js/hall-crowd.js` and never think.
