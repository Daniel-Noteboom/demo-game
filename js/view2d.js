// Draws the arena in 2D (docs/adr/0004-one-game-two-views.md). The rules never draw: each frame this reads the arena's state,
// and for what is over in a moment they call it by what happened (picked, struck, died...).
// It is also where the rules ask what is on screen and where the pointer aims, since both depend on the camera.
const PAINTED = 0x8fa36b; // someone in camouflage paint
class View2D extends View {
  constructor(arena) {
    super(arena);
    this.controls = new PointerControls(arena, this);
    this.add = arena.add;
    this.tweens = arena.tweens;
    this.motions = new WeakMap(); // see motionOf
    this.ground = this.add.image(LAND.from, LAND.from, 'ground').setOrigin(0).setDepth(0);
    if (!arena.indoors) this.add.tileSprite(LAND.from, LAND.from, LAND.size, LAND.size, 'grain').setOrigin(0).setDepth(0).setTileScale(0.5).setAlpha(0.8);
    this.clouds = this.add.tileSprite(LAND.from, LAND.from, LAND.size, LAND.size, 'clouds').setOrigin(0).setDepth(25).setTileScale(2.6);
    this.drawPonds();
    if (arena.lake) this.drawBeams(arena.lake);
    this.drawLandmarks();
    this.setupHazards();
    this.setupEffects();
    this.camera.setBounds(LAND.from, LAND.from, LAND.size, LAND.size).startFollow(arena.player, true, 0.1, 0.1);
    this.camera.setZoom(CFG.ZOOM * DOTS).fadeIn(600, 0, 0, 0);
    this.update(0);
  }
  cutTo(facing) { super.cutTo(facing); this.camera.centerOn(this.arena.player.x, this.arena.player.y); }

  update(dt) {
    this.driftWater(dt);
    if (this.arena.over) return;
    this.moveCamera();
    this.moveSun();
    this.drawLand();
    this.drawThings();
    this.drawFigures(dt);
    this.drawHazards();
  }

  // ----- the camera -----
  // Where in the arena the pointer is.
  aim() {
    const pointer = this.arena.input.activePointer;
    pointer.updateWorldPoint(this.camera);
    return { x: pointer.worldX, y: pointer.worldY };
  }
  shows({ x, y }) { return this.camera.worldView.contains(x, y); }
  // For the HUD: where a spot in the arena is on screen, and how many screen pixels to one of the arena's.
  toScreen({ x, y }) { const { worldView } = this.camera, zoom = this.scale; return { x: (x - worldView.x) * zoom, y: (y - worldView.y) * zoom }; }
  get scale() { return this.camera.zoom / DOTS; }
  moveCamera() {
    const { arena, camera } = this, zoom = (CFG.ZOOM / arena.farther(arena.player)) * DOTS; // high ground: you see farther
    const p = arena.player, at = this.lookingAt();
    camera.setFollowOffset(p.x - at.x, p.y - at.y);
    if (Math.abs(camera.zoom - zoom) > 0.001) camera.setZoom(camera.zoom + (zoom - camera.zoom) * 0.03);
    camera.setRotation(arena.isEnvenomed(arena.player) ? Math.sin(arena.time.now / 420) * CFG.VENOM_SWAY : 0); // your head swims
  }

  // ----- drawings -----
  remove(part) { this.tweens.killTweensOf(part); part.destroy(); }
  fade(sprite, alpha) { sprite.alpha += (alpha - sprite.alpha) * 0.15; }

  // ----- sun and shadows -----
  // Shadows are the thing's own outline, thrown away from the sun: longer and fainter towards evening. `height` is in px.
  moveSun() {
    const { arena } = this, hour = clamp(arena.elapsed / CFG.DAY_SECONDS, 0, 1), low = clamp((hour - 0.5) / 0.4, 0, 1), dull = Math.max(arena.weather('rain'), arena.haze(), arena.weather('wind'), 0.6 * arena.weather('snow'));
    this.sun = { x: 0.62 + low * 0.75, y: 0.72 + low * 0.2, alpha: (0.36 - low * 0.12) * (1 - 0.6 * dull) };
    this.clouds.setAlpha(0.28 * (1 - low) * (1 - dull));
    this.clouds.tilePositionX = -arena.time.now * 0.004;
    this.clouds.tilePositionY = -arena.time.now * 0.0015;
  }
  shadowOf(sprite, depth) { return this.add.image(sprite.x, sprite.y, sprite.texture.key, sprite.frame.name).setOrigin(sprite.originX, sprite.originY).setTintFill(0x0a1408).setDepth(depth); }
  castShadow(shadow, sprite, { x, y }, height, alpha = 1) {
    shadow.setPosition(x + this.sun.x * height, y + this.sun.y * height).setRotation(sprite.rotation).setScale(sprite.scaleX, sprite.scaleY).setFlipX(sprite.flipX).setAlpha(this.sun.alpha * alpha);
    if (shadow.frame !== sprite.frame) shadow.setTexture(sprite.texture.key, sprite.frame.name);
  }

