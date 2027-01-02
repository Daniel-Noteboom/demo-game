// The 3D models, built in code. Each is one mesh of coloured facets, measured in units of 32 of the arena's pixels, with y up.
// People and animals face +z. Everything is made once and kept in MODELS.
const UNIT = 32;
const MODELS = {};
let carving = STYLES.classic; // the style models are made in, which Stage sets
const kept = (name, make) => { const key = `${carving.label}/${name}`; return (MODELS[key] = MODELS[key] || make()); };
const model = (name, build) => kept(name, () => sculpt(build));

// Chance for shapes only: never the arena's, so the look of a rock can't change how the Games play out.
function chance(seed) {
  let s = seed;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return { next, between: (a, b) => a + next() * (b - a), pick: (list) => list[Math.floor(next() * list.length)] };
}

// The basic shapes. A smooth style rounds them off, except points and blades, which stay sharp.
const rounded = (geometry) => { geometry.userData.round = true; return geometry; };
const ball = (r, detail = 1) => (carving.smooth ? rounded(new THREE.SphereGeometry(r, 18, 12)) : new THREE.IcosahedronGeometry(r, detail));
const box = (w, h, d) => (carving.smooth ? rounded(new FINISH.RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22)) : new THREE.BoxGeometry(w, h, d));
const rod = (top, bottom, h, sides = 7) => (carving.smooth && sides > 4 ? rounded(new THREE.CylinderGeometry(top, bottom, h, 18)) : new THREE.CylinderGeometry(top, bottom, h, sides));
const cone = (r, h, sides = 7) => (carving.smooth && sides > 4 ? rounded(new THREE.ConeGeometry(r, h, 18)) : new THREE.ConeGeometry(r, h, sides));
const hoop = (r, tube, arc = Math.PI * 2, sides = 14) => (carving.smooth ? rounded(new THREE.TorusGeometry(r, tube, 8, sides * 2, arc)) : new THREE.TorusGeometry(r, tube, 5, sides, arc));
// Pushes each corner about, keeping corners that share a place together. A rounded shape gets broad lumps instead.
function rough(geometry, amount, rnd) {
  const p = geometry.attributes.position, moved = new Map(), { round } = geometry.userData, wave = round && [0, 0, 0].map(() => rnd.next() * 6), width = amount * 14 || 1;
  const push = (at) => (round ? at.map((_, i) => amount * Math.sin((at[(i + 1) % 3] / width) * 2.4 + wave[i]) * Math.cos((at[(i + 2) % 3] / width) * 1.9 + wave[(i + 1) % 3])) : [0, 0, 0].map(() => rnd.between(-amount, amount)));
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)], key = at.map((v) => v.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, push(at));
    const [x, y, z] = moved.get(key);
    p.setXYZ(i, at[0] + x, at[1] + y, at[2] + z);
  }
  if (round) geometry.computeVertexNormals();
  return geometry;
}

// Merges parts into one mesh. build(add) calls add(shape, colour, [x, y, z], { turn, size, smooth, woven }) for each.
// Cloth is woven: the smooth style draws its threads on.
function sculpt(build) {
  const positions = [], normals = [], colors = [], threads = [], v = new THREE.Vector3(), color = new THREE.Color();
  build((shape, paint, at = [0, 0, 0], { turn = [0, 0, 0], size = [1, 1, 1], smooth = shape.userData.round, woven = false } = {}) => {
    const flat = shape.index ? shape.toNonIndexed() : shape;
    if (!smooth) flat.computeVertexNormals();
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix), { position, normal } = flat.attributes;
    color.set(paint);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix); positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize(); normals.push(v.x, v.y, v.z);
      colors.push(color.r, color.g, color.b); threads.push(woven ? 1 : 0);
    }
  });
  const geometry = new THREE.BufferGeometry();
  Object.entries({ position: positions, normal: normals, color: colors }).forEach(([name, values]) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3)));
  if (threads.includes(1)) geometry.setAttribute('threads', new THREE.Float32BufferAttribute(threads, 1));
  return geometry;
}
// Loose leaves over a ball of foliage: flat slivers facing out, darker low down where less light gets in.
function leaves(add, rnd, [x, y, z], r, n, color, size = 0.2) {
  for (let i = 0; i < n; i++) {
    const a = rnd.next() * 6.283, h = rnd.between(-0.75, 1), flat = Math.sqrt(1 - h * h), out = r * rnd.between(0.9, 1.1), w = size * rnd.between(0.7, 1.3);
    add(new THREE.BufferGeometry().setFromPoints([[-w * 0.4, 0, 0], [w * 0.4, 0, 0], [0, w, w * 0.45]].map((p) => new THREE.Vector3(...p))).rotateZ(rnd.next() * 6.283).lookAt(new THREE.Vector3(Math.cos(a) * flat, h, Math.sin(a) * flat)), shade(color, 0.98 + h * 0.2 + rnd.between(-0.1, 0.16)),
      [x + Math.cos(a) * flat * out, y + h * out, z + Math.sin(a) * flat * out]);
  }
}
const shade = (color, by) => new THREE.Color(color).multiplyScalar(by);

