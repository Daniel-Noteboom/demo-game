// Plants, bark and soil for the smooth style (js/styles3d.js), in the places of those in SCENERY in js/models.js. Leaves, needles and bark are
// drawn on canvas. A crown is many small cards of leaves, each lit as part of the round crown and not as a flat card.
const GROUND_GRAIN = `
  float speck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1, 1)), f.x), f.y); }
  vec3 grounded(vec3 color, vec2 p) {
    float broad = grain(p * 0.7) * 0.6 + grain(p * 2.3) * 0.4, fine = grain(p * 11.0) * 0.5 + grain(p * 29.0) * 0.5, litter = smoothstep(0.62, 0.8, grain(p * vec2(17.0, 9.0) + 40.0));
    return mix(color * (0.62 + 0.5 * broad) * (0.7 + 0.6 * fine), vec3(0.16, 0.09, 0.035) * (0.5 + fine), litter * 0.55);
  }\n`;

const PLANT_PICTURES = {
  leaf: [256, 256, (g, rnd) => {
    const leaf = (x, y, turn, size) => {
      const v = rnd.between(150, 250);
      g.save(); g.translate(x, y); g.rotate(turn); g.scale(size, size);
      g.fillStyle = `rgb(${v * rnd.between(0.8, 0.95)},${v},${v * 0.7})`;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(0.5, -0.25, 0.45, -0.8, 0, -1.15); g.bezierCurveTo(-0.45, -0.8, -0.5, -0.25, 0, 0); g.fill();
      g.strokeStyle = 'rgba(60,70,20,0.35)'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -1); g.stroke();
      g.restore();
    };
    g.fillStyle = '#ffffff'; g.fillRect(0, 246, 10, 10); // plain, for berries
    g.strokeStyle = '#6a5a3a'; g.lineWidth = 2.5;
    for (let branch = -3; branch <= 3; branch++) {
      const way = branch * 0.42 - Math.PI / 2;
      let x = 128, y = 250;
      for (let k = 0; k < 11 && x > 22 && x < 234 && y > 25; k++) {
        const nx = x + Math.cos(way + rnd.between(-0.2, 0.2)) * 20, ny = y + Math.sin(way + rnd.between(-0.2, 0.2)) * 20;
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        [x, y] = [nx, ny];
        for (let l = 0; l < 4; l++) leaf(x + rnd.between(-4, 4), y + rnd.between(-4, 4), way + Math.PI / 2 + rnd.between(-1.5, 1.5), rnd.between(13, 21));
      }
    }
  }],
  needle: [128, 256, (g, rnd) => {
    const twig = (x, y, way, length, width) => {
      const cos = Math.cos(way), sin = Math.sin(way);
      g.strokeStyle = '#5a4630'; g.lineWidth = width; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos * length, y + sin * length); g.stroke();
      g.lineWidth = 1.2;
      for (let along = 0; along < length; along += 0.8) [-1, 1].forEach((side) => {
        const v = rnd.between(140, 240), lean = way + side * rnd.between(0.5, 1), l = rnd.between(5, 10), px = x + cos * along, py = y + sin * along;
        g.strokeStyle = `rgb(${v * 0.8},${v},${v * 0.8})`; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(lean) * l, py + Math.sin(lean) * l); g.stroke();
      });
    };
    twig(64, 252, -Math.PI / 2, 237, 3.5);
    for (let i = 0; i < 15; i++) [-1, 1].forEach((side) => twig(64, 240 - i * 15, side * 0.85 - Math.PI / 2, 59 - i * 2.75, 1.5));
  }],
  bark: [128, 256, (g, rnd) => {
    g.fillStyle = '#8a7660'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 700; i++) {
      const x = rnd.between(0, 128), y = rnd.between(-30, 256), l = rnd.between(10, 55), bend = () => x + rnd.between(-4, 4);
      g.strokeStyle = rnd.next() < 0.6 ? `rgba(40,28,18,${rnd.between(0.15, 0.5)})` : `rgba(190,170,140,${rnd.between(0.1, 0.35)})`;
      g.lineWidth = rnd.between(0.5, 2.5); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(bend(), y + l / 3, bend(), y + (l * 2) / 3, bend(), y + l); g.stroke();
    }
  }],
};
const plantPicture = (name) => (plantPicture[name] = plantPicture[name] || (() => {
  const [width, height, paint] = PLANT_PICTURES[name], canvas = Object.assign(document.createElement('canvas'), { width, height });
  paint(canvas.getContext('2d'), chance(name.length * 31));
  return Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
})());