  // ----- the land -----
  // Slowly drifting ripples, clipped to each pond, the lake and the river
  drawPonds() {
    const { ponds, lake, river, shallows, dial, beds } = this.arena, put = (drawn) => { this.water.push(drawn); return drawn; };
    const arm = (banks) => {
      const xs = banks.map((p) => p.x), ys = banks.map((p) => p.y), [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return { x: (left + right) / 2, y: (top + bottom) / 2, rx: (right - left) / 2, ry: (bottom - top) / 2, banks };
    };
    this.water = []; // all it takes to draw it
    this.pools = []; // those that fill and drain
    const waters = [...ponds, ...(lake && !lake.frozen ? [{ ...lake, rx: lake.outer, ry: lake.outer }] : []), ...(river ? armsOf(river) : []).map((of) => arm(riverBanks(of, river.half - 3)))];
    const round = ({ x, y }, r) => Array.from({ length: 97 }, (_, i) => ({ x: x + Math.cos((i / 48) * Math.PI) * r, y: y + Math.sin((i / 48) * Math.PI) * r }));
    const lay = (g, p, color, alpha) => (p.banks ? g.fillStyle(color, alpha).fillPoints(p.banks, true, true) : p.inner ? g.fillStyle(color, alpha).fillPoints([...round(p, p.outer - 3), ...round(p, p.inner + 3).reverse()], true, true) : g.fillStyle(color, alpha).fillEllipse(p.x, p.y, p.rx * 2 - 6, p.ry * 2 - 6)); // the lake is a ring
    this.shallows = put(this.add.graphics().setDepth(0.4).setAlpha(0));
    if (shallows) [...shallows.ponds, ...shallows.rivers.map((of) => arm(riverBanks(of)))].forEach((p) => lay(this.shallows, p, 0x6fb6bd, 1));
    this.waves = waters.flatMap((p) => {
      const shape = this.arena.make.graphics({ add: false });
      const mask = shape.createGeometryMask(), water = put(this.add.graphics().setDepth(0.5)), pool = dial && ponds.includes(p), { rx, ry } = pool ? beds.ponds[ponds.indexOf(p)] : p;
      const fill = () => {
        [shape, water].forEach((g) => g.clear());
        lay(shape, p, 0xffffff, 1);
        if (!pool) { lay(water, p, 0x2a82a2, 0.4); return; } // smooths the grain of the ground away
        [[1, 0xa9d3c4], [0.95, 0x52a9b5], [0.82, 0x3390aa], [0.6, 0x26799a], [0.35, 0x1d6788]].forEach(([k, color]) => water.fillStyle(color, 1).fillEllipse(p.x, p.y, p.rx * 2 * k, p.ry * 2 * k)); // the ground has only its bed
      };
      fill();
      if (pool) this.pools.push({ pond: p, level: p.level, fill });
      const glint = put(this.add.ellipse(p.x - rx * 0.3, p.y - ry * 0.35, rx * 0.7, ry * 0.35, 0xffffff, 0.08).setDepth(1).setMask(mask));
      this.tweens.add({ targets: glint, alpha: 0.16, scaleX: 1.15, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const ripples = (alpha, scale) => put(this.add.tileSprite(p.x, p.y, rx * 2, ry * 2, 'waves').setDepth(1).setAlpha(alpha).setMask(mask).setTileScale(scale));
      return [{ sprite: ripples(0.32, 1), vx: 7, vy: -2 }, { sprite: ripples(0.2, 1.4), vx: -5, vy: 3 }];
    });
  }
  // The water has risen or sunk overnight, or snow has fallen.
  landChanged() {
    this.ground.setTexture('ground');
    this.water.forEach((drawn) => this.remove(drawn));
    this.drawPonds();
  }
  drawBeams({ x, y, inner, outer, beams }) {
    const long = outer - inner + 20, w = (CFG.BEAM_HALF + CFG.BEAM_FLARE) * 2;
    canvasTex(this.arena, 'beam', long, w, (ctx) => drawBeam(ctx, long, w));
    beams.forEach((b) => {
      const r = (inner + outer) / 2, at = [x + Math.cos(b) * r, y + Math.sin(b) * r];
      this.add.image(at[0] + 5, at[1] + 7, 'beam').setRotation(b).setTintFill(0x06202c).setAlpha(0.35).setDepth(1.1); // its shadow on the water
      this.add.image(...at, 'beam').setRotation(b).setDepth(1.2);
    });
  }
  driftWater(dt) {
    this.pools.filter((pool) => pool.level !== pool.pond.level).forEach((pool) => { pool.level = pool.pond.level; pool.fill(); });
    this.shallows.setAlpha(0.55 * this.arena.swell());
    this.waves.forEach(({ sprite, vx, vy }) => { sprite.tilePositionX += dt * vx; sprite.tilePositionY += dt * vy; });
  }

  drawLandmarks() {
    const { cave, cache, plates } = this.arena;
    this.cave = this.add.image(cave.x, cave.y, 'cave').setDepth(21);
    this.cache = this.add.image(cache.x, cache.y, 'cache').setDepth(4);
    const tall = [[this.cave, 22], [this.cache, 9]];
    if (this.arena.indoors) GAMEMAKERS.forEach(({ x, y, look }) => [[11, look.shirt, 0], [6.5, look.skin, 2], [6.5, look.hair, -1.5]].forEach(([r, color, off]) => this.add.circle(CENTER + x, CENTER + y + off, r, color).setDepth(7.1)));
    else tall.push([this.add.image(CENTER, CENTER, 'cornucopia').setDepth(6), 34]);
    this.landmarks = tall.map(([sprite, height]) => ({ sprite, height, shadow: this.shadowOf(sprite, 2) }));
    this.crags = this.arena.crags.map((crag, i) => {
      const key = `crag${i}`, w = crag.rx * 2 + 50, h = crag.ry * 2 + 50;
      canvasTex(this.arena, key, w, h, (ctx) => drawCrag(ctx, w / 2, h / 2, crag, this.arena.soilOn(crag), i));
      const sprite = this.add.image(crag.x, crag.y, key).setDepth(1.5 + crag.tier * 0.1);
      this.landmarks.push({ sprite, height: 34, shadow: this.shadowOf(sprite, 1.45 + crag.tier * 0.1) });
      return { sprite, crag };
    });
    this.arena.hills.forEach((hill, i) => {
      canvasTex(this.arena, `hill${i}`, hill.rx * 2, hill.ry * 2, (ctx) => drawHill(ctx, hill, (at) => this.arena.riseAt(at)));
      this.add.image(hill.x, hill.y, `hill${i}`).setDepth(0.4);
    });
    plates.forEach(({ x, y }) => { // a metal launch plate under each starting spot
      this.add.circle(x, y, 20, 0x8f979c).setDepth(3).setStrokeStyle(3, 0x5b6266).setAlpha(0.95);
      this.add.circle(x, y, 13, 0xa9b1b5).setDepth(3);
    });
  }

  // What grows and stands on it. Canopies, grass and roofs fade when you're under them, so you can still see yourself.
  drawLand() {
    const { arena } = this, { player: p, cave, cache } = arena;
    this.landmarks.forEach(({ shadow, sprite, height }) => this.castShadow(shadow, sprite, sprite, height));
    this.draw('trees', arena.trees, (tr) => {
      if (tr.canopy) return this.makeTree(tr);
      const sprite = this.add.image(tr.x, tr.y, tr.art).setDepth(5).setRotation(tr.turn);
      return { sprite, shadow: this.shadowOf(sprite, 2) };
    }, ({ sprite, shadow }, tr) => {
      if (tr.canopy) {
        this.fade(sprite, dist(tr, p) < tr.r ? 0.45 : 1);
        this.raise(sprite, tr);
      }
      this.castShadow(shadow, sprite, tr, tr.canopy ? 30 : tr.wall ? 16 : 9);
      this.scorch(sprite, tr);
    });
    this.draw('grass', arena.grass, (g) => ({ sprite: this.add.image(g.x, g.y, g.art).setDepth(12).setScale(g.scale).setFlipX(g.flip) }), ({ sprite }, g) => {
      sprite.rotation = g.left > 0 ? Math.sin(arena.time.now / 800 + g.x / 90) * 0.035 : 0; // the wind
      sprite.setTexture(g.left > 0 ? g.art : 'grass_cut');
      if (g.left > 0) this.fade(sprite, dist(g, p) < g.r ? 0.55 : 1); else sprite.alpha = 1;
      this.scorch(sprite, g);
    });
    this.draw('bushes', arena.bushes, (b) => {
      const sprite = this.add.image(b.x, b.y, 'bush').setDepth(4).setRotation(b.turn);
      return { sprite, shadow: this.shadowOf(sprite, 2) };
    }, ({ sprite, shadow }, b) => {
      sprite.setTexture(b.berries <= 0 ? 'bush_empty' : b.nightlock ? 'nightlock' : 'bush');
      this.castShadow(shadow, sprite, b, 8);
      this.scorch(sprite, b);
    });
    this.draw('herbs', arena.herbs, (h) => ({ sprite: this.add.image(h.x, h.y, 'herbplant').setDepth(4) }), ({ sprite }, h) => {
      sprite.setVisible(h.left > 0);
      this.scorch(sprite, h);
    });
    this.fade(this.cave, arena.inCave(p) ? 0.45 : 1);
    this.scorch(this.cave, cave);
    this.cache.setTexture(cache.open ? 'cache_open' : 'cache');
    this.scorch(this.cache, cache);
    this.crags.forEach(({ sprite, crag }) => this.scorch(sprite, crag));
  }
  makeTree({ x, y, art, scale, turn, sway }) {
    const sprite = this.add.image(x, y, art).setDepth(20).setScale(scale).setRotation((turn / Math.PI - 1) * 0.5); // turned only a little, so they're all lit from the same side
    this.tweens.add({ targets: sprite, angle: sprite.angle + sway.by, scaleX: scale * 1.025, scaleY: scale * 1.025, duration: sway.ms, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: sway.delay });
    return { shadow: this.shadowOf(sprite, 2), trunk: this.add.image(x, y, 'trunk').setDepth(4).setScale(scale), sprite };
  }
  // What stands tall leans away from the middle of the view, as it would seen from above.
  raise(sprite, { x, y }) {
    const { worldView } = this.camera;
    sprite.setPosition(x + (x - worldView.centerX) * 0.05, y + (y - worldView.centerY) * 0.05);
  }
  // The colour things turn once fire, poison or frost has passed over them.
  scorch(sprite, { ruinedBy, frozen, tint }) {
    if (!ruinedBy && this.arena.isSnowy()) { if (!sprite.texture.key.endsWith('_white')) sprite.setTexture(this.snowed(sprite.texture.key)); return; }
    if (ruinedBy || frozen) sprite.setTint(HAZARDS[ruinedBy || 'frost'].scenery); else if (tint) sprite.setTint(tint);
  }
  // The same picture with snow on top of it, lit from the same side. Made the first time it is asked for.
  snowed(key) {
    const white = `${key}_white`, from = this.arena.textures.get(key).source[0];
    if (this.arena.textures.exists(white)) return white;
    canvasTex(this.arena, white, from.width, from.height, (ctx) => {
      const { width: w, height: h } = from, rnd = new Phaser.Math.RandomDataGenerator([white]);
      ctx.drawImage(from.image, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-atop'; // only where there is something for it to lie on
      ctx.fillStyle = 'rgba(232,240,248,0.45)'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const x = rnd.frac() * w * 0.9, y = rnd.frac() * h * 0.9, r = Math.max(w, h) * rnd.realInRange(0.05, 0.14); ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, 'rgba(250,253,255,0.85)'], [0.7, 'rgba(244,249,253,0.6)'], [1, 'rgba(240,246,252,0)']]); ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    });
    return white;
  }

  // ----- what people and animals leave, lose and build -----
  drawThings() {
    const { arena } = this, { player: p } = arena, now = arena.time.now;
    this.draw('items', arena.items, ({ kind, x, y, turn, bob }) => {
      const sprite = this.add.image(x, y, kind).setDepth(3).setRotation(turn);
      this.tweens.add({ targets: sprite, scale: 1.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: bob });
      return { sprite };
    });
    this.draw('pile', this.pile ? [this.pile] : [], (art) => {
      const { x, y } = arena.hoard, sprite = this.add.image(x, y, art).setDepth(3);
      return { sprite, shadow: this.shadowOf(sprite, 2) };
    }, ({ sprite, shadow }, art) => this.castShadow(shadow, sprite, sprite, art === 'pile' ? 8 : 2));
    this.draw('goods', arena.hoard.goods, (good) => { const { x, y, turn } = this.placeOnPile(good); return { sprite: this.add.image(x, y, good.kind).setDepth(3.5).setRotation(turn).setScale(0.9) }; });
    // yours and theirs
    this.draw('shelters', arena.shelter ? [...arena.camps, arena.shelter] : arena.camps, (s) => {
      const sprite = this.add.image(s.x, s.y, 'shelter').setDepth(21);
      return { shadow: this.shadowOf(sprite, 2), sprite };
    }, ({ sprite, shadow }, s) => {
      this.castShadow(shadow, sprite, s, 14);
      const yours = s === arena.shelter;
      sprite.setTint(yours ? 0xffffff : 0xd8cfae);
      this.fade(sprite, (yours ? p.sheltered : dist(s, p) < 40) ? 0.5 : 1);
    });
    // rising, one pole at a time
    this.draw('sites', arena.sites(), ({ x, y }) => ({ sprite: this.add.image(x, y, 'shelter').setDepth(9) }), ({ sprite }, { progress }) => {
      const { realWidth: w, realHeight: h } = sprite.frame;
      sprite.setCrop(0, 0, w * Math.ceil(progress * POLES) / POLES, h);
    });
    this.draw('fires', arena.fires(), (f) => this.makeFire(f), (parts, f) => {
      parts.light.setAlpha((0.05 + 0.15 * clamp(arena.elapsed / CFG.DAY_SECONDS, 0, 1)) * (1 + 0.1 * Math.sin(now / 90) + 0.06 * Math.sin(now / 57)));
      if (f.smoking && !parts.smoke) parts.smoke = this.makeSmoke(f);
    });
    // a rival's snare is hard to make out in the grass
    this.draw('snares', arena.snares, ({ x, y, owner }) => ({ sprite: this.add.image(x, y, 'snare').setDepth(3).setAlpha(owner.isPlayer ? 0.85 : 0.45) }));
    // nor is a rival's mine, but for its light
    this.draw('mines', arena.mines, ({ x, y, owner }) => ({ sprite: this.add.image(x, y, 'mine').setDepth(3).setScale(0.8).setAlpha(owner.isPlayer ? 0.9 : 0.3), light: this.add.circle(x, y - 2, 2.4, 0xff3b30).setDepth(3) }),
      ({ light }, mine) => light.setVisible(this.blinks && arena.isArmed(mine)));
    this.draw('minedPlates', arena.minedPlates(), ({ x, y }) => ({ light: this.add.circle(x, y, 4, 0xff3b30).setDepth(3) }), ({ light }) => light.setVisible(this.blinks));
    this.draw('gifts', arena.gifts, ({ x, y, rare }) => ({ sprite: this.add.image(x, y, 'parachute').setDepth(29).setTint(rare ? 0xffd166 : 0xffffff), shadow: this.add.image(x, y, 'shadow').setDepth(3).setAlpha(0.3) }), ({ sprite, shadow }, g) => {
      const left = arena.giftHeight(g), swing = Math.sin(left * 14) * left;
      sprite.setPosition(g.x + swing * 16, g.y - left * 210).setRotation(swing * 0.25).setScale(1 + left * 0.5);
      shadow.setScale(1.2 - left * 0.7);
    });

    this.draw('bones', arena.bones(), ({ x, y, turn }) => ({ sprite: this.add.image(x, y, 'bones').setDepth(2.6).setRotation(turn).setScale(0.8) }));
    this.draw('nests', arena.nests.filter((n) => n.hanging), ({ x, y }) => ({ sprite: this.add.image(x, y, 'nest').setDepth(22) }), ({ sprite }, n) => { sprite.rotation = Math.sin(now / 700 + n.x) * 0.08; });
    this.draw('swarms', arena.swarms, () => ({
      cloud: this.add.particles(0, 0, 'jacker', { x: { min: -16, max: 16 }, y: { min: -16, max: 16 }, speed: { min: 20, max: 70 }, lifespan: 260, rotate: { min: 0, max: 360 }, frequency: 14 }).setDepth(27),
    }), ({ cloud }, w) => cloud.setPosition(w.x, w.y));
    this.draw('roosts', arena.roosting(), () => Object.fromEntries([0, 1, 2, 3, 4].map((i) => [i, this.add.image(0, 0, 'starling').setDepth(23).setRotation(i * 2.1)])), (birds, roost) => {
      const { sprite: crown } = this.drawingOf('trees', roost.tree) || {}; // it leans, and they sit on it
      if (!crown) return;
      Object.values(birds).forEach((bird, i) => {
        const a = roost.x + i * 2.4, r = 9 + i * 4;
        bird.setPosition(crown.x + Math.cos(a) * r, crown.y + Math.sin(a) * r).setAlpha(crown.alpha);
        if (Math.random() < 0.004) bird.rotation += i % 2 ? 0.7 : -0.7;
      });
    });
    this.draw('jays', arena.jays, ({ x, y }) => ({ sprite: this.add.image(x, y, 'mockingjay').setDepth(23).setData('perch', x) }), ({ sprite }, jay) => {
      if (sprite.getData('perch') === jay.x) return;
      sprite.setData('perch', jay.x).setRotation(Phaser.Math.Angle.Between(sprite.x, sprite.y, jay.x, jay.y));
      this.tweens.add({ targets: sprite, x: jay.x, y: jay.y, duration: 1100, ease: 'Sine.inOut' });
    });

    this.draw('blood', arena.blood, ({ x, y }) => ({ sprite: this.add.image(x, y, 'blood').setDepth(2).setRotation(Math.random() * 6).setScale(0.7 + Math.random() * 0.5) }),
      ({ sprite }, d) => sprite.setAlpha(clamp(Math.min(1 - ((now - d.at) / CFG.BLOOD_MS) ** 3, (d.until - now) / CFG.WASH_MS), 0, 1)));
    this.draw('tracks', arena.tracks.filter((d) => this.shows(d)), ({ x, y, angle }) => ({ sprite: this.add.image(x, y, 'footprints').setDepth(2).setRotation(angle) }),
      ({ sprite }, d) => sprite.setAlpha(arena.trackStrength(d)));
  }
  makeFire({ x, y, spread = 0 }) {
    const glow = this.add.image(x, y, 'spark').setDepth(3).setScale(16).setTint(0xff9a3c).setAlpha(0.4);
    this.tweens.add({ targets: glow, scale: 19, alpha: 0.28, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // the light it throws, stronger as the day goes
    const light = this.add.image(x, y, 'lamp').setDepth(24).setBlendMode('ADD').setTint(0xff7a2c).setScale((CFG.FIRE_LIGHT * 2) / 256);
    const flames = this.add.particles(x, y, 'spark', {
      speedY: { min: -46, max: -18 }, speedX: { min: -9, max: 9 }, lifespan: { min: 300, max: 650 }, scale: { start: 1.8, end: 0.2 }, tint: [0xffd166, 0xff8a3c, 0xe5484d], frequency: spread ? 9 : 45,
      x: { min: -spread, max: spread }, y: { min: -spread * 0.7, max: spread * 0.7 },
    }).setDepth(7);
    return { light, glow, flames };
  }
  makeSmoke({ x, y }) {
    return this.add.particles(x, y - 14, 'dust', {
      speedY: { min: -60, max: -35 }, speedX: { min: -4, max: 14 }, lifespan: 3200, scale: { start: 1, end: 4 }, alpha: { start: 0.35, end: 0 }, tint: 0x9a9a9a, frequency: 160,
    }).setDepth(27);
  }

  // ----- tributes, animals and arrows -----
  // crafted weapons share the character art of the real thing
  sheet(who) { return who.isAnimal ? `an_${who.kind}` : tributeSheet(this.arena, who.info, artOf(who.weapon) || undefined); }
  drawFigures(dt) {
    const { arena } = this;
    this.drawBodies();
    this.draw('people', arena.aliveTributes(), (t) => this.makePerson(t), (parts, t) => this.drawPerson(parts, t, dt));
    this.draw('animals', arena.aliveAnimals(), (a) => this.makeAnimal(a), (parts, a) => this.drawAnimal(parts, a, dt));
    this.draw('collars', arena.brindles(), () => ({ light: this.add.circle(0, 0, 1.8, 0xff3b30).setDepth(12) }), ({ light }, a) => {
      const { x, y, flare } = arena.collarOf(a);
      light.setPosition(x, y).setScale(1 + flare * 3).setAlpha(0.75 + 0.25 * flare);
    });
    this.draw('arrows', arena.arrowGroup.getChildren(), ({ looks }) => ({ sprite: this.add.image(0, 0, looks).setDepth(24) }), ({ sprite }, o) => sprite.setPosition(o.x, o.y).setRotation(o.rotation + this.spinOf(o)));
    this.draw('nets', this.heldBy('net'), () => ({ sprite: this.add.image(0, 0, 'netOpen').setDepth(22) }), ({ sprite }, who) => { const at = this.figureAt(who); sprite.setPosition(at.x, at.y).setRotation(0.25 * Math.sin(arena.time.now / 90)); });
    this.draw('pins', this.heldBy('arrow'), () => ({ sprite: this.add.image(0, 0, 'arrow').setDepth(22).setRotation(1.2).setScale(0.8) }), ({ sprite }, who) => sprite.setPosition(who.x + 5, who.y + 2));
  }
  makeFigure(who, { CX, CY, W, H }) {
    return this.add.sprite(who.x, who.y, this.sheet(who), 'w0').setDepth(10).setOrigin(CX / W, CY / H);
  }

  makePerson(t) {
    const sprite = this.makeFigure(t, FRAME), parts = {
      sprite, inHand: this.add.image(t.x, t.y, 'food').setDepth(11).setVisible(false), shadow: this.shadowOf(sprite, 9),
      signs: this.add.graphics().setDepth(30), // their guard, and the reach of a blow they're winding up
    };
    if (t.isPlayer) return { ...parts, ring: this.add.circle(t.x, t.y, 17).setStrokeStyle(2, 0xffd166, 0.7).setDepth(9), stamina: this.add.graphics().setDepth(9) };
    return { ...parts, label: this.makeLabel(t, 12).setDepth(30) };
  }
  drawPerson(parts, t, dt) {
    const { arena } = this, now = arena.time.now, { sprite, shadow, signs } = parts, unseen = arena.isUnseen(t);
    const perch = this.moveFigure(t, dt), air = perch.lift - (perch.climbing ? 0 : this.groundAt(t));
    // flat on the ground, breathing in their sleep, or nearer to you the higher they climb
    const size = (t.asleep ? 1 + 0.035 * Math.sin(now / 520) : arena.isKneeling(t) ? 0.88 : 1) + Math.max(0, perch.lift) * 0.11 + this.startle(t) * 0.14;
    const flat = t.down ? 1 : t.lying;
    sprite.setPosition(perch.x, perch.y).setRotation(perch.rotation).setDepth(perch.perched > 0.35 ? 21 : 10).setScale(size);
    if (arena.isRolling(t)) sprite.setRotation(t.dodgeAngle).setScale(1 - 0.4 * Math.sin(arena.dodgeProgress(t) * Math.PI * 2) ** 2, 0.85); // tucked, head over heels
    this.fade(sprite, unseen ? 0 : t.swims ? 0.6 : 1);
    if (perch.climbing) this.climb(sprite, t, perch, dt); else this.poseBlow(parts, t, perch, dt); // may move them a little
    if (flat > 0.15) { sprite.anims.stop(); sprite.setTexture(this.sheet(t), `l${Math.min(LIE_FRAMES - 1, Math.floor(flat * LIE_FRAMES))}`); }
    this.castShadow(shadow, sprite, perch, flat || t.asleep ? 3 : 10 + Math.max(0, air) * 14, sprite.alpha);
    const using = arena.usingNow(t), { inHand } = parts;
    if (inHand.setVisible(!!using && !unseen).visible) {
      const reach = 15 + Math.sin(now / 70) * 2;
      inHand.setTexture(using).setScale(0.75).setRotation(perch.rotation).setPosition(perch.x + Math.cos(perch.rotation) * reach, perch.y + Math.sin(perch.rotation) * reach);
    }
    signs.clear();
    if (t.pressing && !unseen) { // a hand on their side
      const at = (on, side) => [perch.x + Math.cos(perch.rotation) * on - Math.sin(perch.rotation) * side, perch.y + Math.sin(perch.rotation) * on + Math.cos(perch.rotation) * side];
      signs.lineStyle(5, t.info.look.shirt).lineBetween(...at(1, -12), ...at(9, -8)).fillStyle(0x8a1c1c).fillCircle(...at(7, -4), 4).fillStyle(t.info.look.skin).fillCircle(...at(8, -5), 3.2);
    }
    if (!unseen) this.drawWorn(t, perch, signs, flat * 12);
    if (now > (sprite.getData('flashUntil') || 0)) { if (t.paint > 0) sprite.setTint(PAINTED); else sprite.clearTint(); }
    if (arena.hasFlame(t) && !unseen && Math.random() < dt * 22) this.hazardFx.branch.emitParticleAt(perch.x + Math.cos(perch.rotation) * 32, perch.y + Math.sin(perch.rotation) * 32);
    if (t.guarding) this.drawGuard(t, signs);
    if (now < t.riposteUntil) signs.lineStyle(3, 0xffd166, 0.4 + 0.4 * Math.sin(now / 50)).strokeCircle(t.x, t.y, 26); // their chance to strike back
    if (t.isPlayer) {
      if (t.move || t.charging) this.drawWindup(t, signs, 0xffe9b0);
      if (t.charging) this.drawCharge(t, signs);
      if (t.glassing) {
        const { from, to, r } = this.searched(t);
        signs.fillStyle(0xfff6d0, 0.1).slice(t.x, t.y, r, from, to).fillPath().lineStyle(1.5, 0xfff6d0, 0.35).beginPath().arc(t.x, t.y, r, from, to).strokePath();
      }
      parts.ring.setPosition(t.x, t.y).setVisible(!perch.perched);
      this.drawStamina(t, parts.stamina.clear());
      this.drawEyeing(t, parts.signs);
      return;
    }
    if (isThreat(arena, t)) this.drawWindup(t, signs, blowColor(t));
    if (this.isPickedOut(t)) signs.lineStyle(2.5, 0xffffff, 0.9).strokeCircle(perch.x, perch.y, 20);
    recolor(parts.label.setPosition(t.x, t.y - 22), this.labelColor(t));
    this.fade(parts.label, arena.knowsName(t) ? 1 : 0);
    if (now <= (parts.shadow.getData('breathAt') || 0)) return;
    if (t.winded && !unseen) { shadow.setData('breathAt', now + 420); this.before(t, 14, this.fx.breath, 3); }
    else if (!unseen && arena.breathShows(t)) { shadow.setData('breathAt', now + 1300); this.before(t, 14, this.fx.breath, 2); }
    else if (t.asleep && dist(t, arena.player) < 300) { shadow.setData('breathAt', now + 1700); this.before(t, 12, this.fx.breath, 1); }
  }
  // Plates across the shoulders, and two green lenses.
  drawWorn(t, { x, y, rotation }, g, ahead = 0) { // ahead: how much farther on their head and shoulders are, lying down
    const { arena } = this, at = (on, side) => ({ x: x + Math.cos(rotation) * (on + ahead) - Math.sin(rotation) * side, y: y + Math.sin(rotation) * (on + ahead) + Math.cos(rotation) * side });
    if (arena.carries(t, 'armor')) [-1, 1].forEach((side) => { const { x: px, y: py } = at(-1, side * 9.5); g.fillStyle(0x39434b).fillCircle(px, py, 5.2).fillStyle(0x9fb0ba).fillCircle(px, py, 3.8); });
    if (arena.seesInDark(t)) [-1, 1].forEach((side) => { const { x: px, y: py } = at(6.5, side * 2.8); g.fillStyle(0x7dff8a).fillCircle(px, py, 2.2); });
  }
  // The dead lie where they fell, and are drawn up into the hovercraft.
  drawBodies() {
    const { arena } = this;
    this.draw('bodies', arena.bodies, (b) => this.fall(this.makePerson(b.who)), ({ sprite, shadow, label }, b) => {
      const { up } = this.visitOf(b);
      sprite.setPosition(b.x, b.y - up * 80);
      this.castShadow(shadow, sprite, b, 3 + up * 40, 1 - up);
      if (up) sprite.setScale(1.1 - up * 0.3).setDepth(27).setVisible(up < 1);
      if (label) this.fade(label.setPosition(b.x, b.y - 22), arena.knowsBody(b) && !up ? 1 : 0);
    });
    this.draw('hovercraft', arena.bodies.filter((b) => arena.liftOf(b) >= 0), () => ({
      sprite: this.add.image(0, 0, 'hovercraft').setDepth(28), shadow: this.add.image(0, 0, 'hovercraft').setDepth(24).setTint(0).setAlpha(0.22),
    }), ({ sprite, shadow }, b) => {
      const { away } = this.visitOf(b);
      sprite.setPosition(b.x + away * 900, b.y - 84 - away * 260);
      shadow.setPosition(sprite.x + 30, sprite.y + 100);
    });
  }
  fall({ sprite, shadow, label, ...rest }) {
    Object.values(rest).forEach((part) => this.remove(part));
    sprite.anims.stop();
    sprite.setTexture(sprite.texture.key.replace(/_[^_]+$/, '_fists'), 'fallen').setTint(0xcfc9d2).setAlpha(1).setDepth(6);
    this.tweens.add({ targets: sprite.setScale(0.6, 1.1), scaleX: 1.1, duration: 260, ease: 'Quad.in' });
    return { sprite, shadow, ...(label && { label }) };
  }
  // Hand over hand, shaking a few leaves or a little dust loose.
  climb(sprite, t, { x, y, lift, tree }, dt) {
    sprite.anims.stop();
    sprite.setTexture(`${t.info.key}_fists`, `c${Math.floor(lift * 6) % CLIMB_FRAMES}`);
    if (sprite.alpha > 0.5 && Math.random() < dt * 9) (tree ? this.fx.leaf : this.fx.dust).explode(1, x, y);
  }
  // The blow they're in, if any, over their stride. The body turns and steps into it, and gives way to one that hits them.
  poseBlow(parts, t, perch, dt) {
    const { sprite } = parts, { x, y, rotation } = perch, { swing, knock } = this.motionOf(t), pose = this.blowPose(t);
    swing.update(dt, pose);
    knock.update(dt);
    const { share, along } = swing, out = swing.shoots ? pose.drawn : share * (along < 0 ? 1.5 * along + 1 : 1), frame = strikeFrame(out);
    this.walk(parts, t);
    if (frame) { sprite.anims.stop(); sprite.setTexture(this.sheet(t), frame); }
    const reel = this.arena.isStaggered(t) ? Math.sin(this.arena.time.now / 70) * 0.14 : 0;
    if (!this.arena.isRolling(t)) sprite.rotation -= swing.at('turn') * share * 0.6 + swing.spin;
    sprite.rotation += knock.twist * 0.5 + reel;
    const on = swing.at('step') * share * 24 + knock.ahead * 14, aside = -knock.aside * 14; // aside is to their right
    Object.assign(perch, { x: x + Math.cos(rotation) * on - Math.sin(rotation) * aside, y: y + Math.sin(rotation) * on + Math.cos(rotation) * aside, rotation: sprite.rotation });
    sprite.setPosition(perch.x, perch.y);
  }
  // How someone's body is moving in a fight: { swing, knock }, from js/strokes.js.
  motionOf(who) {
    if (!this.motions.has(who)) this.motions.set(who, { swing: new Swing(), knock: new Knock() });
    return this.motions.get(who);
  }
  // Their stride, and the dust or water it kicks up.
  walk({ sprite, shadow }, t) {
    const { arena } = this, now = arena.time.now, speed = t.body.velocity.length();
    if (speed <= CFG.STRIDE) { sprite.anims.stop(); sprite.setTexture(this.sheet(t), 'w0'); return; }
    sprite.anims.play(`${this.sheet(t)}_walk`, true);
    const limp = arena.isLame(t) || t.hp < CFG.HURT_LOOK ? 0.7 + 0.5 * Math.sin(now / 90) : 1; // an uneven stride
    sprite.anims.timeScale = clamp(speed / 120, 0.5, 1.6) * limp;
    if (now <= (shadow.getData('dustAt') || 0) || dist(t, arena.player) >= 600) return;
    shadow.setData('dustAt', now + 280);
    if (arena.isWading(t)) this.fx.splash.explode(3, t.x, t.y);
    else this.before(t, -6, this.fx.dust, 1);
  }
  // What E would take, and how far you've got with pulling it free.
  drawEyeing(p, g) {
    const { action, eyeing } = p, item = this.arena.isPulling(p) ? action.pulling : eyeing;
    if (!item) return;
    g.lineStyle(2, 0xffd166, 0.75).strokeCircle(item.x, item.y, 17);
    if (item === (action && action.pulling)) g.lineStyle(5, 0xffd166, 0.95).beginPath().arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(action.time / action.seconds, 0, 1)).strokePath();
  }
  // an arc around you while you're anything but fresh
  drawStamina(p, g) {
    if (p.stamina >= 100) return;
    const color = p.winded ? 0xe5484d : p.stamina < 35 ? 0xe8943a : 0x9fd68a;
    g.lineStyle(3.5, color, 0.95).beginPath().arc(p.x, p.y, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100)).strokePath();
  }
  // a raised guard is a pale arc on the side it covers, bright while it would parry
  drawGuard(t, g) {
    const parrying = t.isPlayer && this.arena.time.now < t.parryUntil;
    g.lineStyle(parrying ? 5 : 3.5, parrying ? 0xffd166 : 0xdfe8ee, 0.85).beginPath().arc(t.x, t.y, 22, t.rotation - CFG.GUARD_ARC, t.rotation + CFG.GUARD_ARC).strokePath();
  }
  // The warning before a blow: the area it will hit fills in, in the colour of the answer it needs (see blowColor). The faint part only grazes.
  drawWindup(t, g, color) {
    const { arena } = this, w = arena.blowOf(t), progress = arena.windupDone(t);
    if (w.ranged) {
      g.lineStyle(1 + progress * 2, color, 0.2 + progress * 0.5);
      g.lineBetween(t.x + Math.cos(t.rotation) * 24, t.y + Math.sin(t.rotation) * 24, t.x + Math.cos(t.rotation) * Math.min(w.range, 420), t.y + Math.sin(t.rotation) * Math.min(w.range, 420));
      return;
    }
    const from = t.rotation - w.arc, to = t.rotation + w.arc, near = w.tooClose || 0;
    const band = (r0, r1, alpha) => g.fillStyle(color, alpha).beginPath().arc(t.x, t.y, r1, from, to).arc(t.x, t.y, r0, to, from, true).closePath().fillPath();
    band(0, w.range + SWING_RIM, 0.14);
    band(near, near + (w.range - near) * progress, 0.28);
  }

  // An arc round you that fills as a blow charges. The HUD marks whoever it's meant for.
  drawCharge(p, g) {
    const charge = this.arena.chargeOf(p);
    if (charge) g.lineStyle(5, charge < 1 ? 0xffd166 : 0xff8a3c, 0.95).beginPath().arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge).strokePath();
  }

