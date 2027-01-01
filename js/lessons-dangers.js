// The arena dangers tutorial: what the Gamemakers and the weather do to you, and what the crowd can do for you. What a lesson can hold is at the top of js/lessons.js.
const isOut = ({ arena, you, memo }) => arena.zoneAt(you) !== memo.zone;
// You start this deep in a zone that something is taking, or took, that many seconds ago.
const inZone = (kind, deep, ago, outer) => ({
  at: (ground) => { const { outside, at } = ground.edgeOfZone(70, outer); return { ...at(deep), facing: outside.facing + Math.PI }; },
  set: ({ ground, memo }) => { Object.assign(memo, ground.edgeOfZone(70, outer)); ground.take(memo.zone, kind, ago); }, goal: ({ memo }) => memo.outside, timed: true,
});

TUTORIALS.dangers = {
  label: 'Arena Dangers',
  about: 'Fire, poison, frost and weather, and how to turn them to your advantage. Also the map, and the sponsors who can save you.',
  end: 'You know what the arena can do to you, and who might help.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'closing', label: 'Fire and poison',
      steps: [
        {
          name: 'The signs', ...inZone('fire', 280, -CFG.CLOSE_SIGNS, false), say: `The Gamemakers close the arena piece by piece, and never say where. You have ${CFG.CLOSE_SIGNS} seconds of smoke, rumbling, and birds and animals fleeing. The middle stays open, so go that way.`, times: 1,
          until: isOut, todo: 'Get out, toward the middle',
        },
        {
          name: 'Outrun the fire', ...inZone('fire', 240, 12, false), say: 'It comes in from the edge of the arena and burns all that stands. In it you lose health at once. Shelters burn too.', times: 1, hurts: true,
          until: isOut, lost: ({ you }) => you.hp < 2, todo: 'Hold Space and run for the middle', advice: 'The fire caught you. Don\'t stop until you are out.',
        },
        {
          name: 'Through the poison', ...inZone('poison', 110, 2 * CFG.CLOSE_SWEEP, true), say: 'Poison hurts more the longer you breathe it. A short dash through a corner of it won\'t kill you, and nobody will follow you in.', times: 1, hurts: true,
          until: isOut, lost: ({ you }) => you.hp < 2, todo: 'Hold Space and run out of it', advice: 'You breathed it for too long. Run.',
        },
      ],
    },
    {
      id: 'frost', label: 'Frost',
      steps: [
        {
          name: 'Dress for it', say: 'The frost takes one far zone. It creeps into you, slows you and then kills. A hide cloak keeps most of it out, and a fire all of it. The Gamemakers leave a good weapon in there, for whoever dares. You have a cloak on.', times: 1, hurts: true,
          at: (ground) => ground.edgeOfZone(70).outside, set: ({ ground, you, memo }) => { Object.assign(memo, ground.edgeOfZone(70)); ground.take(memo.zone, 'frost'); you.cloak = true; ground.item('sword', memo.at(130)); },
          goal: ({ arena, you, memo }) => { const [sword] = arena.items; return you.weapon === 'sword' ? memo.outside : sword && dist(you, sword) > 28 ? sword : null; },
          cues: [{ when: (lesson) => lesson.you.weapon !== 'sword' && handsFree(lesson) && !lesson.goal, press: 'use', say: 'Press E to take the sword' }], until: (lesson) => lesson.you.weapon === 'sword' && isOut(lesson), todo: 'Fetch the sword, and come back out',
        },
      ],
    },
    {
      id: 'weather', label: 'Weather',
      steps: [
        {
          name: 'Mist', say: 'Some mornings nobody sees far, you included. It is the best time to cross open ground. {name} is out there somewhere: slip past without coming close.', times: 1, foe: 'hides', unseen: true, aim: () => null,
          foeAt: ({ x, y }) => ({ x: x + 260, y: y - 165, facing: Math.PI / 2 }), set: ({ ground, you, memo }) => { ground.weather('mist'); memo.to = ahead(you, 520, 0); },
          goal: ({ memo }) => memo.to, until: ({ you, memo }) => dist(you, memo.to) < 40, lost: ({ you, foe }) => dist(you, foe) < 90, todo: 'Walk to the mark, and keep away from them', advice: 'You walked right into them. Keep to the other side.',
        },
        {
          name: 'Follow the footprints', say: 'Rain drowns out footsteps and washes away blood and old prints. After it the ground is soft, and every step shows. These prints are fresh, and lead to {name}.', times: 1, foe: 'hides', unseen: true, aim: () => null,
          at: (ground) => tracksToFollow(ground).spot, foeAt: (spot, ground) => tracksToFollow(ground).thing, set: ({ arena, ground, you, foe }) => { ground.weather('rain', { over: true }); leavePrints(arena, you, foe); },
          goal: (lesson) => (dist(lesson.you, lesson.foe) < 110 || isLost(lesson) ? lesson.foe : null), until: ({ you, foe }) => dist(you, foe) < 55, todo: 'Follow the prints to where they end',
        },
      ],
    },
    {
      id: 'lookout', label: 'High ground',
      steps: [
        {
          name: 'Look out', say: 'From the top of a hill or a crag you make out people and smoke far off. They see you from farther too, unless you lie flat.', times: 1, foe: 'hides', unseen: true, aim: () => null,
          at: (ground) => hillToClimb(ground).you, foeAt: (spot, ground) => hillToClimb(ground).them, set: ({ arena, you, memo }) => { memo.hill = arena.nearest(arena.hills, you); },
          goal: ({ you, memo }) => (dist(you, memo.hill) > 20 ? memo.hill : null), until: ({ arena, you }) => arena.isHigh(you) && arena.sightings.size > 0, todo: 'Walk to the top of the hill',
        },
        {
          name: 'Open the map', say: 'Red dots are people you made out, and pale ones are smoke. Your shelter and fire are on it too, and dark parts are where you have never been. Tinted ground is closed.', times: 1, keeps: true, foe: 'hides', unseen: true, aim: () => null,
          set: ({ arena }) => { arena.known.delete('map'); }, cues: [{ when: () => true, press: 'map', say: 'Press M to open the map' }], until: (lesson) => lasts(lesson, lesson.arena.known.has('map')) > 2500, todo: 'Press M, and M again to close it',
        },
      ],
    },
    {
      id: 'sponsors', label: 'Sponsors', weapon: 'sword',
      steps: [
        {
          name: 'Please the crowd', say: 'The Games are a show. Land blows, rob, show mercy, pay a debt, and your favor goes up. Hide all day and nobody cares about you. Full, it buys one gift a day. Yours is nearly there.', times: 1, foe: 'paces',
          set: ({ arena, you }) => { you.favor = arena.giftPrice() - 1; }, goal: ({ you, foe }) => (dist(you, foe) > 120 ? foe : null), cues: [{ when: inReach, press: 'click', say: 'Click to strike. The crowd is watching' }], until: ({ arena, you }) => you.favor >= arena.giftPrice(), todo: 'Land a blow on {name}',
        },
        {
          name: 'Help comes', say: `Below ${CFG.GIFT_HEALTH} health, or hungry or thirsty, a sponsor sends what you need. It chimes all the way down, and others hear it too. Get there first.`, times: 1, hurts: true, timed: true, weapon: null,
          set: (lesson) => { const { arena, you } = lesson; wounded(35)(lesson); you.favor = arena.giftPrice(); arena.sendGifts(); }, goal: ({ arena, you }) => { const gift = arena.gifts[0] || arena.items[0]; return gift && dist(you, gift) > 28 ? gift : null; },
          cues: [{ when: (lesson) => !!lesson.arena.items.length && !lesson.goal, press: 'use', say: 'Press E to take it' }], until: loot('bandage'), todo: 'Go to where it lands and press E',
        },
      ],
    },
  ],
};