// What each plant is made of, for Stage.materialFor: { picture, defines } or nothing if it's as any other model.
function plantMatter(name) {
  const [, kind, top] = name.match(/^([a-zA-Z]+?)\d*(:top)?$/);
  if (/^(grass|tuft|flower)$/.test(kind)) return { defines: { BLADES: 1, LEAFY: 1 } };
  if (kind === 'bush' || (/^(tree|juniper|jungle)$/.test(kind) && top)) return { picture: 'leaf', defines: { SWAY: 1, CUT: 1, LEAFY: 1 } };
  if (/^(pine|palm)$/.test(kind) && top) return { picture: 'needle', defines: { SWAY: 1, CUT: 1, LEAFY: 1 } };
  return /^(tree|pine|juniper|jungle|palm)$/.test(kind) ? { picture: 'bark', defines: {} } : null;
}

// Gathers triangles, each corner as { at, normal, uv, color }.
class Sheaf {
  constructor() { this.corners = []; }
  // From its foot along `up`, `side` across. All of it is lit as if it faced `normal`.
  card({ foot, up, side, width, height, normal, color, droop = 0 }) {
    const corner = (x, y) => ({ at: foot.clone().addScaledVector(side, x * width).addScaledVector(up, y * height).add(new THREE.Vector3(0, -droop * y * y * height, 0)), normal, uv: [0.5 + x * 0.88, y], color });
    const rows = droop ? 2 : 1;
    for (let row = 0; row < rows; row++) {
      const [a, b, c, d] = [[-0.5, row], [0.5, row], [0.5, row + 1], [-0.5, row + 1]].map(([x, y]) => corner(x, y / rows));
      this.corners.push(a, b, c, a, c, d);
    }
  }
  // Something solid among the leaves, in one colour.
  solid(shape, paint, at) {
    const { position, normal } = shape.toNonIndexed().attributes, color = plantColor(paint, 1), read = (attribute, i) => new THREE.Vector3().fromBufferAttribute(attribute, i);
    for (let i = 0; i < position.count; i++) this.corners.push({ at: read(position, i).add(at), normal: read(normal, i), uv: [0.018, 0.018], color });
  }
  geometry() {
    const geometry = new THREE.BufferGeometry(), set = (name, size, values) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    set('position', 3, this.corners.flatMap(({ at }) => at.toArray()));
    set('normal', 3, this.corners.flatMap(({ normal }) => normal.toArray()));
    set('uv', 2, this.corners.flatMap(({ uv = [0, 0] }) => uv));
    set('color', 3, this.corners.flatMap(({ color }) => color.toArray()));
    return geometry;
  }
}
const plantColor = (paint, by) => new THREE.Color(paint).multiplyScalar(by);

