// The studio of the victor's interview as the 3D views draw it: the host and you in your chairs, the screen behind, and a full house in front,
// built from the shapes in js/models.js on the stage of js/stage3d.js. Places are in its units, with the audience towards +z.
// js/studio2d.js is the same for 2D, and js/interview.js says what happens.
const CHAIRS = { host: { x: -1.3, turn: 0.62 }, you: { x: 1.3, turn: -0.62 } }, DAIS = 0.12, SEAT = 0.44;
// Where the camera is, what it looks at, and how far it drifts while a shot lasts. Words cover the lowest third, so it aims low.
const SHOTS3D = {
  wide: { at: [0, 1.75, 14.6], to: [0, 1.95, 0], drift: [0, 0.1, -1.1] },
  both: { at: [0.5, 1.75, 6.9], to: [0, 0.98, 0], drift: [-1, 0, 0] },
  host: { at: [0.15, 1.5, 3.5], to: [-1.22, 1.02, 0], drift: [0.25, 0, -0.35] },
  you: { at: [-0.15, 1.5, 3.5], to: [1.22, 1.02, 0], drift: [-0.25, 0, -0.35] },
  screen: { at: [0, 1.9, 8.2], to: [0, 2.25, -4], drift: [0, 0.1, -1.2] },
  house: { at: [-0.8, 1.15, 1.5], to: [0.2, -0.3, 7], drift: [1.1, 0.1, 0] },
  crown: { at: [0.3, 1.7, 4.9], to: [1.28, 1.3, 0], drift: [0, -0.1, -0.5] },
};
const PRESIDENT = { shirt: 0xf1ece0, pants: 0x35323c, skin: 0xe9cdb6, hair: 0xe9e9ef, hairStyle: 'short', formal: true };

class Studio3D {
  constructor(scene, screen, cast) {
    Object.assign(this, { scene, screen, now: 0, mood: 'idle', moodAt: -10, speaker: null, crowned: -1 });
    const stage = this.stage = Stage.open(ChosenLook.chosen), { uniforms } = stage;
    stage.begin(scene.game, { fov: 28, near: 0.2, far: 60 });
    ['dark', 'mist', 'clouds', 'wind', 'snow', 'cutCount', 'inPond'].forEach((name) => { uniforms[name].value = 0; }); // as the arena left them
    stage.fires = [];
    stage.scene.background.set('#07040d');
    this.light();
    this.build();
    this.people = Object.fromEntries(Object.entries(CHAIRS).map(([who, chair]) => [who, this.seat(cast[who], chair)]));
    this.fillHouse();
    this.flashes = this.makeFlashes();
    this.camera = { at: new THREE.Vector3(), to: new THREE.Vector3() };
    this.shot('wide');
  }
  end() { this.stage.end(); }