// ---------- plants, rocks and buildings ----------
// By the arena's name for how it looks. A model named "x:top" is the part of x that is cut away when it hides someone.
const SCENERY = {
  tree(add, i, rnd) { add(rod(0.16, 0.28, 2), '#6b4a2f', [0, 0.95, 0]); [0.8, 2.6, 4.5].forEach((a) => add(cone(0.12, 0.5, 4), '#5d3f28', [Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22], { turn: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7] })); },
  'tree:top'(add, i, rnd) {
    const leaf = ['#4f8a35', '#5f9a3a', '#437c36'][i];
    [[0, 2.75, 0, 1.08], [0.72, 2.3, 0.2, 0.74], [-0.66, 2.4, 0.4, 0.78], [0.1, 2.25, -0.76, 0.74], [-0.18, 3.35, -0.1, 0.7]].forEach(([x, y, z, r]) => { add(rough(ball(r), r * 0.1, rnd), shade(leaf, rnd.between(0.85, 0.98)), [x, y, z]); leaves(add, rnd, [x, y, z], r, Math.round(260 * r), leaf, 0.24); });
  },
  jungle(add) { add(rod(0.2, 0.32, 2.3), '#6a5a45', [0, 1.1, 0]); [0.3, 1.9, 3.4, 5].forEach((a) => add(cone(0.14, 0.9, 4), '#5d4f3c', [Math.cos(a) * 0.28, 0.25, Math.sin(a) * 0.28], { turn: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6] })); },
  'jungle:top'(add, i, rnd) {
    const leaf = ['#2c6e34', '#367a35', '#246030'][i];
    [[0, 3, 0, 1.2], [0.95, 2.6, 0.3, 0.86], [-0.9, 2.7, 0.45, 0.9], [0.15, 2.55, -1, 0.86], [-0.2, 3.65, -0.1, 0.8]].forEach(([x, y, z, r]) => { add(rough(ball(r), r * 0.1, rnd), shade(leaf, rnd.between(0.82, 0.96)), [x, y, z]); leaves(add, rnd, [x, y, z], r, Math.round(200 * r), leaf, 0.32); });
  },
  palm(add, i, rnd) { for (let k = 0; k < 6; k++) add(rod(0.11, 0.16, 0.56, 6), k % 2 ? '#8a7350' : '#7c6646', [0.012 * k * k, 0.26 + k * 0.5, 0], { turn: [0, 0, -0.02 * k] }); },
  'palm:top'(add, i, rnd) {
    const leaf = ['#5b9140', '#6d9f46'][i];
    for (let b = 0; b < 11; b++) { // each frond is three flat pieces, bending down
      const a = (b / 11) * 6.283 + rnd.between(-0.15, 0.15), long = rnd.between(1.35, 1.7), cos = Math.cos(a), sin = Math.sin(a), half = 0.2, at = (out, up, aside) => new THREE.Vector3(0.3 + cos * out - sin * aside, 3.05 + up, sin * out + cos * aside);
      const line = [[0, 0], [0.4, 0.28], [0.75, 0.16], [1, -0.3]].map(([out, up]) => [out * long, up * (0.8 + (b % 3) * 0.25)]), width = [0.06, half, half * 0.85, 0.02];
      for (let n = 0; n < 3; n++) { const [p, q] = [line[n], line[n + 1]], [v, w] = [width[n], width[n + 1]], c = [at(...p, -v), at(...p, v), at(...q, w), at(...q, -w)], color = shade(leaf, 0.85 + n * 0.1 + rnd.between(-0.06, 0.06)); [[0, 1, 2], [0, 2, 3], [2, 1, 0], [3, 2, 0]].forEach((corners) => add(new THREE.BufferGeometry().setFromPoints(corners.map((m) => c[m])), color)); }
    }
    for (let k = 0; k < 3; k++) add(ball(0.11), '#6b4a24', [0.3 + Math.cos(k * 2.1) * 0.14, 2.95, Math.sin(k * 2.1) * 0.14]);
  },
  juniper(add, i, rnd) {
    add(rod(0.13, 0.3, 1.6), '#7d6a55', [0, 0.75, 0], { turn: [0.08, 0, 0.1] });
    [0.4, 2.5, 4.4].forEach((a) => add(rod(0.06, 0.11, 1.2, 5), '#8a7761', [Math.cos(a) * 0.42, 1.65, Math.sin(a) * 0.42], { turn: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8] }));
  },
  'juniper:top'(add, i, rnd) {
    const leaf = ['#87965a', '#788a58', '#949c62'][i];
    [[0, 2.5, 0, 0.72], [0.85, 2.05, 0.25, 0.58], [-0.8, 2.2, 0.35, 0.6], [0.15, 1.95, -0.85, 0.55], [-0.35, 2.75, -0.45, 0.5]].forEach(([x, y, z, r]) => { add(rough(ball(r), r * 0.14, rnd), shade(leaf, rnd.between(0.82, 0.96)), [x, y, z], { size: [1.1, 0.75, 1.1] }); leaves(add, rnd, [x, y, z], r, Math.round(150 * r), leaf, 0.2); });
  },
  // A pillar of red rock, such as stand round the Badlands. Its upper part gives way as a tree's crown does.
  butte(add, i, rnd) { add(rough(rod(1.25, 1.5, 1.4, 9), 0.14, rnd), '#8a4a2e', [0, 0.6, 0]); for (let k = 0; k < 4; k++) { const a = rnd.next() * 6.283, s = rnd.between(0.2, 0.45); add(rough(ball(s), s * 0.2, rnd), '#9c5a38', [Math.cos(a) * 1.6, s * 0.4, Math.sin(a) * 1.6]); } },
  'butte:top'(add, i, rnd) {
    const tall = [2.4, 3.3, 1.6][i];
    add(rough(rod(1.05, 1.22, tall * 0.55, 9), 0.13, rnd), '#a55c38', [0, 1.3 + tall * 0.26, 0]); add(rough(rod(1.14, 1.06, 0.3, 9), 0.08, rnd), '#c07a4c', [0, 1.3 + tall * 0.6, 0]);
    add(rough(rod(0.85, 1, tall * 0.4, 9), 0.13, rnd), '#b0663f', [0, 1.4 + tall * 0.8, 0]);
  },
  pine(add) { add(rod(0.14, 0.24, 1.4), '#5f412a', [0, 0.65, 0]); },
  'pine:top'(add, i, rnd) {
    [[1.32, 1.6, 1.6], [1.03, 1.4, 2.55], [0.7, 1.3, 3.45]].forEach(([r, h, y], k) => add(rough(cone(r, h, 9), 0.08, rnd), shade(['#2f6b48', '#28603f'][i], 0.9 + k * 0.1), [0, y, 0], { turn: [0, rnd.next() * 6, 0] }));
    // tips of the boughs, hanging past each tier
    [[1.32, 1.6, 1.6], [1.03, 1.4, 2.55], [0.7, 1.3, 3.45]].forEach(([r, h, y], k) => { for (let n = 0; n < 70 * r; n++) { const a = rnd.next() * 6.283, up = rnd.next() ** 1.6, w = 0.24 * rnd.between(0.7, 1.2); add(new THREE.BufferGeometry().setFromPoints([[w * 0.35, 0, 0], [-w * 0.35, 0, 0], [0, -w * 0.7, w]].map((p) => new THREE.Vector3(...p))), shade(['#357a52', '#2e6d48'][i], 0.85 + k * 0.1 + rnd.between(-0.1, 0.15)), [Math.cos(a) * r * (1 - up) * 0.98, y - h / 2 + up * h, Math.sin(a) * r * (1 - up) * 0.98], { turn: [0, Math.PI / 2 - a, 0] }); } });
  },
  rock(add, i, rnd) { [[0, 0.24, 0, 0.62], [0.42, 0.12, 0.22, 0.3], [-0.38, 0.1, -0.2, 0.26]].slice(0, 1 + i).forEach(([x, y, z, r]) => add(rough(ball(r), r * 0.16, rnd), rnd.pick(['#8d8f88', '#9b9a8f', '#84867f']), [x, y, z], { size: [1, 0.8, 1] })); },
  wall(add, i, rnd) {
    [[-0.28, 0.25, 0.5], [0.27, 0.25, 0.56], [-0.12, 0.72, 0.8], [0.4, 0.72, 0.24], [i ? 0.2 : -0.24, 1.17, 0.52]].forEach(([x, y, w]) => add(rough(box(w, 0.45, 0.62), 0.025, rnd), rnd.pick(['#a39f90', '#928e80', '#b1ad9d']), [x, y, 0]));
    for (let m = 0; m < 5; m++) add(ball(0.11, 0), '#6f8a48', [rnd.between(-0.5, 0.5), rnd.between(0.4, 1.4), rnd.pick([-0.3, 0.3])], { size: [1.3, 0.8, 0.4] });
  },
  // Pieces of what you jump over, end to end along x: 0 is an end, with the rest of it towards +x, and 1 a middle.
  log(add, i, rnd) {
    add(rough(rod(0.33, 0.35, 1.12, 10).rotateZ(Math.PI / 2), 0.02, rnd), '#6b4d33', [0.02, 0.3, 0]);
    if (!i) { add(rod(0.29, 0.29, 0.03, 12).rotateZ(Math.PI / 2), '#c9a472', [-0.56, 0.3, 0]); add(rod(0.15, 0.15, 0.04, 10).rotateZ(Math.PI / 2), '#a9834f', [-0.57, 0.3, 0]); }
    else add(rod(0.07, 0.1, 0.42, 5), '#5f432b', [0.1, 0.62, 0.16], { turn: [0.6, 0, 0.3] });
    for (let k = 0; k < 6; k++) add(ball(0.12, 0), rnd.pick(['#6f8a48', '#5f7a3e']), [rnd.between(-0.45, 0.45), rnd.between(0.5, 0.6), rnd.between(-0.2, 0.2)], { size: [1.4, 0.45, 1] });
  },
  column(add, i, rnd) {
    add(rod(0.32, 0.32, 1.1, 12).rotateZ(Math.PI / 2), '#b9b4a4', [0, 0.31, 0]);
    for (let k = 0; k < 9; k++) { const a = k * 0.7; add(rod(0.035, 0.035, 1.1, 4).rotateZ(Math.PI / 2), '#a19c8c', [0, 0.31 + Math.sin(a) * 0.31, Math.cos(a) * 0.31]); }
    if (!i) add(box(0.22, 0.76, 0.8), '#c4bfae', [-0.5, 0.36, 0]);
    for (let k = 0; k < 3; k++) add(ball(0.1, 0), '#6f8a48', [rnd.between(-0.4, 0.4), 0.61, rnd.between(-0.12, 0.12)], { size: [1.5, 0.4, 1] });
  },
  // The long ones: a broken wall, and a tree that was huge.
  rampart(add, i, rnd) {
    const courses = [[[-0.3, 0.52], [0.26, 0.6]], [[-0.12, 0.72], [0.4, 0.3]], i === 1 ? [[-0.26, 0.54], [0.3, 0.5]] : i ? [[0.24, 0.5]] : []];
    courses.forEach((blocks, k) => blocks.forEach(([x, w]) => add(rough(box(w, 0.29, 0.66 - k * 0.04), 0.025, rnd), rnd.pick(['#a39f90', '#928e80', '#b1ad9d']), [x, 0.15 + k * 0.29, 0])));
    if (!i) add(rough(box(0.3, 0.24, 0.3), 0.03, rnd), '#928e80', [-0.72, 0.12, rnd.between(-0.3, 0.3)], { turn: [0, 0.6, 0] });
    for (let m = 0; m < 6; m++) add(ball(0.11, 0), '#6f8a48', [rnd.between(-0.4, 0.45), rnd.between(0.15, 0.8), rnd.pick([-0.32, 0.32])], { size: [1.3, 0.8, 0.4] });
  },
  trunk(add, i, rnd) {
    add(rough(rod(0.47, 0.49, 1.14, 12).rotateZ(Math.PI / 2), 0.03, rnd), '#5c412b', [0.02, 0.42, 0]);
    if (!i) { add(rod(0.43, 0.43, 0.03, 14).rotateZ(Math.PI / 2), '#c9a472', [-0.57, 0.42, 0]); add(rod(0.24, 0.24, 0.04, 12).rotateZ(Math.PI / 2), '#a9834f', [-0.58, 0.42, 0]); }
    if (i === 2) add(rod(0.08, 0.15, 0.8, 6), '#5f432b', [0.05, 0.7, 0.5], { turn: [1, 0, 0.3] });
    for (let k = 0; k < 9; k++) add(ball(0.15, 0), rnd.pick(['#6f8a48', '#5f7a3e']), [rnd.between(-0.45, 0.45), rnd.between(0.78, 0.86), rnd.between(-0.26, 0.26)], { size: [1.5, 0.4, 1] });
  },
  sill(add, i, rnd) {
    [[-0.28, 0.16, 0.52], [0.27, 0.16, 0.56], ...(i ? [[-0.1, 0.46, 0.7], [0.38, 0.46, 0.26]] : [[0.24, 0.46, 0.6]])].forEach(([x, y, w]) => add(rough(box(w, 0.31, 0.6), 0.025, rnd), rnd.pick(['#a39f90', '#928e80', '#b1ad9d']), [x, y, 0]));
    for (let m = 0; m < 4; m++) add(ball(0.1, 0), '#6f8a48', [rnd.between(-0.4, 0.45), rnd.between(0.2, 0.6), rnd.pick([-0.29, 0.29])], { size: [1.3, 0.8, 0.4] });
  },
  bush(add, i, rnd) { [[0, 0.32, 0, 0.44], [0.34, 0.24, 0.1, 0.32], [-0.32, 0.25, 0.14, 0.33]].forEach(([x, y, z, r]) => { const leaf = i === 2 ? '#4c7040' : '#3f7a3a'; add(rough(ball(r), 0.04, rnd), shade(leaf, 0.9), [x, y, z]); leaves(add, rnd, [x, y, z], r, 40, leaf, 0.11); }); if (i < 2) for (let b = 0; b < 13; b++) { const a = rnd.next() * 6.28, y = rnd.between(0.3, 0.68); add(ball(0.065, 0), ['#d8323c', '#241a3a'][i], [Math.cos(a) * (0.62 - y * 0.45), y, Math.sin(a) * (0.56 - y * 0.45)]); } },
  herbs(add) { [-0.4, 0, 0.4].forEach((x, k) => [-0.8, -0.3, 0.3, 0.8].forEach((lean) => { add(cone(0.05, 0.5, 3), '#3f8a4a', [x + lean * 0.14, 0.25, k * 0.12 - 0.1], { turn: [0, 0, -lean * 0.6] }); add(ball(0.06, 0), '#f3f0ff', [x + lean * 0.27, 0.5, k * 0.12 - 0.1]); })); },
  grass(add, i, rnd) { for (let b = 0; b < 190; b++) { const a = rnd.next() * 6.28, d = Math.sqrt(rnd.next()) * 1.45, h = rnd.between(0.7, 1.35); add(new THREE.ConeGeometry(0.05, h, 3, 1, true).translate(0, h / 2, 0), rnd.pick(['#8fb044', '#a4bd52', '#7da03c']), [Math.cos(a) * d, 0, Math.sin(a) * d], { turn: [rnd.between(-0.2, 0.2), rnd.next() * 6, rnd.between(-0.2, 0.2)] }); } },
  stubble(add, i, rnd) { for (let b = 0; b < 80; b++) { const a = rnd.next() * 6.28, d = Math.sqrt(rnd.next()) * 1.4; add(new THREE.ConeGeometry(0.035, 0.16, 3, 1, true), rnd.pick(['#b3a45a', '#9a8f4a']), [Math.cos(a) * d, 0.08, Math.sin(a) * d]); } },
  tuft(add, i, rnd) { for (let b = 0; b < 5; b++) { const h = rnd.between(0.16, 0.34); add(new THREE.ConeGeometry(0.03, h, 3, 1, true).translate(0, h / 2, 0), '#ffffff', [rnd.between(-0.14, 0.14), 0, rnd.between(-0.14, 0.14)], { turn: [rnd.between(-0.4, 0.4), rnd.next() * 6, rnd.between(-0.4, 0.4)] }); } },
  flower(add) { add(rod(0.012, 0.012, 0.24, 3), '#5f8a3a', [0, 0.12, 0]); add(ball(0.065, 0), '#ffffff', [0, 0.26, 0]); },

  cornucopia(add) {
    // a great metal horn, open to the south-east
    for (let i = 0; i < 6; i++) {
      const r = 1.62 - i * 0.23, x = 0.5 - i * 0.52, bend = i * i * 0.035;
      add(new THREE.CylinderGeometry(r - 0.17, r, 0.62, 12, 1, true).rotateZ(Math.PI / 2), i % 2 ? '#c9a13f' : '#dbb552', [x, r * 0.72, -bend]);
      add(hoop(r, 0.07, Math.PI * 2, 14).rotateY(Math.PI / 2), '#8f6b22', [x + 0.3, r * 0.72, -bend]);
    }
    add(new THREE.CircleGeometry(1.42, 14).rotateY(Math.PI / 2), '#2a1f0e', [0.45, 1.16, 0]);
    [[1.15, 0.24, 0.62, 0.5], [1.2, 0.2, -0.5, 0.42], [1.1, 0.68, 0.58, 0.36], [1.55, 0.17, 0.1, 0.34]].forEach(([x, y, z, w], i) => { add(box(w, w, w), i % 2 ? '#5f7350' : '#8a6a40', [x, y, z], { turn: [0, i * 0.5, 0] }); add(box(w * 1.04, w * 0.14, w * 1.04), '#3c3426', [x, y, z], { turn: [0, i * 0.5, 0] }); });
  },
  // Over the lake, along x: planks on two logs, wider at each end, on posts.
  beam(add, i, rnd) {
    const long = (CFG.LAKE_SHORE - CFG.LAKE_ISLAND + 20) / UNIT, half = CFG.BEAM_HALF / UNIT, flare = CFG.BEAM_FLARE / UNIT, step = 0.3;
    for (let x = step / 2; x < long; x += step) {
      const w = half + flare * Math.max(0, 1 - Math.min(x, long - x) / flare);
      add(box(step * 0.92, 0.07, w * 2 + rnd.between(-0.05, 0.05)), rnd.pick(['#8a6a43', '#7c5d3a', '#96754c', '#83633f']), [x - long / 2, 0.27 + rnd.between(-0.012, 0.012), 0]);
    }
    [-1, 1].forEach((side) => {
      add(rod(0.08, 0.08, long, 6).rotateZ(Math.PI / 2), '#5a4226', [0, 0.17, side * half * 0.6]);
      [-0.3, 0, 0.3].forEach((k) => add(rod(0.07, 0.08, 0.5, 6), '#4c3820', [k * long, 0.02, side * half * 0.75]));
    });
  },
  plate(add) { add(rod(0.62, 0.68, 0.1, 20), '#8f979c', [0, 0.05, 0]); add(rod(0.4, 0.4, 0.03, 20), '#c0c7ca', [0, 0.11, 0]); },
  cave(add, i, rnd) {
    const { r, stone, from, to, stones } = CFG.CAVE_WALL;
    add(new THREE.CircleGeometry(r / UNIT, 24).rotateX(-Math.PI / 2), '#4a4236', [0, 0.02, 0]);
    for (let k = 0; k < stones; k++) {
      const a = from + ((to - from) * k) / (stones - 1), x = (Math.cos(a) * r) / UNIT, z = (Math.sin(a) * r) / UNIT, size = (stone / UNIT) * rnd.between(1.05, 1.25);
      add(rough(ball(size), 0.07, rnd), rnd.pick(['#7d7869', '#8b8677', '#716c5f']), [x, 0.35, z]);
      add(rough(ball(size * 0.92), 0.07, rnd), rnd.pick(['#7d7869', '#8b8677']), [x * 0.98, 1.05, z * 0.98]);
    }
  },
  'cave:top'(add, i, rnd) {
    const { r } = CFG.CAVE_WALL;
    for (let k = 0; k < 11; k++) { const a = Math.PI * (0.8 + (k / 10) * 1.4); add(rough(ball(0.72), 0.08, rnd), rnd.pick(['#7d7869', '#8b8677']), [(Math.cos(a) * r * 0.75) / UNIT, 1.75, (Math.sin(a) * r * 0.75) / UNIT]); }
    add(rough(ball(1.5, 2), 0.08, rnd), '#827d6e', [0, 2, -0.3], { size: [1.1, 0.45, 1] });
  },
  cache(add) { add(box(1.3, 0.62, 0.8), '#6b5433', [0, 0.31, 0]); add(box(1.34, 0.12, 0.84), '#7d6340', [0, 0.66, 0]); [-0.42, 0.42].forEach((x) => add(box(0.12, 0.74, 0.88), '#8f979c', [x, 0.36, 0])); add(box(0.22, 0.22, 0.06), '#c9a54a', [0, 0.45, 0.42]); },
  pile(add) {
    add(box(1.5, 0.03, 1.2), '#77805a', [0, 0.02, 0], { turn: [0, 0.2, 0] });
    [[-0.3, 0.27, -0.16, 0.54, 0.15], [0.3, 0.23, 0.02, 0.46, -0.3], [-0.14, 0.72, -0.1, 0.38, 0.6]].forEach(([x, y, z, w, turn], i) => { add(box(w, w, w), i % 2 ? '#5f7350' : '#8a6a40', [x, y, z], { turn: [0, turn, 0] }); add(box(w * 1.04, w * 0.14, w * 1.04), '#5b4527', [x, y, z], { turn: [0, turn, 0] }); });
    add(ball(0.24), '#b39a6a', [0.08, 0.17, 0.42], { size: [1.2, 0.8, 0.9] });
  },
  pileBurnt(add, i, rnd) {
    add(rod(0.85, 0.9, 0.03, 14), '#3a322b', [0, 0.02, 0]);
    for (let k = 0; k < 9; k++) add(box(0.5, 0.07, 0.1), rnd.pick(['#5a4d42', '#443a32', '#6b5c4e']), [rnd.between(-0.45, 0.45), rnd.between(0.05, 0.22), rnd.between(-0.4, 0.4)], { turn: [rnd.between(-0.4, 0.4), k * 0.9, rnd.between(-0.5, 0.5)] });
    add(box(0.42, 0.24, 0.42), '#4b4038', [-0.18, 0.12, -0.1], { turn: [0, 0.3, 0.1] });
  },
  cacheOpen(add) { add(box(1.3, 0.6, 0.8), '#6b5433', [0, 0.3, 0]); add(box(1.12, 0.03, 0.62), '#1f170c', [0, 0.6, 0]); add(box(1.34, 0.1, 0.84), '#7d6340', [0, 0.86, -0.62], { turn: [-1.2, 0, 0] }); },
  'shelter:top'(add, i, rnd) {
    for (let k = 0; k < 11; k++) add(rod(0.06, 0.08, 2.3, 5), rnd.pick(['#7a5533', '#6a4a2c']), [-1.2 + k * 0.24, 0.72, -0.1], { turn: [0.95, 0, 0] });
    for (let k = 0; k < 90; k++) { const v = rnd.between(-0.85, 0.85); add(cone(0.18, 0.42, 3), rnd.pick(['#5d8038', '#78933f', '#4c6d33']), [rnd.between(-1.25, 1.25), 0.82 + v * 0.56, -0.13 + v * 0.8], { turn: [0.95, 0, rnd.between(-0.6, 0.6)], size: [1, 1, 0.35] }); }
  },
  shelter(add) { add(rod(0.07, 0.07, 2.8, 5), '#5a3d24', [0, 1.36, 0.8], { turn: [0, 0, Math.PI / 2] }); [-1.25, 1.25].forEach((x) => add(rod(0.06, 0.08, 1.4, 5), '#5a3d24', [x, 0.68, 0.8])); },
  fire(add, i, rnd) { for (let k = 0; k < 9; k++) add(rough(ball(0.15, 0), 0.03, rnd), '#77766e', [Math.cos(k * 0.7) * 0.5, 0.08, Math.sin(k * 0.7) * 0.5]); for (let k = 0; k < 4; k++) add(rod(0.06, 0.07, 0.8, 6).rotateX(1.2).rotateY(k * 0.8), '#4c3320', [0, 0.18, 0]); },
  bones(add) {
    const bone = '#e6dcc2', lying = (r, length) => rod(r, r, length, 6).rotateZ(Math.PI / 2);
    add(lying(0.025, 0.7), bone, [-0.15, 0.05, -0.12]);
    [0, 1, 2, 3].forEach((i) => add(rod(0.016, 0.022, 0.34, 5), bone, [-0.38 + i * 0.15, 0.16, -0.02], { turn: [0.75, 0, 0.1] }));
    add(lying(0.03, 0.42), bone, [0.3, 0.04, 0.26], { turn: [0, 0.5, 0] }); add(ball(0.12, 2), '#efe7d2', [0.4, 0.11, -0.1]); add(ball(0.08), '#efe7d2', [0.5, 0.07, -0.03], { size: [1.2, 0.8, 0.9] });
    [-1, 1].forEach((s) => add(ball(0.03), '#4a3a24', [0.48, 0.14, -0.09 + s * 0.05]));
  },
  nest(add) { [[0, 0.2, 0.24], [0, 0, 0.3], [0, -0.22, 0.22]].forEach(([x, y, r], k) => add(ball(r), ['#c9b27a', '#b39a60', '#a08850'][k], [x, y, 0], { size: [1, 0.75, 1] })); add(ball(0.07, 0), '#2a1c0c', [0, -0.16, 0.24]); },
  mockingjay(add) { add(ball(0.17), '#23262c', [0, 0.16, 0], { size: [0.8, 0.85, 1.4] }); add(ball(0.11), '#1b1d22', [0, 0.32, 0.2]); add(cone(0.035, 0.12, 4).rotateX(Math.PI / 2), '#c9a54a', [0, 0.31, 0.34]); add(box(0.12, 0.03, 0.34), '#1b1d22', [0, 0.18, -0.34]); [-0.14, 0.14].forEach((x) => add(ball(0.09), '#f4f4f0', [x, 0.18, -0.02], { size: [0.35, 0.7, 1.4] })); },
  bird(add) { add(ball(0.09), '#26292e', [0, 0, 0], { size: [0.8, 0.7, 2] }); [-1, 1].forEach((s) => add(new THREE.BufferGeometry().setFromPoints([[0, 0, 0.12], [0, 0, -0.12], [s * 0.42, 0.12, -0.08]].map((q) => new THREE.Vector3(...q))), '#2f3339')); },
  gift(add) {
    add(new THREE.SphereGeometry(0.8, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.42), '#dfe6ee', [0, 1.1, 0]);
    for (let k = 0; k < 6; k++) { const a = k * 1.05; add(rod(0.01, 0.01, 1.05, 3), '#66717e', [Math.cos(a) * 0.38, 0.88, Math.sin(a) * 0.38], { turn: [-Math.sin(a) * 0.72, 0, Math.cos(a) * -0.72] }); }
    add(rod(0.17, 0.17, 0.3, 10), '#b9c2cc', [0, 0.35, 0]);
  },
  roost(add, pine) { // starlings about the crown of a tree, or of a pine
    const spots = pine ? [[-0.75, 2.4, 0.75], [-0.2, 2.15, 1.12], [0.35, 2.6, 0.85], [0.85, 2.35, 0.6], [0.05, 3.25, 0.45]] : [[-0.6, 3.6, 0.55], [-0.15, 3.35, 1.0], [0.4, 3.62, 0.65], [0.85, 3.15, 0.55], [-0.95, 2.95, 0.85]];
    spots.forEach(([x, y, z], i) => {
      const turn = [0, i * 1.9, 0];
      add(ball(0.13), i % 2 ? '#3a3340' : '#4a3d33', [x, y, z], { turn, size: [0.8, 0.85, 1.35] });
      add(ball(0.08), '#2a2530', [x + Math.sin(turn[1]) * 0.13, y + 0.12, z + Math.cos(turn[1]) * 0.13]);
    });
  },
  hovercraft(add) {
    add(ball(1, 2), '#59616b', [0, 0, 0], { size: [2.3, 0.42, 1.25], smooth: true });
    add(ball(0.5, 1), '#a9c4d3', [1.45, 0.22, 0], { size: [1.1, 0.5, 0.9], smooth: true });
    [-1, 1].forEach((side) => {
      add(box(1.5, 0.1, 0.9), '#474e57', [-0.5, 0.04, side * 1.45], { turn: [0, side * 0.35, 0] });
      add(rod(0.32, 0.38, 0.3, 10), '#2f343a', [-0.8, -0.04, side * 1.75]);
      add(rod(0.24, 0.24, 0.32, 10), '#8fd0ff', [-0.8, -0.05, side * 1.75]);
    });
    add(rod(0.45, 0.45, 0.12, 10), '#ffe9b0', [0, -0.4, 0]);
  },
  claw(add) { add(rod(0.03, 0.03, 1, 5), '#d5dbe1', [0, 0.5, 0]); }, // stretched to whatever hangs from it
};
// The water between two banks. `shore` says how near one of them each corner is, as it does for a pond.
function ringModel(inner, outer) {
  const sides = 96, rings = [inner, (inner + outer) / 2, outer], at = [], shore = [], faces = [];
  rings.forEach((r, k) => { for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2, near = k === 1 ? 0 : 1; at.push(Math.cos(a) * r, 0, Math.sin(a) * r); shore.push(Math.cos(a) * near, Math.sin(a) * near); } });
  [0, 1].forEach((k) => { for (let i = 0; i < sides; i++) { const a = k * (sides + 1) + i, b = a + sides + 1; faces.push(a, a + 1, b, b, a + 1, b + 1); } });
  const ring = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('shore', new THREE.Float32BufferAttribute(shore, 2)).setIndex(faces);
  ring.computeVertexNormals();
  return ring;
}
// The river's water, bank to bank along its course, in the arena's own coordinates.
function riverModel(river) {
  const rows = riverRows(river), n = rows[0].length, at = [], shore = [], faces = [];
  rows.forEach((row) => row.forEach(({ x, y }, k) => { at.push(x / UNIT, 0, y / UNIT); shore.push((k / (n - 1)) * 2 - 1, 0); }));
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; faces.push(a, a + 1, b, b, a + 1, b + 1); }
  const water = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('shore', new THREE.Float32BufferAttribute(shore, 2)).setIndex(faces);
  water.computeVertexNormals();
  return water;
}
// A hill, in the arena's place: rings of ground, each as high as the arena has it there, wearing the picture of the ground.
function hillModel({ x, y, rx, ry }, heightAt) {
  const rings = 26, sides = 72, at = [], uv = [], faces = [];
  for (let r = 0; r <= rings; r++) {
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2, spot = { x: x + Math.cos(a) * rx * (r / rings), y: y + Math.sin(a) * ry * (r / rings) };
      at.push(spot.x / UNIT, heightAt(spot), spot.y / UNIT);
      uv.push((spot.x - LAND.from) / LAND.size, 1 - (spot.y - LAND.from) / LAND.size);
      if (r && i) { const n = r * (sides + 1) + i, inner = n - sides - 1; faces.push(inner - 1, inner, n, inner - 1, n, n - 1); }
    }
  }
  const hill = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(faces);
  hill.computeVertexNormals();
  return hill;
}
// A crag: a rough wall of rock round an oval, with a worn, level top in the colours of the land. Each is its own shape.
function cragModel({ rx, ry }, ground, seed) {
  const rnd = chance(911 + seed * 37), sides = 30, w = rx / UNIT, d = ry / UNIT, high = CRAG_HEIGHT, turn = rnd.next() * 6;
  const lobes = (a) => 0.045 * Math.sin(a * 3 + turn) + 0.03 * Math.sin(a * 5 + turn * 2);
  const rings = [[1.1, 0], [1.05, 0.45], [1.03, 0.85], [0.97, 1]].map(([r, h]) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2, k = r + lobes(a) + rnd.between(-0.03, 0.03);
    return [Math.cos(a) * w * k, h === 0 || h === 1 ? h * high : h * high + rnd.between(-0.12, 0.12), Math.sin(a) * d * k];
  }));
  const facet = (...corners) => new THREE.BufferGeometry().setFromPoints(corners.map((c) => new THREE.Vector3(...c)));
  return sculpt((add) => {
    const grey = ['#8d8a7e', '#7d7a6f', '#9b978a', '#858175'];
    rings.slice(1).forEach((upper, r) => upper.forEach((c, i) => {
      const lower = rings[r], n = (i + 1) % sides, color = shade(rnd.pick(grey), 0.8 + r * 0.14);
      add(facet(lower[i], c, upper[n]), color); add(facet(lower[i], upper[n], lower[n]), shade(color, 0.95));
    }));
    const edge = rings[3];
    edge.forEach((c, i) => add(facet(c, [0, high, 0], edge[(i + 1) % sides]), '#a29d8c'));
    // worn slabs, soil and moss, each a little above the last
    for (let k = 0; k < 34; k++) {
      const a = rnd.next() * 6.28, r = Math.sqrt(rnd.next()) * 0.72, size = rnd.between(0.25, 0.85), color = k < 16 ? rnd.pick(['#aea998', '#979281', '#a8a28f']) : new THREE.Color(rnd.pick([...ground, '#8a9060'])).lerp(new THREE.Color('#a29d8c'), 0.35);
      add(rough(new THREE.CircleGeometry(size, 7).rotateX(-Math.PI / 2), 0.09, rnd).scale(1, 0, 0.8), color, [Math.cos(a) * w * r, high + 0.0008 * (k + 1), Math.sin(a) * d * r], { turn: [0, rnd.next() * 6, 0] });
    }
    for (let k = 0; k < 16; k++) { const a = rnd.next() * 6.28, r = rnd.between(1.08, 1.16), s = rnd.between(0.16, 0.42); add(rough(ball(s), s * 0.16, rnd), rnd.pick(grey), [Math.cos(a) * w * r, s * 0.4, Math.sin(a) * d * r]); }
  });
}
const DOUBLED = new Set(['cornucopia', 'gift', 'bird', 'cave:top']); // seen from both sides
// The model for a name such as tree2, tree2:top or bush1.
function scenery(name) {
  const [, kind, i, top = ''] = name.match(/^([a-zA-Z]+?)(\d*)(:top)?$/);
  if (carving.smooth && PLANTS[kind + top]) return kept(name, () => PLANTS[kind + top](Number(i || 0), chance(name.length * 97 + Number(i || 0) * 7 + 5)));
  return model(name, (add) => SCENERY[kind + top](add, Number(i || 0), chance(name.length * 97 + Number(i || 0) * 31 + kind.charCodeAt(0))));
}
const hasTop = (name) => `${name.replace(/\d+$/, '')}:top` in SCENERY;

