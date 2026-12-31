# Some closed ground can still be entered

Fire and poison ask one thing of you: leave. After that the ground is dead, and nobody has a reason to look at it again. So some of the far zones are taken by something you can go in among, at a price: Brindles, which hunt whoever they notice, and frost, which spares whoever comes dressed for it. That makes closed ground a place to steal from, hide in or lead a hunter through.

The near zones only ever get fire or poison, so the arena still shrinks for certain. Before a near zone closes, the far one behind it goes the same way, because whoever was in there could no longer get out.

## Consequences

- `takenAt` says whether something has a piece of ground, `hazardAt` whether it kills whoever stays, and `doomedAt` whether to keep away from it by default. Things are only destroyed by what is deadly.
- Rivals avoid all of it unless `braves` says otherwise, by the same rules for every kind. Give a new kind its price there, rather than an exception where rivals choose where to go.
- What takes each zone is saved with the run, because it can change.
- The border has to be readable in the world (0001): bones, a path and beasts that turn back, or white ground and breath that shows.
