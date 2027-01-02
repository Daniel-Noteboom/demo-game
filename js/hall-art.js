// How the Training Centre's hall looks. Its floor is painted as the arena's ground is, and its furniture stands in arena.trees like rocks and logs do,
// so both views draw those as they always do. Only the walls, the roof and the Gamemakers' balcony are 3D's own.
const HALL_WALL = 18, HALL_HIGH = 4.2; // how thick its walls are, in px, and how high, in units
const BALCONY = { half: 120, deep: 46, up: 1.9 };

function paintHall(arena) {
  const { size } = LAND, { halfWide: w, halfTall: h } = HALL, tile = 32;
  canvasTex(arena, 'ground', size, size, (ctx) => {
    const fill = (color, x, y, wide, tall) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, tall); };
    fill('#101215', 0, 0, size, size);
    ctx.translate(CENTER - LAND.from, CENTER - LAND.from);
    fill('#3a3e46', -w - HALL_WALL, -h - HALL_WALL, (w + HALL_WALL) * 2, (h + HALL_WALL) * 2);
    fill('#5d5a55', -w, -h, w * 2, h * 2);
    for (let x = -w; x < w; x += tile) for (let y = -h; y < h; y += tile) if ((x + w + y + h) / tile % 2) fill('#66625c', x, y, tile, tile);
    Object.values(STATIONS).forEach(({ x, y, w: wide, h: tall, r, color }) => {
      const css = Phaser.Display.Color.IntegerToColor(color).rgba;
      Object.assign(ctx, { strokeStyle: css, lineWidth: 3, fillStyle: css });
      if (r) circle(ctx, x, y, r); else { ctx.beginPath(); ctx.rect(x - wide / 2, y - tall / 2, wide, tall); }
      ctx.globalAlpha = 0.13; ctx.fill();
      ctx.globalAlpha = 0.85; ctx.stroke();
      ctx.globalAlpha = 1;
    });
    fill('#7d1f2c', -w - HALL_WALL, HALL.door.y - 34, HALL_WALL + 4, 68); // the doors
    fill('#d9a83c', -w - HALL_WALL, HALL.door.y - 2, HALL_WALL + 4, 4);
  }, 1);
}

// Drawn once, the first time someone goes in.
function drawFurniture(scene) {
  if (scene.textures.exists('rack')) return;
  const put = (key, w, h, draw) => canvasTex(scene, key, w, h, (ctx) => { ctx.translate(w / 2, h / 2); draw(ctx); });
  const block = (ctx, color, x, y, w, h, r = 2) => { ctx.fillStyle = color; roundRect(ctx, x, y, w, h, r); ctx.fill(); };
  const disc = (ctx, color, x, y, r) => { ctx.fillStyle = color; circle(ctx, x, y, r); ctx.fill(); };
  const bench = (key, goods) => put(key, 40, 30, (ctx) => { block(ctx, '#4d341c', -19, -13, 38, 26); block(ctx, '#7a5632', -18, -12, 36, 23); goods(ctx); });
  bench('benchSnares', (ctx) => { ctx.strokeStyle = '#d8c48c'; ctx.lineWidth = 2; [-8, 7].forEach((x) => { circle(ctx, x, -1, 5); ctx.stroke(); }); });
  bench('benchPlants', (ctx) => { ['#4f8a35', '#8a2f5a', '#c9a24a', '#5fa04a'].forEach((color, i) => disc(ctx, color, -12 + i * 8, i % 2 ? 2 : -3, 3.6)); });
  bench('benchPaint', (ctx) => { ['#3f6b35', '#6b4a2f', '#8fa36b'].forEach((color, i) => { disc(ctx, '#2b2f35', -11 + i * 11, -1, 5); disc(ctx, color, -11 + i * 11, -1, 3.8); }); });
  put('target', 14, 30, (ctx) => { block(ctx, '#5c412b', -6, -3, 5, 6); [[13, '#e9e4d6'], [9, '#c0392b'], [4, '#ffd166']].forEach(([half, color]) => block(ctx, color, 0, -half, 4, half * 2, 1)); });
  put('rack', 38, 18, (ctx) => { block(ctx, '#5c412b', -18, -2, 36, 5); [-11, 0, 11].forEach((x) => { block(ctx, '#9a7a4a', x - 1.5, -8, 3, 14); block(ctx, '#dfe7ea', x - 2, -9, 4, 6, 1); }); });
  put('rope', 38, 20, (ctx) => { block(ctx, '#6b4a2f', -18, -3, 36, 6); [-16, 16].forEach((x) => disc(ctx, '#4d341c', x, 0, 4)); disc(ctx, '#d8c48c', 0, 2, 4); });
  put('screen', 64, 10, (ctx) => { block(ctx, '#2f6b5a', -31, -3, 62, 6); });
}

