// Shared settings, read by every other script.
const params = new URLSearchParams(location.search);

const CFG = {
  WIDTH: 960,
  HEIGHT: 640,
  WORLD: 2000,
  ZOOM: 1.45, // camera zoom: bigger, more detailed characters
  DAY_SECONDS: Number(params.get('day')) || 300, // one in-arena day (design target ~15 min; 5 min for the slice)
  COUNTDOWN: params.has('autoplay') ? 0 : 5,
  START_RADIUS: 330,
  PLAYER_SPEED: 165,
  AI_SPEED: 125,
  HP_REGEN_PER_SEC: 0.6, // when fed and watered
  HUNGER_PER_MIN: 12,
  THIRST_PER_MIN: 18,
  STARVE_DPS: 1.5,
  AI_COOLDOWN_SCALE: 2.2, // AI swings slower than you
  AI_MISS_CHANCE: 0.35,
  SIGHT: 360,
  HUNT_RANGE: 230,
  KILL_REST_MS: 40000, // a hunter rests after a kill
};

const CENTER = CFG.WORLD / 2;

// Looks: shirt, pants, skin, hair (hex numbers)
const PLAYER_INFO = {
  name: 'You', region: 9, type: 'player',
  look: { shirt: 0x2f6fd6, pants: 0x2c3442, skin: 0xe0b48f, hair: 0x5a3a22, hairStyle: 'short' },
};
const AI_ROSTER = [
  { name: 'Rowan', region: 2, type: 'hunter', look: { shirt: 0xb83a32, pants: 0x3a2f2a, skin: 0xc68a63, hair: 0x1c1410, hairStyle: 'buzz' } },
  { name: 'Mira', region: 5, type: 'hider', look: { shirt: 0xd99a2b, pants: 0x4a3b2a, skin: 0xf0c9a5, hair: 0xb5562a, hairStyle: 'long' } },
  { name: 'Cole', region: 7, type: 'hunter', look: { shirt: 0x7d4aa8, pants: 0x2a2a33, skin: 0x8d5a3c, hair: 0x120d0a, hairStyle: 'short' } },
  { name: 'Ash', region: 11, type: 'hider', look: { shirt: 0x3a9db3, pants: 0x3b4a3a, skin: 0xd9a77e, hair: 0xd8c27a, hairStyle: 'long' } },
];
const ALL_TRIBUTES = [PLAYER_INFO, ...AI_ROSTER];
ALL_TRIBUTES.forEach((t, i) => { t.key = `trib${i}`; t.color = t.look.shirt; });

// Weapons. rank = how much the AI wants it. arc = half-width of a melee swing (radians).
const WEAPONS = {
  fists: { label: 'Fists', blurb: 'weak, but always with you', range: 38, damage: 6, cooldown: 500, arc: 0.9, knock: 160, rank: 0 },
  knife: { label: 'Knife', blurb: 'quick and reliable', range: 54, damage: 16, cooldown: 600, arc: 0.8, knock: 200, rank: 1 },
  spear: { label: 'Spear', blurb: 'long reach, narrow thrust', range: 88, damage: 20, cooldown: 950, arc: 0.32, knock: 240, rank: 2 },
  axe: { label: 'Axe', blurb: 'slow, heavy, wide swing', range: 60, damage: 30, cooldown: 1350, arc: 1.0, knock: 380, rank: 2 },
  bow: { label: 'Bow', blurb: 'shoots arrows from range', range: 520, damage: 22, cooldown: 1100, ranged: true, speed: 540, rank: 3 },
};
const WEAPON_KINDS = ['knife', 'spear', 'axe', 'bow'];
const ARROWS_WITH_BOW = 6;
const ARROWS_PER_BUNDLE = 5;
