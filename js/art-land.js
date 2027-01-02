// Art for the biomes, landmarks and everything you can carry or craft.

// ---------- the land, painted into the ground ----------
// Overlapping soft patches of each biome's colours, so one runs into the next without a hard edge.
function paintBiomes(ctx, arena, rnd) {
  const { from, to, size } = LAND;
  for (let i = 0; i < 2600 * (size / CFG.WORLD) ** 2; i++) {
    const x = rnd.between(from, to), y = rnd.between(from, to), biome = arena.biomeAt({ x, y });
    if (!biome) continue;
    const r = rnd.between(40, 130), c = rnd.pick(BIOMES[biome].ground);
    ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, `${c}88`], [1, `${c}00`]]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// The bed of a creek that runs no more, winding in from the edge of the land it is in.
function paintCreek(ctx, arena, rnd) {
  const wedge = WEDGES.findIndex((_, i) => arena.biomes.far[i] === arena.site.creek), at = (r, off) => ({ x: CENTER + Math.cos(wedge * WEDGE_ANGLE + off) * r, y: CENTER + Math.sin(wedge * WEDGE_ANGLE + off) * r });
  const points = winding(at(LAND.size * 0.7, 0.16), at(CFG.CLOSE_CORE + 40, -0.1), 1.6, 40);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  [[118, 'rgba(112,78,46,0.3)'], [96, 'rgba(206,176,128,0.55)'], [66, 'rgba(222,198,154,0.6)'], [30, 'rgba(196,166,120,0.5)']].forEach(([width, color]) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach(({ x, y }) => ctx.lineTo(x, y)); ctx.stroke(); });
  for (let i = 0; i < 420; i++) { // stones the water rounded
    const { x, y } = rnd.pick(points), r = rnd.realInRange(2, 6), px = x + rnd.between(-50, 50), py = y + rnd.between(-50, 50);
    ctx.fillStyle = 'rgba(70,46,28,0.3)'; ellipse(ctx, px + 1, py + 2, r, r * 0.75); ctx.fill();
    ctx.fillStyle = rnd.pick(['#c9b594', '#b39c7a', '#ddcba9', '#a58d6e']); ellipse(ctx, px, py, r, r * 0.75, rnd.frac() * 3); ctx.fill();
  }
  ctx.restore();
}

// The small things lying about in each biome.
function paintBiomeDetails(ctx, arena, rnd) {
  const details = {
    forest(x, y) { // leaf litter
      ctx.fillStyle = rnd.pick(['#6b4a24', '#7d5a2c', '#54401f', '#3f5a28']);
      ellipse(ctx, x, y, rnd.realInRange(2, 4), rnd.realInRange(1, 2), rnd.frac() * 3); ctx.fill();
    },
    hills(x, y) { // scree
      const r = rnd.realInRange(1.5, 5);
      ctx.fillStyle = 'rgba(40,38,30,0.35)'; ellipse(ctx, x + 1, y + 1.5, r, r * 0.7); ctx.fill();
      ctx.fillStyle = rnd.pick(['#a8a18a', '#8f8872', '#bdb69c']); ellipse(ctx, x, y, r, r * 0.7, rnd.frac() * 3); ctx.fill();
    },
    marsh(x, y) { // puddles and sedge
      if (rnd.frac() < 0.2) { ctx.fillStyle = 'rgba(70,96,92,0.5)'; ellipse(ctx, x, y, rnd.between(8, 18), rnd.between(4, 9)); ctx.fill(); return; }
      ctx.strokeStyle = rnd.pick(['#6d7a35', '#8a8f45', '#465a2a']); ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let b = -2; b <= 2; b++) { ctx.moveTo(x, y); ctx.lineTo(x + b * 2.5, y - rnd.between(6, 11)); }
      ctx.stroke();
    },
    meadow(x, y) { // flowers
      ctx.fillStyle = rnd.pick(['#f5e06a', '#ffffff', '#e8a0b8', '#f1e9d2']);
      circle(ctx, x, y, rnd.realInRange(1.2, 2.4)); ctx.fill();
    },
    ruins(x, y) { // broken paving
      if (rnd.frac() < 0.6) return;
      const w = rnd.between(12, 24), h = rnd.between(10, 18);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rnd.realInRange(-0.4, 0.4));
      roundRect(ctx, -w / 2, -h / 2, w, h, 2);
      ctx.fillStyle = rnd.pick(['#979384', '#858272', '#a5a190']); ctx.globalAlpha = 0.75; ctx.fill();
      ctx.strokeStyle = 'rgba(40,42,34,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    },
  };
  Object.assign(details, {
    strand(x, y) { // shells and wrack
      if (rnd.frac() < 0.55) { details.flats(x, y); return; }
      ctx.fillStyle = rnd.pick(['#f6efe0', '#e9c9b4', '#8b8a5a', '#c9b08a']); ellipse(ctx, x, y, rnd.realInRange(1.4, 3.2), rnd.realInRange(1, 2), rnd.frac() * 3); ctx.fill();
    },
    jungle(x, y) { // ferns
      if (rnd.frac() < 0.5) { details.forest(x, y); return; }
      ctx.strokeStyle = rnd.pick(['#2f7a35', '#3f8f3c', '#1d5a2a']); ctx.lineWidth = 1.5;
      ctx.beginPath(); for (let b = 0; b < 5; b++) { const a = (b / 5) * 6.3 + x; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5 - 3, x + Math.cos(a) * 9, y + Math.sin(a) * 9); } ctx.stroke();
    },
    flats(x, y) { // ripples the wind left, and a few pebbles
      if (rnd.frac() < 0.25) { details.pebble(x, y); return; }
      const w = rnd.between(14, 34);
      ctx.strokeStyle = rnd.pick(['rgba(150,100,58,0.35)', 'rgba(240,204,150,0.4)']); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w / 2, y - 5, x, y); ctx.quadraticCurveTo(x + w / 2, y + 5, x + w, y); ctx.stroke();
    },
    wash(x, y) { if (rnd.frac() < 0.5) details.forest(x, y); else details.pebble(x, y); },
    tableland(x, y) { // cracked slabs
      if (rnd.frac() < 0.4) { details.pebble(x, y); return; }
      ctx.strokeStyle = 'rgba(82,40,22,0.4)'; ctx.lineWidth = rnd.realInRange(0.8, 1.8);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let n = 0, [cx, cy] = [x, y]; n < 3; n++) { cx += rnd.between(-16, 16); cy += rnd.between(-16, 16); ctx.lineTo(cx, cy); }
      ctx.stroke();
    },
    pebble(x, y) {
      const r = rnd.realInRange(1.5, 4.5);
      ctx.fillStyle = 'rgba(70,36,20,0.35)'; ellipse(ctx, x + 1, y + 1.5, r, r * 0.7); ctx.fill();
      ctx.fillStyle = rnd.pick(['#b9805a', '#a06844', '#d0a07a']); ellipse(ctx, x, y, r, r * 0.7, rnd.frac() * 3); ctx.fill();
    },
  });
  const { from, to, size } = LAND;
  for (let i = 0; i < 6500 * (size / CFG.WORLD) ** 2; i++) {
    const at = { x: rnd.between(from, to), y: rnd.between(from, to) }, biome = arena.biomeAt(at);
    if (biome) details[biome](at.x, at.y);
  }
}

