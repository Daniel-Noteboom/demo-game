// The Training Centre's hall: one room, with everything in it at so many px from its middle. Stations are marked out on the floor.
//   teaches  which of TALENTS or trained stats it is for, or null
//   posts    where people train: [x, y, the way they face, what they do there (DRILLS, js/hall-crowd.js)]
const HALL = {
  halfWide: 352, halfTall: 256,
  door: { x: -322, y: 0 },
  corners: [[-165, 45], [165, 60], [-165, -60], [185, -45], [20, 105], [-10, 190]], // where people stand about and talk
};
const FACING = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };
const STATIONS = {
  archery: { label: 'Archery', teaches: null, color: 0xffd166, x: -230, y: -150, w: 190, h: 120, posts: [[-170, -180, FACING.left, 'shoot'], [-170, -150, FACING.left, 'shoot'], [-170, -120, FACING.left, 'shoot']] },
  sparring: { label: 'Sparring', teaches: 'strength', color: 0xff8a6b, x: 0, y: -10, r: 82, posts: [[-22, -40, FACING.right, 'spar'], [22, -40, FACING.left, 'spar'], [-22, 22, FACING.right, 'spar'], [22, 22, FACING.left, 'spar']] },
  climbing: { label: 'Climbing', teaches: 'climbing', color: 0x9fd68a, x: 255, y: -150, w: 140, h: 110, posts: [[219, -160, FACING.up, 'climb'], [255, -160, FACING.up, 'climb'], [291, -160, FACING.up, 'climb']] },
  snares: { label: 'Snares', teaches: 'snares', color: 0xd9b27a, x: -270, y: 110, w: 110, h: 120, posts: [[-262, 74, FACING.left, 'kneel'], [-262, 110, FACING.left, 'kneel'], [-262, 146, FACING.left, 'kneel']] },
  plants: { label: 'Plants', teaches: 'healing', color: 0x8fd0ff, x: -95, y: 150, w: 130, h: 84, posts: [[-131, 140, FACING.down, 'kneel'], [-95, 140, FACING.down, 'kneel'], [-59, 140, FACING.down, 'kneel']] },
  fire: { label: 'Fire', teaches: 'fire', color: 0xffa866, x: 95, y: 150, w: 130, h: 84, posts: [[60, 152, FACING.right, 'kneel'], [95, 124, FACING.down, 'kneel'], [130, 152, FACING.left, 'kneel']] },
  camouflage: { label: 'Camouflage', teaches: 'stealth', color: 0xc9b8f0, x: 265, y: 120, w: 120, h: 100, posts: [[229, 108, FACING.down, 'kneel'], [265, 108, FACING.down, 'kneel'], [301, 108, FACING.down, 'kneel']] },
  hands: { label: 'Quick hands', teaches: 'hands', color: 0xf2e6c9, x: 0, y: -165, w: 210, h: 70, posts: [[-66, -160, FACING.up, 'grab'], [-22, -160, FACING.up, 'grab'], [22, -160, FACING.up, 'grab'], [66, -160, FACING.up, 'grab']] },
  listening: { label: 'Listening', teaches: 'hearing', color: 0x8fe0c8, x: 285, y: 0, w: 90, h: 80, posts: [[282, -16, FACING.right, 'listen'], [282, 18, FACING.right, 'listen']] },
  run: { label: 'The run', teaches: 'speed', color: 0xff9fc0, x: 0, y: 228, w: 660, h: 40, posts: [[-290, 228, FACING.right, 'run'], [-60, 228, FACING.right, 'run'], [150, 228, FACING.right, 'run']] },
};
// What stands in it: [art, x, y, turn, how far round its middle it's solid]. Logs to jump are laid like any other (js/hurdles.js).
const FURNITURE = [
  ...[-180, -150, -120].map((y) => ['target', -334, y, 0, 12]),
  ...[74, 110, 146].map((y) => ['benchSnares', -298, y, Math.PI / 2, 19]),
  ...[-131, -95, -59].map((x) => ['benchPlants', x, 176, 0, 19]),
  ...[229, 265, 301].map((x) => ['benchPaint', x, 144, 0, 19]),
  ...[-66, -22, 22, 66].map((x) => ['rack', x, -192, 0, 15]),
  ...[219, 255, 291].map((x) => ['rope', x, -184, 0, 12]),
  ['screen', 322, 0, Math.PI / 2, 14],
];
const FIRE_BOWL = { x: 95, y: 158 };
const RUN_LOGS = [-180, 0, 180].map((x) => ({ x, y: 228 }));
// What E does for you there, in words.
const trainsIn = (id) => { const { label, teaches } = STATIONS[id], skill = TALENTS[teaches]; return teaches ? `${label}: train ${skill ? `the ${skill.label.toLowerCase()} skill` : teaches}` : `${label}: show what you can do`; };
const inHall = ([x, y]) => ({ x: CENTER + x, y: CENTER + y });
