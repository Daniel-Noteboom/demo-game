# The music knows only what you do

Soft music runs through the whole Games and changes with what happens: it turns uneasy when someone approaches, and there are pieces for a fight, the Cornucopia and animals taking flight. Music that follows the rules' own state (who is hunting you, and from where) would be an alarm that gives away every ambush, which is what 0001 rules out. So it follows only signs you already have: someone in plain sight walking your way, a sound you heard, a blow, birds going up.

## Consequences

- Someone who sneaks up unseen and unheard gets no music. That is meant.
- It can't tell a hunter from someone passing by, and grows uneasy for both.
- Sound effects carry information, so they are louder than the music, which also drops (`Music.duck`) for anything you should hear. Give a new sign the same treatment, through `hearFrom` where it fits.
- `js/score.js` never touches the arena's seeded chance, and nothing in the rules asks what is playing.
- The same goes for effects: you hear the feet of people in plain sight (`js/soundscape.js`), and anyone else only through `js/hearing.js`. The extra weight in the step of someone coming your way follows their direction alone, never what they have in mind, so it sounds for passers-by too.
- `tools/sound` makes the recorded files, so change the script and run it, not the MP3. The effects build on public domain (CC0) recordings only. Nothing comes from the films: no tunes, voices or lines.