// Grass a good walk away for someone to hide in, and the prints that lead there, in a gentle curve.
function tracksToFollow(ground) { return ground.besideOne(ground.arena.standingGrass(), 380); }
function leavePrints(arena, from, to) {
  const long = dist(from, to), way = Phaser.Math.Angle.Between(from.x, from.y, to.x, to.y), at = (px) => { const aside = Math.sin((px / long) * Math.PI) * 45; return { x: from.x + Math.cos(way) * px - Math.sin(way) * aside, y: from.y + Math.sin(way) * px + Math.cos(way) * aside }; };
  for (let px = 30; px < long - 20; px += CFG.STRIDE_WALK) {
    const next = at(px + 5), { x, y } = at(px);
    arena.tracks.push({ x, y, angle: Phaser.Math.Angle.Between(x, y, next.x, next.y), who: to, at: arena.time.now, until: Infinity });
  }
}
// A hill to walk up, and someone out in the open on the far side of it.
function hillToClimb(ground) {
  const { arena } = ground, options = arena.hills.map((hill) => ({ you: ground.around(hill, hill.rx + 50), them: ground.around(hill, hill.rx + 260, (at) => !arena.cragBetween(hill, at) && !arena.inCover(at)) }));
  return options.find(({ you, them }) => you && them) || { you: ground.open, them: ground.open };
}
