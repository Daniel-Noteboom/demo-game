// Draws the arena in 3D: the same places and the same signs as js/view2d.js, with models from js/models.js on the stage in
// js/stage3d.js, seen by one of the cameras in js/cameras3d.js. Phaser still draws names and words, above it.
// Its light and shapes come in several styles (js/styles3d.js).

const TRAIL_SECONDS = 0.16; // how long the air a blade cut through shows
const KNOCK = 9; // how hard a solid blow bends whoever it hits
const FROSTED = [2, 2.3, 5]; // red, green and blue: brighter than white, so that dark leaves turn pale

class View3D extends View {
  constructor(arena, Lens) {
    super(arena);
    this.stage = Stage.open(ChosenLook.chosen);
    this.lens = new Lens(arena, this);
    this.controls = this.lens.controls;
    this.stage.begin(arena.game, this.lens);
    arena.events.once('shutdown', () => { this.lens.end(); this.stage.end(); });
    this.now = 0; // seconds of this view, for the wind and the flames
    this.copies = {};
    this.motes = new Motes(this.stage);
    this.floor = new Marks(this.stage);
    this.prints = new Marks(this.stage, { nearer: 1.3 }); // grass doesn't hide them
    this.signs = new Marks(this.stage, { over: true });
    Object.assign(this, { paint: new THREE.Color(), paintTo: new THREE.Color(), frosted: new THREE.Color(...FROSTED), sunWay: new THREE.Vector3(), sunMiddle: new THREE.Vector3() });
    this.fleeting = []; // marks that fade: { paint(marks, k), ms, age }
    this.stage.groundAt = this.motes.groundAt = (point) => this.groundAt(point);
    this.focus = new THREE.Vector3(arena.player.x / UNIT, 0.5 + this.groundAt(arena.player), arena.player.y / UNIT);
    this.zoom = CFG.ZOOM;
    if (this.lens.haze) this.sky = this.stage.addSky();
    this.drawGround();
    this.drawPonds();
    this.drawLandmarks();
    this.plantBackdrop();
    this.makeRain();
    this.seeds = new Specks(this.stage, { count: 90, color: '#fff3c8', size: 0.13, blinks: false });
    this.fireflies = new Specks(this.stage, { count: 70, color: '#c8f060', size: 0.34, blinks: true });
    this.glows = [];
    layOut(arena); // for the names and words
    this.camera.fadeIn(600, 0, 0, 0);
    this.update(0);
    this.stage.prepare();
  }
  get hasOwnLight() { return true; }
  get magnifies() { return !!this.lens.magnifies; }

  update(dt) {
    this.now += dt;
    this.stage.uniforms.time.value = this.now;
    this.stage.changed = true;
    this.lens.update(dt);
    if (this.arena.over) return;
    if (this.stars) this.stars.visible = false;
    [this.floor, this.prints, this.signs].forEach((marks) => marks.clear());
    this.moveCamera();
    this.drawLight();
    this.pools.forEach(({ pond, water }) => { water.scale.set(pond.rx / UNIT, 1, pond.ry / UNIT); water.visible = pond.level > 0; });
    this.drawLand(dt);
    this.drawThings(dt);
    this.drawFigures(dt);
    if (this.lens.crowds) this.spaceNames();
    this.drawHazards(dt);
    this.fleeting = this.fleeting.filter((mark) => (mark.age += dt * 1000) < mark.ms);
    this.fleeting.forEach(({ paint, age, ms }) => paint(age / ms));
    this.motes.update(dt);
    [this.floor, this.prints, this.signs].forEach((marks) => marks.finish());
    this.keepInSight();
  }

  // ----- the camera -----
  cutTo(facing) {
    const { player } = this.arena;
    super.cutTo(facing);
    this.focus.set(player.x / UNIT, 0.5 + this.lens.heightOf(player), player.y / UNIT);
  }
  moveCamera() {
    const { arena, focus, lens, stage: { camera } } = this, p = arena.player, at = this.magnifies ? p : this.lookingAt(), { follow } = lens;
    this.zoom += (CFG.ZOOM / arena.farther(p) - this.zoom) * 0.03; // high ground: you see farther
    focus.x += (at.x / UNIT - focus.x) * follow;
    focus.y += (0.5 + lens.heightOf(p) - focus.y) * follow;
    focus.z += (at.y / UNIT - focus.z) * follow;
    const shake = this.shaking && this.now < this.shaking.until ? this.shaking.by : 0;
    const jolt = () => (Math.random() - 0.5) * 2 * shake;
    camera.up.set(0, 1, 0);
    lens.place(camera, focus, CFG.ZOOM / this.zoom);
    camera.position.x += jolt(); camera.position.z += jolt();
    if (arena.isEnvenomed(p)) camera.rotateZ(Math.sin(arena.time.now / 420) * CFG.VENOM_SWAY); // your head swims
    camera.updateMatrixWorld();
    if (this.sky) this.sky.position.copy(camera.position);
  }
  // How far out things are drawn, and how much farther that is than usual.
  get reach() { return this.lens.reach * this.wider; }
  get sight() { return this.lens.sight * this.wider; } // people and animals
  get wider() { return clamp(CFG.ZOOM / CFG.HILLS_VIEW / this.zoom, 1, this.lens.widest); }
  shake(ms, by) { this.shaking = { until: this.now + ms / 1000, by }; }
  aim() { return this.lens.aim(this.stage.camera); }
  shows(point) {
    if (!this.isNear(point, this.sight)) return false;
    const { x, y } = this.toScreen(point, this.hillAt(point));
    return x >= 0 && y >= 0 && x <= CFG.WIDTH && y <= CFG.HEIGHT;
  }
  // `up` is how many units off the ground. Somewhere far off comes out at the screen's edge or past it, in the right direction.
  toScreen({ x, y }, up = 0) {
    const spot = new THREE.Vector3(x / UNIT - this.focus.x, 0, y / UNIT - this.focus.z).clampLength(0, this.reach), { camera } = this.stage;
    spot.set(spot.x + this.focus.x, up, spot.z + this.focus.z).applyMatrix4(camera.matrixWorldInverse);
    if (spot.z > -camera.near) return { x: CFG.WIDTH / 2 + spot.x * 1000, y: CFG.HEIGHT / 2 + (spot.z + 1) * 1000 }; // behind the camera
    spot.applyMatrix4(camera.projectionMatrix);
    return { x: ((spot.x + 1) / 2) * CFG.WIDTH, y: ((1 - spot.y) / 2) * CFG.HEIGHT };
  }
  get scale() { return this.zoom; }
  isNear({ x, y }, reach = this.reach) { return Math.hypot(x / UNIT - this.focus.x, y / UNIT - this.focus.z) < reach; }

  get layers() { return [this.stage.canvas, ...super.layers]; }
  portrait({ look }) { return Portraits.of(this.arena.textures, this.stage.style, look); }
  // Night comes as the camera tilts up, and the stars with it. The next frame of play puts everything back.
  lookUp() {
    if (!this.sky) return null;
    const { stage } = this, { dark, cutCount } = stage.uniforms, turn = this.lens.lookUp(stage.camera), light = dark.value;
    if (!light) stage.forgetLamps();
    cutCount.value = 0; // nobody to keep in sight
    this.stars = this.stars || this.stage.addStars(this.sky);
    return (k) => {
      turn(k);
      dark.value = Math.max(light, 0.72 * k);
      Object.assign(this.stars, { visible: true }).material.opacity = k;
      stage.changed = true;
    };
  }

