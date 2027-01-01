// The moving and hiding tutorial: getting about the arena, and not being seen doing it. What a lesson can hold is at the top of js/lessons.js.
const ahead = (who, px, angle = who.rotation) => ({ x: who.x + Math.cos(angle) * px, y: who.y + Math.sin(angle) * px });
// Notes how long something has been so without a break, in ms.
const lasts = ({ arena, memo }, so) => { memo.since = so ? memo.since ?? arena.time.now : null; return so ? arena.time.now - memo.since : 0; };
// Near enough, and loud enough, that whoever it is hears you.
const isHeard = ({ arena, you, foe }) => arena.noise(you) * arena.keenness(foe) > dist(you, foe);
const isLow = ({ arena, you }) => arena.isFlat(you);

// Getting out of sight in cover of some kind: you start a few steps away from it.
const hideIn = (name, say, cover) => ({
  name, say, times: 1, at: (ground) => ground.beside(cover(ground.arena), 130), set: (lesson) => { lesson.memo.cover = lesson.arena.nearest(cover(lesson.arena), lesson.you); },
  goal: ({ arena, you, memo }) => (dist(you, arena.standIn(memo.cover)) > 14 ? arena.standIn(memo.cover) : null), until: (lesson) => lasts(lesson, lesson.you.concealed) > 1500, todo: 'Walk to the marked spot, then keep still',
});

