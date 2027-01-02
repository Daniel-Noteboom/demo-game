// The tributes in a smooth style: the same people on the same joints as personModel in js/models.js, but rounded, with folds in their clothes and livelier faces.
const orb = (r, d = 4) => new THREE.SphereGeometry(r, d * 4, d * 3);
// A shape turned on a wheel, from its outline as [out, up].
function turned(outline, around = 24, along = 14) {
  const rising = outline[0][1] > outline[outline.length - 1][1] ? [...outline].reverse() : outline; // or it would face inwards
  return new THREE.LatheGeometry(new THREE.SplineCurve(rising.map(([out, up]) => new THREE.Vector2(out, up))).getPoints(along), around);
}
// Soft folds: pushes the surface in and out along its normals.
function folds(shape, amount, freq, seed = 0) {
  const p = shape.attributes.position, n = shape.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), out = amount * (0.6 * Math.sin(y * freq + Math.sin(a * 2 + seed) * 1.7) + 0.4 * Math.sin(y * freq * 1.9 + a * 3 + seed * 2));
    p.setXYZ(i, x + n.getX(i) * out, y, z + n.getZ(i) * out);
  }
  shape.computeVertexNormals();
  return shape;
}
const sleeve = (outline, seed, amount = 0.0045, freq = 48) => folds(turned(outline, 14, 14), amount, freq, seed);
// A tube along a line through some points. Where it tapers, it's a lock of hair or a brow: thick in the middle and drawn to a point.
function swept(points, r, { tapers = false } = {}) {
  const long = 7, sides = 6, line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(line, long, r, sides), p = g.attributes.position;
  for (let i = 0; tapers && i <= long; i++) {
    const t = i / long, thick = Math.max(0.02, Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.7), middle = line.getPointAt(t), corner = new THREE.Vector3();
    for (let j = i * (sides + 1); j < (i + 1) * (sides + 1); j++) { corner.fromBufferAttribute(p, j).sub(middle).multiplyScalar(thick).add(middle); p.setXYZ(j, corner.x, corner.y, corner.z); }
  }
  g.computeVertexNormals();
  return g;
}
function smoothPerson({ key, look }) {
  const { shirt, pants, skin, hair, hairStyle, formal } = look, part = (name, build) => model(`${key}-${name}`, build);
  // formal also has a kinder face: they know they're on television
  const S = { smooth: true }, C = { smooth: true, woven: true }, sides = [-1, 1], mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
  const warm = shade(skin, 0.9), rosy = mix(skin, '#e0705a', 0.32), trousers = mix(pants, '#8a7350', formal ? 0 : 0.5), dark = shade(shirt, 0.72);
  const boots = formal ? '#1b1820' : '#6b4529', leather = '#5a3b22', brass = '#d9b25c', slab = (w, h, d, r) => new FINISH.RoundedBoxGeometry(w, h, d, 2, r);
  const pill = (r, length) => new THREE.CapsuleGeometry(r, length, 3, 8);
  return {
    body: part('body', (add) => {
      const shirtShape = [[0, -0.13], [0.262, -0.13], [0.272, -0.1], [0.25, 0.02], [0.226, 0.1], [0.234, 0.24], [0.246, 0.37], [0.232, 0.46], [0.17, 0.53], [0.09, 0.57], [0, 0.58]];
      add(folds(turned(shirtShape, 24, 20), 0.006, 26, 2), shirt, [0, 0, 0], { size: [1, 1, 0.74], ...C });
      add(turned([[0.225, 0.045], [0.243, 0.05], [0.246, 0.08], [0.243, 0.112], [0.225, 0.117]], 24, 6), leather, [0, 0, 0], { size: [1, 1, 0.77], ...S });
      add(new THREE.TorusGeometry(0.036, 0.009, 6, 4).rotateZ(Math.PI / 4), brass, [0, 0.081, 0.193], { size: [1.15, 1, 1], ...S });
      for (let b = 0; b < 3; b++) add(orb(0.011, 2), '#e9dcc0', [0, 0.2 + b * 0.1, b === 2 ? 0.175 : 0.183], S);
      add(turned([[0.08, 0.5], [0.068, 0.56], [0.066, 0.66], [0.07, 0.72]], 14, 4), warm, [0, 0, 0], S);
      sides.forEach((s) => {
        add(swept([[s * 0.02, 0.5, 0.142], [s * 0.09, 0.535, 0.12], [s * 0.13, 0.575, 0.02], [s * 0.06, 0.6, -0.1], [0, 0.605, -0.115]], 0.03), dark, [0, 0, 0], C); // collar
        if (formal) add(swept([[s * 0.02, 0.2, 0.19], [s * 0.07, 0.34, 0.19], [s * 0.105, 0.46, 0.155], [s * 0.1, 0.55, 0.06]], 0.016), brass, [0, 0, 0], S); // lapel
        else add(swept([[s * 0.135, 0.08, 0.17], [s * 0.145, 0.3, 0.188], [s * 0.145, 0.45, 0.16], [s * 0.14, 0.545, 0.05], [s * 0.13, 0.52, -0.1]], 0.019), '#6b4a2a', [0, 0, 0], S);
      });
      if (formal) { sides.forEach((s) => add(orb(0.034, 2), brass, [s * 0.036, 0.535, 0.165], { size: [1.15, 0.8, 0.5], ...S })); return; } // a bow
      // the pack, with a blanket rolled on top
      const canvas = '#8a6b42', flap = '#755a37', strap = '#4f3420';
      add(slab(0.36, 0.38, 0.19, 0.075), canvas, [0, 0.32, -0.265], C);
      add(slab(0.375, 0.17, 0.215, 0.07), flap, [0, 0.465, -0.265], C);
      add(slab(0.25, 0.17, 0.08, 0.035), flap, [0, 0.235, -0.375], C);
      add(new THREE.CapsuleGeometry(0.068, 0.3, 5, 14).rotateZ(Math.PI / 2), '#93a06c', [0, 0.605, -0.255], C);
      sides.forEach((s) => {
        add(new THREE.TorusGeometry(0.0725, 0.011, 5, 16).rotateY(Math.PI / 2), strap, [s * 0.105, 0.605, -0.255], S);
        add(slab(0.03, 0.3, 0.012, 0.005), strap, [s * 0.105, 0.38, -0.375], S);
        add(slab(0.045, 0.036, 0.018, 0.006), brass, [s * 0.105, 0.36, -0.383], S);
      });
    }),
    head: part('head', (add) => {
      add(skull(), skin, [0, 0, 0], S);
      add(orb(0.03, 3), rosy, [0, -0.05, 0.207], { size: [0.95, 0.85, 0.9], ...S });
      add(orb(0.02, 2), skin, [0, -0.012, 0.193], { size: [0.8, 2.1, 0.7], ...S });
      add(swept(formal ? [[-0.062, -0.103, 0.178], [0, -0.129, 0.194], [0.062, -0.103, 0.178]] : [[-0.045, -0.117, 0.183], [0, -0.127, 0.193], [0.045, -0.115, 0.183]], 0.0065, { tapers: true }), mix(skin, '#8a3a30', 0.6), [0, 0, 0], S);
      sides.forEach((s) => {
        const x = s * 0.076, y = 0.018, z = 0.163, gaze = x - s * 0.005;
        add(orb(0.05, 3), warm, [s * 0.202, -0.025, -0.005], { size: [0.45, 1, 0.72], turn: [0, s * 0.35, 0], ...S }); // ear
        add(orb(0.045, 4), '#fbfaf6', [x, y, z], { size: [0.95, 1.1, 0.72], ...S });
        add(orb(0.025, 3), '#5b8a4e', [gaze, y - 0.002, z + 0.0225], { size: [1, 1.08, 0.45], ...S });
        add(orb(0.014, 3), '#120d0a', [gaze, y - 0.002, z + 0.0305], { size: [1, 1.08, 0.4], ...S });
        add(orb(0.0055, 2), '#ffffff', [gaze + s * 0.005 + 0.006, y + 0.011, z + 0.0355], S);
        add(new THREE.SphereGeometry(0.0475, 14, 6, 0, Math.PI * 2, 0, formal ? 0.72 : 0.98), skin, [x, y + 0.001, z], { size: [1, 1.1, 0.78], turn: [0.12, 0, s * 0.1], ...S }); // eyelid
        add(swept([[s * 0.03, 0.082, 0.193], [s * 0.075, 0.1, 0.187], [s * 0.128, 0.08, 0.158]].map(([bx, by, bz]) => [bx, by + (formal ? 0.014 : 0), bz]), 0.0115, { tapers: true }), hair, [0, 0, 0], S);
        add(orb(0.034, 2), rosy, [s * 0.113, -0.068, 0.142], { size: [1, 0.75, 0.42], turn: [0, s * 0.65, 0], ...S }); // cheek
      });
      combed(add, { hair, hairStyle, rnd: chance(key.length * 13 + 7) });
    }),
    upperArm: part('upperArm', (add) => add(sleeve([[0, 0.092], [0.06, 0.08], [0.092, 0.02], [0.088, -0.07], [0.08, -0.16], [0.079, -0.225], [0, -0.26]], 1), shirt, [0, 0, 0], C)),
    forearm: part('forearm', (add) => {
      add(sleeve([[0, 0.075], [0.055, 0.058], [0.079, 0], [0.074, -0.08], [0.067, -0.15], [0.069, -0.17], [0, -0.175]], 3), shirt, [0, 0, 0], C);
      add(turned([[0.05, -0.145], [0.076, -0.148], [0.079, -0.165], [0.076, -0.185], [0.05, -0.188]], 14, 6), dark, [0, 0, 0], C); // cuff
      add(orb(0.062, 3), skin, [0, -0.25, 0.004], { size: [0.72, 1.02, 0.98], ...S });
      add(pill(0.03, 0.05), skin, [0, -0.2, 0], S);
      [-1.4, -0.45, 0.5, 1.4].forEach((k) => add(pill(0.0195, 0.042), skin, [0.012, -0.3 + Math.abs(k) * 0.006, 0.004 + k * 0.03], { turn: [0, 0, 0.5], ...S }));
      add(pill(0.021, 0.05), skin, [0.018, -0.24, 0.064], { turn: [-0.65, 0, 0.3], ...S });
    }),
    thigh: part('thigh', (add) => add(sleeve([[0, 0.115], [0.08, 0.1], [0.12, 0.02], [0.115, -0.1], [0.1, -0.2], [0.098, -0.3], [0, -0.33]], 5, 0.005, 38), trousers, [0, 0, 0], C)),
    shin: part('shin', (add) => {
      add(sleeve([[0, 0.095], [0.07, 0.075], [0.1, 0], [0.095, -0.1], [0.1, -0.16], [0.085, -0.19], [0, -0.2]], 6, 0.005, 42), trousers, [0, 0, 0], C);
      add(turned([[0.08, -0.13], [0.106, -0.135], [0.11, -0.155], [0.098, -0.19], [0.092, -0.28], [0.098, -0.34], [0, -0.35]], 16, 10), boots, [0, 0, 0], S);
      add(orb(0.1, 4), boots, [0, -0.315, 0.075], { size: [0.88, 0.62, 1.42], ...S });
      add(slab(0.19, 0.045, 0.34, 0.02), '#3a2618', [0, -0.367, 0.052], S);
    }),
  };
}
// One soft shape: a round skull, full cheeks, a small chin, and hollows for the eyes.
function skull() {
  const r = 0.21, shape = new THREE.SphereGeometry(r, 26, 20), p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, low = Math.max(0, -y), front = Math.max(0, z);
    const wide = 0.97 - 0.2 * low * low + 0.05 * Math.exp(-12 * (y + 0.3) ** 2), hollow = 0.05 * Math.exp(-30 * (y - 0.08) ** 2) * front ** 3;
    p.setXYZ(i, x * wide * r, y * (y < 0 ? 1.13 : 1.03) * r, (z * 0.98 + 0.05 * low * front - hollow) * r);
  }
  shape.computeVertexNormals();
  return shape;
}
// Hair in thick, combed locks over a cap; cropped close, only the cap.
function combed(add, { hair, hairStyle, rnd }) {
  const S = { smooth: true }, buzz = hairStyle === 'buzz', lock = (points, r, tone) => add(swept(points, r, { tapers: true }), shade(hair, tone), [0, 0, 0], S);
  add(new THREE.SphereGeometry(buzz ? 0.2175 : 0.226, 22, 12, 0, Math.PI * 2, 0, buzz ? 1.42 : 1.6), hair, [0, 0.022, -0.022], { turn: [-0.45, 0, 0], ...S });
  if (buzz) return;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + rnd.between(-0.05, 0.05), front = Math.cos(a), to = front > 0.45 ? rnd.between(1.02, 1.16) : front > 0.05 ? rnd.between(1.25, 1.42) : rnd.between(1.95, 2.15);
    lock([0, 0.33, 0.66, 1].map((k) => { const down = 0.12 + (to - 0.12) * k, out = 0.232 + 0.016 * Math.sin(k * Math.PI); return [Math.sin(a) * Math.sin(down) * out, 0.02 + Math.cos(down) * out, -0.012 + Math.cos(a) * Math.sin(down) * out]; }), rnd.between(0.036, 0.045), rnd.between(0.86, 1.2));
  }
  for (let i = 0; i < 5; i++) lock([[-0.06 + i * 0.022, 0.235, 0], [-0.03 + i * 0.03, 0.262 - i * 0.004, 0.1], [i * 0.034, 0.205 - i * 0.008, 0.196 - i * 0.008], [0.03 + i * 0.034, 0.135 + i * 0.002, 0.2 - i * 0.014]], 0.032, 0.95 + i * 0.07);
  if (hairStyle !== 'long') return;
  add(new THREE.TorusGeometry(0.045, 0.02, 6, 14), '#a33a34', [0, 0.04, -0.245], S);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, x = Math.cos(a) * (i ? 0.028 : 0), y = Math.sin(a) * (i ? 0.028 : 0);
    lock([[x, 0.04 + y, -0.23], [x * 1.6, y, -0.33], [x * 1.6, -0.15, -0.345 + y], [x * 0.6, -0.33, -0.3]], 0.042, 0.88 + i * 0.05);
  }
}