// ---------- what people hold and leave lying about ----------
// Weapons point along +z from the hand, and an axe's edge is below its haft.
function axeBlade() {
  const outline = new THREE.Shape(); // as [along the haft, down]
  outline.moveTo(-0.05, 0.02); outline.quadraticCurveTo(-0.06, 0.12, -0.14, 0.2); outline.quadraticCurveTo(0, 0.29, 0.15, 0.19); outline.quadraticCurveTo(0.06, 0.12, 0.05, 0.02);
  return new THREE.ExtrudeGeometry(outline, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.008).rotateY(-Math.PI / 2).rotateZ(Math.PI);
}
const STEEL = '#dfe7ea', GEAR = {
  knife(add) { add(box(0.05, 0.05, 0.2), '#4a3020'); add(cone(0.06, 0.46, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 0.32]); },
  stoneknife(add) { add(box(0.05, 0.05, 0.2), '#7a5a38'); add(cone(0.08, 0.36, 4).rotateX(Math.PI / 2), '#7f837f', [0, 0, 0.27], { size: [1, 0.6, 1] }); },
  spear(add) { add(rod(0.03, 0.03, 1.9, 5).rotateX(Math.PI / 2), '#85602f', [0, 0, 0.1]); add(cone(0.08, 0.36, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 1.2]); },
  woodspear(add) { add(rod(0.035, 0.03, 1.85, 5).rotateX(Math.PI / 2), '#9a7544', [0, 0, 0.1]); add(cone(0.07, 0.26, 4).rotateX(Math.PI / 2), '#7f837f', [0, 0, 1.12]); },
  axe(add) {
    add(rod(0.03, 0.035, 0.95, 6).rotateX(Math.PI / 2), '#6e4a28', [0, 0, 0.25]);
    if (carving.smooth) { add(axeBlade(), STEEL, [0, 0, 0.62]); add(box(0.08, 0.13, 0.13), '#5c6368', [0, 0.02, 0.62]); return; }
    add(rod(0.24, 0.24, 0.05, 9).rotateZ(Math.PI / 2), STEEL, [0, 0.1, 0.64], { size: [1, 1.1, 0.75] }); add(box(0.08, 0.14, 0.16), '#5c6368', [0, 0, 0.64]);
  },
  bow(add) { add(hoop(0.62, 0.032, 2.1).rotateZ(-1.05).rotateY(-Math.PI / 2), '#6b4222', [0, 0, -0.42]); add(rod(0.008, 0.008, 1.07, 3), '#efe9d6', [0, 0, -0.11]); },
  arrow(add) { add(rod(0.018, 0.018, 0.75, 4).rotateX(Math.PI / 2), '#c8a06a'); add(cone(0.045, 0.14, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 0.42]); add(box(0.1, 0.02, 0.14), '#d8d2c0', [0, 0, -0.34]); },
  arrows(add) { [-0.09, 0, 0.09].forEach((x) => { add(rod(0.018, 0.018, 0.8, 4).rotateX(Math.PI / 2), '#c8a06a', [x, 0, 0]); add(cone(0.045, 0.14, 4).rotateX(Math.PI / 2), STEEL, [x, 0, 0.45]); add(box(0.07, 0.02, 0.14), '#d8d2c0', [x, 0, -0.36]); }); add(box(0.3, 0.07, 0.07), '#7a5530'); },
  food(add) { add(box(0.5, 0.26, 0.36), '#a8784a', [0, 0.05, 0]); add(box(0.07, 0.28, 0.38), '#e3cf9a', [0, 0.05, 0]); },
  cooked(add) { add(ball(0.2), '#8a4f2a', [0, 0.05, 0.06], { size: [0.8, 0.7, 1.2] }); add(rod(0.03, 0.03, 0.4, 5).rotateX(Math.PI / 2), '#f0e6d0', [0, 0.05, -0.26]); },
  meat(add) { add(ball(0.2), '#c2504a', [0, 0.05, 0.06], { size: [0.9, 0.6, 1.1] }); add(rod(0.03, 0.03, 0.4, 5).rotateX(Math.PI / 2), '#f0e6d0', [0, 0.05, -0.24]); },
  water(add) { add(rod(0.13, 0.13, 0.4, 9).rotateX(Math.PI / 2), '#3f8fd4'); add(rod(0.06, 0.06, 0.1, 7).rotateX(Math.PI / 2), '#e8eef2', [0, 0, 0.25]); },
  bandage(add) { [-0.13, 0.13].forEach((x) => { add(rod(0.13, 0.13, 0.2, 10).rotateZ(Math.PI / 2), '#f4efe2', [x, 0, x]); add(rod(0.05, 0.05, 0.21, 7).rotateZ(Math.PI / 2), '#c9bfa6', [x, 0, x]); }); },
  salve(add) { add(rod(0.17, 0.15, 0.2, 9), '#4f8f5a', [0, 0.02, 0]); add(rod(0.18, 0.18, 0.06, 9), '#e3cf9a', [0, 0.15, 0]); },
  wood(add) { [[-0.12, 0], [0.12, 0], [0, 0.18]].forEach(([x, y]) => { add(rod(0.1, 0.1, 0.7, 7).rotateX(Math.PI / 2), '#7a5533', [x, y, 0]); add(rod(0.08, 0.08, 0.71, 7).rotateX(Math.PI / 2), '#d0a870', [x, y, 0]); }); },
  stone(add) { [[-0.13, 0, 0.17], [0.13, 0.05, 0.15], [0, 0.13, 0.12]].forEach(([x, z, r]) => add(ball(r, 0), '#9b9a8f', [x, 0.02, z])); },
  fibre(add) { for (let i = -3; i <= 3; i++) add(cone(0.03, 0.6, 3).rotateX(Math.PI / 2), '#b9c06a', [i * 0.045, 0.02, 0], { turn: [0, i * 0.09, 0] }); add(box(0.32, 0.08, 0.06), '#7a5530', [0, 0.02, -0.1]); },
  hide(add) { add(ball(0.34), '#8a6544', [0, 0, 0], { size: [1, 0.16, 0.8] }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => add(ball(0.12), '#7a5738', [x * 0.26, 0, z * 0.2], { size: [1, 0.3, 1] })); },
  herbs(add) { for (let i = -2; i <= 2; i++) { add(cone(0.04, 0.42, 3).rotateX(Math.PI / 2), '#4f9a58', [i * 0.06, 0.03, 0], { turn: [0, i * 0.2, 0] }); add(ball(0.05, 0), '#f3f0ff', [i * 0.12, 0.05, 0.2]); } },
  binoculars(add) { [-0.1, 0.1].forEach((x) => { add(rod(0.09, 0.07, 0.34, 9).rotateX(Math.PI / 2), '#39424b', [x, 0.05, 0]); add(rod(0.075, 0.075, 0.02, 9).rotateX(Math.PI / 2), '#8fd0ee', [x, 0.05, 0.175]); }); add(box(0.12, 0.07, 0.12), '#2b3138', [0, 0.06, -0.03]); },
  armor(add) { GEAR.vest((geometry, color, [x, y, z] = [0, 0, 0], how) => add(geometry, color, [x, y - 0.1, z], how)); },
  vest(add) {
    add(rod(0.262, 0.262, 0.42, 10), '#59656e', [0, 0.3, 0], { size: [1, 1, 0.78] });
    [-0.105, 0.105].forEach((x) => [0.2, 0.4].forEach((y) => add(box(0.18, 0.17, 0.05), '#8d9ca6', [x, y, 0.195])));
    [-0.24, 0.24].forEach((x) => add(ball(0.12), '#8d9ca6', [x, 0.49, 0], { size: [1, 0.6, 1.05] }));
  },
  nightglasses(add) { GEAR.goggles((geometry, color, [x, y, z] = [0, 0, 0], how) => add(geometry, color, [x, y + 0.08, z - 0.15], how)); },
  goggles(add) {
    add(box(0.4, 0.05, 0.03), '#20262b', [0, 0.01, 0.17]);
    [-0.085, 0.085].forEach((x) => { add(rod(0.062, 0.062, 0.1, 10).rotateX(Math.PI / 2), '#20262b', [x, 0.01, 0.22]); add(rod(0.048, 0.048, 0.02, 10).rotateX(Math.PI / 2), '#7dff8a', [x, 0.01, 0.275]); });
  },
  paint(add) { add(rod(0.16, 0.16, 0.16, 12), '#6b5a3a', [0, 0.08, 0]); add(rod(0.135, 0.135, 0.02, 12), '#5f7a3d', [0, 0.165, 0]); add(ball(0.06), '#8a7444', [0.05, 0.17, 0.03], { size: [1, 0.3, 1] }); },
  mine(add) { add(rod(0.2, 0.23, 0.09, 14), '#4a5145', [0, 0.045, 0]); add(rod(0.09, 0.1, 0.04, 12), '#2b302a', [0, 0.1, 0]); },
  sword(add) {
    add(rod(0.026, 0.026, 0.24, 7).rotateX(Math.PI / 2), '#4a2f22'); add(ball(0.045), '#b8923c', [0, 0, -0.14]); add(box(0.05, 0.28, 0.05), '#b8923c', [0, 0, 0.13]);
    add(rod(0.05, 0.055, 0.74, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 0.52], { size: [0.35, 1, 1] }); add(cone(0.05, 0.16, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 0.97], { size: [0.35, 1, 1] });
  },
  trident(add) {
    add(rod(0.03, 0.03, 1.8, 6).rotateX(Math.PI / 2), '#3f5a63', [0, 0, 0.1]); add(box(0.3, 0.05, 0.05), STEEL, [0, 0, 0.98]); add(cone(0.045, 0.5, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 1.2]);
    [-0.14, 0.14].forEach((x) => add(cone(0.04, 0.38, 4).rotateX(Math.PI / 2), STEEL, [x, 0, 1.15]));
  },
  sling(add) { // hangs from the hand, a stone in the pouch
    [-0.02, 0.02].forEach((x) => add(rod(0.011, 0.011, 0.46, 4).rotateX(Math.PI / 2), '#c9ad78', [x, 0, 0.22], { turn: [0, x * 3, 0] }));
    add(ball(0.085), '#7a5230', [0, -0.02, 0.48], { size: [1, 0.6, 1.2] }); add(ball(0.055, 0), '#9b9a8f', [0, 0.03, 0.48]);
  },
  pebble(add) { add(ball(0.07, 0), '#9b9a8f'); },
  branch(add) {
    add(rod(0.035, 0.028, 0.8, 6).rotateX(Math.PI / 2), '#6b4a2b', [0, 0, 0.18]); add(rod(0.02, 0.012, 0.16, 5).rotateX(0.7), '#6b4a2b', [0, 0.06, 0.3]);
    add(rod(0.05, 0.045, 0.16, 7).rotateX(Math.PI / 2), '#241a14', [0, 0, 0.6]); add(ball(0.06), '#ff9a3c', [0, 0, 0.7]);
  },
  throwknife(add) { add(box(0.03, 0.03, 0.18), '#2f3438', [0, 0, -0.1]); add(cone(0.05, 0.36, 4).rotateX(Math.PI / 2), STEEL, [0, 0, 0.16], { size: [1, 0.5, 1] }); add(hoop(0.035, 0.012), '#2f3438', [0, 0, -0.22]); },
  net(add) {
    [[0.24, 0.03], [0.18, 0.08], [0.11, 0.13]].forEach(([r, y]) => add(hoop(r, 0.035).rotateX(Math.PI / 2), '#cdb98a', [0, y, 0]));
    [0, 1, 2, 3].forEach((i) => add(ball(0.05, 0), '#7f837f', [Math.cos(i * 1.6) * 0.3, 0.04, Math.sin(i * 1.6) * 0.3]));
  },
  // spread out: as it lies over someone, weighted at the hem. In flight it's flattened.
  netOpen(add) {
    const rope = '#dccb9c', high = 1.72, wide = 0.56, out = (up) => wide * Math.sqrt(1 - (up / high) ** 2);
    [0.05, 0.4, 0.75, 1.1, 1.4, 1.62].forEach((up) => add(hoop(out(up), 0.014, Math.PI * 2, 12).rotateX(Math.PI / 2), rope, [0, up, 0]));
    for (let i = 0; i < 6; i++) add(hoop(wide, 0.014, Math.PI, 14).scale(1, high / wide, 1).rotateY((i * Math.PI) / 6), rope);
    for (let i = 0; i < 8; i++) add(ball(0.045, 0), '#7f837f', [Math.cos(i * 0.785) * wide, 0.04, Math.sin(i * 0.785) * wide]);
  },
  snare(add) { add(hoop(0.26, 0.025).rotateX(Math.PI / 2), '#d9c792', [0, 0.02, 0]); add(rod(0.03, 0.02, 0.36, 5), '#6e4a28', [0.28, 0.1, 0], { turn: [0, 0, -0.4] }); },
};
const gear = (kind) => model(`gear-${kind}`, GEAR[kind]);