  makeAnimal(a) {
    const sprite = this.makeFigure(a, ANIM_FRAME);
    return { sprite, shadow: this.shadowOf(sprite, 9), path: this.add.graphics().setDepth(8) };
  }
  drawAnimal({ sprite, shadow, path }, a, dt) {
    const now = this.arena.time.now, v = a.body.velocity.length(), { pounce, speed } = a.def;
    const { knock } = this.motionOf(a), cos = Math.cos(a.rotation), sin = Math.sin(a.rotation);
    knock.update(dt);
    sprite.setPosition(a.x + (cos * knock.ahead + sin * knock.aside) * 14, a.y + (sin * knock.ahead - cos * knock.aside) * 14).setRotation(a.rotation + knock.twist * 0.5);
    if (now >= a.attackingUntil) {
      if (v > 12) { sprite.anims.play(`${this.sheet(a)}_walk`, true); sprite.anims.timeScale = clamp(v / (speed * 1.3), 0.6, 2); }
      else { sprite.anims.stop(); sprite.setFrame('w0'); }
    }
    if (a.mode === 'warn') { // it paws the ground
      sprite.anims.play(`${this.sheet(a)}_walk`, true).anims.timeScale = 0.8;
      sprite.x += Math.cos(a.rotation) * Math.sin(now / 90) * 1.6; sprite.y += Math.sin(a.rotation) * Math.sin(now / 90) * 1.6;
      if (Math.random() < 0.12) this.before(a, 14, this.fx.dust, 1);
    }
    const hop = this.hopOf(a);
    sprite.setScale(1 + hop * 0.2);
    this.castShadow(shadow, sprite, a, (a.kind === 'rabbit' ? 3 : 7) + hop * 12);
    path.clear();
    if (a.crouchUntil <= now) return;
    // the ground they're about to cross
    const length = (pounce.speed * pounce.ms) / 1000, part = 1 - (a.crouchUntil - now) / pounce.crouch;
    const line = (to, alpha) => path.lineStyle(pounce.reach, 0xff5a4f, alpha).lineBetween(a.x, a.y, a.x + Math.cos(a.rotation) * to, a.y + Math.sin(a.rotation) * to);
    line(length, 0.12);
    line(length * part, 0.2);
  }