// Dense forest round the arena. It is part of the picture, not the rules: the arena's bounds stop everyone short of it.
function paintBorder(ctx, scene, rnd) {
  const gap = 58, clear = 58; // the nearest canopies stop just short of the arena
  const trees = [];
  for (let gx = LAND.from; gx <= LAND.to; gx += gap) {
    for (let gy = LAND.from; gy <= LAND.to; gy += gap) {
      const x = gx + rnd.between(-16, 16), y = gy + rnd.between(-16, 16);
      if (Math.max(Math.abs(x - CENTER), Math.abs(y - CENTER)) > CENTER + clear) trees.push({ x, y });
    }
  }
  const stamp = (key, x, y, scale, angle = 0) => {
    const { source: { image }, width, height } = scene.textures.getFrame(key);
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    ctx.restore();
  };
  trees.forEach(({ x, y }) => stamp('treeShadow', x + 14, y + 16, 1.1));
  rnd.shuffle(trees).forEach(({ x, y }) => stamp(rnd.pick(scene.site.look.painted), x, y, rnd.realInRange(0.95, 1.2), rnd.realInRange(0, Math.PI * 2)));
}

function paintMud(ctx, mud, rnd) {
  mud.forEach((m) => {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(1, m.ry / m.rx);
    circle(ctx, 0, 0, m.rx + 8);
    ctx.fillStyle = radial(ctx, 0, 0, 0, m.rx + 8, [[0, '#4a3824'], [0.8, '#5a452c'], [0.93, 'rgba(98,80,50,0.85)'], [1, 'rgba(98,80,50,0)']]);
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 16; i++) { // wet glints
      const a = rnd.frac() * Math.PI * 2, k = Math.sqrt(rnd.frac()) * 0.8;
      ctx.fillStyle = 'rgba(190,175,140,0.16)';
      ellipse(ctx, m.x + Math.cos(a) * m.rx * k, m.y + Math.sin(a) * m.ry * k, rnd.between(4, 12), rnd.between(2, 4)); ctx.fill();
    }
  });
}

