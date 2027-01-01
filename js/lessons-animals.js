// The animals tutorial: how each one thinks, and what to do about it. What a lesson can hold is at the top of js/lessons.js.
const beast = ({ arena }) => arena.aliveAnimals()[0];
const allGone = ({ arena }) => !arena.aliveAnimals().length;
const strayed = ({ arena, you }) => !allGone({ arena }) && arena.aliveAnimals().every((a) => dist(a, you) > 620);
const from = ({ x, y }, dx, dy = 0) => ({ x: x + dx, y: y + dy });
const keepHunting = ({ arena, ground }) => arena.aliveAnimals().forEach((a) => ground.rouse(a));
// Straight away from something, this far from it.
const awayFrom = (thing, who, px) => { const a = Phaser.Math.Angle.Between(thing.x, thing.y, who.x, who.y); return { x: thing.x + Math.cos(a) * px, y: thing.y + Math.sin(a) * px }; };
// Beside a tree, with room to shoot at it or run from it.
const byTree = (trees, px) => (ground) => ground.beside(trees(ground.arena).map((o) => o.tree), px);
// With your back to a nest, and a long open way ahead.
const runFromNest = (ground) => {
  const spot = ground.beside(ground.arena.nests.map(({ tree }) => tree), 130, (at, tree) => ground.isOpenWay(at, awayFrom(tree, at, 620)));
  return { ...spot, facing: spot.facing + Math.PI };
};
const nestHere = ({ arena, you }) => arena.nearest(arena.nests, you), roostHere = ({ arena, you }) => arena.nearest(arena.roosts, you);

