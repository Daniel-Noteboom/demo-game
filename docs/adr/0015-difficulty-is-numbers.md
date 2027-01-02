# Difficulty is a few numbers, and no rule asks which mode is on

There are four modes: easy, medium, hard and extra hard. Each sets the same five numbers in `CFG` before the Games: how many lone hunters there are, how fast ground closes, how many areas have a pond, how much there is to eat, and how much blows hurt you. Rules read those as they read any other number. Medium is the game as it was tuned before there was a choice.

Daniel asked for modes that explain what they set, not for sliders, so what you read about a mode is worked out from its numbers (`factsOf` in `js/difficulty.js`) and can't drift from them.

The first four were meant to be enough, and weren't: the skilled scripted player won about as often on easy and on extra hard as on medium. More hunters also kill each other, and fewer leave more rivals alive to meet. So a mode also sets how much a blow hurts you. It is the strongest of the five, and it is told beside the others.

Nothing else about rivals changes. If they saw farther or reacted faster on the harder modes, what you learn about fighting and hiding would stop being true from one to the next, and nothing on the screen would say so.

## Consequences

- A new setting goes in every mode of `DIFFICULTIES`, in `factsOf`, and in the guide's Difficulty page. Never write `if (CFG.DIFFICULTY === ...)` in a rule.
- The mode belongs to the run: it is saved with it and stays through every retry. Tutorials always run on medium.
- The same seed is another arena on another mode, because there are other hunters and plants in it.
- At least one near zone with a pond stays open to the end on every mode (`canClose`), and the forest always keeps the pond its river runs into.
- Balance checks play on medium. After changing a mode, compare them all with `test/playtest.mjs --difficulty`.