// ---------- landmarks, plants and items ----------
// A crag from above: a skirt of steep rock round a worn, level top, brightest where the sun strikes the edge.
function drawCrag(ctx, cx, cy, { rx, ry }, ground, seed) {
  const rnd = new Phaser.Math.RandomDataGenerator([`crag-${seed}`]), sides = 34, turn = rnd.frac() * 6;
  const wobble = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return 5 * Math.sin(a * 3 + turn) + 3 * Math.sin(a * 5 + turn * 2) + rnd.realInRange(-2.5, 2.5); });
  const corner = (i, grow) => { const a = (i / sides) * Math.PI * 2, by = grow + wobble[i % sides], lean = grow > 0 ? 3 : -4; return [cx + Math.cos(a) * (rx + by) + lean, cy + Math.sin(a) * (ry + by) + lean * 1.4]; }; // the foot shows most on the shaded side
  const outline = (grow) => { ctx.beginPath(); for (let i = 0; i < sides; i++) ctx.lineTo(...corner(i, grow)); ctx.closePath(); };
  for (let i = 0; i < sides; i++) { // the rock face, a slab at a time
    const a = ((i + 0.5) / sides) * Math.PI * 2, lit = -(Math.cos(a) + Math.sin(a)) * 0.22 + rnd.realInRange(-0.06, 0.06);
    ctx.beginPath(); [[i, 13], [i + 1, 13], [i + 1, -8], [i, -8]].forEach(([n, grow]) => ctx.lineTo(...corner(n, grow))); ctx.closePath();
    ctx.fillStyle = css(rnd.pick([0x8a8678, 0x7d7a6c, 0x949082]), 1, lit - 0.15); ctx.fill();
    ctx.strokeStyle = 'rgba(40,37,28,0.25)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  outline(-8); ctx.fillStyle = radial(ctx, cx, cy, 10, rx, [[0, '#a8a390'], [1, '#8f8b7c']], -rx * 0.3, -ry * 0.3); ctx.fill();
  ctx.save(); ctx.clip();
  for (let i = 0; i < 40; i++) { // soil and moss, thickest in the middle
    const a = rnd.frac() * Math.PI * 2, k = rnd.frac() * 0.75, r = rnd.between(14, 38), x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k, c = rnd.pick(ground);
    ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, `${c}bb`], [1, `${c}00`]]); ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = 'rgba(50,46,36,0.4)'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 9; i++) { // cracks running in from the edge
    let [x, y] = corner(rnd.between(0, sides - 1), -8);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let n = 0; n < 4; n++) { x += (cx - x) * 0.14 + rnd.between(-7, 7); y += (cy - y) * 0.14 + rnd.between(-7, 7); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
  outline(-8); ctx.strokeStyle = 'rgba(235,230,212,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
// A hill from above, painted over the ground with its near corner at 0, 0: bright on the side towards the sun, dark on the other, with a few lines round it at
// even heights, as on a map.
function drawHill(ctx, { x, y, rx, ry }, riseAt) {
  const dot = 4, w = Math.ceil((rx * 2) / dot), h = Math.ceil((ry * 2) / dot), small = document.createElement('canvas');
  small.width = w; small.height = h;
  const brush = small.getContext('2d'), image = brush.createImageData(w, h), rise = (i, j) => riseAt({ x: x - rx + (i + 0.5) * dot, y: y - ry + (j + 0.5) * dot });
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const up = rise(i, j), lit = (rise(i + 1, j) - up + rise(i, j + 1) - up) * 9 + up * 0.1, light = lit > 0;
      image.data.set(light ? [255, 244, 205, Math.min(0.5, lit) * 255] : [22, 26, 10, Math.min(0.55, -lit * 1.2) * 255], (j * w + i) * 4);
    }
  }
  brush.putImageData(image, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, rx * 2, ry * 2);
  [0.98, 0.78, 0.63, 0.47].forEach((r, i) => { ctx.strokeStyle = `rgba(60,48,24,${0.16 + i * 0.05})`; ctx.lineWidth = 2; ellipse(ctx, rx, ry, rx * r, ry * r); ctx.stroke(); });
}
function generateLandArt(scene) {
  const rnd = new Phaser.Math.RandomDataGenerator(['land']);
  const shadow = (ctx, x, y, rx, ry = 3) => { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, x, y, rx, ry); ctx.fill(); };
  const line = (ctx, color, width, ...pts) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  };

  // what you jump over, in pieces: 0 is an end, on the left, and 1 and 2 are middles
  [0, 1, 2].forEach((i) => {
    const moss = (ctx, n) => { for (let m = 0; m < n; m++) { ctx.fillStyle = 'rgba(96,124,58,0.75)'; ellipse(ctx, rnd.between(8, 34), rnd.between(12, 20), rnd.realInRange(1.5, 4), rnd.realInRange(1, 2)); ctx.fill(); } };
    const round = (ctx, dark, mid, light) => { const g = ctx.createLinearGradient(0, 9, 0, 33); g.addColorStop(0, dark); g.addColorStop(0.3, light); g.addColorStop(0.65, mid); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.fillRect(i ? 0 : 5, 9, i ? 42 : 37, 24); };
    canvasTex(scene, `log${i}`, 42, 42, (ctx) => {
      round(ctx, '#3f2c1b', '#6b4d33', '#8d6a47');
      for (let k = 0; k < 5; k++) line(ctx, 'rgba(40,26,14,0.45)', 1, [i ? 0 : 8, 12 + k * 4.5], [42, 12 + k * 4.5 + rnd.realInRange(-1, 1)]);
      if (!i) { ellipse(ctx, 6, 21, 4, 12); ctx.fillStyle = '#d0ab78'; ctx.fill(); ctx.strokeStyle = '#8a6640'; ctx.lineWidth = 1.2; ctx.stroke(); ellipse(ctx, 6, 21, 2, 6); ctx.stroke(); }
      moss(ctx, 5);
    });
    canvasTex(scene, `column${i}`, 42, 42, (ctx) => {
      round(ctx, '#6f6b5e', '#aaa595', '#d2cdbc');
      for (let k = 0; k < 4; k++) line(ctx, 'rgba(80,76,64,0.5)', 1.2, [i ? 0 : 8, 13 + k * 5.3], [42, 13 + k * 5.3]);
      if (!i) { ctx.fillStyle = '#c4bfae'; roundRect(ctx, 1, 6, 8, 30, 2); ctx.fill(); ctx.strokeStyle = 'rgba(60,56,46,0.6)'; ctx.lineWidth = 1; ctx.stroke(); }
      moss(ctx, 3);
    });
    canvasTex(scene, `trunk${i}`, 42, 58, (ctx) => {
      const g = ctx.createLinearGradient(0, 6, 0, 52); g.addColorStop(0, '#3f2c1b'); g.addColorStop(0.3, '#94704a'); g.addColorStop(0.65, '#6b4d33'); g.addColorStop(1, '#33230f'); ctx.fillStyle = g; ctx.fillRect(i ? 0 : 6, 6, 42, 46);
      for (let k = 0; k < 8; k++) line(ctx, 'rgba(40,26,14,0.45)', 1.2, [i ? 0 : 9, 10 + k * 5.4], [42, 10 + k * 5.4 + rnd.realInRange(-1.5, 1.5)]);
      if (!i) [[7, 23, '#d0ab78'], [4, 12, '#b98f5a']].forEach(([rx, ry, color]) => { ellipse(ctx, 8, 29, rx, ry); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#8a6640'; ctx.lineWidth = 1.2; ctx.stroke(); });
      if (i === 2) line(ctx, '#4d3622', 9, [21, 46], [25, 56]);
      for (let m = 0; m < 9; m++) { ctx.fillStyle = 'rgba(96,124,58,0.75)'; ellipse(ctx, rnd.between(10, 34), rnd.between(14, 30), rnd.realInRange(2, 5), rnd.realInRange(1, 3)); ctx.fill(); }
    });
    canvasTex(scene, `rampart${i}`, 42, 42, (ctx) => {
      ctx.fillStyle = '#4e4c44'; ctx.fillRect(i ? 0 : 3, 5, 42, 32);
      [[i ? 1 : 4, 6, 19], [i ? 22 : 25, 6, 19], [i ? 1 : 4, 17, 11], [i ? 14 : 17, 17, 27], [i ? 1 : 4, 28, 22], [i ? 25 : 28, 28, 16]].slice(0, i === 2 ? 5 : 6).forEach(([x, y, w]) => {
        ctx.fillStyle = rnd.pick(['#b1ad9d', '#a39f90', '#c0bbaa']); roundRect(ctx, x, y, w, 9.5, 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 2, y + 1, w - 4, 1.5);
      });
      moss(ctx, 7);
    });
    canvasTex(scene, `sill${i}`, 42, 42, (ctx) => {
      ctx.fillStyle = '#4e4c44'; ctx.fillRect(i ? 0 : 3, 10, 42, 23);
      [[i ? 1 : 4, 11, 18], [i ? 21 : 24, 11, 20], [i ? 1 : 4, 22, 11], [i ? 14 : 17, 22, 26]].forEach(([x, y, w]) => {
        ctx.fillStyle = rnd.pick(['#a39f90', '#928e80', '#b1ad9d']); roundRect(ctx, x, y, w, 10, 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 2, y + 1, w - 4, 1.5);
      });
      moss(ctx, 5);
    });
  });
  for (let i = 0; i < 2; i++) {
    canvasTex(scene, `wall${i}`, 44, 44, (ctx) => {
      ctx.fillStyle = '#4e4c44'; roundRect(ctx, 3, 7, 38, 30, 4); ctx.fill();
      [[4, 8, 17], [22, 8, 18], [4, 23, 11], [16, 23, 24]].forEach(([x, y, w]) => {
        roundRect(ctx, x, y, w, 13, 3);
        ctx.fillStyle = rnd.pick(['#a39f90', '#928e80', '#b1ad9d']); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 2, y + 1.5, w - 4, 2);
      });
      for (let m = 0; m < 9; m++) { ctx.fillStyle = 'rgba(96,124,58,0.7)'; circle(ctx, rnd.between(5, 39), rnd.between(9, 35), rnd.realInRange(1.2, 3)); ctx.fill(); }
    });
  }
  canvasTex(scene, 'cave', 170, 170, (ctx) => {
    const { r, stone, from, to, stones } = CFG.CAVE_WALL;
    circle(ctx, 85, 85, r); ctx.fillStyle = radial(ctx, 85, 85, 4, r, [[0, '#2c2620'], [1, '#4b4336']]); ctx.fill();
    for (let i = 0; i < stones; i++) { // a ring of boulders, open to the south
      const a = from + ((to - from) * i) / (stones - 1);
      ctx.save(); ctx.translate(85 + Math.cos(a) * r, 85 + Math.sin(a) * r); drawRock(ctx, 0, 0, rnd.between(stone - 1, stone + 4), rnd); ctx.restore();
    }
  });
  const crate = (ctx, open) => {
    shadow(ctx, 27, 38, 20, 4);
    ctx.fillStyle = '#6b5433'; roundRect(ctx, 6, 10, 42, 27, 3); ctx.fill();
    if (open) { ctx.fillStyle = '#1f170c'; roundRect(ctx, 10, 14, 34, 16, 2); ctx.fill(); }
    else [17, 24].forEach((y) => line(ctx, '#4a381f', 1.2, [7, y], [47, y]));
    ctx.strokeStyle = '#3a2b16'; ctx.lineWidth = 2; roundRect(ctx, 6, 10, 42, 27, 3); ctx.stroke();
    ctx.fillStyle = '#8f979c'; [12, 38].forEach((x) => ctx.fillRect(x, 10, 4, 27));
    if (!open) { ctx.fillStyle = '#c9a54a'; roundRect(ctx, 23, 20, 8, 9, 2); ctx.fill(); }
  };
  canvasTex(scene, 'cache', 54, 46, (ctx) => crate(ctx, false));
  canvasTex(scene, 'cache_open', 54, 46, (ctx) => crate(ctx, true));
  // the Careers' supplies: crates and a sack on a tarp, or what is left of them
  canvasTex(scene, 'pile', 80, 70, (ctx) => {
    shadow(ctx, 40, 56, 32, 6);
    ctx.save(); ctx.translate(40, 36); ctx.rotate(-0.1); ctx.fillStyle = '#6f7852'; roundRect(ctx, -34, -24, 68, 50, 5); ctx.fill(); ctx.strokeStyle = '#4b5236'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    [[16, 18, 26, '#8a6a40'], [42, 24, 22, '#5f7350'], [28, 10, 19, '#9a7444']].forEach(([x, y, w, color]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 3, y + 4, w, w, 3); ctx.fill();
      ctx.fillStyle = color; roundRect(ctx, x, y, w, w, 3); ctx.fill(); ctx.strokeStyle = 'rgba(20,14,8,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      line(ctx, 'rgba(20,14,8,0.45)', 1.5, [x + 2, y + w * 0.35], [x + w - 2, y + w * 0.35]); line(ctx, 'rgba(20,14,8,0.45)', 1.5, [x + 2, y + w * 0.68], [x + w - 2, y + w * 0.68]);
    });
    ellipse(ctx, 44, 52, 11, 8, 0.2); ctx.fillStyle = '#b39a6a'; ctx.fill(); ctx.strokeStyle = '#6b5433'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  canvasTex(scene, 'pileBurnt', 80, 70, (ctx) => {
    ellipse(ctx, 40, 36, 36, 28, 0); ctx.fillStyle = radial(ctx, 40, 36, 6, 36, [[0, 'rgba(12,9,7,0.95)'], [0.7, 'rgba(24,19,15,0.8)'], [1, 'rgba(24,19,15,0)']]); ctx.fill();
    for (let i = 0; i < 11; i++) { const a = i * 1.7, x = 40 + Math.cos(a) * (6 + i * 1.4), y = 35 + Math.sin(a) * (4 + i); line(ctx, i % 3 ? '#2e2621' : '#4a3f37', 4, [x - Math.cos(i) * 8, y - Math.sin(i) * 6], [x + Math.cos(i) * 8, y + Math.sin(i) * 6]); }
  });

  const sprig = (ctx, x, y, size) => {
    [-0.9, -0.45, 0, 0.45, 0.9].forEach((lean) => {
      const tx = x + lean * size, ty = y - size * (1.3 - Math.abs(lean) * 0.5);
      line(ctx, '#3f7a4a', 1.6, [x, y], [tx, ty]);
      ctx.fillStyle = '#7cc08a'; ellipse(ctx, tx, ty, size * 0.3, size * 0.18, lean); ctx.fill();
      ctx.fillStyle = '#f3f0ff'; circle(ctx, tx, ty - 1.5, 1.7); ctx.fill();
    });
  };
  canvasTex(scene, 'lamp', 256, 256, (ctx) => { ctx.fillStyle = radial(ctx, 128, 128, 0, 128, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.85)'], [1, 'rgba(255,255,255,0)']]); ctx.fillRect(0, 0, 256, 256); });
  canvasTex(scene, 'herbplant', 40, 36, (ctx) => { shadow(ctx, 20, 30, 12); sprig(ctx, 14, 30, 11); sprig(ctx, 26, 30, 11); sprig(ctx, 20, 31, 15); });
  canvasTex(scene, 'grass_cut', 128, 116, (ctx) => {
    const cut = new Phaser.Math.RandomDataGenerator(['stubble']);
    for (let i = 0; i < 90; i++) {
      const a = cut.realInRange(0, Math.PI * 2), r = Math.sqrt(cut.frac()), x = 64 + Math.cos(a) * r * 46, y = 58 + Math.sin(a) * r * 40;
      line(ctx, cut.pick(['#8f9a55', '#a3a862', '#6f7d40']), 1.8, [x, y], [x + cut.realInRange(-1.5, 1.5), y - 4]);
    }
  });

  canvasTex(scene, 'bird', 24, 26, (ctx) => { // seen from above, wings out
    ctx.fillStyle = '#1d1f24';
    ellipse(ctx, 12, 13, 8, 2.2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(15, 13); ctx.quadraticCurveTo(13, 4, 5, 1); ctx.quadraticCurveTo(8, 8, 9, 13); ctx.quadraticCurveTo(8, 18, 5, 25); ctx.quadraticCurveTo(13, 22, 15, 13); ctx.fill();
  });
  canvasTex(scene, 'nest', 30, 36, (ctx) => { // grey paper in bands, with a way in at the bottom
    line(ctx, '#4a3a26', 2.5, [15, 0], [15, 7]);
    ellipse(ctx, 15, 19, 12, 14); ctx.fillStyle = radial(ctx, 11, 13, 2, 18, [[0, '#efe3c4'], [0.6, '#c2ab7c'], [1, '#84693f']]); ctx.fill();
    ctx.strokeStyle = '#4a3a26'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(74,58,38,0.55)'; ctx.lineWidth = 1.2;
    [[11, 9], [16, 11.5], [21, 11.5], [26, 9]].forEach(([y, w]) => { ctx.beginPath(); ctx.moveTo(15 - w, y); ctx.quadraticCurveTo(15, y + 5, 15 + w, y); ctx.stroke(); });
    ellipse(ctx, 16, 27, 3.4, 2.6); ctx.fillStyle = '#20170c'; ctx.fill();
  });
  canvasTex(scene, 'starling', 14, 9, (ctx) => { // from above, wings folded, facing right
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 7, 5.6, 5, 2.8); ctx.fill();
    ctx.fillStyle = '#3d3440'; ellipse(ctx, 6.4, 4.2, 5, 2.7); ctx.fill();
    ctx.fillStyle = '#6a5b52'; ellipse(ctx, 5, 4.2, 3, 1.4); ctx.fill();
    ctx.fillStyle = '#2a2430'; circle(ctx, 10.6, 4.2, 2); ctx.fill();
    ctx.fillStyle = '#d9a441'; ctx.fillRect(12.2, 3.8, 1.6, 0.8);
  });
  canvasTex(scene, 'mockingjay', 26, 20, (ctx) => { // from above, facing right: black, with white on the wings
    ctx.fillStyle = '#15171c';
    ctx.beginPath(); ctx.moveTo(1, 7); ctx.lineTo(9, 9); ctx.lineTo(9, 11); ctx.lineTo(1, 13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, 10, 7, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    circle(ctx, 20, 10, 3.2); ctx.fill();
    ctx.fillStyle = '#f1efe6';
    [[13, 6.6], [13, 13.4]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 4, 1.4, 0, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#d8a13a'; ctx.beginPath(); ctx.moveTo(22.8, 9); ctx.lineTo(26, 10); ctx.lineTo(22.8, 11); ctx.closePath(); ctx.fill();
  });
  canvasTex(scene, 'footprints', 46, 24, (ctx) => { // a left and a right foot, walking right: pressed into the mud, with a pale edge pushed up round them
    [['rgba(222,203,160,0.6)', 1.5], ['rgba(28,18,9,0.9)', 0]].forEach(([color, edge]) => {
      ctx.fillStyle = color;
      [[12, 6.5], [34, 17.5]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x + 2.5, y, 5.6 + edge, 3.5 + edge, 0, 0, Math.PI * 2); ctx.fill(); circle(ctx, x - 5.5, y, 2.7 + edge); ctx.fill(); });
    });
  });
  canvasTex(scene, 'mist', 512, 384, (ctx) => { // a clearing around whoever is in it. Drawn at a quarter of its size in the world.
    ctx.fillStyle = radial(ctx, 256, 192, 0, (CFG.MIST_SEE * 1.3) / 4, [[0, 'rgba(198,206,208,0)'], [0.45, 'rgba(198,206,208,0.12)'], [1, 'rgba(198,206,208,1)']]);
    ctx.fillRect(0, 0, 512, 384);
  });
  canvasTex(scene, 'rain', 128, 128, (ctx) => {
    const rnd = new Phaser.Math.RandomDataGenerator(['rain']);
    ctx.strokeStyle = 'rgba(205,220,235,0.55)'; ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) { const x = rnd.between(6, 122), y = rnd.between(2, 106), l = rnd.between(10, 18); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l * 0.25, y + l); ctx.stroke(); }
  }, 1); // tiled
  canvasTex(scene, 'shimmer', 256, 256, (ctx) => { // hot air, in wavering streaks
    const rnd = new Phaser.Math.RandomDataGenerator(['shimmer']);
    ctx.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const x = rnd.between(4, 180), y = rnd.between(8, 248), w = rnd.between(24, 70);
      ctx.strokeStyle = `rgba(255,236,196,${rnd.realInRange(0.12, 0.4)})`; ctx.lineWidth = rnd.realInRange(1.5, 4);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + w / 3, y - 5, x + (w * 2) / 3, y + 5, x + w, y); ctx.stroke();
    }
  }, 1); // tiled
  canvasTex(scene, 'snow', 256, 256, (ctx) => {
    const rnd = new Phaser.Math.RandomDataGenerator(['snow']);
    for (let i = 0; i < 46; i++) { ctx.fillStyle = `rgba(255,255,255,${rnd.realInRange(0.5, 0.95)})`; circle(ctx, rnd.between(5, 251), rnd.between(5, 251), rnd.realInRange(0.9, 2.4)); ctx.fill(); }
  }, 1); // tiled
  canvasTex(scene, 'jacker', 8, 6, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ellipse(ctx, 4, 1.6, 2.6, 1.2); ctx.fill();
    ctx.fillStyle = '#f2b620'; ellipse(ctx, 4, 3.6, 3.4, 1.8); ctx.fill();
    ctx.fillStyle = '#1b1408'; ctx.fillRect(2.6, 2, 1, 3.2); ctx.fillRect(4.8, 2, 1, 3.2);
  });
  canvasTex(scene, 'hovercraft', 190, 130, (ctx) => { // from above, heading left
    [28, 102].forEach((y) => {
      ctx.fillStyle = '#474e57'; roundRect(ctx, 92, y - 13, 62, 26, 10); ctx.fill();
      ctx.fillStyle = '#23272c'; circle(ctx, 130, y, 15); ctx.fill();
      ctx.fillStyle = radial(ctx, 130, y, 1, 12, [[0, '#dff3ff'], [0.5, '#7fc4f5'], [1, '#2c4a60']]); circle(ctx, 130, y, 11); ctx.fill();
    });
    ctx.fillStyle = radial(ctx, 82, 50, 6, 96, [[0, '#8b95a1'], [0.6, '#59616b'], [1, '#343a42']]); ellipse(ctx, 92, 65, 88, 32); ctx.fill();
    ctx.strokeStyle = '#22262b'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#a9c4d3'; ellipse(ctx, 34, 65, 17, 12); ctx.fill();
    line(ctx, 'rgba(20,24,28,0.5)', 1.5, [60, 38], [60, 92]); line(ctx, 'rgba(20,24,28,0.5)', 1.5, [130, 38], [130, 92]);
  });
  canvasTex(scene, 'parachute', 48, 66, (ctx) => { // silver, with a tin hanging from it
    ctx.beginPath(); ctx.moveTo(3, 24); ctx.bezierCurveTo(4, -4, 44, -4, 45, 24); ctx.quadraticCurveTo(38, 19, 31, 24); ctx.quadraticCurveTo(24, 19, 17, 24); ctx.quadraticCurveTo(10, 19, 3, 24);
    ctx.fillStyle = radial(ctx, 24, 12, 2, 26, [[0, '#f7f9fc'], [0.6, '#c3ccd6'], [1, '#8b97a5']]); ctx.fill();
    ctx.strokeStyle = '#66717e'; ctx.lineWidth = 1; ctx.stroke();
    [[17, 24], [31, 24]].forEach(([x, y]) => line(ctx, 'rgba(90,100,112,0.55)', 1, [24, 2], [x, y]));
    [3, 17, 31, 45].forEach((x) => line(ctx, '#d9dee5', 0.9, [x, 24], [24, 50]));
    ctx.fillStyle = '#aeb8c3'; roundRect(ctx, 16, 49, 16, 13, 3); ctx.fill(); ctx.strokeStyle = '#5f6a76'; ctx.stroke();
    line(ctx, '#5f6a76', 1.2, [16, 54], [32, 54]);
  });
  canvasTex(scene, 'wood', 26, 22, (ctx) => {
    shadow(ctx, 13, 19, 11, 2.5);
    [[3, 12, '#7d5631'], [5, 6, '#6e4a2a']].forEach(([x, y, c]) => {
      ctx.fillStyle = c; roundRect(ctx, x, y, 18, 6, 3); ctx.fill();
      ellipse(ctx, x + 17, y + 3, 2.6, 3); ctx.fillStyle = '#d8b989'; ctx.fill();
    });
  });
  canvasTex(scene, 'stone', 26, 22, (ctx) => { shadow(ctx, 13, 18, 10); drawRock(ctx, 13, 11, 9, rnd); });
  canvasTex(scene, 'fibre', 26, 22, (ctx) => {
    shadow(ctx, 13, 19, 10, 2.5);
    [-6, -3, 0, 3, 6].forEach((d) => line(ctx, d % 2 ? '#b5b768' : '#94a04c', 2.2, [13 + d * 0.5, 18], [13 + d * 0.3, 11], [13 + d * 1.3, 3]));
    line(ctx, '#7a5530', 2.4, [9, 12], [17, 12]);
  });
  canvasTex(scene, 'hide', 28, 24, (ctx) => {
    shadow(ctx, 14, 21, 11, 2.5);
    ctx.beginPath(); ctx.moveTo(4, 3); ctx.quadraticCurveTo(14, 8, 24, 3); ctx.quadraticCurveTo(20, 12, 25, 21); ctx.quadraticCurveTo(14, 16, 3, 21); ctx.quadraticCurveTo(8, 12, 4, 3);
    ctx.fillStyle = radial(ctx, 14, 12, 1, 14, [[0, '#a87c50'], [1, '#6e4b2b']]); ctx.fill();
    ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 1.2; ctx.stroke();
  });
  canvasTex(scene, 'herbs', 26, 24, (ctx) => { shadow(ctx, 13, 21, 9, 2.5); sprig(ctx, 13, 20, 11); line(ctx, '#d9c08a', 2, [10, 18], [16, 18]); });
  canvasTex(scene, 'cooked', 26, 20, (ctx) => {
    shadow(ctx, 14, 16, 10);
    line(ctx, '#efe6d2', 3, [4, 5], [10, 9]);
    ellipse(ctx, 15, 10, 8.5, 6.5, 0.3); ctx.fillStyle = radial(ctx, 15, 10, 1, 9, [[0, '#b5763a'], [1, '#5a3014']], -2, -2); ctx.fill();
    [[11, 6, 16, 13], [15, 5, 20, 12]].forEach(([a, b, c, d]) => line(ctx, 'rgba(50,24,8,0.8)', 1.4, [a, b], [c, d]));
  });
  canvasTex(scene, 'bandage', 26, 22, (ctx) => {
    shadow(ctx, 13, 18, 10);
    ctx.fillStyle = '#e9e0cb'; roundRect(ctx, 4, 5, 15, 12, 5); ctx.fill(); ctx.strokeStyle = '#a89b7c'; ctx.lineWidth = 1; ctx.stroke();
    circle(ctx, 9, 11, 3.2); ctx.stroke(); circle(ctx, 9, 11, 1.2); ctx.stroke();
    ctx.fillStyle = '#e9e0cb'; ctx.fillRect(17, 13, 7, 4); ctx.strokeRect(17, 13, 7, 4);
  });
  canvasTex(scene, 'salve', 24, 24, (ctx) => {
    shadow(ctx, 12, 21, 9, 2.5);
    ctx.fillStyle = '#8a6a46'; roundRect(ctx, 4, 9, 16, 12, 4); ctx.fill();
    ellipse(ctx, 12, 9, 8, 3.6); ctx.fillStyle = '#5a4128'; ctx.fill();
    ellipse(ctx, 12, 8.8, 6.4, 2.6); ctx.fillStyle = '#8fd09a'; ctx.fill();
  });
  canvasTex(scene, 'binoculars', 28, 26, (ctx) => {
    shadow(ctx, 14, 23, 11, 2.5);
    ctx.fillStyle = '#2b3138'; roundRect(ctx, 10, 7, 8, 7, 2); ctx.fill();
    [3, 16].forEach((x) => {
      ctx.fillStyle = '#4a545e'; roundRect(ctx, x + 1.5, 2, 6, 8, 2); ctx.fill();
      ctx.fillStyle = '#39424b'; roundRect(ctx, x, 8, 9, 14, 3); ctx.fill(); ctx.strokeStyle = '#1b2025'; ctx.lineWidth = 1; ctx.stroke();
      ellipse(ctx, x + 4.5, 20, 3.8, 2.4); ctx.fillStyle = '#8fd0ee'; ctx.fill();
    });
  });
  canvasTex(scene, 'armor', 28, 28, (ctx) => {
    shadow(ctx, 14, 25, 11, 2.5);
    ctx.fillStyle = '#4d5962'; roundRect(ctx, 5, 4, 18, 20, 4); ctx.fill(); ctx.strokeStyle = '#20262b'; ctx.lineWidth = 1; ctx.stroke();
    [[7, 7], [14.5, 7], [7, 15], [14.5, 15]].forEach(([x, y]) => { ctx.fillStyle = '#9fb0ba'; roundRect(ctx, x, y, 6.5, 7, 1.5); ctx.fill(); ctx.stroke(); });
  });
  canvasTex(scene, 'nightglasses', 30, 22, (ctx) => {
    shadow(ctx, 15, 19, 11, 2.5);
    line(ctx, '#20262b', 3, [2, 9], [28, 9]);
    [9, 21].forEach((x) => { ctx.fillStyle = '#20262b'; circle(ctx, x, 10, 6.5); ctx.fill(); ctx.fillStyle = radial(ctx, x, 10, 0.5, 5, [[0, '#d9ffdc'], [1, '#3fbf55']]); circle(ctx, x, 10, 4.6); ctx.fill(); });
  });
  canvasTex(scene, 'paint', 26, 24, (ctx) => {
    shadow(ctx, 13, 21, 10, 2.5);
    ctx.fillStyle = '#6b5a3a'; roundRect(ctx, 4, 9, 18, 12, 3); ctx.fill(); ctx.strokeStyle = '#3a2f1c'; ctx.lineWidth = 1; ctx.stroke();
    ellipse(ctx, 13, 9, 9, 4); ctx.fillStyle = '#5f7a3d'; ctx.fill(); ctx.stroke();
    ellipse(ctx, 10, 9, 3.4, 1.5); ctx.fillStyle = '#8a7444'; ctx.fill(); ellipse(ctx, 17, 8.4, 2.4, 1.1); ctx.fillStyle = '#33421f'; ctx.fill();
  });
  canvasTex(scene, 'mine', 28, 24, (ctx) => {
    shadow(ctx, 14, 20, 12, 3);
    ellipse(ctx, 14, 13, 11.5, 8.5); ctx.fillStyle = radial(ctx, 14, 11, 1, 12, [[0, '#6d7565'], [1, '#3a4036']]); ctx.fill(); ctx.strokeStyle = '#22261f'; ctx.lineWidth = 1; ctx.stroke();
    ellipse(ctx, 14, 11, 4.6, 3.2); ctx.fillStyle = '#262a24'; ctx.fill();
    circle(ctx, 14, 10.6, 1.6); ctx.fillStyle = '#ff3b30'; ctx.fill();
  });
  canvasTex(scene, 'throwknife', 30, 12, (ctx) => {
    shadow(ctx, 15, 10, 12, 1.8);
    ctx.strokeStyle = '#2f3438'; ctx.lineWidth = 1.6; circle(ctx, 3.5, 6, 2); ctx.stroke();
    line(ctx, '#2f3438', 3, [6, 6], [12, 6]);
    ctx.beginPath(); ctx.moveTo(12, 3.4); ctx.lineTo(20, 3); ctx.lineTo(28, 6); ctx.lineTo(20, 9); ctx.lineTo(12, 8.6); ctx.closePath(); ctx.fillStyle = '#dfe7ea'; ctx.fill(); ctx.strokeStyle = '#6a7478'; ctx.lineWidth = 0.8; ctx.stroke();
  });
  canvasTex(scene, 'net', 30, 28, (ctx) => {
    shadow(ctx, 15, 24, 12, 2.5);
    ctx.strokeStyle = '#dccb9c'; ctx.lineWidth = 2.2;
    [[12, 8, 17], [9, 6, 14], [5.5, 4, 11]].forEach(([rx, ry, y]) => { ellipse(ctx, 15, y, rx, ry); ctx.stroke(); });
    [[4, 22], [13, 25.5], [24, 23]].forEach(([x, y]) => { circle(ctx, x, y, 2.2); ctx.fillStyle = '#8d8c83'; ctx.fill(); });
  });
  // spread out, in the air or over someone
  canvasTex(scene, 'netOpen', 52, 52, (ctx) => {
    ctx.save(); circle(ctx, 26, 26, 23); ctx.clip();
    for (let i = -46; i <= 46; i += 7) { line(ctx, '#e6d7ab', 1.3, [26 + i - 26, 0], [26 + i + 26, 52]); line(ctx, '#e6d7ab', 1.3, [26 + i + 26, 0], [26 + i - 26, 52]); }
    ctx.restore();
    ctx.strokeStyle = '#cdb98a'; ctx.lineWidth = 2; circle(ctx, 26, 26, 23); ctx.stroke();
    for (let i = 0; i < 8; i++) { circle(ctx, 26 + Math.cos(i * 0.785) * 23, 26 + Math.sin(i * 0.785) * 23, 2.2); ctx.fillStyle = '#8d8c83'; ctx.fill(); }
  });
  canvasTex(scene, 'snare', 32, 28, (ctx) => {
    shadow(ctx, 16, 24, 11, 2.5);
    line(ctx, '#7a5530', 3, [25, 25], [25, 6]);
    ctx.strokeStyle = '#e0cf98'; ctx.lineWidth = 1.8; ellipse(ctx, 12, 18, 9, 6); ctx.stroke();
    line(ctx, '#e0cf98', 1.5, [20, 15], [25, 8]);
  });
  canvasTex(scene, 'stoneknife', 36, 16, (ctx) => {
    shadow(ctx, 18, 12, 14, 2.5);
    ctx.fillStyle = '#7a5530'; roundRect(ctx, 2, 5.5, 13, 5, 2); ctx.fill();
    line(ctx, '#d9c08a', 1.4, [12, 5], [15, 11]); line(ctx, '#d9c08a', 1.4, [15, 5], [12, 11]);
    ctx.beginPath(); ctx.moveTo(15, 4.5); ctx.lineTo(23, 3.8); ctx.lineTo(32, 8.6); ctx.lineTo(22, 11.4); ctx.lineTo(15, 11); ctx.closePath();
    ctx.fillStyle = '#8d8c83'; ctx.fill(); ctx.strokeStyle = '#4a4943'; ctx.lineWidth = 1; ctx.stroke();
    line(ctx, 'rgba(255,255,255,0.35)', 1, [17, 6.5], [28, 7.6]);
  });
  canvasTex(scene, 'woodspear', 64, 14, (ctx) => {
    shadow(ctx, 32, 11, 28, 2);
    line(ctx, '#8a6236', 3.2, [3, 7], [50, 7]);
    line(ctx, '#d9c08a', 1.6, [48, 5], [51, 9]);
    ctx.beginPath(); ctx.moveTo(50, 3); ctx.lineTo(62, 7); ctx.lineTo(50, 11); ctx.closePath(); ctx.fillStyle = '#8d8c83'; ctx.fill();
    ctx.strokeStyle = '#4a4943'; ctx.lineWidth = 1; ctx.stroke();
  });
}

