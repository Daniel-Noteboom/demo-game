// The arenas the Games can be held in: what each is made of, as data. js/biomes.js and js/world.js lay one out from its seed.
// Rules ask what the ground is like (`landAt`), never which arena it is or what the land is called.

// The lands. sight = how far off someone out in the open there is spotted, and view = how far they see themselves. footstep = what it sounds like underfoot, soft = it always shows footprints,
// covert = people go there to hide, grazing = where rabbits live and wolves hunt at dusk, and pines = the share of its trees that are.
// The counts are how many of each thing grow there; the ones in `far` grow mostly in the far zone, which closes first.
const BIOMES = {
  forest: { label: 'Forest', sight: 0.7, footstep: 'forest', covert: true, pines: 0.5, rule: 'The trees close in. You are harder to spot here.', trees: 52, rocks: 3, bushes: 3, grass: 6, herbs: 3, far: ['trees'], ground: ['#2f4a22', '#3a5228', '#4a4a26', '#5a4a2a'] },
  hills: { label: 'Hills', sight: 1.3, view: CFG.HILLS_VIEW, footstep: 'rock', pines: 0.9, rule: 'High ground. You see farther, and are seen from farther.', trees: 14, rocks: 16, bushes: 2, grass: 3, herbs: 0, far: ['rocks'], ground: ['#9a8a5e', '#8c7d54', '#a5966a', '#7d7350'] },
  marsh: { label: 'Marsh', soft: true, pines: 0, rule: 'Mud slows everyone who crosses it. Herbs grow here.', trees: 22, rocks: 2, bushes: 2, grass: 14, herbs: 9, far: ['grass', 'herbs'], ground: ['#4a5a30', '#566234', '#3f5236', '#5d6238'] },
  meadow: { label: 'Meadow', grazing: true, pines: 0, rule: 'Berries and rabbits. Wolves come at dusk.', trees: 12, rocks: 2, bushes: 8, grass: 14, herbs: 2, far: ['bushes', 'grass'], ground: ['#a3a352', '#94a04c', '#b0a75a', '#869a48'] },
  ruins: { label: 'Ruins', footstep: 'rock', rule: 'Old walls block sight and arrows. Search for what was left behind.', trees: 16, rocks: 4, bushes: 1, grass: 3, herbs: 0, far: [], ground: ['#7c7a70', '#6b6f5e', '#87826f', '#5f6a4c'] },
};
// What a land is like unless it says otherwise. The centre, which belongs to none, is like this.
const ANY_LAND = { sight: 1, view: 1, footstep: 'grass', soft: false, covert: false, grazing: false, pines: 0.3 };
Object.values(BIOMES).forEach((land) => Object.setPrototypeOf(land, ANY_LAND));
const HURDLE_NAMES = { rampart: 'broken wall', trunk: 'great fallen tree', sill: 'low wall', column: 'fallen column', log: 'log' };

// lands(rnd) = which land lies in each wedge, near the centre and far from it.
// centre = what grows in the middle. river, mud, walls = the land each is in. cave, cache = the land each is in, and how far out. In px, as are the crags and hills.
// crags = where each stands, and what lies on top. A double one has a second crag on the first. They need the most room, so they come first.
// hurdles = long, low things that you jump over or walk round. No tribute's sight or arrow is stopped by one. hills = half their length and half their width.
// closing = what can take its far zones besides fire and poison: how many, and in which lands.
const ARENAS = {
  wilds: {
    label: 'The Wilds',
    lands(rnd) { const around = rnd.shuffle(['forest', 'hills', 'marsh', 'meadow', 'ruins']); return { near: around, far: around }; },
    centre: { trees: 14, rocks: 3, bushes: 2, grass: 4, herbs: 0, far: [] },
    river: 'forest', mud: 'marsh', walls: 'ruins',
    cave: { land: 'hills', out: [640, 1040] }, cache: { land: 'ruins', out: 1180 },
    crags: [
      { biome: 'hills', holds: 'salve', double: true }, { biome: 'meadow', holds: 'snare', double: true }, { biome: 'hills', holds: 'bandage' }, { biome: 'forest', holds: 'water' },
      { biome: 'ruins', holds: 'salve' }, { biome: 'marsh', holds: 'bandage' },
    ],
    hurdles: [ // most of them in the ruins
      { art: 'rampart', biome: 'ruins', count: 2, pieces: [10, 14] }, { art: 'trunk', biome: 'forest', count: 1, pieces: [8, 10] }, { art: 'trunk', biome: 'meadow', count: 1, pieces: [8, 10] },
      { art: 'sill', biome: 'ruins', count: 2, pieces: [3, 3] }, { art: 'column', biome: 'ruins', count: 3, pieces: [3, 3] },
      { art: 'log', biome: 'forest', count: 1, pieces: [3, 3] }, { art: 'log', biome: 'marsh', count: 1, pieces: [3, 3] },
    ],
    hills: [
      { biome: 'hills', long: [250, 290], short: [205, 235] }, { biome: 'meadow', long: [215, 250], short: [180, 205] },
    ],
    closing: { brindles: { count: CFG.BRINDLE_ZONES, lands: ['forest', 'hills', 'ruins'] }, frost: { count: CFG.FROST_ZONES, lands: ['meadow', 'hills'] } },
  },
};
// A seed ends in its arena and its plot (js/plots.js), if it has them, so retries and saved runs keep both: 1234~storm~badlands.
const markOf = (seed, marks) => String(seed).split('~').slice(1).find((mark) => Object.hasOwn(marks, mark));
const arenaOf = (seed) => ARENAS[markOf(seed, ARENAS) || 'wilds'];