  // ----- light -----
  drawLight() {
    const { arena, stage } = this, { uniforms, sky, sun } = stage, { light } = stage.style, p = arena.player, hour = clamp(arena.elapsed / CFG.DAY_SECONDS, 0, 1);
    const i = light.findIndex(([until]) => hour <= until), [until, to] = light[i], [since, from] = light[Math.max(0, i - 1)], k = i ? (hour - since) / (until - since) : 0;
    const mix = (key) => from[key] + (to[key] - from[key]) * k, tint = (color, key) => color.set(from[key]).lerp(new THREE.Color(to[key]), k);
    const rain = arena.weather('rain'), wind = arena.weather('wind'), mist = arena.haze(), grey = Math.max(rain, mist, wind, 0.6 * arena.weather('snow'));
    tint(sky.color, 'sky'); tint(sky.groundColor, 'ground'); tint(sun.color, 'sun');
    sky.intensity = mix('skyPower') * (1 - 0.15 * Math.max(rain, wind) - 0.35 * arena.weather('storm'));
    uniforms.hazeColor.value.copy(sky.color).multiplyScalar(0.8).convertLinearToSRGB();
    if (this.flashed) sky.intensity *= 1 + 2 * this.flashed.by * Math.max(0, 1 - (this.now - this.flashed.at) / 0.34);
    sun.intensity = mix('sunPower') * (1 - 0.6 * grey);
    const [x, y, z] = from.from.map((v, axis) => v + (to.from[axis] - v) * k);
    if (this.lens.haze) uniforms.haze.value.set(...this.lens.haze).multiplyScalar(this.wider);
    this.stage.widenShadows(this.wider);
    this.shallows.opacity = 0.5 * arena.swell();
    stage.moveSun(this.sunWay.set(x, y, z), this.sunMiddle.set(this.focus.x, 0, this.focus.z - 1.5), this.wider);

    const night = arena.isNight(), flicker = 1 + 0.03 * Math.sin(this.now * 11);
    uniforms.dark.value = night ? 0.93 * Math.min(1, (arena.elapsed - CFG.DAY_SECONDS) / 2 + 0.5) : 0;
    uniforms.mist.value = mist;
    uniforms.wind.value = wind;
    uniforms.you.value.set(p.x / UNIT, p.y / UNIT);
    const lamps = night ? arena.lightSources().sort((a, b) => dist(a, p) - dist(b, p)).slice(0, MAX_LAMPS) : [];
    stage.setLamps(lamps.map((lamp) => ({ x: lamp.x / UNIT, z: lamp.y / UNIT, r: (lamp.r / UNIT) * flicker })), this.focus);
    const fires = [...arena.fires(), ...arena.branches()].filter((f) => this.isNear(f)).sort((a, b) => dist(a, p) - dist(b, p));
    stage.fires = fires.slice(0, MAX_FIRES).map((f, n) => ({
      at: new THREE.Vector3(f.x / UNIT, 1.5 + this.groundAt(f), f.y / UNIT), power: (4 + 16 * hour) * (1 + 0.12 * Math.sin(this.now * 11 + n) + 0.08 * Math.sin(this.now * 17)),
    }));
    uniforms.clouds.value = night ? 0 : (1 - grey) * (1 - clamp((hour - 0.6) / 0.25, 0, 1));
    uniforms.snow.value = arena.isSnowy() ? 1 : 0;
    uniforms.inPond.value = arena.isWading(p) ? 1 : 0;
    this.seeds.show((1 - grey) * (1 - clamp((hour - 0.75) / 0.15, 0, 1)) * 0.6, this.focus);
    this.fireflies.show((1 - rain) * clamp((hour - 0.78) / 0.14, 0, 1), this.focus);
    this.drawGlows([...fires.slice(0, MAX_FIRES).map((f) => ({ x: f.x, y: f.y, up: 0.7, size: 5.5, power: 0.16 + 0.3 * hour })), ...lamps.filter((l) => l.r === CFG.TORCH_LIGHT).map((l) => ({ x: l.x, y: l.y, up: 1, size: 3.2, power: 0.28 }))]);
    this.rain.visible = rain > 0;
    this.rain.material.uniforms.strength.value = rain;
    this.rain.position.set(this.focus.x, 0, this.focus.z);
  }
  // A soft halo round every fire and torch near you. Only what already lights the dark has one, so it gives nobody away.
  drawGlows(lights) {
    while (this.glows.length < lights.length) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo(), color: '#ff9a45', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      glow.renderOrder = 4;
      glow.userData.own = [glow.material];
      this.stage.scene.add(glow);
      this.glows.push(glow);
    }
    this.glows.forEach((glow, i) => {
      const light = lights[i];
      glow.visible = !!light;
      if (!light) return;
      glow.position.set(light.x / UNIT, light.up + this.groundAt(light), light.y / UNIT);
      glow.scale.setScalar(light.size * (1 + 0.04 * Math.sin(this.now * 9 + i * 2)));
      glow.material.opacity = light.power * this.stage.clearness(light) * (1 + 0.1 * Math.sin(this.now * 13 + i)); // the mist hides it like the fire itself
    });
  }
  halo() {
    const { finish } = this.stage, kept = finish ? 'finishedHalo' : 'haloMap', soft = (v) => `rgba(255,255,255,${finish ? v ** 2.2 : v})`; // a finish adds light and not colour, which shows more of the edge
    if (View3D[kept]) return View3D[kept];
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = canvas.height = 128;
    ctx.fillStyle = radial(ctx, 64, 64, 0, 64, [[0, soft(1)], [0.18, soft(0.55)], [0.5, soft(0.14)], [1, soft(0)]]);
    ctx.fillRect(0, 0, 128, 128);
    return (View3D[kept] = new THREE.CanvasTexture(canvas));
  }
  makeRain() {
    const drops = 900, at = new Float32Array(drops * 6), tip = new Float32Array(drops * 2);
    for (let i = 0; i < drops; i++) {
      const x = Math.random() * 30, y = Math.random() * 12, z = Math.random() * 26;
      at.set([x, y, z, x, y, z], i * 6);
      tip[i * 2 + 1] = 1;
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)).setAttribute('tip', new THREE.BufferAttribute(tip, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: this.stage.uniforms.time, strength: { value: 0 } },
      // the drops stay put in the arena as the camera passes: modelMatrix[3] is where the camera looks
      vertexShader: `uniform float time; attribute float tip;
        void main() { vec3 at = position; vec2 middle = modelMatrix[3].xz; at.y = mod(at.y - time * 17.0, 12.0); at.xz = mod(at.xz - middle, vec2(30.0, 26.0)) - vec2(15.0, 15.0); at.y += tip * 0.7; at.x += tip * 0.1; gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0); }`,
      fragmentShader: 'uniform float strength; void main() { gl_FragColor = vec4(0.75, 0.84, 0.92, 0.38 * strength); }',
    });
    this.rain = new THREE.LineSegments(geometry, material);
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 6;
    this.rain.userData.own = [geometry, material];
    this.stage.scene.add(this.rain);
  }

  // ----- the land -----
  drawGround() {
    this.land = []; // all it takes to draw the ground and the water
    const picture = this.arena.textures.get('ground').getSourceImage(), size = LAND.size / UNIT, middle = CENTER / UNIT;
    const map = new THREE.CanvasTexture(picture);
    Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
    const paint = (more) => this.stage.veil(new THREE.MeshLambertMaterial({ map, ...more }), this.stage.style.smooth && !this.arena.indoors ? { GRAINY: 1 } : {}), material = paint(), geometry = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
    const ground = this.stage.mesh(geometry, material);
    ground.castShadow = false;
    ground.renderOrder = 1; // after what stands on it, so that nothing is painted beneath a tree
    ground.position.set(middle, 0, middle);
    ground.userData.own = [geometry, material, map];
    this.lay(ground);
    this.arena.hills.forEach((hill) => {
      const mesh = this.stage.mesh(hillModel(hill, (point) => this.hillAt(point)), paint({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); // over the level ground beneath it
      mesh.castShadow = false;
      mesh.userData.own = [mesh.geometry, mesh.material];
      this.lay(mesh);
    });
    this.coverPaintedForest();
  }
  // The picture has the forest round the arena painted in, as seen from above. Here real trees stand on dark earth instead.
  coverPaintedForest() {
    const rings = [[CENTER - 8, 0], [CENTER + 24, 1], [LAND.size / 2, 1]], corner = ([half, alpha], i) => [CENTER + half * [-1, 1, 1, -1][i % 4], CENTER + half * [-1, -1, 1, 1][i % 4], alpha];
    const at = [], colors = [], earth = new THREE.Color(this.arena.site.look.earth);
    [0, 1].forEach((ring) => [0, 1, 2, 3].forEach((i) => {
      const [a, b, c, d] = [corner(rings[ring], i), corner(rings[ring], i + 1), corner(rings[ring + 1], i + 1), corner(rings[ring + 1], i)];
      [a, c, b, a, d, c].forEach(([x, y, alpha]) => { at.push(x / UNIT, 0.01, y / UNIT); colors.push(earth.r, earth.g, earth.b, alpha); });
    }));
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geometry.computeVertexNormals();
    const cover = this.stage.mesh(geometry, this.stage.material({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    cover.castShadow = false;
    cover.userData.own = [geometry, cover.material];
    this.lay(cover);
  }
  lay(mesh) { this.land.push(mesh); this.stage.scene.add(mesh); }
  // The water has risen or sunk overnight, or snow has fallen.
  landChanged() {
    this.land.forEach((mesh) => this.remove(mesh));
    this.drawGround();
    this.drawPonds();
    this.plantBackdrop();
  }
  drawPonds() {
    const geometry = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), { lake, river, shallows, dial } = this.arena;
    geometry.setAttribute('shore', new THREE.BufferAttribute(new Float32Array(Array.from({ length: geometry.attributes.position.count }, (_, i) => [geometry.attributes.position.getX(i), geometry.attributes.position.getZ(i)]).flat()), 2));
    const material = this.stage.veil(new THREE.MeshLambertMaterial({ color: '#888888', transparent: true, depthWrite: false }), { RIPPLES: 1 });
    const lay = (shape, x, y, rx, ry, over = material, up = 0.12) => {
      const water = this.stage.mesh(shape, over);
      water.castShadow = false;
      water.position.set(x / UNIT, up, y / UNIT);
      water.scale.set(rx / UNIT, 1, ry / UNIT);
      water.userData.own = [shape, over];
      this.lay(water);
      return water;
    };
    // The river's pond has no shore, and so no foam, across the river's mouth.
    const open = geometry.clone(), { position, shore } = open.attributes, pond = river && river.pond;
    for (let i = 0; river && i < position.count; i++) {
      const gap = this.arena.riverGap({ x: pond.x + position.getX(i) * pond.rx * 1.05, y: pond.y + position.getZ(i) * pond.ry * 1.05 }), k = gap < 0 ? Math.max(0.55, 1 + gap / 40) : 1;
      shore.setXY(i, shore.getX(i) * k, shore.getY(i) * k);
    }
    const waters = this.arena.ponds.map((p) => lay(p === pond ? open : geometry, p.x, p.y, p.rx, p.ry));
    this.pools = dial ? this.arena.ponds.map((p, i) => ({ pond: p, water: waters[i] })) : []; // those that fill and drain
    if (river) armsOf(river).forEach((arm) => lay(riverModel(arm), 0, 0, UNIT, UNIT));
    this.shallows = this.stage.veil(new THREE.MeshLambertMaterial({ color: '#6fb6bd', transparent: true, opacity: 0, depthWrite: false }));
    if (shallows) {
      shallows.ponds.forEach((p) => lay(geometry, p.x, p.y, p.rx, p.ry, this.shallows, 0.05));
      shallows.rivers.forEach((arm) => lay(riverModel(arm), 0, 0, UNIT, UNIT, this.shallows, 0.05));
    }
    if (!lake) return;
    if (!lake.frozen) lay(ringModel(lake.inner / UNIT, lake.outer / UNIT), lake.x, lake.y, UNIT, UNIT);
    lake.beams.forEach((b) => {
      const beam = this.stage.still(this.stage.scenery('beam')), at = (lake.inner + lake.outer) / 2;
      beam.position.set((lake.x + Math.cos(b) * at) / UNIT, 0, (lake.y + Math.sin(b) * at) / UNIT);
      beam.rotation.y = -b;
      this.stage.scene.add(beam);
    });
  }
  drawLandmarks() {
    const { cave } = this.arena, place = (name, { x, y }, turn = 0) => {
      const mesh = this.stage.still(this.stage.scenery(name));
      mesh.position.set(x / UNIT, 0, y / UNIT);
      mesh.rotation.y = turn;
      this.stage.scene.add(mesh);
      return mesh;
    };
    if (this.arena.indoors) this.drawHall(place(this.lens.level ? 'hallClosed' : 'hall', { x: CENTER, y: CENTER })); else place('cornucopia', { x: CENTER, y: CENTER }, -0.7);
    this.cave = [place('cave', cave), place('cave:top', cave)];
    this.cave.forEach((mesh) => this.caveStone(mesh, cave.tint && { color: cave.tint }));
    this.crags = this.arena.crags.map((crag, i) => {
      const mesh = this.stage.still(this.stage.mesh(cragModel(crag, this.arena.soilOn(crag), i), this.stage.materials.opening));
      mesh.position.set(crag.x / UNIT, (crag.tier - 1) * CRAG_HEIGHT, crag.y / UNIT);
      const { opening, solid } = this.stage.materials, stone = crag.tint ? this.cragStone(crag.tint) : [opening, solid];
      mesh.userData.own = [mesh.geometry, ...(crag.tint ? stone : [])];
      this.stage.scene.add(mesh);
      return { mesh, crag, stone };
    });
  }

  // What a crag of another colour is made of: first as it opens up to show someone behind it, then as it is under your own feet.
  cragStone(color) { const { opening, solid } = this.stage.materials; return [opening, solid].map(({ defines }) => this.stage.material({ defines, color })); }
  // The Training Centre: its walls, and the Gamemakers looking down from their balcony.
  drawHall(walls) {
    walls.castShadow = false; // the sun would leave half the floor dark
    GAMEMAKERS.forEach(({ x, y, look }) => {
      const figure = this.stage.still(new Person(this.stage, { look }).root);
      figure.position.set((CENTER + x) / UNIT, BALCONY.up + 0.13, (CENTER + y) / UNIT);
      figure.rotation.y = 0;
      this.stage.scene.add(figure);
    });
  }

  // The cave's own material, so that its roof can go and its colour can change.
  caveStone(mesh, more = {}) {
    const { side, defines } = mesh.material;
    mesh.material = this.stage.material({ side, defines, ...more });
    mesh.userData.own = [mesh.material];
  }

  // What only 3D needs to look planted: the forest round the arena, which 2D has in its picture, and tufts and flowers in the colours of the ground.
  plantBackdrop() {
    Object.assign(this, { beds: null, plantedAt: null });
    const rnd = chance(4177), { arena } = this, step = 58, edge = CENTER + step, off = (v) => Math.abs(v - CENTER);
    this.forest = [];
    this.tufts = [];
    if (arena.indoors) return;
    for (let gx = LAND.from; gx <= LAND.to; gx += step) {
      for (let gy = LAND.from; gy <= LAND.to; gy += step) {
        const x = gx + rnd.between(-16, 16), y = gy + rnd.between(-16, 16), art = rnd.pick(arena.site.look.standing), scale = rnd.between(1, 1.35), turn = rnd.next() * 6;
        if (Math.max(off(x), off(y)) > edge && arena.riverGap({ x, y }) > 20) this.forest.push({ x, y, art, scale, turn, canopy: true });
      }
    }
    const small = document.createElement('canvas'), size = 172;
    small.width = small.height = size;
    const ctx = small.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(arena.textures.get('ground').getSourceImage(), 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const groundAt = (x, y) => { const at = (Math.floor(((y - LAND.from) / LAND.size) * size) * size + Math.floor(((x - LAND.from) / LAND.size) * size)) * 4; return [pixels[at], pixels[at + 1], pixels[at + 2]]; };
    for (let i = 0; i < 48000; i++) {
      const x = rnd.between(0, CFG.WORLD), y = rnd.between(0, CFG.WORLD), turn = rnd.next() * 6, scale = rnd.between(0.7, 1.35), kind = rnd.next();
      const [r, g, b] = groundAt(x, y), green = g - (r + b) / 2;
      if (green < rnd.between(6, 34) || arena.inPond(x, y, 1.2) || arena.mud.some((m) => arena.pondValue(m, x, y) < 1.1) || arena.plates.some((plate) => dist(plate, { x, y }) < 26) || (kind > 0.12 && arena.cragAt({ x, y }))) continue; // little takes root on rock
      if (kind < 0.025) this.tufts.push({ x, y, turn, scale, art: 'flower', tint: rnd.pick([0xffffff, 0xf4d75e, 0xe995b4, 0xc9b8f0]) });
      else { const light = rnd.between(1.1, 1.5), part = (v, warm) => Math.min(255, v * light * warm); this.tufts.push({ x, y, turn, scale, art: 'tuft', tint: (part(r, 1) << 16) | (part(g, 1.08) << 8) | part(b, 0.8) }); }
    }
  }

  plantsNear() {
    const size = 5 * UNIT, reach = NEAR * this.wider + 1.5, full = (NEAR + 1.5) * UNIT, key = (i, j) => i * 1000 + j, x = this.focus.x * UNIT, y = this.focus.z * UNIT, r = reach * UNIT, found = [];
    if (!this.beds) {
      this.beds = new Map();
      this.tufts.forEach((plant) => { const k = key(Math.floor(plant.x / size), Math.floor(plant.y / size)); if (!this.beds.has(k)) this.beds.set(k, []); this.beds.get(k).push(plant); });
    }
    for (let i = Math.floor((x - r) / size); i <= (x + r) / size; i++) {
      for (let j = Math.floor((y - r) / size); j <= (y + r) / size; j++) (this.beds.get(key(i, j)) || []).forEach((plant) => { const d = Math.hypot(plant.x - x, plant.y - y); if (d < r && (d < full || plant.turn / 6 < (full / d) ** 2)) found.push(plant); }); // thinner far off
    }
    return found;
  }

  // The colour of something that stands on the ground, which turns with it as fire or poison takes it.
  stained({ x, y, tint }) {
    if (!tint && (this.arena.isSnowy() || this.arena.inFrost({ x, y }))) return this.frosted;
    return [...((this.drawings.hazards || new Map()).values())].reduce((color, { mesh: { userData: { picture } } }) => {
      const cover = picture.coverAt({ x, y });
      return cover && !HAZARDS[picture.zone.kind].trodden ? this.paint.set(color).lerp(this.paintTo.set(HAZARDS[picture.zone.kind].scenery), cover * 0.85).getHex() : color;
    }, tint || 0xffffff);
  }

  // Everything that stands still, a few times a second: what is near, sorted by model.
  drawLand(dt) {
    this.landIn = (this.landIn || 0) - dt;
    if (this.landIn > 0) return;
    this.landIn = 0.25;
    this.stage.sunDue = true; // and the shadows with it, in the next frame
    const { arena } = this, shown = {};
    const show = (name, thing, more = {}) => {
      const place = { x: thing.x, y: thing.y, up: this.groundAt(thing), turn: thing.turn, scale: thing.scale, tint: this.stained(thing), ...more };
      (shown[name] = shown[name] || []).push(place);
      if (hasTop(name) && !this.lens.clears(thing)) (shown[`${name}:top`] = shown[`${name}:top`] || []).push(place);
    };
    const near = (things) => things.filter((thing) => this.isNear(thing));
    near(arena.trees).forEach((tr) => show(tr.art, tr));
    // The small plants are many, so they are looked up by where they are, and only when you've moved or the ground is being taken.
    const moved = !this.plantedAt || this.plantedAt.distanceTo(this.focus) > 1.5 || Math.abs(this.plantedWide - this.wider) > 0.04, taking = arena.zonesNow().some((z) => z.stage === 'sweeping'), replant = moved || taking;
    if (replant) Object.assign(this, { plantedAt: this.focus.clone(), plantedWide: this.wider });
    [...near(this.forest), ...(replant ? this.plantsNear() : [])].forEach((plant) => show(plant.art, plant));
    near(arena.grass).forEach((g) => show(g.left > 0 ? 'grass0' : 'stubble', g, { turn: g.x }));
    near(arena.bushes).forEach((b) => show(b.berries <= 0 ? 'bush2' : b.nightlock ? 'bush1' : 'bush0', b));
    near(arena.herbs.filter((h) => h.left > 0)).forEach((h) => show('herbs', h));
    near(arena.plates).forEach((plate) => show('plate', plate));
    near([arena.cache]).forEach((cache) => show(cache.open ? 'cacheOpen' : 'cache', cache));
    new Set([...Object.keys(this.copies), ...Object.keys(shown)]).forEach((name) => {
      if (!replant && /^(tuft|flower)/.test(name)) return;
      this.copies[name] = this.copies[name] || new Copies(this.stage, name);
      this.copies[name].show(shown[name] || []);
    });
    // it opens where it would hide someone behind it, but not under your own feet
    this.crags.forEach((drawn) => {
      const { mesh, crag } = drawn, yours = arena.isOver(crag, arena.player);
      if (crag.ruinedBy && !drawn.burnt) Object.assign(drawn, { burnt: true, stone: this.cragStone(HAZARDS[crag.ruinedBy].scenery) });
      mesh.material = drawn.stone[yours ? 1 : 0];
    });
    if (arena.cave.ruinedBy && !this.caveBurnt) {
      this.caveBurnt = true;
      this.cave.forEach((mesh) => { mesh.material.dispose(); this.caveStone(mesh, { color: HAZARDS[arena.cave.ruinedBy].scenery }); });
    }
  }

  // Leaves and roofs open up where they'd hide you, or someone who isn't beneath them: in 2D nothing stands in front of anyone.
  keepInSight() {
    const { arena, stage: { uniforms, camera } } = this, { player: p } = arena, size = uniforms.size.value;
    const inside = arena.inCave(p), roof = this.cave[1].material;
    roof.colorWrite = roof.depthWrite = !inside; // from inside you see no roof, only its shade
    const covered = (o) => (arena.inCave(o) && !inside) || arena.trees.some((tr) => tr.canopy && dist(tr, o) < tr.r && dist(tr, p) >= tr.r && !arena.isFound(o));
    const inTheOpen = (things) => things.filter((o) => o !== p && this.shows(o) && !covered(o)).sort((a, b) => dist(a, p) - dist(b, p));
    const people = arena.aliveTributes().filter((t) => !arena.isUnseen(t)), climbers = people.filter((t) => t !== p && arena.treeOf(t) && this.shows(t));
    const show = [p, ...climbers, ...inTheOpen(people.filter((t) => !climbers.includes(t))), ...inTheOpen(arena.aliveAnimals()), ...inTheOpen(arena.bodies), ...inTheOpen(arena.items)].slice(0, this.lens.opensFor);
    uniforms.cutCount.value = show.length;
    show.forEach((o, i) => {
      const at = this.figureAt(o), spot = new THREE.Vector3(at.x / UNIT, at.lift + 0.8, at.y / UNIT), away = spot.distanceTo(camera.position), reach = o === p ? this.lens.opening : o.kind ? 0.9 : 1.25;
      spot.project(camera);
      uniforms.cuts.value[i].set(((spot.x + 1) / 2) * size.x, ((spot.y + 1) / 2) * size.y, (reach * camera.projectionMatrix.elements[5] * size.y) / 2 / away, (spot.z + 1) / 2);
    });
  }

  // ----- what people and animals leave, lose and build -----
  // `up` is how far off the ground there, or off `ground` if it belongs to something standing elsewhere.
  add(mesh, { x, y }, up = 0, ground = this.groundAt({ x, y })) {
    mesh.position.set(x / UNIT, ground + up, y / UNIT);
    this.stage.scene.add(mesh);
    return mesh;
  }
  remove(part) {
    this.arena.tweens.killTweensOf(part);
    if (!part.isObject3D) { part.destroy(); return; }
    part.removeFromParent();
    if (part.userData.own) part.userData.own.forEach((thing) => thing.dispose());
  }
  drawThings(dt) {
    const { arena } = this, { player: p } = arena, now = arena.time.now, often = (perSecond) => Math.random() < perSecond * dt;
    this.draw('items', arena.items, (item) => {
      const mesh = this.add(this.stage.mesh(gear(item.kind)), item, 0.14);
      mesh.rotation.y = Math.PI / 2 - item.turn;
      return { mesh };
    }, ({ mesh }, { bob }) => mesh.scale.setScalar(1.3 + 0.12 * Math.sin((now + bob) / 290))); // they catch the eye
    this.draw('pile', this.pile ? [this.pile] : [], (art) => ({ mesh: this.add(this.stage.scenery(art), arena.hoard) }));
    this.draw('goods', arena.hoard.goods, (good) => {
      const at = this.placeOnPile(good), mesh = this.add(this.stage.mesh(gear(good.kind)), at, 0.1);
      mesh.rotation.y = at.turn;
      mesh.scale.setScalar(1.15);
      return { mesh };
    });
    // yours and theirs
    this.draw('shelters', arena.shelter ? [...arena.camps, arena.shelter] : arena.camps, (s) => {
      const parts = { frame: this.add(this.stage.scenery('shelter'), s), roof: this.add(this.stage.scenery('shelter:top'), s) };
      if (s !== arena.shelter) Object.values(parts).forEach((mesh) => { mesh.material = this.stage.material({ defines: mesh.material.defines, color: 0xd8cfae }); mesh.userData.own = [mesh.material]; });
      return parts;
    });
    // rising, one pole at a time
    this.draw('sites', arena.sites(), (s) => ({ frame: this.add(this.stage.scenery('shelter'), s), roof: this.add(this.stage.scenery('shelter:top'), s) }), ({ roof }, { progress }) => roof.scale.setX(Math.max(0.01, Math.ceil(progress * POLES) / POLES)));
    this.draw('fires', arena.fires(), (f) => ({ mesh: this.add(this.stage.scenery('fire'), f) }), (parts, f) => {
      if (!this.isNear(f)) return;
      const { spread = 0 } = f, more = spread ? 5 : 1;
      if (often(26 * more)) this.motes.burst('flame', f, more, 0.3, 0.22 + spread / UNIT);
      if (f.smoking && often(6 * more)) this.motes.burst('smoke', f, 1, 1.2, 0.1 + spread / UNIT);
    });
    this.draw('snares', arena.snares, (snare) => {
      const mesh = this.add(this.stage.mesh(gear('snare')), snare);
      if (!snare.owner.isPlayer) { mesh.material = this.stage.material({ color: '#8f9468' }); mesh.userData.own = [mesh.material]; } // a rival's is hard to make out in the grass
      return { mesh };
    });
    this.draw('mines', arena.mines, (mine) => {
      const mesh = this.add(this.stage.mesh(gear('mine')), mine);
      if (!mine.owner.isPlayer) { mesh.material = this.stage.material({ color: '#5d6147' }); mesh.userData.own = [mesh.material]; mesh.scale.y = 0.4; } // nor is their mine, but for its light
      return { mesh };
    });
    if (this.blinks) {
      arena.mines.filter((m) => arena.isArmed(m) && this.isNear(m)).forEach((m) => this.signs.arc(m, 1.2, 2.4, 0, Math.PI * 2, 0xff3b30, 1, 0.12));
      arena.minedPlates().filter((plate) => this.isNear(plate)).forEach((plate) => this.signs.arc(plate, 2, 4, 0, Math.PI * 2, 0xff3b30, 1, 0.16));
    }
    this.draw('gifts', arena.gifts, (g) => {
      const mesh = this.add(this.stage.scenery('gift'), g);
      if (g.rare) { mesh.material = this.stage.material({ defines: mesh.material.defines, color: 0xffc445, side: THREE.DoubleSide }); mesh.userData.own = [mesh.material]; }
      return { mesh };
    }, ({ mesh }, g) => {
      const left = arena.giftHeight(g), swing = Math.sin(left * 14) * left;
      mesh.position.set((g.x + swing * 16) / UNIT, left * 7 + this.groundAt(g), g.y / UNIT);
      mesh.rotation.z = swing * 0.25;
    });

    this.draw('bones', arena.bones(), (at) => { const mesh = this.add(this.stage.scenery('bones'), at); mesh.rotation.y = at.turn; return { mesh }; });
    this.draw('nests', arena.nests.filter((n) => n.hanging), (n) => ({ mesh: this.add(this.stage.scenery('nest'), { x: n.x, y: n.y + 34 }, 1.9, this.groundAt(n.tree)) }), ({ mesh }, n) => { mesh.rotation.z = Math.sin(now / 700 + n.x) * 0.12; });
    this.draw('swarms', arena.swarms, () => ({}), (parts, w) => { if (this.isNear(w)) this.motes.burst('jacker', w, 3, 1, 0.5); });
    const perch = ({ x, y }) => ({ x: x / UNIT, y: 2.5 + this.groundAt({ x, y }), z: (y + 26) / UNIT });
    this.draw('roosts', arena.roosting(), (roost) => {
      const mesh = this.add(this.stage.scenery(roost.tree.art.startsWith('pine') ? 'roost1' : 'roost0'), roost);
      mesh.scale.setScalar(roost.tree.scale);
      return { mesh };
    }, ({ mesh }, roost) => { mesh.visible = this.isNear(roost) && !this.lens.clears(roost.tree); });
    this.draw('jays', arena.jays, (jay) => {
      const mesh = this.add(this.stage.scenery('mockingjay'), jay);
      mesh.position.copy(perch(jay));
      mesh.userData.perch = jay.x;
      return { mesh };
    }, ({ mesh }, jay) => {
      if (mesh.userData.perch === jay.x) return;
      const to = perch(jay);
      mesh.userData.perch = jay.x;
      mesh.rotation.y = Math.atan2(to.x - mesh.position.x, to.z - mesh.position.z);
      arena.tweens.add({ targets: mesh.position, x: to.x, z: to.z, duration: 1100, ease: 'Sine.inOut' });
      arena.tweens.chain({ targets: mesh.position, tweens: [{ y: 5, duration: 550, ease: 'Sine.out' }, { y: to.y, duration: 550, ease: 'Sine.in' }] });
    });

    arena.blood.filter((d) => this.isNear(d)).forEach((d) => {
      const alpha = clamp(Math.min(1 - ((now - d.at) / CFG.BLOOD_MS) ** 3, (d.until - now) / CFG.WASH_MS), 0, 1) * 0.8;
      this.floor.spot(d, 8, 6, d.x, 0x7a1414, alpha);
      this.floor.spot({ x: d.x + Math.cos(d.y) * 10, y: d.y + Math.sin(d.y) * 10 }, 3.5, 3, 0, 0x7a1414, alpha);
    });
    arena.tracks.filter((d) => this.isNear(d)).forEach((d) => {
      // a left and a right foot, sole and heel, pressed into the mud, with a pale edge pushed up round them
      const alpha = arena.trackStrength(d), cos = Math.cos(d.angle), sin = Math.sin(d.angle), at = (on, side) => ({ x: d.x + cos * on - sin * side, y: d.y + sin * on + cos * side });
      [[0xdecba0, 0.6, 1.5], [0x1c1209, 0.9, 0]].forEach(([color, strength, edge]) => [[11, 5.5], [-11, -5.5]].forEach(([on, side]) => {
        this.prints.spot(at(on + 2.5, side), 5.6 + edge, 3.5 + edge, d.angle, color, alpha * strength);
        this.prints.spot(at(on - 5.5, side), 2.7 + edge, 2.7 + edge, d.angle, color, alpha * strength);
      }));
    });
  }

  // ----- tributes, animals and arrows -----
  drawFigures(dt) {
    const { arena } = this;
    this.drawBodies();
    this.draw('people', arena.aliveTributes(), (t) => this.makePerson(t), (parts, t) => this.drawPerson(parts, t, dt));
    this.draw('animals', arena.aliveAnimals(), (a) => ({ figure: this.add(new Beast(this.stage, a.kind).root, a) }), ({ figure }, a) => this.drawAnimal(figure.userData.figure, a, dt));
    this.draw('arrows', arena.arrowGroup.getChildren(), ({ looks }) => ({ mesh: this.add(this.stage.mesh(gear(looks)), { x: 0, y: 0 }) }), ({ mesh }, o) => {
      mesh.userData.height = mesh.userData.height ?? this.groundAt(o.from || o);
      mesh.userData.height += (this.groundAt(o) - mesh.userData.height) * 0.2;
      mesh.position.set(o.x / UNIT, 0.95 + mesh.userData.height, o.y / UNIT);
      mesh.rotation.y = Math.PI / 2 - o.rotation;
      if (o.thrown === 'net') { mesh.scale.y = 0.3; mesh.rotation.y += this.spinOf(o); } else mesh.rotation.x = this.spinOf(o);
    });
    this.draw('nets', this.heldBy('net'), () => ({ mesh: this.add(this.stage.mesh(gear('netOpen')), { x: 0, y: 0 }) }), ({ mesh }, who) => {
      const [wide, high] = who.isAnimal ? [1.5, 0.6] : [1, 1], tug = 0.05 * Math.sin(arena.time.now / 70); // they struggle
      mesh.position.set(who.x / UNIT, this.groundAt(who), who.y / UNIT);
      mesh.scale.set(wide + tug, high - tug, wide + tug);
    });
    this.draw('pins', this.heldBy('arrow'), () => ({ mesh: this.add(this.stage.mesh(gear('arrow')), { x: 0, y: 0 }) }), ({ mesh }, who) => {
      mesh.position.set(who.x / UNIT + 0.1, this.groundAt(who) + 0.28, who.y / UNIT + 0.12);
      mesh.rotation.set(1.1, 0.6, 0);
    });
  }
  makePerson(t) {
    const parts = { figure: this.add(new Person(this.stage, t.info).root, t) };
    if (!t.isPlayer) parts.label = this.makeLabel(t, 16).setAlpha(0);
    return parts;
  }
  drawPerson({ figure: root, label }, t, dt) {
    const { arena, floor, signs } = this, now = arena.time.now, figure = root.userData.figure, unseen = arena.isUnseen(t), speed = t.body.velocity.length();
    const perch = this.moveFigure(t, dt);
    figure.shown += ((unseen ? 0 : 1) - figure.shown) * 0.15;
    root.visible = this.isNear(t, this.sight) && figure.shown > 0.02;
    figure.material.opacity = figure.shown;
    figure.material.color.set(t.paint > 0 ? 0x86985f : 0xffffff);
    if (t.guarding) this.drawGuard(t);
    if (now < t.riposteUntil) signs.arc(t, 28, 3, 0, Math.PI * 2, 0xffd166, 0.4 + 0.4 * Math.sin(now / 50)); // their chance to strike back
    if (t.isPlayer) {
      if (t.move || t.charging) this.drawWindup(t, 0xffe9b0);
      if (t.charging) this.drawCharge(t);
      if (t.glassing && !this.magnifies) {
        const { from, to, r } = this.searched(t);
        signs.band(t, 0, r, from, to, 0xfff6d0, 0.1);
        signs.arc(t, r, 2, from, to, 0xfff6d0, 0.35);
      }
      if (!perch.perched) floor.arc(t, 17, 2, 0, Math.PI * 2, 0xffd166, 0.7);
      this.drawStamina(t);
      this.drawEyeing(t);
    } else {
      if (isThreat(arena, t)) this.drawWindup(t, blowColor(t));
      if (this.isPickedOut(t)) signs.arc(perch, 20, 2.5, 0, Math.PI * 2, 0xffffff, 0.9, 0.06 + perch.perched * PERCH);
      const at = this.toScreen(perch, perch.lift + 1.75);
      figure.named += ((arena.knowsName(t) ? 1 : 0) - figure.named) * 0.15;
      recolor(label.setPosition(at.x, at.y).setAlpha(figure.named * this.stage.clearness(t)).setVisible(root.visible || !!t.up), this.labelColor(t));
    }
    if (!root.visible) return;
    figure.pose({
      ...perch, dt, now: this.now, armor: arena.carries(t, 'armor'), goggles: arena.seesInDark(t), speed: speed > CFG.STRIDE ? speed / UNIT : 0, backward: Math.cos(t.body.velocity.angle() - t.rotation) < -0.3,
      weapon: artOf(t.weapon), ...this.blowPose(t), staggered: arena.isStaggered(t),
      guarding: t.guarding, asleep: t.asleep, down: !!t.down, lying: t.lying, slope: t.lying || t.down ? this.slopeUnder(t) : 0, kneeling: arena.isKneeling(t), using: arena.usingNow(t), pressing: t.pressing, up: !!t.up, winded: t.winded, dodging: now < t.dodgeUntil,
      roll: arena.isRolling(t) && { progress: arena.dodgeProgress(t), towards: t.dodgeAngle - t.rotation },
      sneaking: t.isPlayer && t.sneaking, // a rival's gives nothing away
      startled: this.startle(t),
      limping: arena.isLame(t) || t.hp < CFG.HURT_LOOK, wading: arena.isWading(t), swimming: t.swims,
    });

    this.drawTrail(figure, unseen, dt);
    if (unseen) return;
    if (arena.hasFlame(t)) this.burnBranch(t, figure, dt);
    if (perch.climbing && Math.random() < dt * 9) this.motes.burst(perch.tree ? 'leaf' : 'dust', perch, 1, perch.tree ? 1.9 : perch.lift, perch.tree ? 0.6 : 0.2);
    if (speed > CFG.STRIDE && now > (figure.dustAt || 0)) {
      figure.dustAt = now + 280;
      if (arena.isWading(t)) this.motes.burst('splash', t, 4, 0.2, 0.3); else this.before(t, -6, 'dust', 1, 0.1);
    }
    if (now <= (figure.breathAt || 0)) return;
    if (arena.breathShows(t) && !t.winded) { figure.breathAt = now + 1300; this.before(t, 14, 'breath', 2, 1.4); }
    if (t.isPlayer) return;
    if (t.winded) { figure.breathAt = now + 420; this.before(t, 14, 'breath', 3, 1.4); }
    else if (t.asleep && dist(t, arena.player) < 300) { figure.breathAt = now + 1700; this.before(t, 12, 'breath', 1, 0.4); }
  }
  // Fire at the end of their branch.
  burnBranch(t, figure, dt) {
    const edge = Math.random() < dt * 30 && figure.edge();
    if (edge) this.motes.burst('ember', { x: edge[1].x * UNIT, y: edge[1].z * UNIT }, 1, edge[1].y - this.groundAt(t), 0.05);
  }
  // How steeply the ground rises the way they face, for someone lying on it.
  slopeUnder({ x, y, rotation }) {
    const at = (px) => this.groundAt({ x: x + Math.cos(rotation) * px, y: y + Math.sin(rotation) * px }), reach = UNIT * 0.6;
    return Math.atan2(at(reach) - at(-reach), 1.2);
  }
  // The air a blade has just cut through.
  drawTrail(figure, unseen, dt) {
    const trail = (figure.trail = (figure.trail || []).filter((edge) => (edge.age += dt) < TRAIL_SECONDS)), { swing } = figure;
    const edge = swing.cutting && !(swing.stop > 0) && figure.edge();
    if (edge) trail.push({ from: edge[0], to: edge[1], age: 0 });
    if (unseen || trail.length < 2) return;
    // a smooth curve through where it was in each frame
    const [from, to] = ['from', 'to'].map((end) => new THREE.CatmullRomCurve3(trail.map((e) => e[end]))), steps = (trail.length - 1) * 4;
    this.signs.sweep(Array.from({ length: steps + 1 }, (_, i) => {
      const at = i / steps, age = trail[Math.min(trail.length - 1, Math.round(at * (trail.length - 1)))].age;
      return { from: from.getPoint(at), to: to.getPoint(at), alpha: (0.6 + 0.3 * swing.power) * (1 - age / TRAIL_SECONDS) * at };
    }), swing.power > 0.5 ? 0xffe2a0 : 0xffffff);
  }
  // At eye level a crowd stands in one line. Of names that would run together only the nearest shows, and none over the HUD's words.
  spaceNames() {
    const { arena } = this, taken = HudScene.taken(arena).map((box) => new Phaser.Geom.Rectangle(...box));
    const named = [...(this.drawings.people || []), ...(this.drawings.bodies || [])].filter(([, { label }]) => label && label.visible && label.alpha > 0.01);
    named.sort(([a], [b]) => dist(a, arena.player) - dist(b, arena.player)).forEach(([, { label }]) => {
      const box = label.getBounds();
      if (taken.some((other) => Phaser.Geom.Rectangle.Overlaps(other, box))) label.setVisible(false); else taken.push(box);
    });
  }
  // The dead lie where they fell, and are drawn up into the hovercraft.
  drawBodies() {
    const { arena } = this;
    this.draw('bodies', arena.bodies, (b) => this.fall(this.makePerson(b.who)), ({ figure: root, label }, b) => {
      const { up } = this.visitOf(b), { figure } = root.userData;
      figure.place({ ...b, rotation: b.who.rotation }, up * HOVER);
      root.visible = this.isNear(b) && up < 1;
      if (!label) return;
      const at = this.toScreen(b, 0.9);
      figure.named += ((arena.knowsBody(b) && !up ? 1 : 0) - figure.named) * 0.15;
      label.setPosition(at.x, at.y).setAlpha(figure.named * this.stage.clearness(b)).setVisible(root.visible);
    });
    this.draw('hovercraft', arena.bodies.filter((b) => arena.liftOf(b) >= 0), (b) => ({ craft: this.add(this.stage.scenery('hovercraft'), b), claw: this.add(this.stage.scenery('claw'), b) }), ({ craft, claw }, b) => {
      const { away, up } = this.visitOf(b), hanging = Math.abs(away) < 0.01;
      craft.position.set(b.x / UNIT + away * 26, HOVER + 0.6 + Math.abs(away) * 3, b.y / UNIT - away * 8);
      claw.visible = hanging;
      if (hanging) { claw.position.set(b.x / UNIT, up * HOVER + 0.3, b.y / UNIT); claw.scale.set(1, HOVER * (1 - up) + 0.3, 1); }
    });
  }
  fall(parts) {
    const { figure } = parts.figure.userData, { lean, material } = figure, { tweens } = this.arena;
    figure.hold(null, false);
    material.opacity = 1;
    material.color.set(0xb9b4bd);
    tweens.add({ targets: lean.rotation, x: -Math.PI / 2, duration: 380, ease: 'Quad.in' });
    tweens.add({ targets: lean.position, y: 0.17, z: 0.75, duration: 380, ease: 'Quad.in' });
    return parts;
  }
  // What E would take, and how far you've got with pulling it free.
  drawEyeing(p) {
    const { action, eyeing } = p, item = this.arena.isPulling(p) ? action.pulling : eyeing;
    if (!item) return;
    this.signs.arc(item, 17, 2, 0, Math.PI * 2, 0xffd166, 0.75);
    if (item === (action && action.pulling)) this.signs.arc(p, 28, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(action.time / action.seconds, 0, 1), 0xffd166, 0.95);
  }
  // an arc around you while you're anything but fresh
  drawStamina(p) {
    if (p.stamina >= 100) return;
    this.floor.arc(p, 22, 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100), p.winded ? 0xe5484d : p.stamina < 35 ? 0xe8943a : 0x9fd68a, 0.95);
  }
  // a raised guard is a pale arc on the side it covers, bright while it would parry
  drawGuard(t) {
    const parrying = t.isPlayer && this.arena.time.now < t.parryUntil;
    this.signs.arc(t, 24, parrying ? 5 : 3.5, t.rotation - CFG.GUARD_ARC, t.rotation + CFG.GUARD_ARC, parrying ? 0xffd166 : 0xdfe8ee, 0.85);
  }
  // The warning before a blow: the area it will hit fills in, in the colour of the answer it needs (see blowColor). The faint part only grazes.
  drawWindup(t, color) {
    const { arena, signs } = this, w = arena.blowOf(t), progress = arena.windupDone(t);
    if (w.ranged) {
      const at = (r) => ({ x: t.x + Math.cos(t.rotation) * r, y: t.y + Math.sin(t.rotation) * r });
      signs.line(at(24), at(Math.min(w.range, 420)), 1.5 + progress * 2, color, 0.2 + progress * 0.5);
      return;
    }
    const near = w.tooClose || 0, band = (r0, r1, alpha) => signs.band(t, r0, r1, t.rotation - w.arc, t.rotation + w.arc, color, alpha);
    band(0, w.range + SWING_RIM, 0.2);
    band(near, near + (w.range - near) * progress, 0.34);
  }
  // The light on a Brindle's collar.
  drawCollar(figure, a) {
    if (!figure.collar) {
      figure.collar = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.stage.veil(new THREE.MeshBasicMaterial({ color: 0xff2a20, toneMapped: false })));
      figure.collar.position.set(0, 1.24, 0.6);
      figure.lean.add(figure.collar);
      figure.root.userData.own.push(figure.collar.geometry, figure.collar.material);
    }
    figure.collar.scale.setScalar(1 + 1.4 * this.arena.collarOf(a).flare);
  }
  // An arc round you that fills as a blow charges. The HUD marks whoever it's meant for.
  drawCharge(p) {
    const charge = this.arena.chargeOf(p);
    if (charge) this.signs.arc(p, 28, 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge, charge < 1 ? 0xffd166 : 0xff8a3c, 0.95);
  }
  drawAnimal(figure, a, dt) {
    const now = this.arena.time.now, { pounce } = a.def;
    figure.root.visible = this.isNear(a, this.sight);
    figure.pose({ x: a.x, y: a.y, rotation: a.rotation, dt, now: this.now, speed: a.body.velocity.length() / UNIT, lift: this.groundAt(a) + this.hopOf(a), hopping: !!a.leap && !a.leap.down, crouching: a.crouchUntil > now || (!!a.leap && !!a.leap.down), pawing: a.mode === 'warn' });
    if (a.keeps) this.drawCollar(figure, a);
    if (a.mode === 'warn' && Math.random() < 0.12) this.motes.burst('dust', { x: a.x + Math.cos(a.rotation) * 12, y: a.y + Math.sin(a.rotation) * 12 }, 1, 0.1);
    if (a.crouchUntil <= now) return;
    // the ground they're about to cross
    const length = (pounce.speed * pounce.ms) / 1000, part = 1 - (a.crouchUntil - now) / pounce.crouch;
    const line = (to, alpha) => this.signs.line(a, { x: a.x + Math.cos(a.rotation) * to, y: a.y + Math.sin(a.rotation) * to }, pounce.reach, 0xff5a4f, alpha);
    line(length, 0.16);
    line(length * part, 0.26);
  }

  // Lays something flat over the hills beneath it.
  overHills(geometry, { x, y }) {
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) { const up = this.hillAt({ x: x + at.getX(i) * UNIT, y: y + at.getZ(i) * UNIT }); at.setY(i, up + Math.min(0.06, up)); }
    return geometry;
  }

  // ----- fire and poison closing in -----
  drawHazards(dt) {
    const { arena, stage } = this;
    // Only the picture changes as it sweeps in. A new material each frame would be a new shader each frame, which can crash the browser's graphics.
    this.draw('hazards', arena.takenZones(), (z) => {
      const picture = new HazardPicture(arena, z), { x, y, width, height } = picture, across = (width * HAZARD_DOT) / UNIT, down = (height * HAZARD_DOT) / UNIT;
      const map = new THREE.DataTexture(picture.data, width, height), geometry = this.overHills(new THREE.PlaneGeometry(across, down, Math.ceil(across * 1.5), Math.ceil(down * 1.5)).scale(1, -1, 1).rotateX(-Math.PI / 2).translate(across / 2, 0, down / 2), { x, y });
      Object.assign(map, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const mesh = this.add(new THREE.Mesh(geometry, stage.veil(new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))), { x, y }, 0.02, 0);
      mesh.userData = { picture, own: [geometry, mesh.material, map] };
      return { mesh };
    }, ({ mesh }) => { if (mesh.userData.picture.update()) mesh.material.map.needsUpdate = true; });
    if (arena.charge) { // the air sparks where lightning is about to strike, and a ring closes in on it
      const at = arena.charge.on, left = clamp((arena.charge.at - arena.time.now) / CFG.CRACKLE_MS, 0, 1);
      if (this.isNear(at)) { this.signs.arc(at, CFG.BOLT_KILLS + (CFG.BOLT_REACH - CFG.BOLT_KILLS) * left, 3, 0, Math.PI * 2, 0xcfe0ff, 0.8); if (Math.random() < 0.6) this.motes.burst('charge', at, 2, 0.7, 0.7); }
    }
    // flames, fog and the first smoke, only where the camera is looking
    for (let i = 0; i < dt * 600; i++) {
      const spot = { x: (this.focus.x + (Math.random() - 0.5) * 30) * UNIT, y: (this.focus.z - 2 + (Math.random() - 0.5) * 24) * UNIT }, z = arena.doomedAt(spot);
      if (!z || HAZARDS[z.kind].trodden) continue;
      if (z.kind === 'fire' && arena.hazardAt(spot)) this.motes.burst('blaze', spot, 2, 0.3, 0.4);
      else if (i % 7 === 0) this.motes.burst({ fire: 'smoke', poison: 'fog', frost: 'mist' }[z.kind], spot, 1, z.kind === 'fire' ? 0.3 : 0.9, 0.4);
    }
  }

  // ----- moments -----
  mark(ms, paint) { this.fleeting.push({ ms, paint, age: 0 }); }
  // A few motes just in front of someone.
  before(who, px, kind, n, up = 0.9) { this.motes.burst(kind, { x: who.x + Math.cos(who.rotation) * px, y: who.y + Math.sin(who.rotation) * px }, n, up); }
  figureOf(who) { const parts = this.drawings[this.layerOf(who)].get(who); return parts && parts.figure.userData.figure; }
  flash(who, color) {
    const figure = this.figureOf(who);
    if (!figure) return;
    const { emissive } = figure.material, { tweens } = this.arena;
    tweens.killTweensOf(emissive.set(color).multiplyScalar(0.55));
    tweens.add({ targets: emissive, r: 0, g: 0, b: 0, duration: 200, ease: 'Quad.out' });
  }
  // `power` is how far a blow was charged, from 0 to 1.
  strike(who, power = 0, w = who.isAnimal ? null : this.arena.stats(who)) {
    const figure = this.figureOf(who);
    if (figure) figure.strike(w && strokeFor(w, who.weapon), power);
  }

  // Birds break from the rim, away from the zone about to close, over this spot.
  birdsScattered(near) {
    const inward = Math.atan2(CENTER - near.y, CENTER - near.x), along = (at, r) => ({ x: at.x + Math.cos(inward) * r, y: at.y + Math.sin(inward) * r });
    for (let i = 0; i < 4; i++) {
      const side = (Math.random() - 0.5) * 420, from = along({ x: near.x - Math.sin(inward) * side, y: near.y + Math.cos(inward) * side }, -380 - Math.random() * 120), to = along(from, 1000);
      this.flyBird(from, to, 3, 3, 2600, i * 90);
    }
  }
  // A flock bursts out of its tree, every way at once.
  flockRose(roost) {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + Math.random() * 0.5, at = (r) => ({ x: roost.x + Math.cos(a) * r, y: roost.y + Math.sin(a) * r });
      this.flyBird(at(18), at(520 + Math.random() * 260), 2.2, 6, 1700, i * 35);
    }
  }
  flyBird(from, to, up, upTo, ms, delay) {
    const { tweens } = this.arena, bird = this.add(this.stage.scenery('bird'), from, up + Math.random());
    bird.rotation.y = Math.PI / 2 - Phaser.Math.Angle.Between(from.x, from.y, to.x, to.y);
    bird.scale.setScalar(1.7);
    tweens.add({ targets: bird.scale, y: -1.2, duration: 110 + Math.random() * 40, yoyo: true, repeat: 16 });
    tweens.add({ targets: bird.position, x: to.x / UNIT, y: upTo + Math.random(), z: to.y / UNIT, duration: ms + Math.random() * 700, delay, onComplete: () => { tweens.killTweensOf(bird.scale); this.remove(bird); } });
  }
  // You heard something, this way: a ripple beside you.
  heard(angle, loud, { color = 0xf2e6c9, ms = 650 } = {}) {
    const { x, y } = this.arena.player;
    this.mark(ms, (k) => [0, 1, 2].forEach((i) => this.signs.arc({ x, y }, (50 + i * 8) * (1 + k * 0.12), 3 - i * 0.7, angle - 0.26, angle + 0.26, color, (0.35 + 0.5 * loud) * (1 - i * 0.28) * (1 - k * k))));
  }
  jayCalled(jay) { this.arena.tweens.add({ targets: this.drawingOf('jays', jay).mesh.scale, x: 1.4, y: 1.4, z: 1.4, duration: 160, yoyo: true, repeat: 2 }); }
  picked(bush) { this.motes.burst('leaf', bush, 6, 0.6, 0.4); this.landIn = 0; }
  // Someone working at something: chips fly between them.
  chipped(who, at, n = 2) { this.motes.burst('chip', { x: (who.x + at.x) / 2, y: (who.y + at.y) / 2 }, n, 0.8); }
  worked(who, at) { this.strike(who); this.chipped(who, at, 3); }
  gathered(source) { if (source.canopy) this.motes.burst('leaf', source, 9, 2, 1); this.landIn = 0; }
  snareSprung(at) { this.motes.burst('dust', at, 5, 0.1); }
  blasted(at) {
    this.motes.burst('blaze', at, 40, 0.3, 1.2);
    this.motes.burst('puff', at, 30, 0.3, 1);
    this.motes.burst('smoke', at, 10, 1, 0.6);
    this.mark(320, (k) => this.signs.arc(at, 10 + CFG.MINE_BLAST * k, 14 * (1 - k) + 1, 0, Math.PI * 2, 0xffd9a0, 0.8 * (1 - k)));
    if (dist(at, this.arena.player) < CFG.MINE_HEARD) this.shake(320, 0.2);
  }
  lightningStruck(at) {
    this.flashed = { at: this.now, by: this.isNear(at, this.sight) ? 1 : 0.35 };
    if (!this.isNear(at, this.sight)) return;
    const path = this.jagged(), tall = 16, wide = 0.09, corners = [], faces = [];
    path.forEach(({ up, aside }, i) => {
      [[wide, 0], [-wide, 0], [0, wide], [0, -wide]].forEach(([dx, dz]) => corners.push(up * 3 + aside * 0.7 + dx, up * tall, dz));
      if (i) [[0, 1], [2, 3]].forEach(([a, b]) => { const was = i * 4 - 4, is = i * 4; faces.push(was + a, was + b, is + a, is + a, was + b, is + b); });
    });
    const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)).setIndex(faces), light = new THREE.MeshBasicMaterial({ color: '#e6eeff', transparent: true, side: THREE.DoubleSide, toneMapped: false });
    const bolt = this.add(new THREE.Mesh(shape, light), at);
    bolt.userData.own = [shape, light];
    this.arena.tweens.add({ targets: light, opacity: 0, duration: 380, ease: 'Quad.in', onComplete: () => this.remove(bolt) });
    this.motes.burst('hit', at, 26, 0.4, 0.3);
    this.motes.burst('puff', at, 14, 0.2, 0.4);
    this.shake(220, 0.14);
  }
  nestFell(at) { this.motes.burst('puff', at, 6, 0.8); }
  shelterBuilt(at) { this.motes.burst('puff', at, 10, 0.4, 0.8); }
  rustled(at) { this.motes.burst('leaf', at, 3, 1); }
  climbed(at) { this.motes.burst('leaf', at, 5, 1.6, 0.5); }
  splashed(at) { this.motes.burst('splash', at, 26, 0.2, 0.5); }
  leapt(at) { this.motes.burst('dust', at, 5, 0.1, 0.2); }
  landed(at) { this.motes.burst('puff', at, 7, 0.1, 0.4); if (at.isPlayer) this.shake(110, 0.06); }
  dodged(at) { this.motes.burst('dust', at, 7, 0.1, 0.3); }
  arrowLanded(at) { this.motes.burst('dust', at, 3, 0.3); }
  drank(p) { this.before(p, 10, 'splash', 2, 0.3); }

  // ----- blows -----
  swung(a, w) {
    this.strike(a, w.power || 0, w);
    if (w.ranged) return;
    const { x, y, rotation } = a, height = 0.85;
    const ahead = (r) => ({ x: x + Math.cos(rotation) * r, y: y + Math.sin(rotation) * r });
    this.mark(180, (k) => { // how far it reached. The blade's own trail shows how it went (drawTrail)
      if (isThrust(w)) this.signs.line(ahead(30), ahead(w.range + 4), 3, 0xffffff, 0.45 * (1 - k), height);
      else this.signs.arc({ x, y }, w.range - 4, 2, rotation - w.arc * 0.75, rotation + w.arc * 0.75, 0xffffff, 0.3 * (1 - k), height);
    });
  }
  pounced(animal) { this.strike(animal); }
  // A blow lands. `hit` is how (see judgeHit and defend).
  struck(t, src, hit = {}) {
    const figure = this.figureOf(t), striker = src && this.figureOf(src);
    if (!hit.parried && !hit.blocked && !hit.broken) this.flash(t, 0xff5050);
    if (!src || !figure) return;
    const { angle, stopped, weight, cuts, felt, at } = this.impactOf(t, src, hit, striker && striker.swing), up = t.isAnimal ? 0.5 : 0.95;
    figure.knock.push(angle - t.rotation, weight * KNOCK);
    if (!stopped) {
      this.motes.burst('impact', at, 1, up, 0);
      this.motes.burst(hit.graze ? 'graze' : 'hit', at, hit.graze ? 5 : 7, up);
      if (cuts) this.motes.burst('blood', at, Math.round(9 + weight * 5), up, 0.05, angle);
    }
    if (t.isPlayer && !hit.parried) this.shake(110, 0.05 + 0.04 * weight);
    else if (felt) this.shake(70, 0.02 + 0.02 * weight); // you feel your own blows land
  }
  defended(t, hit) { this.before(t, 18, hit.parried ? 'parry' : 'graze', hit.parried ? 14 : 8, 0.9); if (hit.parried || hit.blocked) this.motes.burst('impact', { x: t.x + Math.cos(t.rotation) * 16, y: t.y + Math.sin(t.rotation) * 16 }, 1, 0.95, 0); }
  stung(t) { this.flash(t, 0xffe08a); }
  // Words that rise from someone and fade.
  word(t, text, color) {
    const at = { x: t.x, y: t.y }, up = this.groundAt(t), words = this.arena.add.text(0, 0, text, { fontFamily: UI.sans, fontSize: '18px', fontStyle: 'bold', color, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(1), rise = { k: 0 };
    const place = () => { const spot = this.toScreen(at, up + 2 + rise.k * 1.3); words.setPosition(spot.x, spot.y).setAlpha((1 - rise.k) * this.stage.clearness(at)); };
    place();
    this.arena.tweens.add({ targets: rise, k: 1, duration: 900, ease: 'Quad.in', onUpdate: place, onComplete: () => words.destroy() });
  }
  died(who) {
    this.motes.burst('puff', who, who.isAnimal ? 10 : 18, 0.4, 0.4);
    if (this.layToRest(who)) return;
    const drawn = this.drawings[this.layerOf(who)], parts = drawn.get(who);
    if (!parts) return;
    drawn.delete(who); // they fall, and fade away
    if (parts.label) this.remove(parts.label);
    const { root, lean, material } = parts.figure.userData.figure, { tweens } = this.arena;
    tweens.add({ targets: lean.rotation, [who.isAnimal ? 'z' : 'x']: -Math.PI / 2, duration: 380, ease: 'Quad.in' });
    tweens.add({ targets: lean.position, y: 0.15, duration: 380, ease: 'Quad.in' });
    tweens.add({ targets: material, opacity: 0, delay: 450, duration: 550, onComplete: () => this.remove(root) });
  }
  cannonFired() { this.shake(250, 0.12); }
  dawned() { this.camera.fadeIn(900, 5, 8, 24); }
}