// Leaves all through some balls, as [x, y, z, radius]: `thick` cards to a square unit of each, darker towards the middle and beneath.
function crown(rnd, balls, paint, { size, thick, sheaf = new Sheaf() }) {
  const any = (up = 1) => new THREE.Vector3(rnd.between(-1, 1), rnd.between(-1, 1) * up, rnd.between(-1, 1));
  const middle = balls.reduce((sum, [x, y, z]) => sum.add(new THREE.Vector3(x, y, z)), new THREE.Vector3()).divideScalar(balls.length);
  balls.forEach(([x, y, z, r]) => {
    for (let i = 0; i < thick * r * r; i++) {
      const h = rnd.between(-0.85, 1), a = rnd.next() * Math.PI * 2, flat = Math.sqrt(1 - h * h), out = new THREE.Vector3(Math.cos(a) * flat, h, Math.sin(a) * flat), depth = Math.cbrt(rnd.between(0.25, 1));
      const at = new THREE.Vector3(x, y, z).addScaledVector(out, r * depth * 0.85), up = out.clone().addScaledVector(any(0.6), 0.9).normalize(), side = any().cross(up).normalize();
      const normal = at.clone().sub(middle).normalize().add(new THREE.Vector3(0, 0.25, 0)).lerp(out, 0.4).normalize(), height = size * rnd.between(0.75, 1.3);
      sheaf.card({ foot: at.addScaledVector(up, -height * 0.4), up, side, width: height, height, normal, color: plantColor(paint, (0.45 + 0.75 * depth * depth) * (0.8 + 0.25 * h) * rnd.between(0.85, 1.2)) });
    }
  });
  return sheaf.geometry();
}
// Tiers of drooping boughs.
function boughs(rnd, paint) {
  const sheaf = new Sheaf(), tiers = 17;
  for (let tier = 0; tier < tiers; tier++) {
    const k = tier / (tiers - 1), reach = 1.45 * (1 - k) ** 0.85 + 0.16, n = Math.round(13 - k * 6);
    for (let b = 0; b < n; b++) {
      const a = (b / n) * Math.PI * 2 + tier * 1.3 + rnd.between(-0.2, 0.2), height = reach * rnd.between(0.85, 1.12);
      const up = new THREE.Vector3(Math.cos(a), 0.12 + k * 0.7 + rnd.between(-0.1, 0.1), Math.sin(a)).normalize(), side = new THREE.Vector3(-Math.sin(a), rnd.between(-0.35, 0.35), Math.cos(a)).normalize();
      sheaf.card({ foot: new THREE.Vector3(0, 0.95 + k * 3.3, 0), up, side, width: height * 0.62, height, normal: new THREE.Vector3(Math.cos(a), 0.75, Math.sin(a)).normalize(), color: plantColor(paint, rnd.between(0.7, 1.1) * (0.75 + 0.35 * k)), droop: 0.42 });
    }
  }
  return sheaf.geometry();
}
// A palm's crown: long fronds arching out from the top of the trunk and hanging at the tips.
function fronds(rnd, paint) {
  const sheaf = new Sheaf();
  for (let ring = 0; ring < 3; ring++) {
    for (let b = 0; b < 9; b++) {
      const a = (b / 9) * Math.PI * 2 + ring * 0.7 + rnd.between(-0.15, 0.15), height = rnd.between(1.5, 1.85) - ring * 0.25, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const up = new THREE.Vector3(out.x, 0.25 + ring * 0.45, out.z).normalize(), side = new THREE.Vector3(-out.z, rnd.between(-0.2, 0.2), out.x).normalize();
      sheaf.card({ foot: new THREE.Vector3(0.07, 3.05, 0), up, side, width: height * 0.6, height, normal: new THREE.Vector3(out.x, 0.9, out.z).normalize(), color: plantColor(paint, rnd.between(0.8, 1.15) * (0.8 + 0.15 * ring)), droop: 0.55 });
    }
  }
  return sheaf.geometry();
}
// Flaring into roots at the foot.
function trunk(rnd, foot, top, height, paint) {
  const geometry = new THREE.CylinderGeometry(top, foot, height, 14, 9, true).translate(0, height / 2, 0), { position: p, uv } = geometry.attributes, seed = rnd.next() * 9, colors = [];
  for (let i = 0; i < p.count; i++) {
    const k = p.getY(i) / height, a = Math.atan2(p.getZ(i), p.getX(i)), swell = (1 + 1.1 * Math.exp(-k * 14) * (0.75 + 0.45 * Math.sin(a * 5 + seed))) * (1 + 0.07 * Math.sin(a * 3 + k * 7 + seed));
    p.setXYZ(i, p.getX(i) * swell + 0.09 * k * Math.sin(k * 3 + seed), p.getY(i), p.getZ(i) * swell + 0.07 * k * Math.sin(k * 4 + seed * 2));
    uv.setXY(i, uv.getX(i) * 2, (uv.getY(i) * height) / 1.6);
    colors.push(...plantColor(paint, 0.55 + 0.55 * Math.min(1, k * 3)).toArray());
  }
  geometry.computeVertexNormals();
  return geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}
// Bending blades of grass, darker at the foot.
function blades(rnd, { n, spread, tall, colors, lean }) {
  const sheaf = new Sheaf();
  for (let i = 0; i < n; i++) {
    const a = rnd.next() * Math.PI * 2, d = Math.sqrt(rnd.next()) * spread, h = rnd.between(...tall), way = rnd.next() * Math.PI * 2, bend = h * rnd.between(0.1, lean), half = 0.02 + h * 0.016;
    const cos = Math.cos(way), sin = Math.sin(way), paint = rnd.pick(colors), normal = new THREE.Vector3(cos * 0.35, 0.9, sin * 0.35).normalize();
    const corner = (y, side) => { const out = bend * y * y, w = half * (1 - y * y) * side; return { at: new THREE.Vector3(Math.cos(a) * d + cos * out - sin * w, h * y * (1 - 0.12 * y), Math.sin(a) * d + sin * out + cos * w), normal, color: plantColor(paint, 0.32 + 0.85 * y) }; };
    const [low, lowOther, mid, midOther, tip] = [corner(0, -1), corner(0, 1), corner(0.55, -1), corner(0.55, 1), corner(1, 0)];
    sheaf.corners.push(low, lowOther, midOther, low, midOther, mid, mid, midOther, tip);
  }
  return sheaf.geometry();
}
function daisy() {
  const sheaf = new Sheaf(), normal = new THREE.Vector3(0, 1, 0), corner = (x, y, z, paint, by) => ({ at: new THREE.Vector3(x, y, z), normal, color: new THREE.Color(paint).multiplyScalar(by) });
  sheaf.corners.push(corner(-0.008, 0, 0, '#5a7a35', 0.8), corner(0.008, 0, 0, '#5a7a35', 0.8), corner(0, 0.3, 0, '#5a7a35', 0.8));
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2, petal = (r, turn, up) => corner(Math.cos(a + turn) * r, 0.3 + up, Math.sin(a + turn) * r, '#ffffff', r ? 0.95 : 0.7), [left, right] = [petal(0.055, -0.3, 0.02), petal(0.055, 0.3, 0.02)];
    sheaf.corners.push(petal(0, 0, 0), left, right, left, petal(0.085, 0, 0.012), right);
  }
  return sheaf.geometry();
}

