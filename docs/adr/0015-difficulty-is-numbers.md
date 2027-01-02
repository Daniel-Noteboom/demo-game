# Difficulty is a few numbers, and no rule asks which mode is on

There are four modes: easy, medium, hard and extra hard. Each sets the same few numbers in `CFG` before the Games: how many lone hunters there are, how fast ground closes, how many areas have a pond, and how much there is to eat. Rules read those as they read any other number. Medium is the game as it was tuned before there was a choice.

Daniel asked for modes that explain what they set, not for sliders, so what you read about a mode is worked out from its numbers (`factsOf` in `js/difficulty.js`) and can't drift from them.

We left out making rivals hit harder, see farther or react faster on the harder modes. What you learn about fighting and hiding would then stop being true from one mode to the next, and nothing on the screen would show it. More hunters and less ground are things you can see and plan for.

## Consequences

- A new setting goes in every mode of `DIFFICULTIES`, in `factsOf`, and in the guide's Difficulty page. Never write `if (CFG.DIFFICULTY === ...)` in a rule.
- The mode belongs to the run: it is saved with it and stays through every retry. Tutorials always run on medium.
- The same seed is another arena on another mode, because there are other hunters and plants in it.
- At least one near zone with a pond stays open to the end on every mode (`canClose`), and the forest always keeps the pond its river runs into.
- Balance checks play on medium. After changing a mode, compare them all with `test/playtest.mjs --difficulty`.