TUTORIALS.moving = {
  label: 'Moving and Hiding',
  about: 'Run, sneak, climb, jump and swim, and disappear when you have to. Most of the Games is not being found.',
  end: 'You can get anywhere in the arena, and out of sight when you are there.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'running', label: 'Running',
      steps: [
        {
          name: 'Run', say: `Hold Space while you move. It empties the green bar in about ${CFG.RUN_SECONDS} seconds, makes you thirsty, and can be seen and heard from twice as far.`, times: 1,
          set: ({ you, memo }) => { memo.to = ahead(you, 480, 0); }, each: ({ you, memo }, dt) => { if (you.running) memo.ran = (memo.ran || 0) + dt; },
          goal: ({ memo }) => memo.to, until: ({ you, memo }) => dist(you, memo.to) < 40 && memo.ran > 0.8, lost: ({ you, memo }) => dist(you, memo.to) < 40, todo: 'Hold Space and run to the mark', advice: 'You walked. Hold Space as you move.',
        },
        {
          name: 'Catch your breath', say: 'Run the bar empty and you are winded: slow, and unable to run until you have your breath back. Standing still is the quickest way to get it.', times: 1,
          set: ({ you, memo }) => { you.stamina = 30; memo.to = ahead(you, 480, 0); }, each: ({ you, memo }) => { if (you.winded) memo.winded = true; },
          goal: ({ memo }) => (memo.winded ? null : memo.to), lost: ({ you, memo }) => !memo.winded && dist(you, memo.to) < 40, until: ({ you, memo }) => memo.winded && !you.winded, todo: 'Hold Space until you are winded, then stand still',
        },
      ],
    },
    {
      id: 'sneaking', label: 'Sneaking', weapon: 'knife',
      steps: [
        {
          name: 'Come up behind', say: `Hold Shift and you move at half speed without a sound. {name} has their back to you. Walk, and they hear you from ${CFG.NOISE.walk} steps or so. Run, and it is twice that.`, times: 1,
          foe: 'hides', unseen: true, foeAt: ({ x, y }) => ({ x: x + 260, y, facing: 0 }), aim: () => null, goal: ({ foe }) => foe, until: ({ you, foe }) => dist(you, foe) < 48, lost: isHeard, todo: 'Hold Shift all the way to them', advice: 'They heard you. Hold Shift before you get close.',
        },
        {
          name: 'Strike unseen', say: 'A blade hurts twice as much if they never saw you coming. Your first blow gives you away, so make it count.', times: 1,
          foe: 'hides', unseen: true, foeAt: ({ x, y }) => ({ x: x + 130, y, facing: 0 }), goal: ({ you, foe }) => (dist(you, foe) > 34 ? foe : null), cues: [{ when: (lesson) => !lesson.goal && inReach(lesson), press: 'click', say: 'Click to strike' }],
          done: ({ mine, hit }) => mine && !!hit.ambush, lost: isHeard, todo: 'Hold Shift, get close, and click', advice: 'They heard you. Hold Shift before you get close.',
        },
        {
          name: 'Leave no prints', say: 'Soft ground keeps your footprints: the marsh, the banks of ponds, and everywhere after rain. Hunters follow them. Sneaking leaves none.', times: 1,
          at: (ground) => ground.byWater(24), set: ({ arena, you, memo }) => { memo.pond = arena.nearest(arena.ponds, you); memo.from = Phaser.Math.Angle.Between(memo.pond.x, memo.pond.y, you.x, you.y); },
          goal: ({ you, memo: { pond, from: start } }) => { const turned = Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(pond.x, pond.y, you.x, you.y) - start), a = start + turned + 0.4; return { x: pond.x + Math.cos(a) * (pond.rx * 1.05 + 24), y: pond.y + Math.sin(a) * (pond.ry * 1.05 + 24) }; },
          until: ({ you, memo: { pond, from: start } }) => Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(pond.x, pond.y, you.x, you.y) - start) > 0.9,
          lost: ({ arena, you }) => arena.tracks.filter(({ who }) => who === you).length > 1, todo: 'Hold Shift, and follow the mark along the water', advice: 'You left prints. Hold Shift all the way.',
        },
      ],
    },
    {
      id: 'hiding', label: 'Hiding',
      steps: [
        hideIn('In tall grass', 'Nobody sees you in tall grass while you keep still or sneak. The line under your health says when you are hidden.', (arena) => arena.standingGrass()),
        hideIn('Under a tree', 'The leaves hide you too, close to the trunk. It works for everyone, so look twice before you walk under one.', (arena) => arena.trees.filter((tree) => tree.canopy && !tree.nest)),
        {
          name: 'Lie flat', say: 'No cover at all? Lying down makes you much harder to spot, but not for anyone who is above you or already after you. Getting up takes a second.', times: 1,
          cues: [{ when: ({ arena, you }) => arena.isOnFeet(you), press: 'lie', say: 'Press H to lie down' }], until: isLow, todo: 'Press H, and keep still',
        },
        {
          name: 'Let them pass', say: '{name} is coming by, and looking for you. Get into the grass and keep still until they have gone past. Whoever moves gets seen.', times: 1,
          at: (ground) => passingPlace(ground), foe: 'walks', unseen: true, foeAt: (spot) => spot.comes, aim: () => null, walksTo: ({ memo }) => memo.goes,
          set: ({ arena, you, ground, memo }) => Object.assign(memo, { cover: arena.nearest(arena.standingGrass(), you), goes: passingPlace(ground).goes }),
          goal: ({ you, memo }) => (dist(you, memo.cover) > 14 ? memo.cover : null), until: ({ you, foe, memo }) => dist(foe, memo.goes) < 60 && you.concealed, lost: ({ you, foe }) => !you.concealed && dist(you, foe) < 190,
          todo: 'Get into the grass, and keep still', advice: 'They saw you. Get in sooner, and don\'t move.',
        },
      ],
    },
    {
      id: 'climbing', label: 'Climbing',
      steps: [
        {
          name: 'Up a crag', say: 'Anyone can climb a crag, and no animal can. You see farther from the top, and from above you hit harder. You are also seen from farther.', times: 1,
          at: (ground) => ground.byCrag(106), set: ({ arena, you, memo }) => { memo.crag = arena.nearest(arena.crags.filter((c) => !c.base), you); }, goal: ({ arena, you, memo }) => (arena.cragInReach(you) ? null : memo.crag),
          cues: [{ when: (lesson) => handsFree(lesson) && !lesson.goal, press: 'climb', say: 'Press R to climb, and keep still' }], until: ({ arena, you }) => !!arena.cragAt(you) && !you.leap, todo: 'Walk to the rock and press R',
        },
        {
          name: 'Down again', say: 'Press R at the edge and you let yourself down. V leaps off instead: quicker, but you land hard unless you know climbing, and everyone hears it.', times: 1, keeps: true,
          goal: ({ arena, you, memo }) => (arena.cragInReach(you) ? null : arena.edgeOf(memo.crag, you).at(0)), cues: [{ when: (lesson) => handsFree(lesson) && !lesson.you.leap && !lesson.goal, press: 'climb', say: 'Press R to climb down' }],
          until: ({ arena, you }) => !arena.cragAt(you) && !you.leap, todo: 'Go to the edge and press R',
        },
        {
          name: 'Jump a log', say: 'V jumps over logs, low walls, rocks and snares, and carries you farther at a run. Boars can\'t follow. Wolves can.', times: 1,
          at: (ground) => ground.byHurdle(90).spot, set: ({ arena, you, memo }) => { memo.row = arena.nearest(arena.hurdles, you); memo.side = Math.sign(arena.besideHurdle(memo.row, you).off); },
          goal: ({ you, memo }) => (dist(you, memo.row) > 48 ? memo.row : null), aim: ({ memo }) => memo.row, cues: [{ when: (lesson) => !lesson.goal && !lesson.you.leap, press: 'jump', say: 'Press V to jump over it' }],
          until: ({ arena, you, memo }) => !you.leap && Math.sign(arena.besideHurdle(memo.row, you).off) !== memo.side, lost: ({ arena, you, memo }) => Math.abs(arena.besideHurdle(memo.row, you).along) > memo.row.half + 40, todo: 'Walk up to it and press V', advice: 'Not round it. Over it.',
        },
      ],
    },
    {
      id: 'swimming', label: 'Swimming',
      steps: [
        {
          name: 'Cross the river', say: `The river has no bridge. Swimming is slow and cold, and hurts after ${CFG.CHILL_GRACE} seconds. You can't fight in there, but arrows can only hit your head, and few hunters follow. Space swims harder.`, times: 1,
          at: (ground) => ground.byRiver(50), set: ({ ground, memo }) => { memo.to = ground.byRiver(50).over; }, goal: ({ memo }) => memo.to, until: ({ you, memo }) => !you.swims && dist(you, memo.to) < 40, todo: 'Swim to the far bank',
        },
      ],
    },
  ],
};

// A clump of grass with a clear way past it: where you start, and where someone walking by comes from and goes.
function passingPlace(ground) {
  const passes = (at, clump) => { const side = Phaser.Math.Angle.Between(clump.x, clump.y, at.x, at.y), past = ahead(clump, 115, side); return { comes: ahead(past, 420, side + Math.PI / 2), goes: ahead(past, 330, side - Math.PI / 2) }; };
  const { thing, spot } = ground.besideOne(ground.arena.standingGrass(), 75, (at, clump) => Object.values(passes(at, clump)).every((end) => ground.isClear(end)));
  return { ...spot, ...passes(spot, thing) };
}
