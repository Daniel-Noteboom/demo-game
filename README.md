# Demo Game — The Arena

A survival game inspired by the Hunger Games, built as a browser game with plain JavaScript and [Phaser 3](https://phaser.io). Play it from above in 2D, or with [three.js](https://threejs.org) in 3D or full 3D, which puts the camera over your shoulder: the title screen switches between them, and the picture behind it shows the one you chose. It is the same game either way, down to the saved run.

Twenty-four tributes, two from each of twelve districts (you and your partner, a six-strong Career pack, four lone hunters and twelve others, on medium), fight it out over as many days as it takes. Survive by finding food and water, gathering wood to build a shelter, and avoiding or hunting wild animals. Each day ends at nightfall, when the fallen appear in the sky and you sleep or stay up in the dark. Retry Day restarts from that day's dawn.

Win and you're interviewed about it, live, before a full house in the Capitol: who you killed, who you trusted, how close it came. You choose what to say. Play to the Capitol, be honest or defy them, and between the two crowds that decides how you are remembered, in one of four ways. Pictures of your own Games play on the screen behind you. Retries are unlimited, but only a win without any is a **true victory**. Your run is saved in the browser at each dawn, so you can close the page and continue. Leaving in the middle of a day starts that day over and counts as a retry.

## Play

Open `index.html` through any static web server, or play the GitHub Pages build.

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

New to it? **Tutorial** on the title screen has eight sets of lessons: Attack, Moving and Hiding, Survival, Crafting, Items, Animals, Allies and Rivals, and Arena Dangers. The game stops, says what to press, and goes on once you do. You practise every weapon against a sparring partner who can't kill you, make everything there is to make, use every item down to the rarest gifts, and learn how each animal thinks. You also learn to hide, last the night, win people over and get out of a fire. Pick any lesson, in any order; your saved run is left alone.

| Control | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim |
| Click | Attack (fists, or knife once you have one) |
| Hold the click, then let go | Lock on to whoever you point at, charge, and strike |
| E | Pick up items, eat berries; hold at trees, rocks, tall grass and herbs to gather |
| 1-6 | Use what is in that pack slot |
| G + 1-6, G + Q | Drop that slot, or the weapon in your hands, at any time |
| C | Open crafting, then the key beside something to make it, or hold B for a shelter |
| Hold B | Build a shelter (6 wood) |
| Z | Sleep, once night has fallen |
| T | Hold near a tribute to offer an alliance; near your ally, tap to share supplies or hold to part ways |
| Hold E by water | Drink |
| Hold F | Stand still and bind a bleeding wound, or sneak with a hand pressed on it |
| Hold right click, or X | Guard |
| Tap Space | Roll out of the way |
| Hold Space | Run, until you tire |
| Hold Shift | Sneak |
| Q | Your weapon's heavy move |
| Tab | In full 3D: lock on to whoever is after you, or in front of you, and keep facing them |
| Hold Y | In full 3D: look all the way up and down with the mouse |
| R | Climb a crag, up or down. Climb back onto a beam from the water. Climb a tree, if you trained for it |
| V | Jump: over rocks and snares, or off a crag |
| H | Lie flat, anywhere but in water, in a tree or on a beam, and get up again |
| M | Open or close the full map |
| Esc or P | Pause (resume, How to Play, commands, restart day, quit) |

**Hints:** a line above your pack names the command that would help right now: guard or roll as a blow comes, run when you're badly hurt, eat, bandage or switch weapon by its number, craft, sneak up on someone's back. The Hints button on the title and pause screens turns them off; you still see what E would do, your progress, and warnings such as freezing water.

**Commands:** the Commands button on the pause screen lists every command.

The words used here and in the code are in [GLOSSARY.md](GLOSSARY.md); the reasons behind some choices are in `docs/adr`.

In full 3D the mouse turns the camera instead (up and down only slightly, unless you hold Y), W walks where it looks, and you face the way you walk. A blow, an arrow or a guard goes where the dot in the middle of the screen is, whichever way you were facing. Leave the mouse alone while you walk and the camera swings round behind you, so A and D steer. Esc gives the pointer back and pauses. Tab locks on to the nearest person or animal after you (the game reminds you when one you've seen, heard or been hit by is behind you), or else to whoever is in front of you. The camera stays on them and you keep facing them, walking or running, so you can circle, back off, guard and strike. Running sideways you lose 15% of your speed, and backwards 25%, so to get away you still have to turn your back: Tab again or a flick of the mouse lets go. If you turn back on a chaser with S instead, your blows go at them. How fast the mouse turns is set on the pause screen and under Settings on the title screen.

## Difficulty

Chosen on the screen before the Games, and kept until they end, retries included. The rules, and how well rivals fight, are the same on all four. The numbers are `DIFFICULTIES` in `js/config.js`.

| | Easy | Medium | Hard | Extra hard |
| --- | --- | --- | --- | --- |
| Hunters, of 23 rivals | 7 | 10 | 12 | 14 |
| Only the centre and one pond left by | Day 6 | Day 5 | Day 4 | Day 3 |
| Areas with a pond, of five | 5 | 5 | 4 | 3 |
| Berry bushes, rabbits and bottles lying about | 50% more | Usual | 25% fewer | Half |
| A blow, arrow or bite does you | Half the harm | Full harm | 25% more | 50% more |

## Training

New Games open on one screen with every choice, showing what is picked and how long a weapon takes you to pull. You can enter the arena straight from it, hear everyone's scores, or learn more in the guide. You share twelve points between strength, speed, stealth and hearing (1 to 5 each, 3 is ordinary), pick one skill, and decide what to show the judges. You also choose to play as a girl or a boy, here or on the title screen. Your partner from home is the other, and nothing else about playing changes. Every rival has their own mix, dealt anew each Games (`js/cast.js`), but you only hear their scores, and some hold back.

| Ability | Effect |
| --- | --- |
| Strength | 10% more or less melee damage, and pulling a weapon from the pile 15% faster or slower, per point. At 4 you can strike someone up a tree from beneath |
| Speed | 3.5% faster, and a 12% longer run, per point |
| Stealth | Spotted from 10% less far per point |
| Hearing | You hear, and rivals hear you, from 20% farther per point. Every rival's hearing is rolled anew each Games |
| Climbing | Takes a moment of standing still. A blow that comes while you're climbing may miss: 10% likely at the first foothold, 90% at the last. Wait up a tree, hidden and out of reach of animals. Arrows and fire still reach you, and so does the blade of anyone who climbs or has strength 4 or more, once they're close enough beneath to see you. You can't strike back or do anything else with your hands. You also climb crags in half the time and land on your feet |
| Snares | Set in half the time, keep six, and they hold twice as long. Rivals with this skill keep two set, others one |
| Healing | Heal faster, bind in half the time, medicine heals double, and you can tell nightlock |
| Fire | Smoke after 15 seconds instead of 5, fire work in half the time, half the burns |
| Quick hands | Pull a weapon from the pile in 0.5 seconds instead of 1.25, as fast as a hunter, and gather in half the time |

Careers go for high scorers first and look farther for them. A high score is also a head start with sponsors.

### The Training Centre

From the choices you can first visit the Training Centre, where the tributes of these very Games are training. You have three minutes, and can leave by the door at any time. Stand still and look at someone at a station for 3 seconds to learn their best skill, which then shows under their name in the arena. Press T near someone to talk. Time stands still while you do, and each offer says what it gives and what it costs. Three talks can lead to something:

| Promise | What it gives | What it costs |
| --- | --- | --- |
| Ally | Your partner runs with you from the gong, or a stranger skips the Cornucopia and waits at your pond on day 1 | It is your one alliance. A partner trusts you less to begin with |
| Owes you | They won't attack you, and help you once | You start with 20 less food and water |
| Enemy | 15 more favor with sponsors | They come looking for you by day |
| Truce | The Careers leave you alone until nightfall on day 1 | From then on they want you first. Hurting one ends it |
| Bluff | The Careers look less far for you, all Games long | 10 less favor with sponsors |

Nobody leaves their band for you, and apart from your partner and the shy, people only join someone they saw do well at a station. A truce takes a Career who saw you do well, and a bluff one who saw you do badly.

Press E at any of the ten stations to train there yourself, for up to half a minute. Sparring teaches strength, the run speed, camouflage stealth and listening hearing: doing well gives 2 points and doing fairly 1. Those are the last 4 of your 12, so a visit never makes you stronger than the choices screen does, and points you don't earn go back to your own picks. Climbing, snares, plants, fire and quick hands teach that skill, and archery is only for show. Whoever is near enough sees how you do. If a Career sees you do well, all of them look farther for you. When you leave, or your time is up, the Gamemakers offer you a private session. Everyone else goes, and you show them one station of your choice. How well you do is your score, from 3 to 9, in place of the one you'd choose on the screen. From 7 you can also shoot at the glass in the Head Gamemaker's hand, with one arrow: 11 if it breaks, 12 through the middle, and 5 if you miss. Then you hear everybody's scores.

You come back to the choices with what you were promised, for the same Games.

## Survival

- **Shelter:** hold E at a tree for wood (twice as fast with an axe), then hold B for 3 seconds with 6 wood to build a lean-to. Inside it you're hard to spot and heal 3x faster. Sleeping in it heals 30 health; sleeping in the open costs 20.
- **Night:** sleep if nobody hunting is close (the better hidden you are, the closer they can pass), or stay up for a minute of dark. You see only a few steps, and so do they. Most rivals sleep, so it's the time to rob, slip away or strike, but half the Careers hunt by torchlight. A fire keeps you warm and lights you up. Stay up all night and you tire sooner the next day. Press Z to sleep at any point: half a night costs or heals half as much. Tuning is under `the night` in `js/config.js`.
- **Food:** scarce. Bushes hold two handfuls and regrow slowly, so plan routes and hunt.
- **Animals:** rabbits flee and drop meat; boars snort and paw the ground from 150 px, settle if you back away, and charge if you run, hit them or come within 90; a boar or wolf crouches, then goes in a straight line you can step off; wolves hunt in threes and see farther at dusk, but killing one drives the others off.
- **The dead:** a body lies for 40 seconds with its pack on, then a hovercraft lifts it away and leaves what nobody took. Up close you see who it was. Searching takes 2.5 seconds on your knees, for you and for rivals: the greedy come, and the careful only when they're starving.
- **Dawn:** each bush regrows one handful, rabbits and a few herbs return, and grass that wasn't stripped bare thickens again.

## Pack and crafting

You carry six slots. Each box shows what the thing in it does for you, in a word or a number, and its colour says what kind of thing it is: food, water, medicine, weapon, trap, gear or material. Food takes a slot each, a spare weapon takes one, and you need only one bottle, refilled at any pond. Gather wood from trees, stone from rocks, fibre from tall grass (stripped grass hides no one), herbs from plants, and hide from boars and wolves.

By hand you can make a bandage, a snare, a stone knife, a campfire, a net, a sling, or arrows for a bow. Beside a lit campfire you can also make cooked meat, salve, a wooden spear, a hide cloak and a burning branch. Using something from the pack takes 0.8 seconds at a walk, and a bandage 1.5 standing still; running, attacking or being hit stops it and nothing is spent. Rivals need the same time, and you can see what is in their hands. Standing still is part of the price of making things: moving, attacking or being hit stops the work, at no cost.

A campfire smokes after 5 seconds, and one party of hunters comes to look. Snares catch rabbits by berry bushes and hold a rival for a moment, unless they saw you set it.

## Hearing

Rivals hear as well as see. Ordinary ears pick up walking from 140 px, chopping and building from 180, running from 280 and fighting from 340; sneaking and standing still are silent. Close by they're certain to hear, and it gets less likely with distance. A rival who hears you turns to look, and a hunter comes to check. Sleep, venom, and their own running dull it. You hear by the same rules: ripples beside you point roughly toward what you can't see, which matters most at night. Nobody walks right up to you unheard unless they sneak: within earshot, the steps of someone coming your way need no luck to hear. Once you know someone is about you can follow their steps by ear, even over your own running. Tuning is under `hearing` in `js/config.js`.

Someone winded pants loud enough to hear from 80 px, however still they keep. About twenty trees hold a roost, others each day: run or fight beneath one and the flock goes up, heard from 500 px, and settles again after 40 seconds. You also hear your own steps and breath, birds by day and insects by night. Steps sound of what is underfoot (grass, forest floor, rock, mud or water), running into a pond is a plunge, and the feet of others come from their side, whether you see them or only hear them. Someone coming your way treads heavier, louder the nearer they are, and your own feet and the music drop so that you notice. Someone who sneaks gives you nothing.

Soft music runs beneath it all and follows what is going on: calm by day, sparse at night, uneasy when someone comes your way or you hear them, hurried when birds and animals take flight, and its own pieces for a fight and the Cornucopia. A fight grows fiercer when you're badly hurt or more than one is on you. It knows only what you can see and hear, so nobody sneaking up on you is given away. It drops when there is something to listen for. A Gamemaker's voice counts down to the gong, calls the feast, and reads the districts of the fallen. Tributes speak what they say to you, each in a voice of their own and from where they stand. The Training Centre hums with voices and weapons instead of music, and falls silent for your private session. Everyone there, the trainers and the Head Gamemaker too, speaks the words you read. Music, effects and voices each have a slider, on the pause screen and under Settings on the title screen.

The pieces are listed under `MUSIC` in `js/config.js`, and the recorded effects under `EFFECTS`. The files in `sound/` are made by the scripts in `tools/sound`: original music, synthetic voices ([Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0), and effects layered from [public domain recordings](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds) by Kenney, Ben Burnes and others.

## Tracker jackers

Three trees, different ones every Games, hold a tracker jacker nest. You hear a hum when you're near. Climbing the tree brings the nest down; chopping it or running beneath it might, and so does an arrow, on whoever happens to be there. The swarm chases the nearest tribute for ten seconds, faster than you walk but slower than you run, and stays away from water and fires. Venom slows you and makes the ground sway until it wears off or you use a bandage or salve. Most rivals have spotted each nest and avoid it. The rest haven't.

## Weather, footprints and mockingjays

- **Rain** falls on about half the days, never during the bloodbath. Sounds carry half as far, and blood and footprints wash away in seconds. **Mist** hangs over some mornings and cuts sight almost in half, yours too.
- **Footprints:** the marsh, sand, the banks of ponds, and everywhere for a while after rain. Hunters who lose you follow fresh ones, as they do blood. Sneaking and wading leave none. They stay for over a minute, and grass never hides them from you. Hunters trust only those of the last few seconds.
- **Mockingjays:** six of them repeat running, work and fighting a few seconds later, from their own tree. Rivals take the echo for the real thing, so you can use it to lead them off. Yours comes with a whistle. Running beneath one startles it to another tree.

When weather comes is `WEATHER` in `js/config.js`, and it follows the seed.

## Arenas

Before the Games you choose the arena, or leave it to chance, which doesn't say which it picked. Your first Games are in the Wilds. Retries and saved runs keep the arena, because the seed ends in it (`1767312000000~badlands`). To try one, open the game with `?arena=wilds`, `badlands` or `clock`.

- **The Wilds:** five lands in a new order every Games, described under "The land".
- **The Badlands:** sand, red rock and only three springs, whatever the difficulty. On the open flats you are spotted from 20% farther and every step shows. The tableland is bare rock, which keeps no footprints, with most of the crags and the cave. The wash, a dry creek, has most of the trees, berries and herbs. There is no river, marsh or hill.
- **The Clock:** a strand of sand round the centre with a pool in each wedge, and jungle beyond it with nearly all the wood and food. Every 37 seconds a bell tolls, and ten seconds later the next wedge clockwise is struck, from the strand to the rim: with fire, poison, Brindles or frost, or with nothing. Each wedge keeps its own for the whole Games, and the map shows what you have seen. It passes after 24 seconds and leaves shelters and trees standing. The hand stands still at night and carries on in the morning.
- **The pools:** in the Clock each is full for a minute after its hour has passed, and dry until the next time round. All are full until the second hour is over, and again once only two near zones are left, when the hours stop. The lake round the Cornucopia is salt. The ground closes as fast as in the next harder mode.
- **The heat:** in the Badlands everyone gets thirsty twice as fast around noon, from 42% to 66% of the day, except in the shade: under a tree, in the cave or a shelter, or close by a crag or rock. Most rivals sit it out. The Careers don't.

What each arena is made of is in `js/arenas.js`, the heat is in `js/heat.js` and the hours are in `js/hours.js`. Their tuning is under `the midday heat` and `the hours of the Clock` in `js/config.js`.

## Surprise plots

Before the Games you choose standard Games, or a surprise plot: something the Gamemakers have planned, which shows a little on day 1 and grows from then on. Nobody says which one you got. Retries and saved runs keep it, because the seed ends in it (`1767312000000~storm`). To try one, open the game with `?plot=flood`, `storm`, `drought` or `snow`. In the Badlands it is always the storm, because a drought on top of three springs was far too hard, and the Clock has none.

- **High water:** water trickles out of a pond on the evening of day 1, and by the morning of day 2 it is a second river that cuts the arena in two, passing the Cornucopia. It rises until day 4, and each afternoon the edges show where it will stand tomorrow. Bushes and herbs under it drown, and every night it takes the camps, snares and mines that lie too low. Nothing goes round it: rivals who swim badly stay on their side.
- **The storm:** the wind gets up on day 1, and the storm blows through days 2 and 3 and the night between, except for one still moment. Nobody hears or sees far, arrows drift, no fire burns outside the cave, rain fills bottles, and most rivals sit it out. **Lightning** goes for metal, carried or lying about, and a heap draws it far more than single pieces do. The air crackles for two and a half seconds first, so you can drop yours and run, or lay metal by someone's camp. Only the cave and the Cornucopia are safe. What is metal is `METAL` in `js/config.js`.
- **The drought:** it never rains, and the ponds and the river stand low from the start, in rings of cracked mud. By day 3 they are dry beds you can walk over, and the only water is in the middle: the lake, or else a spring that wells up by the Cornucopia on day 2. Sponsors send none. Everyone has to come there, where the Careers live.
- **First snow:** breath shows from the evening of day 1. On day 2 snow lies everywhere, no more berries grow than hang there already, and every step shows, and hunters trust footprints for longer, until more snow falls and covers them. By day 3 all the water is ice you can walk over. Eating snow (hold E anywhere) chills you, while melting it at a fire doesn't, and fills a bottle. Without a hide cloak the cold slows you and your healing away from a fire or shelter, and a night in the open costs half as much again.

## Nightlock

Four bushes, different ones every Games, are nightlock: the berries are nearly black where good ones are red, and rabbits stay away. One handful costs about 54 health over 12 seconds unless you use a bandage or salve; two kill. Anyone who knows healing can tell, and so can an ally of yours who does. One rival in five can't.

## Going down

After the bloodbath, a tribute's killing blow has a 40% chance of only putting someone down, disarmed and able to do no more than crawl for 12 seconds. One more blow ends it. Outside the Careers, about a third of rivals walk away instead. Left alone, they get back up with almost nothing left. You can finish a downed rival, take their things (E), hold T to help them up as an ally, or leave them. You go down by the same rules.

## The land

Training lets you pick where the Cornucopia stands, or leave it to chance. Then it is on an island in a lake in about two Games of five, and the plates are out on its shore. Eight beams cross the water. Running over one is the fastest way to the weapons, but it makes you sway: press against the way you lean, slow down, or fall in. A blow or a collision can put you in as well. Swimming is slow and cold, you can't fight, and you get out at a bank, or back onto a beam: swim up to it, press R and keep still for a second, or half that with the climbing skill. Any blow breaks your grip. Rivals cross by the same rules, fall in too, and climb back on when the bank is far.

A river winds through the forest to its pond, too deep to stand in and with no bridge. Swim it, or go round by the pond. Swimming goes with your speed: about 3 seconds across for the ordinary, 2 for the fastest, less with Space. You can't fight in the water and the cold hurts after 3 seconds, but only your head shows, so arrows hit about a third as often. Hunters swim after you only if their speed is 4 or more. The others run round, and wolves and boars stop at the bank. The current carries you slowly towards the pond. All of this holds in the lake too, except the current.

Five biomes surround the centre, one per wedge, in an order set by the seed.

| Biome | Rule | Good for |
| --- | --- | --- |
| Forest | You are spotted from less far | Wood |
| Hills | You see farther, and are spotted from farther | Stone, and a cave: rock on three sides, one way in from the south. It hides you and a fire's smoke, keeps out the cold, and nothing can shove you out |
| Marsh | Mud slows everyone | Herbs, tall grass |
| Meadow | Wolves come at dusk | Berries, rabbits |
| Ruins | Walls block sight and arrows | Loot, and a supply cache that opens once |

The best ground is mostly in the far zones, where each stretch of closing starts.

### Crags and jumping

Six crags stand above the land: two in the hills, one in each other biome, each with something useful on top. Anyone can climb one, which takes 1.6 seconds of standing still, and any blow meanwhile breaks your grip.

- **Double crags:** the first in the hills and the one in the meadow have a second crag on top of the first, with a ledge between. Climb twice.
- **The view:** a crag widens your view by a quarter, and the top of a double one by 60%. In the hills that comes on top of the wider view you already have. People, smoke and land show on your map from much farther, out to 750 px, or 1150 from a double top. The map keeps people and smoke for 25 seconds after you last saw them. Cover, trees and higher rock hide people from you.
- **Lying flat** (H) takes 0.8 seconds, and getting up takes 1. You can do it on any dry ground. You're spotted from about half as far, or a third on high ground, but can do nothing else. It doesn't fool anyone looking down at you from higher up, or already chasing you, and tall grass still hides you better. Rivals with no cover in reach lie flat to hide.
- **On top** you are spotted from 30% farther, or 50% from a double top. Wolves and boars can't follow. Blades don't reach between levels, but arrows do, and people can climb after you. If you wait for them at the edge, they go round to the other side.
- **Coming down:** R lets you down safely. V leaps off, which is faster, heard, and leaves you off balance unless you know climbing. A spear, an axe or a shove near the edge knocks you off, for 12 damage.
- **V on the ground** jumps the way you're going, over rocks and snares, and farther at a run. It costs 12 stamina. You can neither climb up nor jump on a hurt leg.

Rivals do all of this by the same rules, and hunters outside the Career pack climb a crag or hill now and then to keep watch, lying flat. The code is in `js/crags.js`; tuning is the `CRAG_` and `JUMP_` settings in `js/config.js`, and how many stand where is in `js/arenas.js`.

### Hills, and things to jump over

- **Hills:** one in the hills and one in the meadow, where there is room, and always at least one. You walk up, 15% slower where it is steepest. From the top you see as far as from a crag, are spotted from as far, and can lie flat. A hill hides people on its far side.
- **High ground:** blows and arrows from well above hit 25% harder, and from well below 20% softer. It counts for everyone, also for arrows shot from a crag. Rivals work their way uphill as they circle.
- **Walls and fallen trees to jump:** two broken walls in the ruins, about 350 to 470 px long, and a great fallen tree in the forest and another in the meadow. Going round one takes a second or more, often two or three, and V takes you straight over. Rivals jump them even at a walk. So do wolves, which then need a third of a second to find their feet. Boars and Brindles have to go round, and so do those with a hurt leg or no breath left.
- **Smaller ones:** two low walls and three fallen columns in the ruins, and a log in the forest and the marsh. Rivals on the run jump these. None of them stops sight or arrows.

The code is in `js/hills.js` and `js/hurdles.js`; tuning is the `HILL_` settings in `js/config.js`, and how many there are is in `js/arenas.js`.

## The show

- **Gamemakers:** after 30 quiet seconds by day, they close ground or release a wolf pack near whoever has gone longest without anything worth watching. They leave the first quarter and the last third of the day alone, but the arena closes on schedule however busy it is (see The closing arena).
- **Fights that find you:** after 20 calm seconds of yours, by day, the Gamemakers may drive two rivals, or a rival and a band, into a fight about 560 px from you: out of sight, but you hear the steel and which way it is. Never the Careers, at most once a day, in place of that day's wolves, and it counts toward the three deaths a day that rivals cause each other, so nobody extra dies. Walk in on them before it starts and it's off. Rob the winner, save the loser, who then owes you, or slip away. The code is in `js/staged-fights.js`; tuning is the `STAGED_` settings.
- **Hiding out:** whoever spends two thirds of a day's light within 400 px of one spot has that ground closed on them, far zone and near zone alike. Where it can't close, at the centre or the last pond, wolves come instead. Time carries over from one day to the next, and time away undoes it second for second, so a trip for water won't do: move camp. Stepping over the line into the next zone buys half as long. It never happens late in the day. Rivals live by the same rule and mostly move on in the morning, leaving their shelters behind; only whoever holds the Cornucopia and your waiting partner are left alone. The code is in `js/hideouts.js`; tuning is the `STAY_` settings.
- **Sponsors:** fights, kills, robbing a sleeper, raiding the Careers' supplies, bringing down a boar or wolf and shaking off a hunter all win favor, and so do mercy, rescues and paying a debt. Once you have enough, a sponsor sends what you need when you need it, at most once a day, and it costs more each day. The parachute chimes as it falls and hunters come to look. Rivals get gifts too, and you can take theirs.
- **What wins them:** the bar under the day shows your favor and names whatever just raised it. It is full once you have what help costs today, and the line below says when help will come. The guide's "Sponsors" page lists what each deed is worth.
- **Rare gifts:** every day, around midday, one falls on a golden parachute to somebody, you or a rival. Whoever has twice the favor has twice the chance. It costs no favor and never replaces help. Bells tell everyone which way it fell, and whoever reaches it first has it. It is one of the five below, the kind sent least so far. Only you are sent binoculars.
- **Body armor:** worn as soon as you carry it. Each of its four plates takes one blow to the body and breaks. Legs stay open, so spears and blows from behind get through. You run slower and tire sooner.
- **Night glasses:** press their number after dark to see far. Any flame close by blinds you. Two green glints give away whoever wears them.
- **Camouflage paint:** press its number, then lie still anywhere and you are as hidden as in tall grass. Ponds wash it off at once, rain and running bit by bit.
- **Binoculars:** press their number to look through them, also from up a tree or a crag. Whoever is hiding in trees or grass the way you look gets a ring and a name, and goes on your map. Shelters, the cave, walls, crags, the dark and mist still hide people. You walk at half speed and see nothing behind you, and running, fighting, working or being hit puts them down. Seen from above, the view moves ahead of you; in full 3D it magnifies.
- **The feast:** once, when eight are left, weapons and supplies are laid out at the Cornucopia with 30 seconds' notice. Fighters and the desperate will come.

- **Landmines:** not a gift. After the bloodbath, three of the starting plates still blink red. Digging one up takes 5 seconds in the open, burying it 3, and 3 seconds later it kills whoever steps on it, you included. Rivals from District 3 and the most patient do the same, near their shelter or a pond. Theirs tick when you are close, and show a small red light.

The code is in `js/show.js`, `js/wearing.js` and `js/mines.js`; tuning is under `the show`, `worn` and `landmines` in `js/config.js`.

## The closing arena

The arena is five wedges, each with a pond unless the difficulty says otherwise, and each split into a far and a near zone. Zones close for good, faster as the days pass. On medium it is one on day 1, two on day 2, then three a day, each far zone before the near one behind it. By day 5 only the centre and one last pond are open. A day's closings start early when it's quiet and on time when it isn't, and ground closed on someone hiding out counts. The schedule is `CLOSED_AFTER`, one for each difficulty, in `js/config.js`. The Gamemakers choose where (see The show). Nobody announces them. About 10 seconds before, if you're near, animals bolt, birds break from the rim, the ground rumbles and a haze builds; then something sweeps in from the edge, slower than you walk: fire, poison, frost or beasts.

### Fire and poison

Fire kills in seconds. Poison builds up, so a short dash is survivable and shakes off pursuers. Rivals and animals clear out of a closing zone, and a shelter caught in one is lost. Times and damage are the `CLOSE_`, `FIRE_` and `POISON_` settings in `js/config.js`.

### Brindles

Two of the far zones, in the forest, the hills or the ruins, go to beasts instead. Three Brindles come in from the rim, laughing, and the ground is theirs from then on. Bones and a trodden path show where it begins.

- **They keep to it.** Their collars turn them back at the edge, but a chase carries them 60 to 160 px past it, different each time. Whoever stands near the edge has one pacing along beside them.
- **They are faster than you.** Run for the edge, not for a head start. Up a tree or a crag they can't reach you, though they circle beneath. Sneaking cuts how far they notice you by more than half, and running or fighting brings them from farther off.
- **A weapon falls on their ground** as bait, once, by parachute. Your shelter and whatever else was there stay too, but you can't sleep while any of them lives.
- **Raw meat** keeps them busy for five seconds a piece, and they notice nobody while they eat.
- **Hurt one** from outside and it comes for you, collar or not, as far as an arrow does full damage. The others eat what it leaves. Those killed are replaced at dawn, and none of it wins favor.
- **Rivals** stay out unless they are greedy or starving and see something worth having. The bold follow you in, and get bitten as hard as you do.

When the near zone in front of them closes, the same fire or poison takes their ground first. The code is in `js/brindles.js`; tuning is the `BRINDLE_` settings and `ANIMALS.brindle` in `js/config.js`.

### Frost

One far zone, the meadow or the hills, freezes. You see your breath and hear ice crack, then white creeps in over the grass.

- **It builds up.** At first it only slows you. After 8 seconds you lose 6 health a second, and are 40% slower until you warm up again.
- **A hide cloak** lets in only a quarter of it. A campfire, a shelter or the cave keeps all of it out.
- **Bait falls there too**, a weapon, as it does on the Brindles' ground. Berries are lost for good, but wood, stone and fibre can still be gathered.
- **Everyone leaves footprints**, unless they sneak.
- **A shelter lasts one night.** Without one, a cloak brings you through at the price of a cold night, and nobody else wakes up.
- **Rivals** treat it like poison, unless they wear a cloak. Then they follow you in, and go for the bait if they are greedy or starving.

The code is in `js/cold.js`, and the bait in `js/bait.js`; tuning is the `FROST_`, `CHILL_` and `DARE_` settings in `js/config.js`.

## Map

The corner map shows you (the arrow, pointing where you aim), your shelter, ponds, trees, tall grass and the Cornucopia. Press M for the full-size map; the Games keep running while it is open. It starts dark and fills in where you have been. Closed ground is marked only once you have seen it, and rivals show only where you last saw them from a crag, for 25 seconds. While your shelter is out of view, an arrow at the edge of the screen points to it.

## Hiding

Tree canopies and tall grass are cover. Keep still or sneak in cover and rivals only notice you up close; running or attacking gives you away. Rivals have a field of view and build up suspicion before attacking. Someone who half sees you starts, stops and stares for 0.6 seconds before they're sure. Freeze in cover and they may let it go; run and they won't. No mark appears over them, and at arm's length they don't hesitate. They search where they last saw you, then give up. They use cover too.

Ponds are for drinking from the bank: you can't attack in water, and standing in it chills, slows and then hurts you.

## Allies

You can have one ally at a time, from anyone outside the Career pack who isn't already in a band. Sneak up on them and they hesitate for a few seconds; hold T nearby to offer a pact. It costs 20 hunger and thirst, and lone hunters want to see a weapon. Your partner from home joins for free. Hit someone's attacker and they'll join you for free. Anyone you've hurt will refuse.

Allies follow you, call out hunters, and fight if armed. Their loyalty (shown in the HUD) drains faster as the field shrinks, and rises when you share supplies or make kills together. A disloyal ally strikes when you're weak or slips off in the night with your weapon, so part ways first. Alliances end when only the two of you are left.

## Debts

Do something for someone and they owe you once: walk away from them when they are down (and don't rob them), hit whoever is attacking them, or tap T beside a stranger to feed them. Each wins a little favor, and their name turns gold. Whoever is loyal enough leaves you alone and pays it back in one of these ways:

- **Stepping in:** if they are near and armed when someone comes for you, they fight on your side for a while.
- **A warning:** they call out where a hunter is. For a meal, that makes you even.
- **Something in the night:** food from their own pack beside your shelter at dawn, and medicine too if you saved their life.
- **An alliance:** it costs nothing if they owe you.

The disloyal say nothing and may still come for you. Careers owe nobody. Drawing blood ends a debt, and near the end nobody honors one. You can owe too: a rival who spares you turns blue. Feed, save or spare them and the crowd loves it. Attack them and it costs you favor. Rivals owe each other by the same rules. The code is in `js/debts.js`; tuning is under `debts` in `js/config.js`.

## Weapons

| Weapon | Feel | Its trick | Heavy move |
| --- | --- | --- | --- |
| Fists | Weak, always available | Catch: a parry wrenches the weapon from their hand | Shove: throws them back and staggers them |
| Knife | Quick and reliable: three clean hits kill | Slip: roll clear of a blow that would have hit, and you can strike back at once, as after a parry | Lunge: a dash and a stab |
| Spear | The longest thrust, weak up close, three hits | Keep off: it thrusts from behind your guard, which stays up | Throw: hits hard from afar, then lies where it lands, always somewhere you can walk to |
| Axe | Slow, heavy, wide swing, big knockback, two hits | Hook: in place of a thrust, it drags their guard down and leaves them open for nearly a second. It does little harm by itself | Cleave: hits everyone around you |
| Bow | Ranged, three hits; comes with 6 arrows, more in arrow bundles | Pin: a full draw that hits holds them to the spot for a second, unless they wear armor | Full draw: stand still for a harder arrow that never tires |

Made weapons have the trick of the real one, and rivals use all of them. Knife holders roll more, and spear holders thrust more. Animals have nothing to catch.

Every real weapon starts at the Cornucopia. If you run instead, make your own (25% weaker, same wounds) or take one from the fallen. Pick up a second weapon and it goes in your pack; press its number to swap. Weapon stats live in `WEAPONS` in `js/config.js`.

Two more are thrown from the pack with the number of their slot, so your other weapon stays in your hand. No guard stops them, and whatever misses can be fetched, by you or by someone else. Two of each lie at the Cornucopia, and one at the feast.

- **Net:** holds whoever it lands on for 2.2 seconds, or 1.3 if they have a knife or axe to cut it with. Meanwhile they can't move, strike, guard or roll, but the first blow tears it. Time to charge a blow, or to get away. It holds animals too. You can make one from 4 fibre, and patient rivals do.
- **Throwing knives:** a belt of three that hit from up to 230 px, as straight at a run as standing still. Five hits kill, and each bleeds.

Four you have to come by:

- **Sword:** the only one lies at the Cornucopia. It parries a blow up to 0.25 seconds away (others 0.15), and strikes back twice as hard after a parry (others 50%). Three clean hits kill. Q cuts down through a guard.
- **Trident:** only ever a rare gift. Like a spear, it thrusts from behind your guard. A parry with it takes their weapon and holds them for 0.9 seconds.
- **Sling:** made from 3 fibre, it hurls the stones in your pack up to 340 px. Seven hits kill, and each staggers. A stone that hits nobody is heard where it lands, and draws hunters within 300 px to look, the guards at the Careers' supplies too. Patient rivals make one.
- **Burning branch:** lit at a campfire from 1 wood. Wolves, boars and Brindles keep 115 px away from it. It lights the ground around you at night, and shows you to everyone. It burns for a minute, three times as fast in rain, and water puts it out. What you held waits in your pack, and goes back in your hand.

The code is in `js/throwing.js`, `js/branch.js` and `js/combat.js`; tuning is `WEAPONS` and `THROWN` in `js/config.js`.

A blade does double damage to anyone who hasn't noticed you.

## Fighting

Seven things decide a fight, and rivals use all but the charge by the same rules.

- **Slash:** click. Quick and wide, landing a tenth of a second after the click, but a guard stops it. A spear stabs instead: longer and narrower.
- **Charge:** hold the click instead. After 0.25 seconds you're locked on to whoever you pointed at: the blow follows them, an arrow is aimed at where they're heading, and it hits 25% harder. Hold on and it grows to 75% harder at one second, when it also breaks a guard. Let go to strike, within 0.75 seconds of a full charge or it goes by itself. While you hold it you can't guard, roll or run, and being hurt spoils it. Rivals who see you charging strike first, or roll clear and keep out of reach until it's spent, so do it as they come in, or while they're staggered or busy. The code is in `js/aim.js`.
- **Thrust:** click while guarding. Narrow and longer, and it goes past a held guard, but it takes 0.38 seconds, so it can be parried or sidestepped.
- **Heavy move:** Q. Slower, and plain to see, but it breaks a guard. Each needs a few seconds to come back.
- **Guard:** stops 85% of a slash from the front (half with fists or a bow) and prevents its wound. Each block costs stamina, but leaves them open and you free to hit back. It does nothing against arrows or from behind, and enough blows break it.
- **Parry:** a guard raised in the last 0.15 seconds turns a slash or thrust aside, costs nothing and staggers them. Strike within a second and it's a riposte: quick, and 50% harder.
- **Roll:** Space, the way you're moving, for a little stamina. You're safe because you've moved, not because blows pass through you, and getting back up takes a quarter of a second.
- **Weight:** nobody turns or reaches full speed at once. You can only run the way you face, so breaking away from a fight means turning your back first, which takes about half a second.

Rivals wind up longer than you, showing the area they will hit in the colour of its answer: red for a slash (guard), blue for a thrust (parry or step aside), orange for a heavy move (dodge). They thrust more at someone who guards a lot.

Lone hunters come at you behind a raised guard and lower it only to strike. They and the Careers also bait you: they hold a slash back a little, and if you raise your guard it turns into a thrust, or a hook from an axe. So guard at the last moment, or step aside. Hiders do neither.

Point at someone in reach and brackets show that holding the click would lock on to them. They close in while you hold, join into a ring once you're locked on, and the ring fills as the blow charges.

Winded, you can neither guard nor dodge. Lone hunters guard most, others would rather dodge. The code is in `js/combat.js`; tuning is under `guard, parry and dodge` and `SKILLS` in `js/config.js`.

## Wounds

What hits you decides the wound, and how it lands decides how bad it is. There are no dice.

| Hit by | Solid hit | Caught running away |
| --- | --- | --- |
| Fists | Stagger | Stagger |
| Knife, arrow | Bleeding | Leg |
| Spear | Leg | Leg, for longer |
| Axe | Bleeding and stagger | Leg and stagger |
| Wolf | Bleeding | Bleeding |
| Boar | Stagger | Bleeding and stagger |

- **Graze:** the last few pixels of a swing, a spear thrust from too close, or an arrow from far off does 60% damage and leaves no wound.
- **Bleeding:** drains health, stops healing, leaves a trail and can kill. Hold F to bind it, or rest in your shelter. Held while you sneak, a hand on the wound stops the trail and binds it at half the pace. Rivals do the same as they slip out of sight.
- **Leg:** slower for a while. **Stagger:** slow and unable to strike for a moment; it breaks a wind-up.
- Rivals follow the same rules. They retreat sooner when bleeding, stop to bind once it's quiet, and can follow your blood if they're already hunting you.

Each weapon's wounds are its `solid`, `running` and `stagger` fields in `js/config.js`. Bandages and the like can call `healWounds` or `bindWound`.

## Running and hiding

After the bloodbath, you run faster than anyone, but only for five seconds, and it makes you thirsty. Run the bar empty and you're winded: slow, and unable to run until you've caught your breath. Rivals tire too, and a winded hunter gives up once you're well ahead.

To lose a hunter without spending the whole bar, get a lead, stop running inside cover, and move off the spot. They search where you vanished, then the next cover along. A chaser isn't fooled by cover within 140 px, and runners are seen from 480 px even in cover.

## Rivals

- **The bloodbath:** for the first minute the Career pack, the loners and the bold fight for what lies at the Cornucopia, and about a third of the field dies. Nobody is off limits, you included. Every weapon is wedged in the pile, and pulling one free takes 1.25 seconds of standing still with your back turned, half a second with quick hands, and less if you're strong. A ring marks the one E would take, and another fills as it comes loose; a step or a blow and you start over. Those who came to fight do it in half a second, then go for whoever is still pulling. Most of the field runs for it, sprinting off the plates as fast as you, and the four fastest outside the Career pack beat you there. Run straight for the trees and you'll likely live; dash in for a weapon and you'll often come away without one, or hurt. The cannons sound once it's over.
- **Your partner:** from your district. Before the gong you agree on a pond to meet at, and they wait in cover beside it until dusk each day, or until you come, moving on to the next pond clockwise if fire or poison takes it. Come near and you'll hear their whistle, with a golden ripple that shows where it came from. They never strike you first and join you for nothing, but an alliance with them can still sour late on.
- **The Career pack:** rushes the Cornucopia, hunts in two parties by day and regroups at a campfire there at dusk. Smoke from that fire is all that gives them away. Kill one and the rest fall back for a while. With eight tributes left, they turn on each other.
- **The Careers' supplies:** once the bloodbath is over they pile up whatever is left at the Cornucopia, live off it and add to it every morning. They eat twice what other rivals do, so without it they have to go looking for food. By day the nearest of them stays on guard: they come for anyone they see near it, chase nobody far, and go to look at smoke or noise close by. Hold E to take one thing after another, the most useful first. If three things are gone when a Career next looks, they shout, stop falling for smoke that day and post a second guard. A campfire (3 wood) or a landmine beside the pile destroys all of it for good, and they turn on whoever was guarding it. Greedy and starving rivals rob it too, and a bold one with a mine will leave it there. The code is in `js/hoard.js`.
- **The Cornucopia changes hands:** when the Careers fall apart their pile stays, and belongs to whoever takes it over: a hunter, a bold rival, a band, or you (hold B beside it for 3 seconds). Rivals who hold it do as the Careers did: one stands guard, they live off it, and sleep by a fire there. You can put things by with G and a number, and the horn keeps you out of the wind at night. Every dawn its holders are there, four more things come. In return the place draws a hunter every 35 seconds of daylight, from 500 px and 70 more for each thing on the pile. Less greedy rivals come to steal the more there is, by night too. Go more than 420 px from it and anyone can have it. The code is in `js/holding.js`; tuning is the `HOLD_` settings.
- **Bands:** four of the other district pairs stay together, and two of those take in a third. They run, hunt and camp as one until six are left.
- **Making a living:** rivals have your six slots, materials, recipes and costs. In quiet moments they gather, make bandages, snares and arrows, carve and cook at a fire, refill their bottle, and force open the ruins' cache. They guard their homes and the berry bushes with snares, so look before you eat.
- **Camps:** hiders build a shelter from about a third of the way into the day, rest there, and keep it for as long as they live; loners build one for the night. Some light a fire whose smoke you can follow. After dusk they sleep, taking turns if there's company, and the stealthiest rob other sleepers. A sleeper may hear footsteps but not sneaking: rob them, strike, or walk on. An empty shelter is yours to take.
- **Lone hunters:** four of the others on medium, one on easy and up to eight on extra hard, new ones every Games: the best fighters, and slightly faster than the rest. They patrol water and supplies.
- **Hiders:** go to ground and only come out for food and water. One without a weapon makes a stone knife.

### Word gets around

Whoever sees one of your ruses and lives won't fall for it again, and after about 6 seconds they tell whoever they travel with. A witness is the one you caught, or anyone within 340 px who was facing that way. Kill the only one and nobody learns it. They keep what they know for the rest of the Games.

| If they saw you | From then on they |
| --- | --- |
| Strike from up a tree | stop to look up into trees, and can spot you there |
| Strike from tall grass | walk wide of it, and stop to look into it |
| Strike someone by the water | look the bank over before they drink, and watch their back while they do |
| Catch someone in a snare | prod the ground, and step round the next one they come close to |
| Rob or strike a sleeper | sleep lightly: even sneaking may wake them |

The code is in `js/ruses.js`; tuning is the `RUSE_` settings.

### How they think

Danger comes first: fire, poison, an attacker, an open wound. Otherwise every option gets a score from how much it's needed, how far it is and who might be there, and the best one wins.

- **Personality:** bold, patient, greedy and loyal, each from 0 to 1 and dealt out afresh every Games. One charges in, another waits, so watch how they behave. The boldest hiders pick fights too, once armed. Learn who you're facing.
- **Memory:** they steer clear of where they saw someone dangerous, and hold a grudge against whoever hurt them or a friend. They judge you by what shows: a limp, blood, the weapon in your hand. Holding a bow keeps the timid away.
- **Looking ahead:** before a fight they play it forward 30 times in a small model, guessing at what they can't see, and compare fighting, fleeing and lying in wait. The bold go by how it usually ends, the careful by how badly it might.
- **Plans:** the patient make a weapon and lie in wait by a pond, where the grass stirs now and then. Hunters trail someone hurt from a distance and strike when they're nearly done for, busy, or asleep.
- **Together:** a pack comes at you from several sides and cuts you off if you run. A band may leave one of its own in the open as bait. Trusting loners team up, and the disloyal turn on a weak or sleeping partner.

## What you can tell

The game doesn't tell you what a tribute couldn't know. A cannon says someone died, and the faces in the sky at nightfall say who, unless you were there. Rivals carry no health bars or alert marks: a badly hurt one limps, a cut one leaves blood, a winded one stops running and pants. Names, districts and training scores show over anyone in plain sight within 320 px, but not over someone hiding, in the dark or lost in mist.

## Playtests

`node test/playtest.mjs` plays full days headlessly with scripted players (idle, water camper, hider, crafter, diplomat, brawler, tactician) and prints how long each lasts and who is left. `--drill` runs chases only and shows how often walking, running and hiding each escape. Add `--deaths` for the cause of every death, `--days 3` for longer runs. Needs Playwright.

`node test/complaints.mjs` checks that nothing Daniel has complained about has come back: scripted scenes for the rules, then full games for difficulty and pace. Add `rules` or `games` to run half of it.

`node test/minds.mjs` checks how rivals think: memory, personality, looking ahead, plans and working together.

`node test/tune.mjs` looks for better weights for the rivals' options, by letting them play against each other, and says whether they win on new arenas. `--fights` checks that looking ahead picks better fights than comparing strength.

`node test/same.mjs` shows that a change to the code changes nothing about play. It plays the same four Games on your code and on another commit (`origin/main`, or the one you name), and says where they first part ways.

`node test/views.mjs` checks that the views are one game: the same seed plays out the same in all.

`node test/tutorial.mjs` plays every lesson of the tutorials to its end, in 2D, 3D and full 3D, a little slowly and clumsily, as people do. Add a tutorial (such as `items`) to play only that one, and a lesson's id after it (`attack sword`) for a single lesson. It also fails if there is something to make or use that no lesson covers.

`node test/hall.mjs` visits the Training Centre, and checks that what you promise there holds in the arena. Add words from a check's name to run only that one.

`node test/crafting.mjs` checks the rules of the pack, crafting, snares, fires, biomes and Retry Day.

## Debug URL options

- `?autoplay`: skip the title screen and countdown
- `?view=2d`, `?view=3d` or `?view=full`: choose the view for this visit
- `?start=lake` or `?start=field`: put the Cornucopia on an island in a lake, or on open ground
- `?difficulty=easy`, `medium`, `hard` or `extra`: how hard the Games are for this visit
- `?character=girl` or `?character=boy`: who you play as for this visit
- `?look=classic` or `?look=smooth`: choose how 3D is drawn for this visit (smooth, unless you chose otherwise)
- `?seed=abc`: use a fixed arena layout
- `?day=60`: set the day length in seconds (default 150)
- `?debug`: show physics bodies
- `?cast=roster`: keep every rival as written in `AI_ROSTER`, for scripted tests
- `?howto`: open the How to Play guide directly
- `?hall&seed=abc`: visit the Training Centre before those Games
- `?tutorial=attack`: start the attack tutorial (or `moving`, `survival`, `crafting`, `items`, `animals`, `allies`, `dangers`), and `&lesson=3` at its third lesson

## Layout

All art is drawn in code on HTML canvas at startup, so there are no image files. In 2D, characters have 8-frame walk cycles and 4-frame attack swings, drawn at twice their size on screen so they stay sharp, and the sun casts shadows that turn through the day. In 3D, models are built from simple shapes and posed by their joints.

- `index.html`: page shell
- `js/config.js`: tuning values and the tribute roster
- `js/arenas.js`: what each kind of land is like, and the recipe an arena is laid out from
- `js/difficulty.js`: the modes from easy to extra hard, and what each means in words
- `js/screen.js`: how finely the picture is drawn, to suit the window and display
- `js/art.js`: procedural art (characters, portraits, trees, rocks, water, ground, icons)
- `js/lake.js`: the lake some Games start on: its beams, balance, and how rivals cross
- `js/river.js`: the river through the forest, swimming in it or the lake, and how rivals cross or go round
- `js/arena.js`: the arena scene: setting up, the tributes and the main loop
- `js/world.js`: the ground, what grows and lies on it, and what hides you
- `js/hills.js`: hills, how high anyone stands, and what high ground does in a fight
- `js/hurdles.js`: what you jump over, and how tributes and animals get past the long ones
- `js/crags.js`: crags: climbing them, jumping, falling, and how rivals get about on them
- `js/binoculars.js`: finding people who hide, through a sponsor's binoculars
- `js/wearing.js`: body armor, night glasses and camouflage paint, for you and for rivals
- `js/mines.js`: landmines: digging them up, burying them, and what sets them off
- `js/hoard.js`: the Careers' supplies: piling them up, guarding them, and robbing or destroying them
- `js/holding.js`: who holds the Cornucopia once the Careers are gone, and what it brings and costs
- `js/lookout.js`: what you see from high ground, who it puts on your map, and lying flat
- `js/rivals.js`: what rivals see, and their reflexes (js/choices.js weighs up the rest)
- `js/footwork.js`: how rivals carry out what they decided, with one entry for each thing they can be doing
- `js/days.js`: how days end and begin, and the Retry Day snapshot
- `js/player.js`: you: moving, what is within reach, and what E does
- `js/animals.js`: wild animal behaviour
- `js/aim.js`: locking on and charging a blow
- `js/hints.js`: the hint line, and what each command is good for right now
- `js/throwing.js`: nets and throwing knives, for you and for rivals
- `js/branch.js`: the burning branch, and how beasts keep back from it
- `js/combat.js`: blows, arrows, guard, parry and dodge, for you and for rivals
- `js/harm.js`: getting hurt, dying, and what a death leaves behind
- `js/wounds.js`: how hits land, wounds, binding and blood trails
- `js/partner.js`: where your partner waits for you, and their whistle
- `js/allies.js`: alliances (offers, loyalty, betrayal, ally behaviour)
- `js/debts.js`: who owes whom, and how the loyal pay it back
- `js/stamina.js`: running, stamina, giving up a chase and searching for someone who hid
- `js/packs.js`: the Career pack and the smaller bands, and how they fall apart
- `js/camps.js`: what rivals carry, their shelters and fires, sleep, and robbing them
- `js/choices.js`: a rival's options, how each is scored, and the weights
- `js/mind.js`: personalities, memory and grudges, and weighing someone up
- `js/ruses.js`: who has seen through your ruses, and what they do about it
- `js/foresight.js`: playing a fight forward before starting it
- `js/plans.js`: goals that take several steps, such as an ambush
- `js/tactics.js`: flanking, bait, new alliances and betrayals
- `js/chores.js`: what rivals gather, make, trap and steal
- `js/story.js`, `js/stills.js`: what you did, remembered, and pictures of it
- `js/interview.js`, `js/interview-script.js`: the victor's interview: how it goes, and every word of it. After changing a word, record it with `tools/sound/voice.py interview`
- `js/studio3d.js`, `js/studio2d.js`, `js/studio-screen.js`: the studio it happens in, for the view you play in, and its big screen
- `js/run.js`: the saved run and past victories, in the browser's storage
- `js/show.js`: the Gamemakers, sponsors and their gifts, the feast
- `js/staged-fights.js`: fights between rivals that the Gamemakers drive your way
- `js/hideouts.js`: who has stayed in one place too long, and what comes of it
- `js/night.js`: sleeping, staying up in the dark, the cold, and what lights the night
- `js/abilities.js`: strength, speed, stealth, skills and climbing, for you and every rival
- `js/hearing.js`: what everyone hears, and the ripples that show what you hear
- `js/jackers.js`: tracker jacker nests, swarms and venom
- `js/cast.js`: who you play as, and who the rivals are this time: hunters, abilities, skills and scores
- `js/plots.js`: the surprise plots, and the choice of them
- `js/flood.js`: high water, which cuts the arena in two
- `js/drought.js`: the drought, which leaves water only in the middle
- `js/snow.js`: first snow, ice, and eating snow
- `js/storm.js`: the two-day storm, and lightning
- `js/heat.js`: the midday heat of some arenas, and shade
- `js/hours.js`: the hours of the Clock, which strike one wedge after another, and its pools
- `js/weather.js`: rain, mist, wind and the storm, and when they come
- `js/tracks.js`: footprints
- `js/nightlock.js`: poisonous berries
- `js/mockingjays.js`: birds that repeat sounds
- `js/howithappened.js`: what led to your death, noted as it happens, for the screen after it
- `js/roosts.js`: flocks that go up when someone runs or fights beneath them
- `js/soundscape.js`: your own steps and breath, birds and insects
- `js/score.js`: which music plays, from what you can see and hear
- `js/recordings.js`: plays the recorded music and the announcer
- `js/bodies.js`: the dead, searching them, and the hovercraft that takes them
- `js/bloodbath.js`: the first minute: pulling weapons from the pile, and what each rival does
- `js/downed.js`: going down before dying, and mercy
- `js/training.js`: the training screen and the scores
- `js/hazard-art.js`: the soft-edged picture of scorched or poisoned ground that every view lays down
- `js/closing.js`: how the arena closes, zone by zone, and who avoids it. `js/brindles.js`, `js/cold.js` and `js/bait.js` are the ground that can still be entered
- `js/explore.js`: what the player has seen, for the map
- `js/pack.js`: the slots everyone carries things in
- `js/items.js`: what each item does when you or a rival use it
- `js/crafting.js`: making things, snares, campfires, and the hunters they attract
- `js/biomes.js`: laying out the lands and landmarks of the arena, and gathering
- `js/art-land.js`: art for the biomes and items
- `js/pack-hud.js`: the pack bar and crafting panel
- `js/command-list.js`: the popup that lists every command, over the pause screen
- `js/map.js`: the arena map (corner and full size)
- `js/view.js`: the choice of view, and what they all share. A view reads the arena's state and draws it; the rules never draw
- `js/view2d.js`: draws the arena in 2D, and runs that camera
- `js/view3d.js`: draws the arena in 3D
- `js/cameras3d.js`: the cameras of the 3D view: tilted from above, and close over your shoulder for full 3D
- `js/mouselook.js`: turning the full 3D camera with the mouse, and holding on to the pointer while you play
- `js/lockon.js`: locking on to someone in full 3D, and facing them however you move
- `js/settings.js`: something chosen in the menus and remembered
- `js/controls.js`: how keys and mouse become a way to go and a way to face, which depends on the view
- `js/styles3d.js`: the looks 3D can have, chosen beside the view: light, colours and finish of each
- `js/finish3d.js`: what the smooth look does to the finished picture: soft shade, glow and colour
- `js/plants3d.js`, `js/people3d.js`: plants, soil and people for the smooth look
- `js/stage3d.js`: the 3D canvas, its light, dark and mist, and tools for drawing many small things
- `js/models.js`: the 3D models of plants, buildings, items, people and animals
- `js/strokes.js`: how each kind of blow moves, and how whoever it hits gives way, for every view
- `js/figures.js`: how people and animals move in 3D
- `js/portraits3d.js`: pictures of the tributes' 3D models, for the screens
- `js/hud.js`: on-screen HUD, in its own scene so the camera can zoom
- `js/title.js`: the title screen. Its pictures in `art/` are taken from the game by `tools/title-pictures.mjs`: run that again when people, plants or the Cornucopia look different
- `js/pages.js`: what the title, the guide and the pages before the Games are made of: the picture behind them, flat buttons, and blocks that lay themselves out
- `js/guide.js`: How to Play, in chapters. A page lists what it says.
- `js/lessons.js`: the attack tutorial, as a list of lessons and their steps. The top of the file says what a step can hold
- `js/lessons-moving.js`, `js/lessons-survival.js`, `js/lessons-crafting.js`, `js/lessons-items.js`, `js/lessons-animals.js`, `js/lessons-allies.js`, `js/lessons-dangers.js`: the other tutorials
- `js/practice-ground.js`: finds room in the arena for a step, puts out what it needs, and clears everything away again
- `js/tutorial.js`: runs a lesson in the arena: the sparring partner, stopping the game to ask for a key, and the page to pick lessons from
- `js/hall.js`: a visit to the Training Centre: your time, watching others and talking to them
- `js/hall-plan.js`, `js/hall-art.js`: where everything in the hall stands, and what it looks like in every view
- `js/hall-drills.js`: what you do at each station, and how well
- `js/hall-session.js`: your private session with the Gamemakers, and your score
- `js/hall-crowd.js`: what the others do there
- `js/hall-talks.js`: who would agree to what, and what they say. After changing a word, record it with `tools/sound/voice.py staff` or the name of each tribute, such as `rowan/hall-`
- `js/hall-screen.js`: the words over the hall
- `js/promises.js`: what you were promised there, and how the arena keeps it
- `js/menus.js`: the pause screen
- `js/day-end.js`: nightfall, your death and your victory: the fallen over the arena, in the view you play in
- `js/ui.js`, `js/audio.js`: buttons and panels, synthesized sound effects
- `js/main.js`: boot and game config
- `vendor/phaser.min.js`: Phaser 3.90.0, vendored so there's no build step
- `vendor/fonts/marcellus.woff2`: the title screen's typeface, Marcellus (SIL Open Font License, beside it)
- `vendor/three.min.js`: three.js 0.187.0, loaded only for 3D. three.js no longer ships a plain script, so this is its module bundled with `npx esbuild node_modules/three/build/three.module.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline`
- `vendor/finish.min.js`: effects for the smooth look, loaded only for it: parts of postprocessing 6.39.7 (Zlib licence), n8ao 2.1.2 (CC0) and three.js's rounded box (MIT), bundled with esbuild from a file that exports what `js/finish3d.js`, `js/models.js` and `js/people3d.js` take from `FINISH`. `three` itself must resolve to the `THREE` already on the page, not a second copy