// ---------- people ----------
// The pieces of one tribute, in their own colours. `joint`s are where a limb turns.
// look.formal dresses them for a stage instead of the arena, without the pack.
function personModel({ key, look }) {
  if (carving.smooth) return smoothPerson({ key, look });
  const { shirt, pants, skin, hair, hairStyle, formal } = look, part = (name, build) => model(`${key}-${name}`, build), dark = shade(shirt, 0.55), boots = formal ? '#1b1820' : '#4a3222';
  return {
    body: part('body', (add) => {
      add(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.215, 0.14], [0.235, 0.34], [0.225, 0.47], [0.15, 0.55], [0.08, 0.57], [0, 0.57]].map(([a, b]) => new THREE.Vector2(a, b)), 10), shirt, [0, 0, 0], { size: [1, 1, 0.72] });
      add(rod(0.245, 0.29, 0.2, 10), shirt, [0, -0.05, 0], { size: [1, 1, 0.74] });
      add(rod(0.232, 0.24, 0.07, 10), '#3a2a1e', [0, 0.08, 0], { size: [1, 1, 0.76] });
      add(box(0.08, 0.07, 0.03), '#d6a63c', [0, 0.08, 0.18]);
      add(hoop(0.105, 0.04, Math.PI * 2, 12).rotateX(Math.PI / 2), dark, [0, 0.56, 0]);
      add(rod(0.07, 0.08, 0.14, 8), skin, [0, 0.6, 0]);
      if (formal) { [-1, 1].forEach((s) => { add(box(0.035, 0.36, 0.03), '#d6a63c', [s * 0.07, 0.34, 0.17], { turn: [-0.05, 0, -s * 0.22] }); add(ball(0.035), '#d6a63c', [s * 0.035, 0.53, 0.14]); }); return; }
      [-0.13, 0.13].forEach((x) => add(box(0.045, 0.42, 0.03), '#5f4a2a', [x, 0.33, 0.165], { turn: [-0.05, 0, 0] }));
      add(box(0.32, 0.34, 0.16), '#7a6038', [0, 0.34, -0.24]); add(box(0.33, 0.12, 0.18), '#6a5230', [0, 0.47, -0.24]);
      add(rod(0.07, 0.07, 0.36, 8).rotateZ(Math.PI / 2), '#8d9a6a', [0, 0.6, -0.24]);
    }),
    head: part('head', (add) => {
      add(ball(0.21, 2), skin, [0, 0, 0], { size: [0.95, 1.05, 0.96], smooth: true }); add(ball(0.12, 2), skin, [0, -0.13, 0.06], { size: [1.05, 0.75, 1], smooth: true });
      add(ball(0.03), skin, [0, -0.045, 0.205]);
      [-1, 1].forEach((s) => {
        add(ball(0.045), skin, [s * 0.2, -0.02, 0], { size: [0.6, 1, 0.8] });
        add(ball(0.036), '#f7f3ea', [s * 0.078, 0.01, 0.172], { size: [1, 1.15, 0.55] }); add(ball(0.021), '#2a1c14', [s * 0.075, 0.008, 0.19], { size: [1, 1.2, 0.5] });
        add(box(0.075, 0.018, 0.02), hair, [s * 0.078, 0.072, 0.188], { turn: [0, 0, -s * 0.14] });
      });
      add(box(0.07, 0.012, 0.012), '#8a4a3c', [0, -0.12, 0.178]);
      const buzz = hairStyle === 'buzz';
      add(new THREE.SphereGeometry(buzz ? 0.219 : 0.232, 12, 8, 0, 6.3, 0, buzz ? 1.45 : 1.7), hair, [0, 0.03, -0.035], { turn: [-0.42, 0, 0] });
      if (!buzz) [[-0.11, 0.15, 0.13, 0.5], [0, 0.175, 0.145, 0.2], [0.11, 0.15, 0.13, -0.5]].forEach(([x, y, z, r]) => add(ball(0.08), hair, [x, y, z], { size: [1.15, 0.6, 0.7], turn: [0, 0, r] }));
      if (hairStyle === 'long') { add(ball(0.06), '#a33a34', [0, 0.02, -0.25]); add(cone(0.085, 0.42).rotateX(Math.PI), hair, [0, -0.18, -0.29], { turn: [0.15, 0, 0] }); }
    }),
    upperArm: part('upperArm', (add) => { add(ball(0.086), shirt); add(rod(0.082, 0.075, 0.2, 8), shirt, [0, -0.1, 0]); }),
    forearm: part('forearm', (add) => { add(ball(0.075), dark); add(rod(0.075, 0.062, 0.2, 8), dark, [0, -0.1, 0]); add(ball(0.078), skin, [0, -0.25, 0]); }),
    thigh: part('thigh', (add) => { add(ball(0.115), pants); add(rod(0.11, 0.1, 0.27, 8), pants, [0, -0.135, 0]); }),
    shin: part('shin', (add) => { add(ball(0.1), pants); add(rod(0.1, 0.08, 0.27, 8), pants, [0, -0.135, 0]); add(rod(0.095, 0.1, 0.2, 8), boots, [0, -0.2, 0]); add(ball(0.12), boots, [0, -0.3, 0.06], { size: [0.8, 0.62, 1.35] }); }),
  };
}

