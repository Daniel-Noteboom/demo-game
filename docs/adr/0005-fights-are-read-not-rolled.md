# Fights are read, not rolled

Fighting has a few actions that answer each other: a quick slash, a slower thrust, a guard (which parries at the last moment), a dodge, and a slow, heavy move for each weapon that no guard stops. You and every rival use them by the same rules, and nothing about a blow is left to chance. Rivals used to miss 10 to 22% of their swings at random; now they guard, dodge or misjudge instead, because that is something a player can learn to beat. Only their choices are random.

The one exception is the last blow: whether it kills or only puts someone down (`js/downed.js`) is chance, because Daniel wanted endings that can't be counted on.

A held guard stops slashes and nothing else. When it stopped every quick blow, standing behind it beat any lone rival, so Daniel asked for richer thrusts and parries. A thrust goes past a held guard but takes long enough to be read, and a parry earns a riposte: timing pays, waiting doesn't. A trained ability on a timer and special effects for each weapon were left out: Daniel wasn't sure about them, and they are more to learn.

Striking is free, and only defending costs stamina. It ties fighting to running, since a winded tribute can do neither, without discouraging fights. A dodge gives no invincibility: what saves you is leaving the area shown on the ground.

Bodies have weight, because leaving a fight at top speed used to cost nothing. Everyone picks up speed and brakes over a moment, and runs only the way they face, so getting away means turning your back first. Locked on to someone in full 3D you can run sideways or backwards while you face them, because Daniel asked for it, but slower: a hunter catches whoever only backs away. The dodge is a roll with a moment on the ground after it: a way past a blow, not a head start.

Only you can hold a blow back to lock on and charge it (`js/aim.js`), because Daniel asked for it. A rival's aim is fixed as they wind up, and that is what makes stepping aside work; if theirs followed you, nothing would answer an archer. They have their heavy moves instead. Charging costs you your defence for as long as you hold it, and rivals strike into it or wait it out, so it is a choice, not simply the better click. An arrow is aimed ahead of its target but never steers in flight.