  // ----- fire and poison closing in -----
  setupHazards() {
    const drift = (key, config) => this.add.particles(0, 0, key, { emitting: false, ...config });
    this.hazardFx = {
      fire: drift('flame', { speedY: { min: -70, max: -30 }, speedX: { min: -10, max: 10 }, lifespan: { min: 450, max: 900 }, scale: { start: 1.1, end: 0.2 }, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD' }).setDepth(22),
      branch: drift('flame', { speedY: { min: -40, max: -14 }, speedX: { min: -6, max: 6 }, lifespan: { min: 200, max: 420 }, scale: { start: 0.5, end: 0.1 }, alpha: { start: 0.75, end: 0 }, blendMode: 'ADD' }).setDepth(22), // at the end of one in their hand
      poison: drift('fog', { speed: { min: 4, max: 16 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.7, end: 1.5 }, alpha: { start: 0.4, end: 0 }, tint: 0xc98bf0 }).setDepth(24),
      smoke: drift('fog', { speedY: { min: -26, max: -10 }, speedX: { min: 4, max: 18 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.4, end: 1.2 }, alpha: { start: 0.6, end: 0 }, tint: 0x8a837c }).setDepth(24),
      frost: drift('fog', { speed: { min: 4, max: 16 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.5, end: 1.3 }, alpha: { start: 0.22, end: 0 }, tint: 0xe8f4ff }).setDepth(24),
    };
  }
  drawHazards() {
    const { arena } = this;
    this.draw('hazards', arena.takenZones(), (z) => {
      const picture = new HazardPicture(arena, z), { x, y, width, height } = picture, key = `hazard-${z.passing ? 'hour' : arena.zones.indexOf(z)}`;
      if (arena.textures.exists(key)) arena.textures.remove(key);
      const texture = arena.textures.createCanvas(key, width, height), image = arena.add.image(x, y, key).setOrigin(0).setScale(HAZARD_DOT);
      image.setDepth(z.kind === 'poison' ? 23 : 2.5).setData({ picture, texture }); // scorched earth lies under everyone's feet, and poison hangs over the treetops
      return { image, ...(HAZARDS[z.kind].cold && { onTop: arena.add.image(x, y, key).setOrigin(0).setScale(HAZARD_DOT).setDepth(23).setAlpha(0.35) }) }; // frost lies on both
    }, ({ image }) => {
      const { picture, texture } = image.data.values;
      if (!picture.update()) return;
      texture.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
      texture.refresh();
    });
    this.drawCharge();
    // flames, fog and the first smoke, only where the camera is looking
    const { worldView } = this.camera;
    for (let i = 0; i < 5; i++) {
      const spot = { x: worldView.x + Math.random() * worldView.width, y: worldView.y + Math.random() * worldView.height };
      const z = arena.doomedAt(spot);
      if (!z || HAZARDS[z.kind].trodden) continue;
      if (z.kind === 'fire' && arena.hazardAt(spot)) this.hazardFx.fire.emitParticleAt(spot.x, spot.y);
      else if (i < 2) this.hazardFx[z.kind === 'fire' ? 'smoke' : z.kind].emitParticleAt(spot.x, spot.y);
    }
  }

  // ----- moments -----
  // Bursts of particles, by what they look like.
  // Where lightning is about to strike: the air sparks, and a ring closes in on it.
  drawCharge() {
    const { charge, time } = this.arena;
    this.chargeRing = (this.chargeRing || this.add.graphics().setDepth(8)).clear();
    if (!charge) return;
    const { x, y } = charge.on, left = clamp((charge.at - time.now) / CFG.CRACKLE_MS, 0, 1);
    this.chargeRing.fillStyle(0x9fc0ff, 0.1).fillCircle(x, y, CFG.BOLT_REACH).lineStyle(2.5, 0xcfe0ff, 0.8).strokeCircle(x, y, CFG.BOLT_KILLS + (CFG.BOLT_REACH - CFG.BOLT_KILLS) * left);
    if (Math.random() < 0.5) this.fx.charge.emitParticleAt(x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 50);
  }
  setupEffects() {
    this.fx = {};
    this.fx.dust = this.add.particles(0, 0, 'dust', {
      speed: { min: 8, max: 30 }, lifespan: { min: 350, max: 600 }, scale: { start: 0.55, end: 0.1 },
      alpha: { start: 0.45, end: 0 }, emitting: false,
    }).setDepth(8);
    this.fx.breath = this.add.particles(0, 0, 'splash', {
      speed: { min: 6, max: 20 }, lifespan: { min: 400, max: 700 }, scale: { start: 0.5, end: 1.1 }, alpha: { start: 0.55, end: 0 }, tint: 0xffffff, emitting: false,
    }).setDepth(26);
    this.fx.splash = this.add.particles(0, 0, 'splash', {
      speed: { min: 20, max: 60 }, lifespan: 400, scale: { start: 0.8, end: 0 }, alpha: { start: 0.8, end: 0 }, emitting: false,
    }).setDepth(9);
    this.fx.hit = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 180 }, lifespan: { min: 150, max: 320 }, scale: { start: 0.9, end: 0 },
      tint: [0xffffff, 0xffe08a, 0xff9a7a], emitting: false,
    }).setDepth(26);
    this.fx.charge = this.add.particles(0, 0, 'spark', { speed: { min: 10, max: 70 }, lifespan: { min: 90, max: 200 }, scale: { start: 0.9, end: 0 }, tint: [0xffffff, 0x9fc0ff], emitting: false }).setDepth(26);
    this.fx.impact = this.add.particles(0, 0, 'spark', { speed: 0, lifespan: 110, scale: { start: 3.2, end: 1.2 }, alpha: { start: 0.95, end: 0 }, emitting: false }).setDepth(26);
    this.fx.blood = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 190 }, lifespan: { min: 200, max: 420 }, scale: { start: 0.75, end: 0.2 }, tint: [0xa3161a, 0x7d0f14, 0xc22a26], emitting: false,
    }).setDepth(26);
    this.fx.graze = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 110 }, lifespan: { min: 100, max: 220 }, scale: { start: 0.6, end: 0 }, tint: 0xb8b8b8, emitting: false,
    }).setDepth(26);
    this.fx.puff = this.add.particles(0, 0, 'dust', {
      speed: { min: 20, max: 90 }, lifespan: { min: 600, max: 1100 }, scale: { start: 1.4, end: 0.2 },
      alpha: { start: 0.7, end: 0 }, emitting: false,
    }).setDepth(26);
    this.fx.chip = this.add.particles(0, 0, 'chip', {
      speed: { min: 40, max: 110 }, lifespan: { min: 300, max: 600 }, rotate: { min: 0, max: 360 }, gravityY: 0,
      scale: { start: 1, end: 0.4 }, alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(22);
    this.fx.leaf = this.add.particles(0, 0, 'splash', {
      speed: { min: 20, max: 60 }, lifespan: { min: 500, max: 900 }, scale: { start: 0.9, end: 0.4 }, alpha: { start: 0.9, end: 0 }, tint: [0x6f9a42, 0x8fb04a], emitting: false,
    }).setDepth(22);
  }

  // Birds break from the rim, away from the zone about to close, over this spot.
  birdsScattered(near) {
    const inward = Math.atan2(CENTER - near.y, CENTER - near.x);
    for (let i = 0; i < 4; i++) {
      const side = (Math.random() - 0.5) * 420, back = 380 + Math.random() * 120;
      const from = { x: near.x - Math.cos(inward) * back - Math.sin(inward) * side, y: near.y - Math.sin(inward) * back + Math.cos(inward) * side };
      this.flyBird(from, { x: from.x + Math.cos(inward) * 1000, y: from.y + Math.sin(inward) * 1000 }, 2600, i * 90);
    }
  }
  // A flock bursts out of its tree, every way at once.
  flockRose(roost) {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + Math.random() * 0.5, from = { x: roost.x + Math.cos(a) * 18, y: roost.y + Math.sin(a) * 18 }, far = 520 + Math.random() * 260;
      this.flyBird(from, { x: roost.x + Math.cos(a) * far, y: roost.y + Math.sin(a) * far }, 1700, i * 35);
    }
  }
  flyBird(from, to, ms, delay) {
    const bird = this.add.image(from.x, from.y, 'bird').setDepth(28).setRotation(Phaser.Math.Angle.Between(from.x, from.y, to.x, to.y)).setScale(0.8 + Math.random() * 0.4);
    this.tweens.add({ targets: bird, scaleY: bird.scaleY * 0.35, duration: 110 + Math.random() * 40, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: bird, ...to, duration: ms + Math.random() * 700, delay, onComplete: () => this.remove(bird) });
  }
  // You heard something, this way: a ripple beside you.
  heard(angle, loud, { color = 0xf2e6c9, ms = 650 } = {}) {
    const { player: p } = this.arena, g = this.add.graphics({ x: p.x, y: p.y }).setDepth(25).setAlpha(0.35 + 0.5 * loud);
    [0, 1, 2].forEach((i) => g.lineStyle(3 - i * 0.7, color, 1 - i * 0.28).beginPath().arc(0, 0, 50 + i * 8, angle - 0.26, angle + 0.26).strokePath());
    this.tweens.add({ targets: g, alpha: 0, scale: 1.12, duration: ms, ease: 'Quad.in', onComplete: () => g.destroy() });
  }
  jayCalled(jay) { this.tweens.add({ targets: this.drawingOf('jays', jay).sprite, scale: 1.3, duration: 160, yoyo: true, repeat: 2 }); }
  picked(bush) { this.tweens.add({ targets: this.drawingOf('bushes', bush).sprite, scale: { from: 1.15, to: 1 }, duration: 250 }); }
  // Someone working at something: chips fly between them.
  chipped(who, at, n = 2) { this.fx.chip.explode(n, (who.x + at.x) / 2, (who.y + at.y) / 2); }
  strike(who, power = 0, w = this.arena.stats(who)) { this.motionOf(who).swing.release(strokeFor(w, who.weapon), power); }
  worked(who, at) { this.strike(who); this.chipped(who, at, 3); }
  gathered(source) {
    if (source.gives !== 'wood') return;
    const { sprite } = this.drawingOf('trees', source);
    this.tweens.add({ targets: sprite, scale: sprite.scale * 1.05, duration: 90, yoyo: true });
  }
  snareSprung({ x, y }) { this.fx.dust.explode(5, x, y); }
  blasted({ x, y }) {
    this.fx.puff.explode(30, x, y);
    this.hazardFx.fire.explode(24, x, y);
    const ring = this.add.circle(x, y, CFG.MINE_BLAST, 0xffd9a0, 0.55).setDepth(26).setScale(0.2);
    this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 320, ease: 'Quad.out', onComplete: () => ring.destroy() });
    if (dist({ x, y }, this.arena.player) < CFG.MINE_HEARD) this.camera.shake(320, 0.01);
  }
  lightningStruck({ x, y }) {
    const { worldView: seen } = this.camera, near = this.shows({ x, y }), flash = this.add.rectangle(seen.centerX, seen.centerY, seen.width * 1.5, seen.height * 1.5, 0xdfe9ff, near ? 0.4 : 0.14).setDepth(26);
    this.tweens.add({ targets: flash, alpha: 0, duration: 340, onComplete: () => flash.destroy() });
    if (!near) return;
    const bolt = this.add.graphics().setDepth(27), top = y - seen.y + 60, path = this.jagged().map(({ up, aside }) => ({ x: x + up * 120 + aside * 26, y: y - up * top }));
    [[14, 0x9fc0ff, 0.35], [4, 0xffffff, 1]].forEach(([wide, color, alpha]) => bolt.lineStyle(wide, color, alpha).strokePoints(path));
    this.tweens.add({ targets: bolt, alpha: 0, duration: 380, ease: 'Quad.in', onComplete: () => bolt.destroy() });
    this.fx.hit.explode(26, x, y);
    this.fx.puff.explode(14, x, y);
    this.camera.shake(220, 0.007);
  }
  nestFell({ x, y }) { this.fx.puff.explode(6, x, y); }
  shelterBuilt({ x, y }) { this.fx.puff.explode(10, x, y); }
  rustled({ x, y }) { this.fx.chip.explode(2, x, y); }
  climbed({ x, y }) { this.fx.dust.explode(4, x, y); }
  splashed({ x, y }) { this.fx.splash.explode(22, x, y); }
  leapt({ x, y }) { this.fx.dust.explode(4, x, y); }
  landed({ x, y, isPlayer }) { this.fx.dust.explode(8, x, y); if (isPlayer) this.camera.shake(110, 0.003); }
  dodged({ x, y }) { this.fx.dust.explode(5, x, y); }
  arrowLanded({ x, y }) { this.fx.dust.explode(3, x, y); }
  drank(p) { this.before(p, 10, this.fx.splash, 2); }

  // ----- blows -----
  swung(a, w) {
    this.strike(a, w.power || 0, w);
    if (w.ranged) return;
    const g = this.add.graphics().setDepth(25), { x, y, rotation } = a, through = { k: 0 }, wide = w.arc * 0.75, thick = a.weapon === 'axe' ? 6 : a.weapon ? 4 : 2.5;
    const at = (r) => [x + Math.cos(rotation) * r, y + Math.sin(rotation) * r];
    // it follows the weapon: out along a thrust, or across from their right
    const paint = () => {
      const k = Math.min(1, through.k * 1.6), fade = 1 - Math.max(0, through.k - 0.4) / 0.6;
      g.clear();
      if (isThrust(w)) { g.lineStyle(3, 0xffffff, 0.6 * fade).lineBetween(...at(30), ...at(30 + (w.range - 26) * k)); return; }
      for (let i = 0; i < 6; i++) { // thin and faint behind, thick at the weapon
        const tail = Math.max(0, k - 0.6), part = (n) => rotation + wide - 2 * wide * (tail + ((k - tail) * n) / 6);
        g.lineStyle((thick * (i + 1)) / 6, 0xffffff, (0.65 * fade * (i + 1)) / 6).beginPath().arc(x, y, w.range - 8, part(i), part(i + 1), true).strokePath();
      }
    };
    this.tweens.add({ targets: through, k: 1, duration: 200, onUpdate: paint, onComplete: () => g.destroy() });
  }
  pounced(animal) { this.spriteOf(animal).anims.play(`${this.sheet(animal)}_attack`); }
  // A blow lands. `hit` is how (see judgeHit and defend).
  struck(t, src, hit = {}) {
    if (!hit.parried && !hit.blocked && !hit.broken) this.flash(t, 0xff8080);
    if (!src) return;
    const { angle, stopped, weight, cuts, felt, at } = this.impactOf(t, src, hit, src.isAnimal ? null : this.motionOf(src).swing);
    this.motionOf(t).knock.push(angle - t.rotation, weight * 9);
    if (!stopped) {
      (hit.graze ? this.fx.graze : this.fx.hit).explode(8, at.x, at.y);
      if (!hit.graze) this.fx.impact.explode(1, at.x, at.y);
      const deg = Phaser.Math.RadToDeg(angle);
      if (cuts) this.fx.blood.setEmitterAngle({ min: deg - 38, max: deg + 38 }).explode(Math.round(6 + weight * 4), at.x, at.y);
    }
    if (t.isPlayer && !hit.parried) this.camera.shake(110, 0.003 + 0.002 * weight);
    else if (felt) this.camera.shake(70, 0.0012 + 0.001 * weight); // you feel your own blows land
  }
  defended(t, hit) { this.before(t, 18, this.fx.graze, hit.parried ? 14 : 6); }
  stung(t) { this.flash(t, 0xffe08a); }
  // Words that rise from someone and fade.
  word(t, text, color) {
    const word = this.add.text(t.x, t.y - 34, text, { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', color, stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(32);
    this.tweens.add({ targets: word, y: t.y - 66, alpha: 0, duration: 900, ease: 'Quad.in', onComplete: () => word.destroy() });
  }
  died(who) {
    this.fx.puff.explode(who.isAnimal ? 10 : 18, who.x, who.y);
    if (this.layToRest(who)) return;
    const layer = this.layerOf(who), parts = this.drawingOf(layer, who);
    if (!parts) return;
    this.drawings[layer].delete(who); // it fades away on its own
    const { sprite, shadow, ...rest } = parts;
    Object.values(rest).forEach((part) => this.remove(part));
    sprite.anims.stop();
    this.tweens.add({ targets: sprite, scale: sprite.scale * 0.7, duration: 700 });
    this.tweens.add({ targets: [sprite, shadow], alpha: 0, duration: 700, onComplete: () => { sprite.destroy(); shadow.destroy(); } });
  }
  cannonFired() { this.camera.shake(250, 0.006); }

  spriteOf(who) { const parts = this.drawingOf(this.layerOf(who), who); return parts && parts.sprite; }
  flash(who, color) {
    const sprite = this.spriteOf(who);
    if (!sprite) return;
    sprite.setTint(color).setData('flashUntil', this.arena.time.now + 130); // the next time it's drawn clears a person's
    this.arena.time.delayedCall(130, () => sprite.active && sprite.clearTint());
  }
  // A few particles just in front of someone.
  before(who, px, fx, n) { fx.explode(n, who.x + Math.cos(who.rotation) * px, who.y + Math.sin(who.rotation) * px); }

  dawned() { this.camera.fadeIn(900, 5, 8, 24); }
}