const PLANTS = {
  tree: (i, rnd) => trunk(rnd, 0.27, 0.15, 2.7, '#b49a7c'),
  'tree:top': (i, rnd) => crown(rnd, [[0, 2.8, 0, 1.05], [0.75, 2.35, 0.2, 0.75], [-0.7, 2.45, 0.4, 0.8], [0.1, 2.3, -0.8, 0.75], [-0.18, 3.5, -0.1, 0.75], [0.35, 3.1, 0.55, 0.65]], ['#5d8c34', '#6f9a36', '#4b7a33'][i], { size: 0.76, thick: 150 }),
  jungle: (i, rnd) => trunk(rnd, 0.34, 0.16, 3, '#a59a82'),
  'jungle:top': (i, rnd) => crown(rnd, [[0, 3.1, 0, 1.15], [0.95, 2.75, 0.3, 0.85], [-0.9, 2.85, 0.45, 0.9], [0.15, 2.7, -1, 0.85], [-0.2, 3.75, -0.1, 0.8], [0.45, 3.4, 0.7, 0.7]], ['#3f7d33', '#4d8c36', '#346f33'][i], { size: 0.95, thick: 130 }),
  palm: (i, rnd) => trunk(rnd, 0.2, 0.11, 3.1, '#b7a07c'),
  'palm:top': (i, rnd) => fronds(rnd, ['#6fa044', '#82ae4c'][i]),
  juniper: (i, rnd) => trunk(rnd, 0.3, 0.1, 2.3, '#a8937a'),
  'juniper:top': (i, rnd) => crown(rnd, [[0, 2.5, 0, 0.72], [0.85, 2.05, 0.25, 0.58], [-0.8, 2.2, 0.35, 0.6], [0.15, 1.95, -0.85, 0.55], [-0.35, 2.75, -0.45, 0.5]], ['#8c9a58', '#7d905a', '#9aa264'][i], { size: 0.5, thick: 190 }),
  pine: (i, rnd) => trunk(rnd, 0.22, 0.05, 4.2, '#8f6f52'),
  'pine:top': (i, rnd) => boughs(rnd, ['#4a7c50', '#3f7048'][i]),
  bush: (i, rnd) => {
    const sheaf = new Sheaf(), berry = ['#d8323c', '#241a3a'][i];
    for (let b = 0; berry && b < 16; b++) {
      const a = rnd.next() * Math.PI * 2, y = rnd.between(0.3, 0.7), out = 0.72 - y * 0.42;
      sheaf.solid(new THREE.SphereGeometry(0.062, 8, 6), berry, new THREE.Vector3(Math.cos(a) * out, y, Math.sin(a) * out * 0.92));
    }
    return crown(rnd, [[0, 0.36, 0, 0.42], [0.34, 0.28, 0.1, 0.32], [-0.32, 0.29, 0.14, 0.33]], i === 2 ? '#5c7a45' : '#4f8538', { size: 0.34, thick: 330, sheaf });
  },
  grass: (i, rnd) => blades(rnd, { n: 260, spread: 1.45, tall: [0.6, 1.3], colors: ['#93a850', '#a9b562', '#7d9a40', '#c2b877'], lean: 0.55 }),
  tuft: (i, rnd) => blades(rnd, { n: 9, spread: 0.26, tall: [0.14, 0.4], colors: ['#ffffff', '#e9f2cf', '#d9dcae'], lean: 0.8 }),
  flower: daisy,
};
