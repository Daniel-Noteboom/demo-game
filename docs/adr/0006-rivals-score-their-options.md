# Rivals score their options, and look ahead only before a fight

Rivals used to run down a fixed list and do the first thing that applied, so two of them in the same spot always did the same. Now danger is still a fixed list, because hesitating there looks broken, and everything else is scored: need, distance and danger, shifted by personality.

Before a fight they play it forward 30 times in a small model (`js/foresight.js`). We chose a model over stepping the real arena, which is tied to sprites and far too slow to run for 23 rivals, and over a language model, which needs a server and costs money per game. Rivals who look ahead start fewer fights and win far more of them than those who compare strength.

## Consequences

- A new behaviour is one more entry in `OPTIONS` (`js/choices.js`) and its weight, not another line in `think`.
- Rivals may use only what they could have seen, as you can (see 0001). Read other people through `belief`, never their real health.
- The fight model has to follow the rules it imitates. After changing combat, run `node test/tune.mjs --fights`.
- The weights are set by hand. Tuning by self-play was tried twice, and neither result beat them on new arenas (-0.029 ± 0.026, then -0.002 ± 0.026), so single weights matter little. Test a change with `node test/tune.mjs --compare`, then check that a skilled player still wins about 1 in 4.
