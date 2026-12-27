// Shared settings, read by every other script.
const params = new URLSearchParams(location.search);

const CFG = {
  WIDTH: 960,
  HEIGHT: 640,
  WORLD: 2600,
  ZOOM: 1.45, // camera zoom: bigger, more detailed characters
  DAY_SECONDS: Number(params.get('day')) || 300, // one in-arena day (design target ~15 min; 5 min for the slice)
  COUNTDOWN: params.has('autoplay') ? 0 : 5,
  START_RADIUS: 360,
  PLAYER_SPEED: 140,
  AI_SPEED: 118,
  SNEAK: 0.5, // share of full speed while holding Shift
  HP_REGEN_PER_SEC: 0.6, // when fed and watered
  HUNGER_PER_MIN: 12,
  THIRST_PER_MIN: 18,
  STARVE_DPS: 1.5,
  AI_APPETITE: 0.5, // rivals need less food and water than you, so scarcity doesn't empty the arena
  // food is scarce: a day costs about 75 hunger with the night, a handful of berries gives back 18
  BUSHES: 18,
  BERRIES_PER_BUSH: 2,
  BERRY_REGROW_SECONDS: 240, // per handful; one more grows back overnight
  FOOD_VALUE: { berries: 18, food: 45, meat: 35 },
  // AI fights against you are sharp; AI fights among themselves are cagey, so the field lasts
  AMBUSH_DAMAGE: 2, // your melee hits on someone who hasn't noticed you
  WINDUP_LUNGE: 0.5, // share of full speed while winding up a swing
  AI_VS_AI_DAMAGE: 0.55,
  ANIMAL_VS_AI_DAMAGE: 0.4,
  AI_KILLS_PER_DAY: 3, // rivals only pick fights with each other up to this many kills, spread over the day
  FINALE_AT: 5, // from day 2, once this few are left, nobody hides by day: everyone hunts near the centre
  HUNT_RANGE: 260,
  KILL_REST_MS: 40000, // a hunter rests after a kill
  CHASE_MS: 8000, // give up a chase this long after the last hit
  CHASE_REST_MS: 20000, // and catch their breath before starting another
  MAX_ATTACKERS: 2, // melee attackers on you at once; the rest circle
  CORNUCOPIA_AREA: 320, // lone hunters leave this ground to the pack

  // the Career pack: scouts in pairs by day, regroups around a campfire at dusk
  SCOUT_FROM: 0.2, // share of the day
  PACK_CALL: 500, // how far off packmates join a fight
  PACK_CALL_SCOUTING: 300,
  PACK_HEARD: 900, // you can tell which way they are within this distance
  PACK_SHAKEN_MS: 10000, // they fall back from whoever killed one of them

  // how far away a tribute can be noticed
  SIGHT: 360,
  SIGHT_SNEAKING: 210,
  SIGHT_COVER_MOVING: 160,
  SIGHT_COVER_STILL: 65,
  SIGHT_SHELTER: 60,
  SIGHT_BEHIND: 0.4, // multiplier outside the field of view
  SIGHT_DUSK: 0.75,
  FIELD_OF_VIEW: 1.25, // half-angle, radians
  REVEAL_MS: 2500, // attacking gives away your cover

  // water is for drinking, not for fighting
  CHILL_GRACE: 3, // seconds in a pond before it hurts
  CHILL_MAX: 8,
  CHILL_DPS: 3,
  CHILL_SLOW: 0.4, // slowdown at full chill, until you warm up

  DUSK: 0.75, // share of the day
  NIGHT_COLD_DAMAGE: 20, // sleeping without shelter
  NIGHT_SHELTER_HEAL: 30,
  NIGHT_DRAIN: 15, // hunger and thirst lost overnight
  WOOD_FOR_SHELTER: 6,
  WOOD_PER_TREE: 3,
  GATHER_SECONDS: 1.4, // per piece of wood (half with an axe)
};

const CENTER = CFG.WORLD / 2;