// ---------- animals ----------
// body, leg, and where the legs go
const BEASTS = {
  wolf: {
    legs: [[-0.13, 0.66, 0.34], [0.13, 0.66, 0.34], [-0.13, 0.66, -0.4], [0.13, 0.66, -0.4]],
    body(add, rnd) {
      const fur = '#8a8c90', pale = '#c3c1ba', dark = '#5e6167';
      add(rough(ball(0.27, 2), 0.012, rnd), fur, [0, 0.72, 0.24], { size: [0.85, 1.08, 1.15] }); add(rod(0.2, 0.25, 0.62, 9).rotateX(-Math.PI / 2), fur, [0, 0.72, -0.08], { size: [0.85, 1, 1] });
      add(rough(ball(0.215, 2), 0.01, rnd), fur, [0, 0.72, -0.4], { size: [0.88, 1, 1.1] }); add(ball(0.2), dark, [0, 0.9, -0.02], { size: [0.6, 0.45, 2.7] }); add(ball(0.17), pale, [0, 0.62, 0.42], { size: [0.8, 1.1, 0.7] });
      add(rod(0.13, 0.2, 0.42, 8), fur, [0, 0.95, 0.46], { turn: [0.75, 0, 0] });
      add(ball(0.165, 2), fur, [0, 1.1, 0.64], { size: [0.95, 0.9, 1.05] }); add(rod(0.055, 0.105, 0.27).rotateX(Math.PI / 2), pale, [0, 1.05, 0.85]); add(rod(0.045, 0.08, 0.25, 6).rotateX(Math.PI / 2), dark, [0, 1.1, 0.83]); add(ball(0.035), '#1c1c1e', [0, 1.08, 0.99]);
      [-1, 1].forEach((s) => { add(cone(0.065, 0.19, 4), dark, [s * 0.09, 1.3, 0.61], { turn: [0, 0, -s * 0.15] }); add(ball(0.024), '#f0c23a', [s * 0.085, 1.145, 0.77]); add(ball(0.09), pale, [s * 0.1, 1.04, 0.68]); });
      add(rod(0.1, 0.05, 0.3), fur, [0, 0.72, -0.68], { turn: [0.75, 0, 0] }); add(cone(0.1, 0.36).rotateX(Math.PI), dark, [0, 0.49, -0.9], { turn: [0.75, 0, 0] });
    },
    leg(add) { add(ball(0.115), '#8a8c90', [0, 0, 0], { size: [0.8, 1.4, 1.1] }); add(rod(0.085, 0.05, 0.34), '#8a8c90', [0, -0.2, 0]); add(rod(0.045, 0.04, 0.3, 6), '#c3c1ba', [0, -0.48, 0]); add(ball(0.06), '#c3c1ba', [0, -0.63, 0.03], { size: [0.9, 0.6, 1.3] }); },
  },
  brindle: {
    legs: [[-0.17, 0.74, 0.36], [0.17, 0.74, 0.36], [-0.14, 0.6, -0.46], [0.14, 0.6, -0.46]],
    body(add, rnd) {
      const fur = '#a98a56', pale = '#cdb07a', dark = '#2c2119';
      add(rough(ball(0.33, 2), 0.014, rnd), fur, [0, 0.86, 0.24], { size: [0.86, 1.1, 1.1] }); add(rod(0.2, 0.3, 0.7, 9).rotateX(-Math.PI / 2), fur, [0, 0.76, -0.14], { size: [0.86, 1, 1], turn: [-0.14, 0, 0] });
      add(rough(ball(0.22, 2), 0.01, rnd), fur, [0, 0.66, -0.46], { size: [0.9, 1, 1.05] }); add(ball(0.2), pale, [0, 0.68, 0.36], { size: [0.8, 1.1, 0.8] });
      for (let k = 0; k < 9; k++) add(cone(0.045, 0.2, 3), dark, [0, 1.24 - k * 0.055, 0.5 - k * 0.12], { turn: [-0.5, 0, 0] }); // mane
      [-0.44, -0.27, -0.1, 0.08, 0.26].forEach((z, k) => [-1, 1].forEach((s) => add(ball(0.12), dark, [s * (0.15 + k * 0.022), 0.72 + k * 0.035, z], { size: [0.35, 1.5, 0.24], turn: [0.2, 0, s * 0.18] })));
      add(rod(0.15, 0.22, 0.44, 8), fur, [0, 1.02, 0.52], { turn: [0.95, 0, 0] }); add(rod(0.19, 0.19, 0.08, 10), '#23262a', [0, 1.04, 0.56], { turn: [0.95, 0, 0] }); // the collar
      add(ball(0.2, 2), fur, [0, 1.08, 0.78], { size: [1, 0.92, 1.05] }); add(rod(0.085, 0.14, 0.26).rotateX(Math.PI / 2), dark, [0, 1.01, 0.99]); add(ball(0.05), '#14100c', [0, 1.05, 1.12]);
      [-1, 1].forEach((s) => { add(ball(0.09), '#6e5634', [s * 0.15, 1.27, 0.7], { size: [0.9, 1.1, 0.4] }); add(ball(0.028), '#ffd98a', [s * 0.11, 1.13, 0.94]); });
      add(cone(0.07, 0.34).rotateX(Math.PI), dark, [0, 0.52, -0.72], { turn: [0.45, 0, 0] });
    },
    leg(add) { add(ball(0.12), '#a98a56', [0, 0, 0], { size: [0.8, 1.3, 1.05] }); add(rod(0.085, 0.05, 0.36), '#a98a56', [0, -0.2, 0]); add(rod(0.05, 0.045, 0.28, 6), '#2c2119', [0, -0.46, 0]); add(ball(0.065), '#2c2119', [0, -0.61, 0.03], { size: [0.9, 0.6, 1.3] }); },
  },
  boar: {
    legs: [[-0.2, 0.42, 0.34], [0.2, 0.42, 0.34], [-0.19, 0.42, -0.38], [0.19, 0.42, -0.38]],
    body(add, rnd) {
      const fur = '#6a4c36', dark = '#3a2a1e';
      add(rough(ball(0.42, 2), 0.02, rnd), fur, [0, 0.66, 0.1], { size: [0.82, 0.95, 1.1] }); add(rough(ball(0.36, 2), 0.02, rnd), fur, [0, 0.62, -0.34], { size: [0.85, 0.92, 1.05] });
      for (let k = 0; k < 8; k++) add(cone(0.05, 0.2, 3), dark, [0, 1.03 - Math.abs(k - 2.4) * 0.022, 0.4 - k * 0.13], { turn: [-0.5, 0, 0] });
      add(ball(0.27), fur, [0, 0.62, 0.55], { size: [0.85, 0.9, 1.1] }); add(rod(0.09, 0.17, 0.34, 8).rotateX(Math.PI / 2), '#5a412e', [0, 0.54, 0.82]); add(rod(0.095, 0.09, 0.05, 8).rotateX(Math.PI / 2), '#c9928a', [0, 0.54, 1.01]);
      [-1, 1].forEach((s) => { add(cone(0.03, 0.2, 4), '#f2ead8', [s * 0.13, 0.57, 0.9], { turn: [0.3, 0, -s * 0.5] }); add(cone(0.08, 0.18, 4), dark, [s * 0.17, 0.87, 0.46], { turn: [-0.2, 0, -s * 0.5] }); add(ball(0.026), '#170f0a', [s * 0.16, 0.7, 0.74]); });
      add(rod(0.015, 0.02, 0.24, 4), dark, [0, 0.6, -0.74], { turn: [0.6, 0, 0] });
    },
    leg(add) { add(rod(0.1, 0.06, 0.34, 7), '#5a412e', [0, -0.12, 0]); add(rod(0.06, 0.07, 0.12, 6), '#2e2118', [0, -0.35, 0]); },
  },
  rabbit: {
    legs: [[-0.06, 0.14, 0.17], [0.06, 0.14, 0.17]],
    body(add, rnd) {
      const fur = '#b3946c', pale = '#eadcc4', at = (x, y, z) => [x * 0.55, y * 0.55, z * 0.55], size = (x, y, z) => ({ size: [x * 0.55, y * 0.55, z * 0.55] });
      add(rough(ball(0.34, 2), 0.012, rnd), fur, at(0, 0.38, -0.12), size(0.85, 0.95, 1.15)); add(ball(0.24, 2), fur, at(0, 0.36, 0.2), size(0.85, 1, 1));
      add(ball(0.18, 2), fur, at(0, 0.62, 0.42), size(0.9, 0.95, 1.1)); add(ball(0.085), pale, at(0, 0.57, 0.56), size(1, 1, 1));
      [-1, 1].forEach((s) => { add(ball(0.07), fur, at(s * 0.09, 0.92, 0.35), size(0.8, 3.1, 0.45)); add(ball(0.03), '#241a14', at(s * 0.15, 0.65, 0.52), size(1, 1, 1)); add(ball(0.18), fur, at(s * 0.2, 0.27, -0.2), size(0.6, 1.1, 1.2)); add(ball(0.09), pale, at(s * 0.2, 0.06, -0.05), size(0.8, 0.6, 2.1)); });
      add(ball(0.12), '#f6f1e6', at(0, 0.42, -0.52), size(1, 1, 1));
    },
    leg(add) { add(rod(0.033, 0.028, 0.13, 6), '#b3946c', [0, -0.055, 0]); add(ball(0.033), '#eadcc4', [0, -0.115, 0.016], { size: [1, 0.6, 1.4] }); },
  },
};
const beastModel = (kind) => ({ body: model(`${kind}-body`, (add) => BEASTS[kind].body(add, chance(5))), leg: model(`${kind}-leg`, BEASTS[kind].leg), legs: BEASTS[kind].legs });