  // ----- what js/interview.js asks for -----
  shot(name) { this.view = { ...SHOTS3D[name], since: this.now }; }
  speaks(who) { this.speaker = who; }
  // How the house takes it: one of MOODS in js/interview.js.
  react(mood) { Object.assign(this, { mood, moodAt: this.now }); }
  crown() {
    this.crowned = this.now;
    this.president = new Person(this.stage, { look: PRESIDENT });
    this.president.root.position.set(CHAIRS.you.x + 0.24, DAIS + 0.3, -0.56);
    this.president.root.rotation.y = CHAIRS.you.turn;
    this.wreath = this.mesh('studio-crown', (add) => {
      add(hoop(0.205, 0.022), '#e9b93c', [0, 0, 0], { turn: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, high = i % 3 ? 0.1 : 0.17; add(cone(0.032, high, 5), i % 3 ? '#e9b93c' : '#ffdf7d', [Math.cos(a) * 0.205, high / 2, Math.sin(a) * 0.205]); }
    });
    this.stage.scene.add(this.president.root, this.wreath);
    this.confetti = this.makeConfetti();
  }

  update(dt) {
    this.now += dt;
    const { stage, now, view: { at, to, drift, since } } = this, { camera } = stage, k = 1 - Math.exp(-(now - since) / 5);
    camera.up.set(0, 1, 0);
    camera.position.set(...at.map((v, i) => v + drift[i] * k));
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    stage.uniforms.time.value = now;
    this.picture.needsUpdate = true;
    Object.entries(this.people).forEach(([who, person]) => this.sit(person, who));
    if (this.crowned >= 0) this.lowerCrown(now - this.crowned);
    this.moveHouse();
    this.twinkle();
    if (this.confetti) this.dropConfetti(dt);
    stage.changed = true;
  }

  // ----- the set -----
  light() {
    const { stage } = this, { sky, sun, scene } = stage;
    sky.color.set('#b3a6e6'); sky.groundColor.set('#7a4a5c'); sky.intensity = 1.9;
    sun.color.set('#ffe6c2'); sun.intensity = 2.7;
    stage.widenShadows(0.5);
    stage.moveSun(new THREE.Vector3(2, 9, 13), new THREE.Vector3(), 1);
    const back = new THREE.DirectionalLight('#d2c0ff', 1.3); // along the edges of whoever is on stage, and on the faces of the house
    back.position.set(-2, 5, -9);
    back.target.position.set(0, 0, 4);
    scene.add(back, back.target);
  }
  mesh(name, build, material) { return this.stage.mesh(model(name, build), material); }
  // Something that gives light of its own, brighter than white if told.
  glowing(color, power = 1) { const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: false }); this.own(material); return material; }
  // Thrown away with the scene (see Stage.end).
  own(...things) { this.stage.scene.userData.own = [...(this.stage.scene.userData.own || []), ...things]; }

  build() {
    const { stage: { scene }, screen } = this;
    scene.add(this.mesh('studio-floor', (add) => {
      add(new THREE.CylinderGeometry(5.4, 5.5, 1.8, 72), '#3c2145', [0, -0.9, -1.4], { smooth: true });
      add(new THREE.CylinderGeometry(3.1, 3.1, 0.04, 72), '#63386b', [0, 0.02, 0]);
      add(new THREE.CylinderGeometry(2.5, 2.6, DAIS, 72), '#7a4680', [0, DAIS / 2, 0]);
      add(new THREE.BoxGeometry(40, 0.1, 30), '#0c0812', [0, -2.4, 8]);
    }));
    const curtain = this.mesh('studio-curtain', (add) => {
      add(Studio3D.drape(17, 9, 23, 0.22), '#8c1f3c', [0, 3.4, -5], { smooth: true });
      [-1, 1].forEach((side) => add(Studio3D.drape(3.4, 9, 7, 0.24), '#a82a48', [side * 5.7, 3.4, -2.9], { smooth: true, turn: [0, -side * 0.35, 0] }));
      add(Studio3D.drape(17, 1.3, 31, 0.16), '#b9324f', [0, 6.5, -3.2], { smooth: true });
      add(new THREE.BoxGeometry(17, 0.12, 0.1), '#d9a83c', [0, 5.86, -3.1]);
    });
    const frame = this.mesh('studio-frame', (add) => {
      [[0, 2.14, 6.5, 0.18], [0, -2.14, 6.5, 0.18], [3.2, 0, 0.18, 4.4], [-3.2, 0, 0.18, 4.4]].forEach(([x, y, w, h]) => add(box(w, h, 0.2), '#d9a83c', [x, y + 3.35, -4.1]));
    });
    [curtain, frame].forEach((o) => { o.castShadow = false; scene.add(o); });
    this.picture = new THREE.CanvasTexture(screen.canvas);
    this.picture.colorSpace = THREE.SRGBColorSpace;
    const shows = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 4.2), new THREE.MeshBasicMaterial({ map: this.picture, toneMapped: false }));
    shows.position.set(0, 3.35, -4.12);
    this.own(this.picture, shows.geometry, shows.material);
    scene.add(shows);
    // a strip of light round where you sit, lamps along the edge of the stage and round the screen, and two beams from above
    const strip = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.018, 6, 96).rotateX(Math.PI / 2), this.glowing('#ffc766', 1.5));
    strip.position.y = 0.06;
    this.own(strip.geometry);
    scene.add(strip);
    const spots = [];
    for (let i = 0; i <= 34; i++) { const a = Math.PI * (0.1 + 0.8 * (i / 34)); spots.push([Math.cos(a) * 5.45, -0.12, -1.4 + Math.sin(a) * 5.45]); }
    for (let i = 0; i < 52; i++) { const along = (i / 52) * 21.4, [w, h] = [6.4, 4.3]; spots.push(along < w ? [along - w / 2, 5.5, -3.98] : along < w + h ? [w / 2, 5.5 - (along - w), -3.98] : along < 2 * w + h ? [w / 2 - (along - w - h), 1.2, -3.98] : [-w / 2, 1.2 + (along - 2 * w - h), -3.98]); }
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), this.glowing('#ffffff'), spots.length);
    spots.forEach((at, i) => this.lamps.setMatrixAt(i, new THREE.Matrix4().setPosition(...at)));
    this.own(this.lamps.geometry, this.lamps);
    scene.add(this.lamps);
    Object.values(CHAIRS).forEach(({ x }) => scene.add(this.beam(x)));
    scene.add(this.mesh('studio-table', (add) => {
      add(rod(0.3, 0.3, 0.035, 24), '#d9a83c', [0, 0.52, 0.1]); add(rod(0.035, 0.05, 0.42, 8), '#8f6b22', [0, 0.3, 0.1]); add(rod(0.17, 0.2, 0.03, 18), '#8f6b22', [0, DAIS + 0.015, 0.1]);
      add(rod(0.05, 0.075, 0.16, 12), '#7fd0d8', [0.02, 0.61, 0.08]);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + i * 0.011; add(ball(0.045), ['#fff3e8', '#ff8fb0', '#ffd166'][i % 3], [0.02 + Math.cos(a) * r, 0.76 + (i % 4) * 0.02, 0.08 + Math.sin(a) * r]); }
      [-0.16, 0.19].forEach((gx) => add(rod(0.032, 0.026, 0.1, 10), '#d8eef4', [gx, 0.585, 0.2]));
    }));
  }
  // Cloth that hangs in folds, w by h, with a fuller one here and there.
  static drape(w, h, folds, deep) {
    const shape = new THREE.PlaneGeometry(w, h, folds * 10, 1), p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = (p.getX(i) / w) * folds * Math.PI * 2; p.setZ(i, deep * (Math.sin(a) + 0.35 * Math.sin(a * 0.37 + 2)) * (p.getY(i) < 0 ? 1.15 : 1)); }
    shape.computeVertexNormals();
    return shape;
  }
  // A beam of light in the haze, from above down to a chair: fainter towards the floor and at its edges.
  beam(x) {
    const geometry = new THREE.CylinderGeometry(0.12, 1.25, 7, 40, 1, true), material = new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vNormal, vTo; varying float vUp; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); vNormal = normalMatrix * normal; vTo = -at.xyz; vUp = uv.y; gl_Position = projectionMatrix * at; }',
      fragmentShader: 'varying vec3 vNormal, vTo; varying float vUp; void main() { float faces = abs(dot(normalize(vNormal), normalize(vTo))); gl_FragColor = vec4(1.0, 0.86, 0.62, 0.085 * pow(faces, 2.2) * (0.12 + vUp * vUp)); }',
    }), beam = new THREE.Mesh(geometry, material);
    beam.position.set(x * 1.35, 3.5, -0.4);
    beam.rotation.set(0.1, 0, x * 0.1);
    this.own(geometry, material);
    return beam;
  }
  twinkle() {
    const { lamps, now } = this, color = new THREE.Color();
    for (let i = 0; i < lamps.count; i++) lamps.setColorAt(i, color.set('#ffcf7a').multiplyScalar(0.75 + 1.1 * Math.max(0, Math.sin(now * 3 - i * 0.55)) ** 4));
    lamps.instanceColor.needsUpdate = true;
  }

  // ----- the two of you -----
  seat(look, { x, turn }) {
    const { stage } = this, person = new Person(stage, { look: { ...look, formal: true } }), chair = this.mesh('studio-chair', (add) => {
      const plush = '#1f8a86', dark = '#176a68';
      add(box(0.86, 0.2, 0.74), plush, [0, 0.24, 0.02]); add(box(0.9, 0.86, 0.2), dark, [0, 0.62, -0.36], { turn: [-0.12, 0, 0] }); add(box(0.7, 0.62, 0.12), plush, [0, 0.66, -0.27], { turn: [-0.12, 0, 0] });
      [-1, 1].forEach((side) => { add(box(0.17, 0.42, 0.76), dark, [side * 0.46, 0.36, 0.02]); add(rod(0.095, 0.095, 0.78, 12).rotateX(Math.PI / 2), plush, [side * 0.46, 0.57, 0.02]); [-0.28, 0.3].forEach((z) => add(rod(0.03, 0.02, 0.15, 8), '#d9a83c', [side * 0.4, 0.07, z])); });
    });
    [chair, person.root].forEach((o) => { o.position.set(x, DAIS, 0); o.rotation.y = turn; });
    person.mouth = stage.mesh(ball(0.027), person.material);
    person.mouth.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(person.mouth.geometry.attributes.position.count).fill([0.1, 0.02, 0.02]).flat(), 3));
    person.mouth.position.set(0, -0.122, stage.style.smooth ? 0.183 : 0.172);
    person.head.add(person.mouth);
    stage.scene.add(chair, person.root);
    return person;
  }
  sit({ hips, head, legs, arms, mouth, root }, who) {
    const t = this.now + root.id, talks = this.speaker === who, open = talks ? Math.max(0, Math.sin(t * 17) * 0.6 + Math.sin(t * 11.3) * 0.6) : 0, side = who === 'host' ? 1 : -1, stirred = this.since(0.3, 2.6);
    const glee = this.mood === 'laugh' || this.mood === 'cheer' ? stirred : 0, grave = this.mood === 'hush' || this.mood === 'weep' ? stirred : 0;
    hips.position.set(0, SEAT + Math.sin(t * 1.7) * 0.004, -0.06);
    hips.rotation.set(0.06 + grave * 0.1 - glee * 0.08 + (talks ? 0.05 : 0), side * (talks ? 0.08 : 0), 0);
    head.rotation.set((talks ? Math.sin(t * 5.3) * 0.05 : Math.sin(t * 0.9) * 0.02) + grave * (who === 'you' ? 0.3 : 0.12) - glee * 0.16 + (glee ? Math.sin(t * 15) * 0.03 * glee : 0), side * (talks ? 0.02 : 0.24), Math.sin(t * 0.7) * 0.03);
    mouth.visible = open > 0.12;
    mouth.scale.set(1.15 - open * 0.25, 0.25 + open * 0.85, 0.5);
    legs.forEach(({ joint, bend }, i) => { joint.rotation.set(-1.5, 0, (i ? 1 : -1) * 0.1); bend.rotation.x = 1.42; });
    arms.forEach(({ joint, bend }, i) => { // one rests on the chair, and the other talks along
      const out = i ? 1 : -1, moves = (who === 'host' ? i === 1 : i === 0) ? 1 : who === 'host' ? 0.55 : 0, wave = talks ? moves * (who === 'host' ? 1 : 0.5) : 0;
      joint.rotation.set(-0.5 - wave * (0.35 + 0.25 * Math.sin(t * 2.9 + i * 2)), 0, out * (0.34 - wave * 0.1));
      bend.rotation.x = -0.95 - wave * (0.45 + 0.35 * Math.sin(t * 3.7 + i));
    });
  }
  // From 0 to 1 and back, over the time a mood takes to come and to go.
  since(comes, lasts) { const t = this.now - this.moodAt; return clamp(t / comes, 0, 1) * clamp((lasts - t) / 0.8, 0, 1); }

  // The president stands behind you, and sets it on your head.
  lowerCrown(t) {
    const { president, wreath, people: { you } } = this, k = ease(0, 1, Phaser.Math.Easing.Sine.InOut(clamp((t - 0.8) / 2.4, 0, 1))), leaves = clamp((t - 3.4) / 1, 0, 1), up = 0.42 * (1 - k);
    you.head.updateWorldMatrix(true, false);
    wreath.position.set(0, 0.155 + up, -0.03).applyMatrix4(you.head.matrixWorld);
    wreath.quaternion.setFromRotationMatrix(you.head.matrixWorld);
    president.hips.position.y = 0.66;
    president.hips.rotation.x = 0.1 * k * (1 - leaves);
    president.head.rotation.x = 0.35;
    president.arms.forEach((arm, i) => {
      const at = new THREE.Vector3((i ? 1 : -1) * 0.2, 0.17 + up, -0.06).applyMatrix4(you.head.matrixWorld);
      president.hips.updateWorldMatrix(true, false);
      president.hips.worldToLocal(at);
      arm.joint.rotation.set(0, 0, 0);
      president.reachFor(arm, at.x, at.y, at.z, 1);
      if (leaves) { arm.joint.quaternion.slerp(new THREE.Quaternion(), leaves); arm.bend.rotation.x *= 1 - leaves * 0.8; }
    });
  }

  // ----- the house -----
  fillHouse() {
    const { stage } = this, rnd = chance(41), rows = 6, kinds = 7, seats = Array.from({ length: kinds }, () => []);
    for (let row = 0; row < rows; row++) {
      const across = 13 + row * 2;
      for (let i = 0; i < across; i++) seats[(i * 3 + row * 2) % kinds].push({ x: (i - (across - 1) / 2) * 0.66 + rnd.between(-0.07, 0.07), y: -1.15 + row * 0.27 + rnd.between(-0.04, 0.05), z: 5.1 + row * 0.85, turn: Math.PI - (i - across / 2) * 0.03 + rnd.between(-0.12, 0.12), phase: rnd.next() * 6.28, eager: rnd.next() });
    }
    this.house = seats.map((taken, kind) => {
      const look = { ...Object.fromEntries(Object.entries(CAPITOL).map(([part, colors]) => [part, colors[(kind * (part === 'shirt' ? 3 : 1)) % colors.length]])), pants: 0x22202a, hairStyle: kind % 3 === 1 ? 'long' : 'short', formal: true };
      const { body, head, upperArm, forearm } = personModel({ key: Object.values(look).join('-'), look }), bent = new THREE.Matrix4().makeRotationX(-1).setPosition(0, -UPPER_ARM, 0);
      const copies = (geometry) => { const mesh = new THREE.InstancedMesh(geometry, stage.materials.solid, taken.length); mesh.frustumCulled = false; this.own(geometry, mesh); stage.scene.add(mesh); return mesh; };
      const arm = Studio3D.join([[upperArm], [forearm, bent]]);
      return { seats: taken, trunk: copies(Studio3D.join([[body], [head, new THREE.Matrix4().setPosition(0, 0.84, 0)]])), arms: [-1, 1].map((side) => ({ side, mesh: copies(arm) })) };
    });
    const many = seats.reduce((sum, taken) => sum + taken.length, 0);
    this.mouths = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 10, 8), this.glowing('#1c0508'), many);
    this.mouths.frustumCulled = false;
    this.own(this.mouths.geometry, this.mouths);
    stage.scene.add(this.mouths);
    stage.scene.add(this.mesh('studio-seats', (add) => { for (let row = 0; row < rows; row++) add(new THREE.BoxGeometry(15 + row * 1.4, 1.2, 0.12), '#3a1626', [0, -1.45 + row * 0.27, 5.42 + row * 0.85]); }));
  }
  // Several models as one: [geometry, where it goes] for each.
  static join(parts) {
    const moved = parts.map(([geometry, matrix]) => (matrix ? geometry.clone().applyMatrix4(matrix) : geometry)), joined = new THREE.BufferGeometry();
    ['position', 'normal', 'color'].forEach((name) => {
      const arrays = moved.map((g) => g.attributes[name].array), all = new Float32Array(arrays.reduce((sum, a) => sum + a.length, 0));
      let at = 0;
      arrays.forEach((a) => { all.set(a, at); at += a.length; });
      joined.setAttribute(name, new THREE.BufferAttribute(all, 3));
    });
    return joined;
  }
  // How somebody in the audience holds themselves: how far up and forward they are, and how their arms hang from the shoulder.
  static stance(mood, strength, t, { phase, eager }) {
    const a = t + phase, still = { up: Math.sin(a * 1.1) * 0.008, lean: 0.04, lift: -0.35, out: 0.12 }, clap = { up: 0.02, lean: 0.06, lift: -1.05, out: -0.28 - 0.16 * Math.sin(a * (19 + eager * 6)) };
    const busy = {
      cheer: eager > 0.45 ? { up: 0.1 + Math.abs(Math.sin(a * 6)) * 0.13, lean: 0, lift: -2.5 + Math.sin(a * 9) * 0.3, out: 0.35 } : clap,
      applause: clap,
      laugh: { up: Math.abs(Math.sin(a * 10)) * 0.03, lean: -0.1 + Math.sin(a * 10) * 0.07 + (eager > 0.7 ? 0.35 : 0), lift: -0.5, out: 0.05 },
      gasp: { up: 0.05, lean: -0.16, lift: eager > 0.35 ? -1.75 : -0.6, out: -0.34 },
      weep: { up: -0.02, lean: 0.16 + Math.sin(a * 1.6) * 0.03, lift: eager > 0.5 ? -1.7 : -0.5, out: -0.3 },
      hush: { up: -0.01, lean: 0.1, lift: -0.35, out: 0.1 },
    }[mood];
    return busy ? Object.fromEntries(Object.keys(still).map((key) => [key, ease(still[key], busy[key], strength)])) : still;
  }
  moveHouse() {
    const { now, mood, mouths } = this, gapes = { laugh: 0.75, cheer: 1.1, gasp: 1 }[mood] || 0, strength = this.since(0.22, this.crowned >= 0 ? 60 : mood === 'cheer' || mood === 'applause' ? 4.4 : 3);
    const { trunk, arm, mouth } = this.seatAt = this.seatAt || { trunk: new THREE.Object3D(), arm: new THREE.Object3D(), mouth: new THREE.Object3D() };
    let n = 0;
    trunk.rotation.order = 'YXZ';
    mouth.position.set(0, 0.84 - 0.126, this.stage.style.smooth ? 0.18 : 0.17);
    this.house.forEach(({ seats, trunk: bodies, arms }) => {
      seats.forEach((seat, i) => {
        const { up, lean, lift, out } = Studio3D.stance(mood, strength, now, seat);
        trunk.position.set(seat.x, seat.y + up, seat.z);
        trunk.rotation.set(lean, seat.turn, 0);
        trunk.updateMatrix();
        bodies.setMatrixAt(i, trunk.matrix);
        const open = gapes * strength * (mood === 'gasp' ? 1 : 0.6 + 0.4 * Math.sin((now + seat.phase) * 11));
        mouth.scale.set(open > 0.05 ? 1 : 0, open, 0.5);
        mouth.updateMatrix();
        mouths.setMatrixAt(n++, mouth.matrix.premultiply(trunk.matrix));
        arms.forEach(({ side, mesh }) => {
          arm.position.set(side * 0.25, 0.47, 0);
          arm.rotation.set(lift, 0, side * out);
          arm.updateMatrix();
          mesh.setMatrixAt(i, arm.matrix.premultiply(trunk.matrix));
        });
      });
      [bodies, mouths, ...arms.map(({ mesh }) => mesh)].forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
    });
    this.flash(strength);
  }
  // Cameras going off in the dark, when there is something to see.
  makeFlashes() {
    const many = 16, geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(many * 3).fill(0), 3)).setAttribute('color', new THREE.Float32BufferAttribute(new Array(many * 3).fill(0), 3));
    const dot = document.createElement('canvas'), ctx = Object.assign(dot, { width: 64, height: 64 }).getContext('2d');
    ctx.fillStyle = radial(ctx, 32, 32, 1, 32, [[0, 'rgba(255, 255, 255, 1)'], [0.25, 'rgba(190, 205, 255, 0.55)'], [1, 'rgba(160, 180, 255, 0)']]); ctx.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(dot), material = new THREE.PointsMaterial({ map, size: 1.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    this.own(geometry, map, material);
    this.stage.scene.add(points);
    return points;
  }
  flash(strength) {
    const { position, color } = this.flashes.geometry.attributes, often = { cheer: 0.05, applause: 0.03, gasp: 0.06 }[this.mood] || 0;
    for (let i = 0; i < position.count; i++) {
      const left = color.getX(i) * 0.72, goes = Math.random() < often * strength;
      if (goes) position.setXYZ(i, (Math.random() - 0.5) * 11, -0.2 + Math.random() * 1.2, 5.4 + Math.random() * 4);
      else if (left < 0.04) position.setY(i, -40); // gone, and out of the way of the shade
      color.setXYZ(i, ...new Array(3).fill(goes ? 1 : left));
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  makeConfetti() {
    const many = 320, colors = ['#ffd166', '#ff5fa8', '#35c8d8', '#fff6dc', '#b06ae0'], geometry = new THREE.PlaneGeometry(0.075, 0.045), material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), mesh = new THREE.InstancedMesh(geometry, material, many);
    for (let i = 0; i < many; i++) mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    mesh.frustumCulled = false;
    this.own(geometry, material, mesh);
    this.stage.scene.add(mesh);
    const spread = () => (Math.random() - 0.5) * 8;
    return { mesh, bits: Array.from({ length: many }, () => ({ x: spread(), y: 5 + Math.random() * 7, z: spread() * 0.6 + 0.6, falls: 0.7 + Math.random() * 0.6, spins: Math.random() * 6 })), one: new THREE.Object3D() };
  }
  dropConfetti(dt) {
    const { mesh, bits, one } = this.confetti;
    bits.forEach((bit, i) => {
      bit.y -= bit.falls * dt;
      if (bit.y < 0.01) bit.y = 6;
      one.position.set(bit.x + Math.sin(this.now * 1.6 + bit.spins) * 0.16, bit.y, bit.z);
      one.rotation.set(this.now * 3 + bit.spins, bit.spins, this.now * 2);
      one.updateMatrix();
      mesh.setMatrixAt(i, one.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}