TUTORIALS.animals = {
  label: 'Animals',
  about: 'Learn how each animal thinks: what startles it, what it does next, and how to get the better of it. Nobody gets hurt for real.',
  end: 'You know every animal in the arena.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'rabbits', label: 'Rabbits',
      steps: [
        {
          name: 'Shoot one', say: 'They bolt as soon as they see you close by, and nobody catches one on foot. Stay back, or sneak with Shift, and shoot.', times: 1, weapon: 'bow',
          set: ({ ground, you }) => ground.animals('rabbit', from(you, 290)), aim: beast, lost: strayed,
          cues: [{ when: ({ arena, you }) => arena.canStrike(you), press: 'click', say: 'Hold the click on it until the ring closes, then let go' }], until: allGone, todo: 'Hold the click, and let go to shoot',
        },
        {
          name: 'Snare one', say: 'A snare works while you are elsewhere. Set it, then keep your distance, or the rabbit won\'t come near. It leaves a cut of meat.', times: 1, pack: { snare: 1 }, again: ({ arena }) => !arena.snares.length,
          set: ({ ground, you }) => ground.animals('rabbit', from(you, 390)), lost: strayed,
          each: (lesson) => { const { arena, you } = lesson, [snare] = arena.snares, rabbit = beast(lesson); if (rabbit && snare && dist(you, snare) > 150 && rabbit.mode === 'wander') Object.assign(rabbit, { dest: { x: snare.x, y: snare.y }, idleUntil: 0 }); },
          goal: ({ arena, you }) => { const [snare] = arena.snares; return snare && dist(you, snare) < 185 ? from(snare, -195) : null; },
          cues: [{ when: handsFree, press: 'item', say: 'Press 1 to set the snare, and keep still' }], until: allGone, todo: 'Press 1, then back away and wait',
        },
      ],
    },
    {
      id: 'boars', label: 'Boars', weapon: 'spear',
      steps: [
        {
          name: 'Back away', say: 'Come near and it snorts and paws the ground. That is a warning. Walk away and it settles. Run, or come closer, and it charges.', times: 1,
          set: ({ ground, you }) => ground.animals('boar', from(you, 260)), lost: (lesson) => strayed(lesson) || (lesson.memo.charged && !beast(lesson).aggro),
          each: (lesson) => { const { memo } = lesson, boar = beast(lesson); if (!boar) return; if (boar.aggro) Object.assign(memo, { charged: true, warned: false }); else if (boar.mode === 'warn') memo.warned = true; },
          goal: (lesson) => { const boar = beast(lesson), { memo, you } = lesson; return !boar || memo.charged ? null : memo.warned ? awayFrom(boar, you, 240) : boar; },
          warns: ({ memo }) => memo.charged && 'Too close, or too fast. Get out of its way.', until: (lesson) => { const boar = beast(lesson); return !!boar && !!lesson.memo.warned && dist(lesson.you, boar) > boar.def.warns + 40; }, todo: 'Walk up until it snorts, then walk away',
        },
        {
          name: 'Roll aside', say: 'It lowers its head, and then it can only go straight. Roll to the side, not back.',
          set: ({ ground, you }) => ground.animals('boar', from(you, 230), { hunting: true }), each: keepHunting, aim: beast, lost: allGone,
          cues: [{ when: (lesson) => { const boar = beast(lesson); return !!boar && boar.crouchUntil > lesson.arena.time.now && boar.crouchUntil - lesson.arena.time.now < 260 && !lesson.arena.isDodging(lesson.you); }, press: 'aside', say: 'It is about to charge. Walk to one side and press Space' }],
          until: (lesson) => { // it came at you, and missed
            const { memo, arena, struckAt = 0 } = lesson, boar = beast(lesson), now = arena.time.now;
            if (boar && boar.crouchUntil) { memo.since = memo.since || now; return false; }
            const missed = memo.since && struckAt < memo.since;
            memo.since = 0;
            return missed;
          },
          todo: 'Roll to the side when it lowers its head', advice: 'It hit you. Roll to one side just before it comes.',
        },
        {
          name: 'Bring it down', say: 'After each charge it stands for a moment. Strike then. A boar takes several blows, and leaves two cuts of meat and a hide.', times: 1,
          set: ({ ground, you }) => ground.animals('boar', from(you, 230), { hunting: true }), each: keepHunting, aim: beast, until: allGone, todo: 'Roll aside, then click to strike',
        },
      ],
    },
    {
      id: 'wolves', label: 'Wolves', weapon: 'sword',
      steps: [
        {
          name: 'Break the pack', say: 'They hunt in threes, and see farther at dusk. They crouch before they leap. Kill one, and the others lose their nerve and run.', times: 1,
          set: ({ ground, you }) => ground.animals('wolf', from(you, 280), { count: 3, hunting: true }), aim: ({ arena, you }) => arena.nearest(arena.aliveAnimals(), you),
          until: ({ arena }) => arena.aliveAnimals().length < 3, todo: 'Click to strike, and bring one down',
        },
        {
          name: 'Stand by a fire', say: 'Wolves start no chase near a campfire, yours or anyone\'s. They circle and wait. It won\'t stop wolves that are after you already.', times: 1,
          set: ({ arena, ground, you }) => { arena.lightFire(from(you, 130)); ground.animals('wolf', from(you, 400), { count: 3 }); },
          each: ({ arena, memo, you }) => { // round the fire
            if (!arena.nearFire(you, CFG.FIRE_WOLVES)) memo.safeFrom = 0; else memo.safeFrom = memo.safeFrom || arena.time.now;
            arena.aliveAnimals().filter((a) => !a.aggro && a.mode !== 'chase').forEach((a) => { const turn = Phaser.Math.Angle.Between(arena.fire.x, arena.fire.y, a.x, a.y) + 0.5; Object.assign(a, { mode: 'pace', dest: from(arena.fire, Math.cos(turn) * 200, Math.sin(turn) * 200) }); });
          },
          goal: ({ arena, you }) => (dist(you, arena.fire) > 45 ? arena.fire : null), until: ({ arena, memo }) => !!memo.safeFrom && arena.time.now - memo.safeFrom > 4000, todo: 'Walk to the fire, and stay beside it',
        },
        {
          name: 'Drive them back', say: 'No wolf, boar or Brindle comes near a burning branch, even in the middle of a chase. Light one at a campfire. It lasts a minute.', times: 1, weapon: 'branch',
          set: ({ ground, you }) => ground.animals('wolf', from(you, 280), { count: 3, hunting: true }), each: ({ arena, memo, ground }, dt) => { keepHunting({ arena, ground }); if (arena.aliveAnimals().some((a) => dist(a, arena.player) < CFG.BRANCH_WARD + 25)) memo.held = (memo.held || 0) + dt; },
          goal: ({ arena, you }) => arena.nearest(arena.aliveAnimals(), you), until: ({ memo }) => memo.held > 3, lost: strayed, todo: 'Walk at them, and watch them back off',
        },
        {
          name: 'Climb out of reach', say: 'Nothing on four legs can climb. Get up on a crag, or up a tree if you have the climbing skill, and wait until they lose interest.', times: 1,
          at: (ground) => ground.byCrag(106),
          set: ({ arena, ground, you, memo }) => { memo.crag = arena.nearest(arena.crags.filter((c) => !c.base), you); ground.animals('wolf', awayFrom(memo.crag, you, dist(memo.crag, you) + 650), { count: 3, hunting: true }); }, each: keepHunting,
          goal: ({ arena, you, memo }) => (arena.cragAt(you) || arena.cragInReach(you) ? null : memo.crag), cues: [{ when: ({ arena, you }) => !you.action && !arena.cragAt(you) && !!arena.cragInReach(you), press: 'climb', say: 'Press R to climb, and keep still' }],
          until: ({ arena, you }) => !!arena.cragAt(you) && !you.leap, lost: (lesson) => lasts(lesson, !lesson.arena.cragAt(lesson.you) && lesson.arena.aliveAnimals().some((wolf) => dist(wolf, lesson.you) < 70)) > 4000,
          todo: 'Get to the rock and press R', advice: 'They got to you first. Go straight to the rock and press R.',
        },
      ],
    },
    {
      id: 'brindles', label: 'Brindles', weapon: 'knife',
      steps: [
        {
          name: 'Their collars', say: 'The Gamemakers\' own beasts, on ground marked by bones along its edge. Faster than you, but their collars turn them back a little way outside it. Go in, and run for it when they laugh.', times: 1,
          at: (ground) => ground.edgeOfZone(110).outside,
          set: ({ ground, memo }) => { Object.assign(memo, ground.edgeOfZone(110)); ground.take(memo.zone, 'brindles'); ground.animals('brindle', memo.at(260), { count: 3 }).forEach((a) => { a.keeps = memo.zone; }); },
          each: ({ arena, memo }) => { if (arena.aliveAnimals().some((a) => a.quarry)) memo.chased = true; },
          goal: ({ memo }) => (memo.chased ? memo.outside : memo.at(140)), until: ({ arena, you, memo }) => !!memo.chased && arena.outsideBy(memo.zone, you) > 0 && (arena.aliveAnimals().some((a) => arena.time.now < a.heeledUntil) || !arena.aliveAnimals().some((a) => a.quarry)),
          lost: allGone, todo: 'Walk in. When they laugh, hold Space and run back out', advice: 'Keep running until their collars bite.',
        },
        {
          name: 'Feed them', say: 'They can\'t resist raw meat. While they eat they notice nobody, so you can get by, or take what lies on their ground.', times: 1, pack: { meat: 1 }, again: ({ arena }) => !arena.items.length,
          at: (ground) => { const { outside, at } = ground.edgeOfZone(110); return { ...at(70), facing: outside.facing }; },
          set: ({ ground, memo }) => { Object.assign(memo, ground.edgeOfZone(110)); ground.take(memo.zone, 'brindles'); ground.animals('brindle', memo.at(290), { count: 2 }).forEach((a) => { a.keeps = memo.zone; }); },
          cues: [{ when: handsFree, press: 'drop', say: 'Hold G and press 1 to drop the meat' }], goal: ({ arena, memo }) => (arena.items.length ? memo.outside : null),
          until: ({ arena }) => arena.aliveAnimals().some((a) => a.mode === 'chew'), lost: allGone, todo: 'Hold G and press 1, then get away from it',
        },
      ],
    },
    {
      id: 'jackers', label: 'Tracker jackers',
      steps: [
        {
          name: 'Outrun them', say: 'Hear a low hum, and there is a nest in a tree close by. Running beneath it, climbing or chopping can bring it down. They fly faster than you walk, but slower than you run, so go at once and don\'t stop. Here it falls behind you as you set off.', times: 1,
          at: (ground) => runFromNest(ground), set: (lesson) => { lesson.memo.nest = nestHere(lesson); }, each: ({ arena, you, memo }) => { if (you.running && memo.nest.hanging) arena.stirNest(memo.nest, you); },
          goal: ({ arena, you, memo }) => { const from = arena.swarms[0] || memo.nest; return awayFrom(from, you, dist(from, you) + 160); }, lost: (lesson) => lasts(lesson, lesson.arena.isEnvenomed(lesson.you)) > 1500,
          until: ({ arena, you, memo }) => !memo.nest.hanging && !arena.isEnvenomed(you) && !(arena.swarms[0] && dist(arena.swarms[0], you) < CFG.SWARM_RANGE + 15), todo: 'Hold Space and run to the mark, until they give up', advice: 'They caught you. Hold Space and don\'t let go until they give up.',
        },
        {
          name: 'Into the water', say: 'They won\'t follow you into water, or to a campfire. Don\'t stay in for long: after a few seconds the cold hurts.', times: 1,
          at: (ground) => ground.byWater(70), set: ({ arena, you }) => { const from = awayFrom(arena.nearestPondPoint(you), you, 240); arena.swarms.push({ ...from, by: you, until: Infinity, stingAt: 0, target: null, buzzAt: 0 }); },
          goal: ({ arena, you }) => (arena.isWading(you) ? null : arena.nearest(arena.ponds, you)), until: ({ arena, you }) => arena.isWading(you), todo: 'Get into the pond',
        },
        {
          name: 'Drop it on someone', say: '{name} is standing beneath a nest. Shoot the tree, and the whole nest comes down on whoever is nearest.', times: 1, weapon: 'bow',
          at: byTree(({ nests }) => nests, 190), set: (lesson) => { lesson.memo.nest = nestHere(lesson); }, foe: 'waits', foeAt: (spot, ground) => { const { tree } = nestHere({ arena: ground.arena, you: spot }), a = spot.facing + Math.PI / 2; return from(tree, Math.cos(a) * 42, Math.sin(a) * 42); },
          aim: ({ memo }) => memo.nest.tree, cues: [{ when: ({ arena, you, memo }) => memo.nest.hanging && arena.canStrike(you), press: 'click', say: 'Point at the trunk beside {name} and click' }],
          until: ({ arena, foe }) => arena.isEnvenomed(foe), lost: ({ arena, memo }) => !memo.nest.hanging && !arena.swarms.length, todo: 'Shoot the trunk', advice: 'That hit {name}. Aim at the trunk.',
        },
      ],
    },
    {
      id: 'birds', label: 'Birds',
      steps: [
        {
          name: 'Put up a flock', say: 'Starlings sit in some of the trees, others each day. Run or fight beneath them and they all go up, and everyone near knows that someone is there. Listen for it: it tells you about rivals too.', times: 1,
          at: byTree(({ roosts }) => roosts, 150), set: (lesson) => { lesson.memo.roost = roostHere(lesson); }, goal: ({ memo }) => memo.roost.tree, until: ({ arena, memo }) => memo.roost.backAt > arena.time.now, todo: 'Hold Space and run beneath the tree',
        },
        {
          name: 'Walk past', say: 'At a walk they stay where they are. Cross beneath them without putting them up.', times: 1,
          at: byTree(({ roosts }) => roosts, 110), set: (lesson) => { lesson.memo.roost = roostHere(lesson); }, goal: ({ you, memo }) => (dist(you, memo.roost) < 45 ? null : memo.roost.tree),
          until: ({ you, memo }) => dist(you, memo.roost) < 48, lost: ({ arena, memo }) => memo.roost.backAt > arena.time.now, todo: 'Walk to the tree. Don\'t run',
        },
        {
          name: 'Hear a mockingjay', say: 'It repeats what it hears, a few seconds late, and ends on a whistle. Rivals take the echo for you. Run past one, and they look in the wrong place.', times: 1,
          at: (ground) => ground.beside(ground.arena.jays, 190), set: ({ arena, you, memo }) => { memo.jay = arena.nearest(arena.jays, you); memo.start = { x: you.x, y: you.y }; },
          each: ({ memo }) => { if (memo.jay.echo) memo.heard = true; }, goal: ({ memo }) => (memo.heard ? null : awayFrom(memo.jay, memo.start, 320)),
          lost: ({ memo }) => dist(memo.jay, memo.start) > 260, until: ({ memo }) => !!memo.heard && !memo.jay.echo, todo: 'Hold Space and run a few steps, then listen',
        },
      ],
    },
  ],
};
