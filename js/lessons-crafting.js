// The crafting tutorial: where materials come from, and everything they make. What a lesson can hold is at the top of js/lessons.js.
const handsFree = ({ you }) => !you.action && !you.gather;

// Gathering one material: you start a few steps away from it.
const gather = (kind, name, say, n = 2) => ({
  name, say, times: 1, at: (ground) => ground.bySource(kind),
  goal: ({ arena, you }) => { const near = arena.nearSource(you); return near && near.gives === kind ? null : arena.nearest(arena.sources().filter((s) => s.gives === kind && s.left > 0), you); },
  cues: [{ when: (lesson) => handsFree(lesson) && !lesson.goal, press: 'use', say: `Hold E until you have ${n > 1 ? n : 'it'}` }],
  until: ({ you }) => you.pack.count(kind) >= n, todo: 'Walk to the marked spot, then hold E',
});
// Making something from the panel. You have what it costs.
const make = (id, say, more = {}) => {
  const i = RECIPES.findIndex((recipe) => recipe.id === id), { label, cost } = RECIPES[i], needs = Object.entries(cost).map(([kind, n]) => `${n} ${labelOf(kind).toLowerCase()}`).join(' and ');
  return {
    name: label, say: `${say} It takes ${needs}.`, times: 1, makes: RECIPES[i],
    cues: [
      { when: handsFree, unless: ({ arena }) => arena.craftOpen, press: 'panel', say: 'Press C to open the crafting panel' },
      { when: handsFree, press: `make-${id}`, say: `Press ${RECIPE_KEYS[i]} and keep still: ${label.toLowerCase()}` },
    ],
    until: ({ you }) => you.pack.count(id) > 0 || you.weapon === id, todo: `C opens the panel, ${RECIPE_KEYS[i]} makes it`, ...more,
  };
};
const FIRE_AHEAD = 45; // px
const byFire = { set: ({ arena, you }) => arena.lightFire({ x: you.x + FIRE_AHEAD, y: you.y }) };

TUTORIALS.crafting = {
  label: 'Crafting',
  about: 'Gather materials, and make everything there is to make. The game stops and tells you what to press. In the Games, moving or being hit stops your work.',
  end: 'You have made everything there is to make.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'gathering', label: 'Gathering',
      steps: [
        gather('wood', 'Wood', 'Trees give wood, three pieces each. Chopping can be heard, and takes half as long with an axe.'),
        gather('stone', 'Stone', 'Rocks give stone, two pieces each. Breaking them is loud too.'),
        gather('fibre', 'Fibre', 'Tall grass gives fibre, quietly. Strip a clump bare and nobody can hide in it.'),
        gather('herbs', 'Herbs', 'Small plants, most of them in the marsh. A few grow back each dawn.', 1),
      ],
    },
    {
      id: 'panel', label: 'The crafting panel', crafts: true,
      steps: [
        make('bandage', 'C opens the panel, and green names are what you can make now. A bandage closes your wounds.'),
        make('snare', 'A snare catches rabbits, and trips up rivals.'),
      ],
    },
    {
      id: 'arms', label: 'Weapons anywhere', crafts: true, weapon: null,
      steps: [
        make('stoneknife', 'With empty hands this comes first. It is a little weaker than a real knife, and anyone can make one.'),
        make('sling', 'It hurls the stones you carry. One that hits nobody draws hunters to where it lands.'),
        make('net', 'Throw it over someone and they can\'t move or defend for a moment.'),
        make('arrows', 'Two at a time, and only once you have a bow.', { weapon: 'bow', until: ({ you }) => you.arrows > 0 }),
      ],
    },
    {
      id: 'campfire', label: 'The campfire', crafts: true,
      steps: [
        make('campfire', 'The best things are made beside a fire. Wolves start no chase near one, and it keeps you warm at night.', { until: ({ arena }) => !!arena.fire }),
        make('cooked', `Cooked meat gives ${CFG.FOOD_VALUE.cooked} food instead of ${CFG.FOOD_VALUE.meat}, and doesn't spoil overnight.`, byFire),
        {
          name: 'Put it out', say: `After ${CFG.SMOKE_AFTER} seconds the smoke rises, and hunters come to look. So make what you came for, stamp the fire out and leave.`, times: 1,
          set: ({ arena, you }) => arena.lightFire({ x: you.x + 90, y: you.y }), timed: true, goal: ({ arena, you }) => (arena.fire && dist(you, arena.fire) > 30 ? arena.fire : null),
          cues: [{ when: ({ arena, you }) => !!arena.fire && dist(you, arena.fire) < 32, press: 'use', say: 'Press E to stamp it out' }],
          until: ({ arena }) => !arena.fire, todo: 'Walk to the fire and press E',
        },
      ],
    },
    {
      id: 'atfire', label: 'Made at a fire', crafts: true, weapon: null,
      steps: [
        make('salve', `The best medicine: it closes wounds and heals ${CFG.SALVE_HEAL} health.`, byFire),
        make('woodspear', 'Long reach, and light hits.', byFire),
        make('cloak', 'Worn as soon as it is made. It keeps out the cold of the night and most of the frost. Boars and wolves leave the hides.', { ...byFire, until: ({ you }) => you.cloak }),
        make('branch', `It burns for ${CFG.BRANCH_SECONDS} seconds. Beasts keep back from it, and it lights the night, for others too.`, byFire),
      ],
    },
    {
      id: 'shelter', label: 'A shelter',
      steps: [
        {
          name: 'Build it', say: `${CFG.WOOD_FOR_SHELTER} wood, and a key of its own. Sleep in one and you heal, instead of losing ${CFG.NIGHT_COLD_DAMAGE} health to the cold.`, times: 1, pack: { wood: CFG.WOOD_FOR_SHELTER }, again: ({ arena }) => !arena.shelter,
          cues: [{ when: handsFree, press: 'build', say: `Hold B for ${CFG.BUILD_SECONDS} seconds, and keep still` }], until: ({ arena }) => !!arena.shelter, todo: 'Hold B, and keep still',
        },
        {
          name: 'Step inside', say: 'In there you are hidden, and you heal faster. Build it somewhere out of the way: you only have one, and a new one replaces it.', times: 1,
          set: ({ arena, you }) => arena.placeShelter(you.x + 130, you.y), goal: ({ arena, you }) => (you.sheltered ? null : arena.shelter), until: ({ you }) => you.sheltered, todo: 'Walk into the shelter',
        },
      ],
    },
  ],
};
