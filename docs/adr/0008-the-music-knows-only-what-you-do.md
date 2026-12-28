# The music knows only what you do

Soft music runs through the whole Games and changes with what happens: it turns uneasy when someone approaches, and there are pieces for a fight, the Cornucopia and animals taking flight. Music that follows the rules' own state (who is hunting you, and from where) would be an alarm that gives away every ambush, which is what 0001 rules out. So it follows only signs you already have: someone in plain sight walking your way, a sound you heard, a blow, birds going up.

## Consequences

- Someone who sneaks up unseen and unheard gets no music. That is meant.
- It can't tell a hunter from someone passing by, and grows uneasy for both.
- Sound effects carry information, so they are louder than the music, which also drops (`Music.duck`) for anything you should hear. Give a new sign the same treatment, through `hearFrom` where it fits.
- `js/score.js` never touches the arena's seeded chance, and nothing in the rules asks what is playing.
- Music and voice are the only recorded files. `tools/sound` makes them, so change the script and run it, not the MP3. Nothing comes from the films: no tunes, voices or lines.
