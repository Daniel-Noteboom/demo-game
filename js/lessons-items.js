// The items tutorial: everything you can carry and use, the rare gifts included. What a lesson can hold is at the top of js/lessons.js.
const wounded = (hp) => ({ arena, you }) => { you.hp = hp; arena.wound(you, BLEED, null); };
const never = () => false;
// Something used by its number while you're hurt, hungry or thirsty.
const useIt = (kind, name, say, press, more) => ({ name, say, times: 1, pack: { [kind]: 1 }, cues: [{ when: handsFree, press: 'item', say: press }], todo: 'Press 1', ...more });

TUTORIALS.items = {
  label: 'Items',
  about: 'Use everything you can carry, from a ration to the rarest gifts. The game stops and tells you what to press. Nobody gets hurt for real.',
  end: 'You have used everything you can carry. Other weapons are in the Attack tutorial, and what you can make is in Crafting.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'pack', label: 'Your pack', weapon: 'knife',
      steps: [
        {
          name: 'Pick up', say: `Your pack has ${CFG.PACK_SLOTS} boxes, at the bottom of the screen. Each says what is in it and what that does.`, times: 1,
          set: ({ ground, you }) => ground.item('food', { x: you.x + 110, y: you.y }), goal: ({ arena, you }) => (arena.items[0] && dist(you, arena.items[0]) > 28 ? arena.items[0] : null),
          cues: [{ when: (lesson) => !!lesson.arena.items.length && !lesson.goal, press: 'use', say: 'Press E to take the ration' }], until: ({ you }) => you.pack.count('food') > 0, todo: 'Walk to the ration and press E',
        },
        {
          name: 'Drop', say: 'Full? Hold G and press a number to drop what is in that box, and make room for something better.', times: 1, pack: { food: 1 }, again: never,
          cues: [{ when: handsFree, press: 'drop', say: 'Hold G and press 1 to drop the ration' }], until: ({ you }) => !you.pack.count('food'), todo: 'Hold G and press 1',
        },
        {
          name: 'Swap weapons', say: 'A second weapon goes in your pack. Its number changes it for the one in your hand.', times: 1, pack: { axe: 1 }, again: never,
          cues: [{ when: handsFree, press: 'item', say: 'Press 1 to take up the axe' }], until: ({ you }) => you.weapon === 'axe', todo: 'Press 1',
        },
      ],
    },
    {
      id: 'food', label: 'Food and water',
      steps: [
        useIt('food', 'Eat', `A ration gives ${CFG.FOOD_VALUE.food} food. Raw meat gives ${CFG.FOOD_VALUE.meat} and spoils overnight. Above half food and water you heal by yourself, and at nothing you starve.`, 'Press 1 to eat the ration', { set: ({ you }) => { you.hunger = 30; }, until: ({ you }) => you.hunger > 60 }),
        useIt('water', 'Drink', 'You can eat and drink at a walk, but not at a run.', 'Press 1 to drink', { set: ({ you }) => { you.thirst = 30; }, until: ({ you }) => you.thirst > 60 }),
        {
          name: 'Fill the bottle', say: 'The bottle stays in your pack. Fill it at any water, and drink your fill there too. From the bank is enough: the water is freezing.', times: 1, pack: { water: 1 },
          at: (ground) => ground.byWater(75), set: ({ you }) => { you.thirst = 50; you.pack.bottle.full = false; }, goal: ({ arena, you }) => (arena.inPond(you.x, you.y, 1.3) ? null : arena.nearestPondPoint(you)),
          cues: [{ when: ({ arena, you }) => arena.inPond(you.x, you.y, 1.3), press: 'use', say: 'Hold E until the bottle is full' }], until: ({ you }) => !!you.pack.bottle && you.pack.bottle.full, todo: 'Walk to the bank and hold E',
        },
      ],
    },
    {
      id: 'medicine', label: 'Medicine',
      steps: [
        {
          name: 'Bind a wound', say: 'You are bleeding. It costs you health, stops you healing and leaves a trail. With nothing in your pack, stand still and bind it.', times: 1, hurts: true, set: wounded(80),
          cues: [{ when: handsFree, press: 'bind', say: `Hold F for ${CFG.BIND_SECONDS} seconds, and keep still` }], until: ({ arena, you }) => !arena.isBleeding(you), todo: 'Hold F, and keep still',
        },
        useIt('herbs', 'Herbs', 'They bind a cut in under a second, at a walk.', 'Press 1 to press herbs into the cut', { hurts: true, set: wounded(80), again: ({ arena, you }) => arena.isBleeding(you), until: ({ arena, you }) => !arena.isBleeding(you) }),
        useIt('bandage', 'Bandage', `It closes every wound for good and gives ${CFG.BANDAGE_HEAL} health, but you have to stand still.`, 'Press 1, and keep still', { hurts: true, set: wounded(60), again: ({ arena, you }) => arena.isWounded(you), until: ({ arena, you }) => !arena.isWounded(you) }),
        useIt('salve', 'Salve', `It closes every wound at a walk, and heals ${CFG.SALVE_HEAL} health over ${CFG.SALVE_SECONDS} seconds.`, 'Press 1 to rub in the salve', { hurts: true, set: wounded(40), again: ({ you }) => !you.mending, until: ({ you }) => you.mending > 0 }),
      ],
    },
    {
      id: 'snare', label: 'Snares', weapon: 'knife',
      steps: [
        {
          name: 'Set a trap', say: 'Set it where people walk. Whoever sees you do it won\'t step in, but {name} isn\'t looking. Caught, they can\'t move for a moment.', times: 1, pack: { snare: 1 },
          foe: 'walks', unseen: true, foeAt: ({ x, y }) => ({ x: x + 260, y }), walksTo: ({ arena }) => arena.snares[0], again: ({ arena, foe }) => !arena.snares.length && !arena.isHeld(foe),
          cues: [{ when: handsFree, press: 'item', say: 'Face {name} and press 1 to set the snare' }], until: ({ arena, foe }) => arena.isHeld(foe) && foe.heldBy === 'snare', todo: 'Press 1, keep still, and wait for them',
        },
        {
          name: 'Take it back', say: `You can keep ${CFG.SNARE_MAX} set, and take one back to use it again. You can take a rival's too, if you see it in time.`, times: 1,
          set: ({ arena, you }) => arena.placeSnare(you.x + 100, you.y, []), goal: ({ arena, you }) => (arena.snares[0] && dist(you, arena.snares[0]) > 30 ? arena.snares[0] : null),
          cues: [{ when: (lesson) => !!lesson.arena.snares.length && !lesson.goal, press: 'use', say: 'Press E to take it back' }], until: ({ you }) => you.pack.count('snare') > 0, todo: 'Walk to the snare and press E',
        },
      ],
    },
    {
      id: 'mine', label: 'Landmines', weapon: 'knife',
      steps: [
        {
          name: 'Dig one up', say: `Three of the starting plates still have a live mine under them. Digging takes ${CFG.MINE_DIG_SECONDS} seconds, in the open.`, times: 1,
          at: () => ({ x: CENTER - 80, y: CENTER + 260, facing: Math.PI / 2 }), set: ({ arena, you, memo }) => { memo.plate = arena.nearest(arena.plates, you); memo.plate.mine = true; },
          goal: ({ you, memo }) => (memo.plate.mine && dist(you, memo.plate) > 28 ? memo.plate : null),
          cues: [{ when: (lesson) => handsFree(lesson) && lesson.memo.plate.mine && !lesson.goal, press: 'use', say: 'Press E to dig it up, and keep still' }], until: ({ you }) => you.pack.count('mine') > 0, todo: 'Walk to the marked plate and press E',
        },
        {
          name: 'Bury it', say: `It goes in the ground ahead of you, and ${CFG.MINE_ARMS_MS / 1000} seconds later it kills whoever steps on it, you included. Anyone close by is hurt. Get well away.`, times: 1, pack: { mine: 1 },
          foe: 'walks', unseen: true, foeAt: ({ x, y }) => ({ x: x + 420, y }), again: ({ arena }) => !arena.mines.length,
          walksTo: ({ arena, you }) => arena.mines.find((mine) => arena.isArmed(mine) && dist(mine, you) > CFG.MINE_BLAST + 20),
          goal: ({ arena, you }) => (arena.mines[0] && dist(you, arena.mines[0]) < CFG.MINE_BLAST + 30 ? { x: arena.mines[0].x - 150, y: arena.mines[0].y } : null),
          cues: [{ when: handsFree, press: 'item', say: 'Press 1 to bury the mine, and keep still' }],
          warns: ({ arena, you }) => arena.isStaggered(you) && 'You were too close. In the Games, that kills you.', until: ({ arena, you, foe }) => arena.isStaggered(foe) && !arena.isStaggered(you), todo: 'Press 1, then back away and wait for them',
        },
      ],
    },
    LESSON_NET,
    LESSON_KNIVES,
    {
      id: 'gift', label: 'Gifts from sponsors',
      steps: [
        {
          name: 'Fetch it', say: 'Please the crowd, and a sponsor sends what you badly need. Once a day somebody also gets a rare gift, on a golden parachute. Everyone hears it, and the first one there has it.', times: 1, timed: true,
          set: ({ arena, you }) => { arena.sendGift(you, 'binoculars', true); Object.assign(arena.gifts[0], { x: you.x + 150, y: you.y }); },
          goal: ({ arena, you }) => { const gift = arena.gifts[0] || arena.items[0]; return gift && dist(you, gift) > 28 ? gift : null; },
          cues: [{ when: (lesson) => !!lesson.arena.items.length && !lesson.goal, press: 'use', say: 'Press E to take it' }], until: ({ you }) => you.pack.count('binoculars') > 0, todo: 'Walk to where it lands and press E',
        },
      ],
    },
    {
      id: 'binoculars', label: 'Binoculars', pack: { binoculars: 1 },
      steps: [
        {
          name: 'Find them', say: 'A rare gift. They show you even people hiding in grass and trees, far off in the way you look. You walk slowly meanwhile, and see nothing behind you.', times: 1,
          ...hidingPlace(), foe: 'hides', aim: () => null, cues: [{ when: handsFree, unless: ({ you }) => you.glassing, press: 'item', say: 'Press 1 to look through them' }],
          until: ({ arena, you, foe }) => you.glassing && arena.isFound(foe), todo: '{name} is hiding in the grass. Look around until you find them',
        },
        { name: 'Put them away', say: 'You keep sight of whoever you found for a few seconds: time enough to take up a bow. Running or striking puts them away too.', times: 1, keeps: true, foe: 'hides', cues: [{ when: ({ you }) => you.glassing, press: 'item', say: 'Press 1 again to put them away' }], until: ({ you }) => !you.glassing, todo: 'Press 1' },
      ],
    },
    {
      id: 'armor', label: 'Body armor', weapon: 'knife', pack: { armor: 4 },
      steps: [
        { name: 'Take a blow', say: 'A rare gift, worn as soon as you carry it. Each of its four plates takes one blow to the body. Your legs stay open, and you run slower. This once, let {name} hit you.', foe: 'slashes', armed: 'axe', done: ({ mine, hit }) => !mine && !!hit.armored, todo: 'Stand still, and watch the plates in your pack', advice: 'That one missed the armor. Stand still.' },
      ],
    },
    {
      id: 'nightglasses', label: 'Night glasses', pack: { nightglasses: 1 },
      steps: [
        { name: 'See in the dark', say: 'A rare gift, and no use by day. You see far in the dark with them, but their lenses glint, and others may see that.', times: 1, set: ({ ground }) => ground.nightfall(), foe: 'waits', foeAt: ({ x, y }) => ({ x: x + 220, y }), cues: [{ when: handsFree, unless: ({ you }) => you.goggled, press: 'item', say: 'Press 1 to put them on' }], until: ({ you }) => you.goggled, todo: 'Press 1' },
        {
          name: 'Mind the flames', say: 'Any fire, torch or burning branch close by blinds you through them. See for yourself.', times: 1, set: ({ arena, ground, you }) => { ground.nightfall(); you.goggled = true; arena.lightFire({ x: you.x + 290, y: you.y }); },
          goal: ({ arena }) => arena.fire, until: ({ arena, you }) => arena.isDazzled(you), todo: 'Walk toward the fire',
        },
      ],
    },
    {
      id: 'paint', label: 'Camouflage paint', pack: { paint: 1 },
      steps: [
        { name: 'Paint yourself', say: 'A rare gift, good for one use. Water, rain and running take it off again, so choose your moment.', times: 1, again: never, cues: [{ when: handsFree, press: 'item', say: 'Press 1, and keep still' }], until: ({ you }) => you.paint > 0, todo: 'Press 1, and keep still' },
        { name: 'Vanish', say: 'Lie still, out in the open, and you are as good as hidden.', times: 1, keeps: true, set: ({ you }) => { you.paint = 1; }, again: never, cues: [{ when: ({ arena, you }) => arena.isOnFeet(you), press: 'lie', say: 'Press H to lie down, and keep still' }], until: ({ arena, you }) => arena.isFlat(you) && you.concealed, todo: 'Press H, and keep still' },
      ],
    },
    LESSON_TRIDENT,
  ],
};

// Where to look for someone in the grass: you at a good distance from a clump, with nothing between you.
function hidingPlace() {
  const find = (ground) => ground.besideOne(ground.arena.standingGrass(), 270, (at, clump) => !ground.arena.wallBetween(at, clump));
  return { at: (ground) => { const { spot } = find(ground); return { ...spot, facing: spot.facing + 1.2 }; }, foeAt: (spot, ground) => find(ground).thing };
}
