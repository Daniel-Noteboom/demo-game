// The arenas the Games can be held in: what each is made of, as data. js/biomes.js and js/world.js lay one out from its seed.
// Rules ask what the ground is like (`landAt`), never which arena it is or what the land is called.

// The lands. sight = how far off someone out in the open there is spotted, and view = how far they see themselves. footstep = what it sounds like underfoot, soft = it always shows footprints,
// pace = how fast everyone moves there, covert = people go there to hide, grazing = where rabbits live and wolves hunt at dusk, and pines = the share of its trees that are, or that are of
// the kind `tall` names. The rest are of the kind `leafy` names.
// The counts are how many of each thing grow there; the ones in `far` grow mostly in the far zone, which closes first. found = what the guide says you go there for.
const BIOMES = {
  forest: { label: 'Forest', found: 'Wood.', sight: 0.7, footstep: 'forest', covert: true, pines: 0.5, rule: 'The trees close in. You are harder to spot here.', trees: 52, rocks: 3, bushes: 3, grass: 6, herbs: 3, far: ['trees'], ground: ['#2f4a22', '#3a5228', '#4a4a26', '#5a4a2a'] },
  hills: { label: 'Hills', found: 'Stone, and the cave.', sight: 1.3, view: CFG.HILLS_VIEW, footstep: 'rock', pines: 0.9, rule: 'High ground. You see farther, and are seen from farther.', trees: 14, rocks: 16, bushes: 2, grass: 3, herbs: 0, far: ['rocks'], ground: ['#9a8a5e', '#8c7d54', '#a5966a', '#7d7350'] },
  marsh: { label: 'Marsh', found: 'Herbs and tall grass.', soft: true, pines: 0, rule: 'Mud slows everyone who crosses it. Herbs grow here.', trees: 22, rocks: 2, bushes: 2, grass: 14, herbs: 9, far: ['grass', 'herbs'], ground: ['#4a5a30', '#566234', '#3f5236', '#5d6238'] },
  meadow: { label: 'Meadow', found: 'Berries, rabbits and tall grass.', grazing: true, pines: 0, rule: 'Berries and rabbits. Wolves come at dusk.', trees: 12, rocks: 2, bushes: 8, grass: 14, herbs: 2, far: ['bushes', 'grass'], ground: ['#a3a352', '#94a04c', '#b0a75a', '#869a48'] },
  ruins: { label: 'Ruins', found: 'Food, bandages and the supply cache.', footstep: 'rock', rule: 'Old walls block sight and arrows. Search for what was left behind.', trees: 16, rocks: 4, bushes: 1, grass: 3, herbs: 0, far: [], ground: ['#7c7a70', '#6b6f5e', '#87826f', '#5f6a4c'] },
  // of the Badlands
  flats: { label: 'Flats', found: 'Stone, a spring and the supply cache.', sight: 1.2, soft: true, pines: 0, leafy: 'juniper', rule: 'Open sand. You are spotted from far off, and every step shows.', trees: 9, rocks: 15, bushes: 6, grass: 3, herbs: 2, far: [], ground: ['#cf9a62', '#d8a870', '#c48d55', '#dcb07c'] },
  wash: { label: 'Wash', found: 'Wood, berries, herbs and rabbits.', sight: 0.9, covert: true, grazing: true, pines: 0, leafy: 'juniper', rule: 'A dry creek. Nearly everything that grows, grows here.', trees: 30, rocks: 4, bushes: 7, grass: 9, herbs: 7, far: ['trees'], ground: ['#a8905c', '#b59c68', '#948a50', '#a07f50'] },
  tableland: { label: 'Tableland', found: 'Crags, stone and the cave.', sight: 1.2, footstep: 'rock', pines: 0, leafy: 'juniper', rule: 'Bare rock. It shows no footprints, and there is shade by every crag.', trees: 17, rocks: 20, bushes: 4, grass: 3, herbs: 2, far: ['rocks'], ground: ['#a9683f', '#b5764a', '#985a36', '#bd8456'] },
  // of the Clock
  strand: { label: 'Strand', found: 'The pools, stone and driftwood.', sight: 1.2, soft: true, pines: 1, tall: 'palm', rule: 'Open sand. Fast going, but you are spotted from far off and every step shows.', trees: 12, rocks: 10, bushes: 5, grass: 6, herbs: 3, far: [], ground: ['#e0cc96', '#d8c088', '#e8d8a8', '#cdb67c'] },
  jungle: { label: 'Jungle', found: 'Wood, berries, herbs, rabbits, the cave and the supply cache.', sight: 0.6, pace: 0.85, footstep: 'forest', covert: true, grazing: true, pines: 0.35, tall: 'palm', leafy: 'jungle', rule: 'You are hard to spot in here, and slow going.', trees: 78, rocks: 8, bushes: 13, grass: 15, herbs: 11, far: [], ground: ['#1f4a26', '#28562c', '#2f5f2a', '#18401f'] },
};
// What a land is like unless it says otherwise, and the centre of an arena too, which belongs to none.
const ANY_LAND = { sight: 1, view: 1, pace: 1, footstep: 'grass', soft: false, covert: false, grazing: false, pines: 0.3, tall: 'pine', leafy: 'tree' };
Object.values(BIOMES).forEach((land) => Object.setPrototypeOf(land, ANY_LAND));
const HURDLE_NAMES = { rampart: 'broken wall', trunk: 'great fallen tree', sill: 'low wall', column: 'fallen column', log: 'log' };