// The lake round the island, with a sandy bank on both sides: shallow at its edges, deep between them.
function paintLake(ctx, { x, y, inner, outer }) {
  const ring = (from, to, fill) => { ctx.beginPath(); ctx.arc(x, y, to, 0, Math.PI * 2); ctx.arc(x, y, from, 0, Math.PI * 2, true); ctx.fillStyle = fill; ctx.fill(); };
  ring(outer, outer + 26, radial(ctx, x, y, outer, outer + 26, [[0, 'rgba(110,92,58,0.9)'], [1, 'rgba(110,92,58,0)']]));
  ring(inner - 26, inner, radial(ctx, x, y, inner - 26, inner, [[0, 'rgba(168,148,106,0)'], [1, 'rgba(168,148,106,0.95)']]));
  ring(inner - 8, outer + 8, '#a8946a');
  ring(inner, outer, radial(ctx, x, y, inner, outer, [[0, '#cfeadf'], [0.05, '#7cc6c8'], [0.14, '#3f9db4'], [0.32, '#1f7396'], [0.5, '#155577'], [0.68, '#1f7396'], [0.86, '#3f9db4'], [0.95, '#7cc6c8'], [1, '#cfeadf']]));
}
// The drought: grass turned to straw, a little more every day, and beds of cracked mud where the ponds and the river once reached.
function paintDrought(ctx, arena, rnd) {
  const { from, size } = LAND;
  ctx.fillStyle = `rgba(196,164,84,${0.14 * Math.min(arena.day, 3)})`;
  ctx.fillRect(from, from, size, size);
  paintBeds(ctx, arena.beds, rnd);
}
// The cracked mud where water stood, in ponds and in the river if there is one.
function paintBeds(ctx, { ponds, river }, rnd) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  [[16, 'rgba(146,122,80,0.6)'], [0, '#9c8560'], [-26, '#8d7552'], [-60, '#7f6949']].forEach(([more, color]) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.beginPath();
    if (river) river.points.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (river && river.half * 2 + more > 4) { ctx.lineWidth = river.half * 2 + more; ctx.stroke(); }
    ponds.forEach((p) => { ellipse(ctx, p.x, p.y, p.rx + more / 2, p.ry + more / 2); ctx.fill(); });
  });
  ctx.strokeStyle = 'rgba(58,44,26,0.55)';
  const crack = (x, y) => { // three ways from one spot, so that they meet in plates
    const turn = rnd.frac() * 2;
    ctx.lineWidth = rnd.realInRange(0.8, 2);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const a = turn + (i * Math.PI * 2) / 3, r = rnd.between(7, 15); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r + rnd.between(-3, 3), y + Math.sin(a) * r + rnd.between(-3, 3)); }
    ctx.stroke();
  };
  ponds.forEach((p) => { for (let i = 0; i < (p.rx * p.ry) / 130; i++) { const a = rnd.frac() * Math.PI * 2, k = Math.sqrt(rnd.frac()); crack(p.x + Math.cos(a) * p.rx * k, p.y + Math.sin(a) * p.ry * k); } });
  if (river) river.points.slice(1).forEach((to, i) => { const a = river.points[i], n = dist(a, to) * river.half * 2 / 420; for (let c = 0; c < n; c++) { const k = rnd.frac(), off = (rnd.frac() - 0.5) * 2 * river.half; crack(a.x + (to.x - a.x) * k + off * 0.7, a.y + (to.y - a.y) * k + off * 0.7); } });
  ctx.restore();
}
// Snow over everything that lies flat, and ice where there was water.
function paintSnow(ctx, arena, rnd) {
  const { from, to, size } = LAND, { beds, lake } = arena;
  ctx.fillStyle = arena.isIced() ? 'rgba(236,242,248,0.93)' : 'rgba(234,240,246,0.86)';
  if (arena.isIced()) ctx.fillRect(from, from, size, size);
  else { // it melts on water
    ctx.beginPath();
    ctx.rect(from, from, size, size);
    arena.ponds.forEach((p) => { ctx.moveTo(p.x + p.rx, p.y); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); });
    if (lake) [lake.outer, lake.inner].forEach((r) => { ctx.moveTo(lake.x + r, lake.y); ctx.arc(lake.x, lake.y, r, 0, Math.PI * 2); });
    armsOf(arena.river).forEach((arm) => riverBanks(arm).forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))));
    ctx.fill('evenodd');
  }
  for (let i = 0; i < 900; i++) { // drifts, and hollows between them
    const x = rnd.between(from, to), y = rnd.between(from, to), r = rnd.between(40, 150), color = rnd.frac() < 0.5 ? '255,255,255' : '176,196,218';
    ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, `rgba(${color},0.22)`], [1, `rgba(${color},0)`]]);
    if (!arena.inPond(x, y, 2.4)) ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (!arena.isIced()) return;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  [[10, '#f4f9fc'], [0, '#a9cfe0'], [-14, '#93c0d6'], [-50, '#82b2cb']].forEach(([more, color]) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.beginPath();
    beds.river.points.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (beds.river.half * 2 + more > 4) { ctx.lineWidth = beds.river.half * 2 + more; ctx.stroke(); }
    beds.ponds.forEach((p) => { ellipse(ctx, p.x, p.y, p.rx + more / 2, p.ry + more / 2); ctx.fill(); });
    if (lake) { ctx.beginPath(); ctx.arc(lake.x, lake.y, (lake.inner + lake.outer) / 2, 0, Math.PI * 2); ctx.lineWidth = lake.outer - lake.inner + more; ctx.stroke(); }
  });
  const streak = (x, y, long) => { const a = rnd.frac() * Math.PI, bend = rnd.realInRange(-0.5, 0.5); ctx.strokeStyle = `rgba(240,250,255,${rnd.realInRange(0.35, 0.8)})`; ctx.lineWidth = rnd.realInRange(0.8, 2); ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * long, y - Math.sin(a) * long); ctx.lineTo(x, y); ctx.lineTo(x + Math.cos(a + bend) * long, y + Math.sin(a + bend) * long); ctx.stroke(); };
  beds.ponds.forEach((p) => { for (let i = 0; i < 16; i++) { const a = rnd.frac() * Math.PI * 2, k = Math.sqrt(rnd.frac()) * 0.75; streak(p.x + Math.cos(a) * p.rx * k, p.y + Math.sin(a) * p.ry * k, rnd.between(8, 24)); } });
  beds.river.points.forEach(({ x, y }) => { for (let i = 0; i < 3; i++) streak(x + rnd.between(-20, 20), y + rnd.between(-20, 20), rnd.between(8, 18)); });
  if (lake) for (let i = 0; i < 90; i++) { const a = rnd.frac() * Math.PI * 2, r = rnd.between(lake.inner + 24, lake.outer - 24); streak(lake.x + Math.cos(a) * r, lake.y + Math.sin(a) * r, rnd.between(8, 22)); }
  ctx.restore();
}
// The river: its banks before the pond it runs into, and its water after, so that the one opens into the other.
function paintRiver(ctx, { pond, arms, half }, water) {
  const layers = water ? [[0, '#cfeadf'], [4, '#7cc6c8'], [12, '#3f9db4'], [34, '#2b86a5'], [60, '#1f7396'], [90, '#1a6487']] : [[-44, 'rgba(110,92,58,0.3)'], [-30, 'rgba(110,92,58,0.6)'], [-14, '#a8946a']];
  ctx.save();
  ctx.lineJoin = 'round';
  layers.forEach(([less, color]) => arms.forEach((points) => {
    ctx.beginPath();
    points.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color; ctx.lineWidth = half * 2 - less; ctx.stroke();
  }));
  if (water) { // the pond's own colours again, fading out towards its edge
    ctx.translate(pond.x, pond.y);
    ctx.scale(1, pond.ry / pond.rx);
    circle(ctx, 0, 0, pond.rx);
    ctx.fillStyle = radial(ctx, 0, 0, 0, pond.rx, [[0, '#155577'], [0.6, '#1f7396'], [0.75, 'rgba(47,136,166,0.7)'], [1, 'rgba(63,157,180,0)']]);
    ctx.fill();
  }
  ctx.restore();
}
// The surface of one arm of it, { pond, points, half }, as rows of points from bank to bank, `half` px either side of the middle. The first row follows the edge of the pond.
function riverRows({ pond, points, half: bank }, half = bank, columns = 9) {
  const value = ({ x, y }) => WorldMixin.pondValue(pond, x, y), rows = points.map((p, i) => {
    const from = points[Math.max(0, i - 1)], to = points[Math.min(points.length - 1, i + 1)], along = Math.atan2(to.y - from.y, to.x - from.x);
    return Array.from({ length: columns }, (_, k) => { const off = (k / (columns - 1)) * 2 - 1; return { x: p.x - Math.sin(along) * half * off, y: p.y + Math.cos(along) * half * off }; });
  });
  const start = rows.findIndex((row) => row.every((p) => value(p) > 1)), mouth = rows[start].map((p, k) => {
    const q = rows[0][k]; // straight back into the pond
    let on = 0;
    while (on < 1 && value({ x: p.x + (q.x - p.x) * on, y: p.y + (q.y - p.y) * on }) > 1) on += 0.01;
    return { x: p.x + (q.x - p.x) * on, y: p.y + (q.y - p.y) * on };
  });
  return [mouth, ...rows.slice(start)];
}
// Those arms, each by itself.
const armsOf = ({ pond, arms, half }) => arms.map((points) => ({ pond, points, half }));
// The outline of one, `half` px either side of the middle.
function riverBanks(arm, half = arm.half) {
  const rows = riverRows(arm, half);
  return [...rows[0], ...rows.slice(1).map((row) => row.at(-1)), ...rows.slice(1).map((row) => row[0]).reverse()];
}
// A beam from above, lying along x: planks on two long logs, wider where it meets each bank.
function drawBeam(ctx, long, w) {
  const { BEAM_HALF: half, BEAM_FLARE: flare } = CFG, rnd = new Phaser.Math.RandomDataGenerator(['beam']);
  const wide = (x) => half + flare * Math.max(0, 1 - Math.min(x, long - x) / flare);
  for (let x = 1; x < long; x += 9) {
    const reach = Math.min(w / 2 - 2, wide(x) + rnd.between(-1, 1));
    ctx.fillStyle = rnd.pick(['#8a6a43', '#7c5d3a', '#96754c', '#83633f']);
    roundRect(ctx, x, w / 2 - reach, 8, reach * 2, 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,26,12,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.fillStyle = 'rgba(50,33,16,0.45)';
  [-1, 1].forEach((side) => ctx.fillRect(4, w / 2 + side * half * 0.6 - 1.5, long - 8, 3));
}