Object.assign(SCENERY, {
  benchSnares(add) { bench3D(add); [-0.3, 0.25].forEach((x) => add(hoop(0.16, 0.025).rotateX(Math.PI / 2), '#d8c48c', [x, 0.8, 0])); },
  benchPlants(add) { bench3D(add); ['#4f8a35', '#8a2f5a', '#c9a24a', '#5fa04a'].forEach((color, i) => add(ball(0.1), color, [-0.38 + i * 0.25, 0.86, i % 2 ? 0.08 : -0.1])); },
  benchPaint(add) { bench3D(add); ['#3f6b35', '#6b4a2f', '#8fa36b'].forEach((color, i) => { add(rod(0.13, 0.11, 0.18, 10), '#2b2f35', [-0.34 + i * 0.34, 0.86, 0]); add(rod(0.11, 0.11, 0.02, 10), color, [-0.34 + i * 0.34, 0.96, 0]); }); },
  target(add) {
    add(box(0.08, 1, 0.08), '#5c412b', [-0.1, 0.5, 0]);
    [[0.45, '#e9e4d6', 0], [0.31, '#c0392b', 0.03], [0.14, '#ffd166', 0.06]].forEach(([r, color, out]) => add(rod(r, r, 0.06, 20).rotateZ(Math.PI / 2), color, [out, 1.1, 0]));
  },
  rack(add) {
    add(box(1.1, 0.08, 0.1), '#5c412b', [0, 1, 0]); [-0.5, 0.5].forEach((x) => add(box(0.08, 1, 0.1), '#4d341c', [x, 0.5, 0]));
    [-0.3, 0, 0.3].forEach((x) => { add(rod(0.025, 0.025, 1.4, 6), '#9a7a4a', [x, 0.75, 0.08], { turn: [0.1, 0, 0] }); add(cone(0.07, 0.3, 4), '#dfe7ea', [x, 1.58, 0.16]); });
  },
  rope(add) {
    [-0.52, 0.52].forEach((x) => add(box(0.14, 3.2, 0.14), '#6b4a2f', [x, 1.6, 0])); add(box(1.2, 0.14, 0.14), '#4d341c', [0, 3.2, 0]);
    add(rod(0.045, 0.045, 3.1, 6), '#d8c48c', [0, 1.6, 0.1]); [0.6, 1.2, 1.8, 2.4].forEach((y) => add(ball(0.085), '#c9b27a', [0, y, 0.1]));
  },
  screen(add) { add(box(1.9, 2, 0.12), '#2f6b5a', [0, 1, 0]); add(box(2, 0.1, 0.16), '#d9a83c', [0, 2.05, 0]); },
  // From inside: `closed` stands the wall nearest the camera full height and puts a roof on, for a camera that looks along the floor.
  hall(add) { hall3D(add, false); },
  hallClosed(add) { hall3D(add, true); },
});
function bench3D(add) {
  add(box(1.2, 0.1, 0.8), '#7a5632', [0, 0.72, 0]);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(box(0.1, 0.7, 0.1), '#4d341c', [a * 0.5, 0.35, b * 0.32]));
}
function hall3D(add, closed) {
  const x = HALL.halfWide / UNIT, z = HALL.halfTall / UNIT, high = HALL_HIGH, wall = '#4a4d55', pillar = '#5b5f69', trim = '#d9a83c', plain = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const half = BALCONY.half / UNIT, deep = BALCONY.deep / UNIT, { up } = BALCONY;
  add(plain(x * 2 + 0.8, high, 0.4), wall, [0, high / 2, -z - 0.2]);
  [-1, 1].forEach((side) => add(plain(0.4, high, z * 2), wall, [side * (x + 0.2), high / 2, 0]));
  add(plain(x * 2 + 0.8, closed ? high : 0.4, 0.4), wall, [0, closed ? high / 2 : 0.2, z + 0.2]);
  for (let i = -3; i <= 3; i++) {
    add(plain(0.5, high, 0.3), pillar, [i * 3.5, high / 2, -z + 0.1]);
    if (closed) add(plain(0.5, high, 0.3), pillar, [i * 3.5, high / 2, z - 0.1]);
    if (Math.abs(i) > 1) add(plain(1.1, 2.3, 0.06), '#7d1f2c', [i * 3.5 - Math.sign(i) * 1.75, 2.6, -z + 0.05]); // banners
  }
  add(plain(x * 2, 0.14, 0.1), trim, [0, high - 0.1, -z + 0.06]);
  // the doors
  const doors = HALL.door.y / UNIT;
  [-0.52, 0.52].forEach((off) => add(plain(0.1, 2.5, 1), '#7d1f2c', [-x + 0.06, 1.25, doors + off]));
  add(plain(0.14, 0.12, 2.3), trim, [-x + 0.08, 2.56, doors]);
  // where the Gamemakers sit
  add(plain(half * 2, 0.25, deep), '#3c2145', [0, up, -z + deep / 2]);
  add(plain(half * 2, 0.5, 0.1), '#53305e', [0, up + 0.33, -z + deep]);
  add(plain(half * 2 + 0.1, 0.1, 0.16), trim, [0, up + 0.62, -z + deep]);
  [-1, 1].forEach((side) => add(plain(0.24, up, 0.24), pillar, [side * (half - 0.2), up / 2, -z + deep - 0.2]));
  if (!closed) return;
  for (let i = -3; i <= 3; i++) add(plain(0.35, 0.3, z * 2), '#3a3d45', [i * 3.5, high + 0.05, 0]);
  [-1, 1].forEach((side) => add(plain(x * 2, 0.12, z * 0.72), '#33363d', [0, high + 0.25, side * z * 0.64])); // with a skylight along the middle
}
// Who looks down from the balcony: how each is dressed, and where they stand.
const GAMEMAKERS = Array.from({ length: 7 }, (_, i) => ({
  x: -96 + i * 32, y: -HALL.halfTall + 24,
  look: { shirt: [0x7d4fa0, 0x8c1f3c, 0x3a6f8a][i % 3], pants: 0x35323c, skin: [0xe9cdb6, 0xa8754f, 0xd9a47a][i % 3], hair: [0xe9e9ef, 0x6a3fa0, 0x2b2320, 0xd98ab0][i % 4], hairStyle: i % 2 ? 'short' : 'long', formal: true },
}));