// A ring of lands, turned and mirrored at random.
const ringOf = (ring, rnd) => { const from = rnd.between(0, ring.length - 1), way = rnd.frac() < 0.5 ? 1 : -1; return ring.map((_, i) => ring[(from + way * i + ring.length) % ring.length]); };

// lands = those it has. layOut(rnd) = which of them lies in each wedge, near the centre and far from it. about = what the guide says of it, and told = what you are told before you go in.
// ponds = the lands with a pond, one for each time they are named, if it isn't one in every wedge, less those that the difficulty leaves out. pondsOut = how far out they lie, and water = their name.
// salt = nobody can drink from the lake. hours = when they strike, as shares of the day, and what comes (js/hours.js). closesSooner = its ground closes as fast as in the next harder mode.
// plots = the surprises the Gamemakers may have for it (js/plots.js). heat = when it is hot, as shares of the day (js/heat.js). weather = how much likelier each kind is than usual.
// centre = the middle, as a land of its own. river, mud, walls = the land each is in. cave, cache = the land each is in, and how far out. In px, as are the crags and hills.
// crags = where each stands, and what lies on top. A double one has a second crag on the first. They need the most room, so they come first. byWater = it overlooks a pond, and wedge = the only one it may stand in.
// hurdles = long, low things that you jump over or walk round. No tribute's sight or arrow is stopped by one. hills = half their length and half their width.
// closing = what can take its far zones besides fire and poison: how many, and in which lands.
// look = how it is painted: the soil and patches over it, tufts and flowers, and what stands round the edge, painted in 2D and modelled in 3D on bare `earth`. tint = the colour that
// rock, grass and bushes take on there.
const ARENAS = {
  wilds: {
    label: 'Wilds', plots: ['flood', 'storm', 'drought', 'snow'],
    about: 'Five lands surround the centre, in a new order every Games. The map (M) names those you\'ve entered.',
    lands: ['forest', 'hills', 'marsh', 'meadow', 'ruins'],
    layOut(rnd) { const around = rnd.shuffle([...this.lands]); return { near: around, far: around }; },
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
    look: {
      soil: '#587f38', patches: ['#4b7331', '#648c40', '#6f9745', '#7ca04c', '#537b36', '#88a552'], tufts: ['#3a5c26', '#75a045', '#8cb452', '#4a7230'], flowers: ['#f1e9d2', '#f5d34b', '#c58fd6', '#ffffff'],
      painted: ['pine0', 'pine1', 'tree0', 'tree1', 'tree2'], standing: ['pine0', 'pine1', 'pine1', 'tree0', 'tree2'], earth: '#465030', tint: {},
    },
  },
  badlands: {
    label: 'Badlands', plots: ['storm', 'drought'], heat: [0.42, 0.66], weather: { mist: 0, rain: 0.5 },
    about: 'Sand and red rock, and only three springs. Around noon the heat makes you thirsty twice as fast, unless you keep under a tree, in the cave or close by a rock.',
    told: 'There are only three springs, and around noon you get thirsty twice as fast out of the shade.',
    lands: ['flats', 'wash', 'tableland'],
    layOut(rnd) { const around = ringOf(['flats', 'flats', 'wash', 'tableland', 'tableland'], rnd); return { near: around, far: around }; },
    centre: { leafy: 'juniper', pines: 0, trees: 6, rocks: 6, bushes: 2, grass: 2, herbs: 0, far: [] },
    ponds: ['flats', 'wash', 'tableland'], water: 'springs', creek: 'wash',
    cave: { land: 'tableland', out: [640, 1040] }, cache: { land: 'flats', out: 1180 },
    crags: [
      { biome: 'tableland', holds: 'salve', double: true, byWater: true }, { biome: 'tableland', holds: 'snare', double: true }, { biome: 'tableland', holds: 'food', double: true }, { biome: 'flats', holds: 'water', double: true },
      { biome: 'tableland', holds: 'bandage' }, { biome: 'tableland', holds: 'water' }, { biome: 'tableland', holds: 'bandage' }, { biome: 'tableland', holds: 'snare' },
      { biome: 'flats', holds: 'bandage' }, { biome: 'flats', holds: 'food' }, { biome: 'flats', holds: 'snare' }, { biome: 'wash', holds: 'water' }, { biome: 'wash', holds: 'salve' },
    ],
    hurdles: [
      { art: 'trunk', biome: 'wash', count: 1, pieces: [8, 10] }, { art: 'log', biome: 'wash', count: 2, pieces: [3, 3] },
    ],
    hills: [],
    closing: { brindles: { count: CFG.BRINDLE_ZONES, lands: ['tableland', 'wash'] } },
    look: {
      soil: '#c99360', patches: ['#c08a55', '#d3a06c', '#b98150', '#d9ab78', '#c7925c', '#ba8a5a'], tufts: ['#a98a4c', '#8f7f45', '#c0a262', '#9c8a52'], flowers: [],
      painted: ['butte0', 'butte1', 'butte2'], standing: ['butte0', 'butte1', 'butte2'], earth: '#9a5f3c', tint: { rock: 0xffb98c, grass: 0xe6cf8e, bush: 0xdcd0a0 },
    },
  },
  clock: {
    label: 'Clock', plots: [], closesSooner: true,
    about: 'A strand of sand round the centre, and jungle beyond it. Four times a day a bell tolls and the next wedge clockwise is struck, from the strand to the rim. Each wedge has a danger of its own, and one has none.',
    told: 'When the bell tolls, the next wedge clockwise is struck. Once it has passed, the pool there is full for a while.',
    lands: ['strand', 'jungle'],
    layOut() { return { near: WEDGES.map(() => 'strand'), far: WEDGES.map(() => 'jungle') }; },
    centre: { pines: 1, tall: 'palm', trees: 5, rocks: 4, bushes: 2, grass: 3, herbs: 0, far: [] },
    ponds: ['strand', 'strand', 'strand', 'strand', 'strand'], pondsOut: [620, 720], water: 'pools', salt: true,
    hours: { at: [0.067, 0.313, 0.56, 0.807], kinds: ['fire', 'poison', 'brindles', 'frost', null] },
    cave: { land: 'jungle', out: [1150, 1200] }, cache: { land: 'jungle', out: 1180 },
    crags: ['salve', 'snare', 'bandage', 'water', 'food'].map((holds, wedge) => ({ biome: 'jungle', wedge, holds })),
    hurdles: [
      { art: 'trunk', biome: 'strand', count: 2, pieces: [8, 10] }, { art: 'trunk', biome: 'jungle', count: 1, pieces: [8, 10] }, { art: 'log', biome: 'strand', count: 5, pieces: [3, 3] },
    ],
    hills: [],
    closing: {},
    look: {
      soil: '#dcc890', patches: ['#d2bb7e', '#e4d2a0', '#cbb277', '#eadcb0', '#d8c48c', '#c8b074'], tufts: ['#8f9a4c', '#a7ab62', '#6f8a40', '#b9b272'], flowers: ['#f2e9d8', '#e58fb0', '#f5c34b'],
      painted: ['jungle0', 'jungle1', 'jungle2', 'palm0', 'palm1'], standing: ['jungle0', 'jungle1', 'jungle2', 'palm0', 'palm1'], earth: '#24401f', tint: {},
    },
  },
};
Object.values(ARENAS).forEach(({ centre }) => Object.setPrototypeOf(centre, ANY_LAND));
// A seed ends in its arena and its plot (js/plots.js), if it has them, so retries and saved runs keep both: 1234~storm~badlands.
const markOf = (seed, marks) => String(seed).split('~').slice(1).find((mark) => Object.hasOwn(marks, mark));
const ChosenArena = new Choice('Arena', { param: 'arena', key: 'arena-land', options: { chance: { label: 'Chance' }, ...ARENAS }, usual: 'chance' });
// ?arena=badlands decides it for this visit.
const arenaOf = (seed) => ARENAS[[params.get('arena'), markOf(seed, ARENAS)].find((id) => Object.hasOwn(ARENAS, id))] || ARENAS.wilds;
// Which one new Games are held in. By chance it is the Wilds as often as any two others, and always for someone's first Games.
const drawArena = () => (ChosenArena.id !== 'chance' ? ChosenArena.id : Run.isNew() ? 'wilds' : Phaser.Math.RND.pick(['wilds', ...Object.keys(ARENAS)]));