// Looks: shirt, pants, skin, hair (hex numbers). pack = travels and fights with the others in that pack.
const PLAYER_INFO = {
  name: 'You', region: 9, type: 'player',
  look: { shirt: 0x2f6fd6, pants: 0x2c3442, skin: 0xe0b48f, hair: 0x5a3a22, hairStyle: 'short' },
};
const AI_ROSTER = [
  // the Career pack: trained volunteers who hunt together until only they remain
  { name: 'Rowan', region: 1, type: 'hunter', pack: 'careers', look: { shirt: 0xb83a32, pants: 0x3a2f2a, skin: 0xc68a63, hair: 0x1c1410, hairStyle: 'buzz' } },
  { name: 'Brynn', region: 1, type: 'hunter', pack: 'careers', look: { shirt: 0xc9b037, pants: 0x3a3226, skin: 0xf2cfae, hair: 0xe3c46b, hairStyle: 'long' } },
  { name: 'Cole', region: 2, type: 'hunter', pack: 'careers', look: { shirt: 0x7d4aa8, pants: 0x2a2a33, skin: 0x8d5a3c, hair: 0x120d0a, hairStyle: 'short' } },
  { name: 'Dax', region: 4, type: 'hunter', pack: 'careers', look: { shirt: 0x2f8f6a, pants: 0x29332e, skin: 0xd9a77e, hair: 0x2b1a10, hairStyle: 'buzz' } },
  // loners
  { name: 'Sable', region: 6, type: 'hunter', look: { shirt: 0x4a4a52, pants: 0x222228, skin: 0xb07a52, hair: 0x0f0b08, hairStyle: 'long' } },
  { name: 'Thorne', region: 10, type: 'hunter', look: { shirt: 0x8a5a2b, pants: 0x3b2f22, skin: 0xe4b896, hair: 0x7a3e1d, hairStyle: 'short' } },
  { name: 'Mira', region: 5, type: 'hider', look: { shirt: 0xd99a2b, pants: 0x4a3b2a, skin: 0xf0c9a5, hair: 0xb5562a, hairStyle: 'long' } },
  { name: 'Ash', region: 11, type: 'hider', look: { shirt: 0x3a9db3, pants: 0x3b4a3a, skin: 0xd9a77e, hair: 0xd8c27a, hairStyle: 'long' } },
  { name: 'Wren', region: 8, type: 'hider', look: { shirt: 0xc2567a, pants: 0x3a2a33, skin: 0x9a6644, hair: 0x1a120c, hairStyle: 'long' } },
  { name: 'Lio', region: 3, type: 'hider', look: { shirt: 0x5c7fd1, pants: 0x2f3442, skin: 0xe8c3a0, hair: 0x3b2516, hairStyle: 'short' } },
  { name: 'Juno', region: 7, type: 'hider', look: { shirt: 0x6b8f3a, pants: 0x353d27, skin: 0xc28c66, hair: 0x5e2f1a, hairStyle: 'short' } },
];
// How each kind of rival fights. cooldown = how much slower than you they swing.
const SKILLS = {
  career: { cooldown: 1.6, miss: 0.15, speed: 1 },
  loner: { cooldown: 1.3, miss: 0.1, speed: 1.08 },
  hider: { cooldown: 1.5, miss: 0.2, speed: 1 },
};
const ALL_TRIBUTES = [PLAYER_INFO, ...AI_ROSTER];
ALL_TRIBUTES.forEach((t, i) => { t.key = `trib${i}`; t.color = t.look.shirt; });

// Weapons. rank = how much the AI wants it. windup = warning (ms) before a rival's blow lands. arc = half-width of a melee swing (radians).
const WEAPONS = {
  fists: { label: 'Fists', blurb: 'weak, but always with you', range: 38, damage: 6, cooldown: 500, windup: 320, arc: 0.9, knock: 160, rank: 0 },
  knife: { label: 'Knife', blurb: 'quick and reliable', range: 54, damage: 16, cooldown: 600, windup: 380, arc: 0.8, knock: 200, rank: 1 },
  spear: { label: 'Spear', blurb: 'long reach, narrow thrust', range: 88, damage: 20, cooldown: 950, windup: 480, arc: 0.32, knock: 240, rank: 2 },
  axe: { label: 'Axe', blurb: 'slow, heavy, wide swing', range: 60, damage: 30, cooldown: 1350, windup: 620, arc: 1.0, knock: 380, rank: 2 },
  bow: { label: 'Bow', blurb: 'shoots arrows from range', range: 520, damage: 22, cooldown: 1100, windup: 550, ranged: true, speed: 540, rank: 3 },
};
const WEAPON_KINDS = ['knife', 'spear', 'axe', 'bow'];
const ARROWS_WITH_BOW = 6;
const ARROWS_PER_BUNDLE = 5;

// Wild animals
const ANIMALS = {
  rabbit: { label: 'Rabbit', hp: 12, speed: 70, flee: 170, sight: 170, meat: 1, count: 8 },
  boar: { label: 'Boar', hp: 70, speed: 55, charge: 190, damage: 14, cooldown: 1500, sight: 90, meat: 2, count: 7 },
  wolf: { label: 'Wolf', hp: 45, speed: 85, chase: 150, damage: 9, cooldown: 1100, sight: 170, duskSight: 320, meat: 1, packs: 2, packSize: 3 },
};
