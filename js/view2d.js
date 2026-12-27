// Draws the arena in 2D (docs/adr/0004-one-game-two-views.md). The rules never draw: each frame this reads the arena's state,
// and for what is over in a moment they call it by what happened (picked, chipped, nestFell...).
// It is also where the rules ask what is on screen and where the pointer aims, since both depend on the camera.
class View2D {
  constructor(arena) {
    this.arena = arena;
    this.add = arena.add;
    this.tweens = arena.tweens;
    this.camera = arena.cameras.main;
    this.drawings = {}; // by layer: each thing drawn there, and its { name: Phaser object }
    this.add.image(LAND.from, LAND.from, 'ground').setOrigin(0).setDepth(0);
    this.drawPonds();
    this.drawLandmarks();
    this.setupHazards();
    this.camera.setBounds(LAND.from, LAND.from, LAND.size, LAND.size).startFollow(arena.player, true, 0.1, 0.1);
    this.camera.setZoom(CFG.ZOOM).fadeIn(600, 0, 0, 0);
    this.update(0);
  }

  update(dt) {
    this.driftWater(dt);
    if (this.arena.over) return;
    this.moveCamera();
    this.drawLand();
    this.drawThings();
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
  toScreen({ x, y }) { const { worldView, zoom } = this.camera; return { x: (x - worldView.x) * zoom, y: (y - worldView.y) * zoom }; }
  get scale() { return this.camera.zoom; }
  moveCamera() {
    const { arena, camera } = this, zoom = arena.isIn(arena.player, 'hills') ? CFG.HILLS_ZOOM : CFG.ZOOM; // high ground: you see farther
    if (Math.abs(camera.zoom - zoom) > 0.001) camera.setZoom(camera.zoom + (zoom - camera.zoom) * 0.03);
    camera.setRotation(arena.isEnvenomed(arena.player) ? Math.sin(arena.time.now / 420) * CFG.VENOM_SWAY : 0); // your head swims
  }

  // ----- drawings that come and go with what they show -----
  // Draws every thing on a list: make() when it first appears, update() each frame, and gone once it leaves the list.
  draw(layer, things, make, update = () => {}) {
    const drawn = (this.drawings[layer] = this.drawings[layer] || new Map()), here = new Set(things);
    drawn.forEach((parts, thing) => {
      if (here.has(thing)) return;
      Object.values(parts).forEach((part) => this.remove(part));
      drawn.delete(thing);
    });
    here.forEach((thing) => {
      if (!drawn.has(thing)) drawn.set(thing, make(thing));
      update(drawn.get(thing), thing);
    });
  }
  drawingOf(layer, thing) { return this.drawings[layer].get(thing); }
  remove(part) { this.tweens.killTweensOf(part); part.destroy(); }
  fade(sprite, alpha) { sprite.alpha += (alpha - sprite.alpha) * 0.15; }
  shadow(x, y, depth, scale, texture = 'shadow') { return this.add.image(x, y, texture).setDepth(depth).setScale(scale); }

  // ----- the land -----
  // Slowly drifting ripples, clipped to each pond
  drawPonds() {
    this.waves = this.arena.ponds.flatMap((p) => {
      const shape = this.arena.make.graphics({ add: false });
      shape.fillStyle(0xffffff).fillEllipse(p.x, p.y, p.rx * 2 - 6, p.ry * 2 - 6);
      const mask = shape.createGeometryMask();
      const glint = this.add.ellipse(p.x - p.rx * 0.3, p.y - p.ry * 0.35, p.rx * 0.7, p.ry * 0.35, 0xffffff, 0.08).setDepth(1).setMask(mask);
      this.tweens.add({ targets: glint, alpha: 0.16, scaleX: 1.15, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const ripples = (alpha, scale) => this.add.tileSprite(p.x, p.y, p.rx * 2, p.ry * 2, 'waves').setDepth(1).setAlpha(alpha).setMask(mask).setTileScale(scale);
      return [{ sprite: ripples(0.32, 1), vx: 7, vy: -2 }, { sprite: ripples(0.2, 1.4), vx: -5, vy: 3 }];
    });
  }
  driftWater(dt) {
    this.waves.forEach(({ sprite, vx, vy }) => { sprite.tilePositionX += dt * vx; sprite.tilePositionY += dt * vy; });
  }

  drawLandmarks() {
    const { cave, cache, plates } = this.arena;
    this.shadow(CENTER + 14, CENTER + 22, 2, 1, 'stockShadow');
    this.add.image(CENTER, CENTER, 'stockpile').setDepth(6);
    this.shadow(cave.x + 8, cave.y + 12, 2, 1.1, 'treeShadow');
    this.cave = this.add.image(cave.x, cave.y, 'cave').setDepth(21);
    this.shadow(cache.x + 4, cache.y + 6, 2, 1.3);
    this.cache = this.add.image(cache.x, cache.y, 'cache').setDepth(4);
    plates.forEach(({ x, y }) => { // a metal launch plate under each starting spot
      this.add.circle(x, y, 20, 0x8f979c).setDepth(3).setStrokeStyle(3, 0x5b6266).setAlpha(0.95);
      this.add.circle(x, y, 13, 0xa9b1b5).setDepth(3);
    });
  }

  // What grows and stands on it. Canopies, grass and roofs fade when you're under them, so you can still see yourself.
  drawLand() {
    const { arena } = this, { player: p, cave, cache } = arena;
    this.draw('trees', arena.trees, (tr) => (tr.canopy ? this.makeTree(tr) : {
      shadow: this.shadow(tr.x + 5, tr.y + 7, 2, tr.wall ? 1.2 : 1.3),
      sprite: this.add.image(tr.x, tr.y, tr.art).setDepth(5).setRotation(tr.turn),
    }), ({ sprite }, tr) => {
      if (tr.canopy) this.fade(sprite, dist(tr, p) < tr.r ? 0.45 : 1);
      this.scorch(sprite, tr);
    });
    this.draw('grass', arena.grass, (g) => ({ sprite: this.add.image(g.x, g.y, g.art).setDepth(12).setScale(g.scale).setFlipX(g.flip) }), ({ sprite }, g) => {
      sprite.setTexture(g.left > 0 ? g.art : 'grass_cut');
      if (g.left > 0) this.fade(sprite, dist(g, p) < g.r ? 0.55 : 1); else sprite.alpha = 1;
      this.scorch(sprite, g);
    });
    this.draw('bushes', arena.bushes, (b) => ({
      shadow: this.shadow(b.x + 3, b.y + 5, 2, 0.9),
      sprite: this.add.image(b.x, b.y, 'bush').setDepth(4).setRotation(b.turn),
    }), ({ sprite }, b) => {
      sprite.setTexture(b.berries <= 0 ? 'bush_empty' : b.nightlock ? 'nightlock' : 'bush');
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
  }
  makeTree({ x, y, art, scale, turn, sway }) {
    const sprite = this.add.image(x, y, art).setDepth(20).setScale(scale).setRotation(turn);
    this.tweens.add({ targets: sprite, angle: sprite.angle + sway.by, scaleX: scale * 1.025, scaleY: scale * 1.025, duration: sway.ms, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: sway.delay });
    return { shadow: this.shadow(x + 14, y + 16, 2, scale, 'treeShadow'), sprite };
  }
  // The colour things turn once fire or poison has passed over them.
  scorch(sprite, { ruinedBy }) { if (ruinedBy) sprite.setTint(HAZARDS[ruinedBy].scenery); }

  // ----- what people and animals leave, lose and build -----
  drawThings() {
    const { arena } = this, { player: p } = arena, now = arena.time.now;
    this.draw('items', arena.items, ({ kind, x, y, turn, bob }) => {
      const sprite = this.add.image(x, y, kind).setDepth(3).setRotation(turn);
      this.tweens.add({ targets: sprite, scale: 1.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: bob });
      return { sprite };
    });
    // yours and theirs
    this.draw('shelters', arena.shelter ? [...arena.camps, arena.shelter] : arena.camps, (s) => {
      const sprite = this.add.image(s.x, s.y, 'shelter').setDepth(21);
      if (s === arena.shelter) this.tweens.add({ targets: sprite.setScale(0.2), scale: 1, duration: 450, ease: 'Back.out' });
      return { shadow: this.shadow(s.x + 6, s.y + 8, 2, 0.9, 'treeShadow'), sprite };
    }, ({ sprite }, s) => {
      const yours = s === arena.shelter;
      sprite.setTint(yours ? 0xffffff : 0xd8cfae);
      this.fade(sprite, (yours ? p.sheltered : dist(s, p) < 40) ? 0.5 : 1);
    });
    this.draw('fires', arena.fires(), (f) => this.makeFire(f), (parts, f) => { if (f.smoking && !parts.smoke) parts.smoke = this.makeSmoke(f); });
    // a rival's snare is hard to make out in the grass
    this.draw('snares', arena.snares, ({ x, y, owner }) => ({ sprite: this.add.image(x, y, 'snare').setDepth(3).setAlpha(owner.isPlayer ? 0.85 : 0.45) }));
    this.draw('gifts', arena.gifts, ({ x, y }) => ({ sprite: this.add.image(x, y, 'parachute').setDepth(29), shadow: this.shadow(x, y, 3, 1).setAlpha(0.3) }), ({ sprite, shadow }, g) => {
      const left = arena.giftHeight(g), swing = Math.sin(left * 14) * left;
      sprite.setPosition(g.x + swing * 16, g.y - left * 210).setRotation(swing * 0.25).setScale(1 + left * 0.5);
      shadow.setScale(1.2 - left * 0.7);
    });

    this.draw('nests', arena.nests.filter((n) => n.hanging), ({ x, y }) => ({ sprite: this.add.image(x, y, 'nest').setDepth(22) }), ({ sprite }, n) => { sprite.rotation = Math.sin(now / 700 + n.x) * 0.08; });
    this.draw('swarms', arena.swarms, () => ({
      cloud: this.add.particles(0, 0, 'jacker', { x: { min: -16, max: 16 }, y: { min: -16, max: 16 }, speed: { min: 20, max: 70 }, lifespan: 260, rotate: { min: 0, max: 360 }, frequency: 14 }).setDepth(27),
    }), ({ cloud }, w) => cloud.setPosition(w.x, w.y));
    this.draw('jays', arena.jays, ({ x, y }) => ({ sprite: this.add.image(x, y, 'mockingjay').setDepth(23).setData('perch', x) }), ({ sprite }, jay) => {
      if (sprite.getData('perch') === jay.x) return;
      sprite.setData('perch', jay.x).setRotation(Phaser.Math.Angle.Between(sprite.x, sprite.y, jay.x, jay.y));
      this.tweens.add({ targets: sprite, x: jay.x, y: jay.y, duration: 1100, ease: 'Sine.inOut' });
    });

    this.draw('blood', arena.blood, ({ x, y }) => ({ sprite: this.add.image(x, y, 'blood').setDepth(2).setRotation(Math.random() * 6).setScale(0.7 + Math.random() * 0.5) }),
      ({ sprite }, d) => sprite.setAlpha(clamp(Math.min(1 - ((now - d.at) / CFG.BLOOD_MS) ** 3, (d.until - now) / CFG.WASH_MS), 0, 1)));
    this.draw('tracks', arena.tracks.filter((d) => this.shows(d)), ({ x, y, angle }) => ({ sprite: this.add.image(x, y, 'footprints').setDepth(2).setRotation(angle) }),
      ({ sprite }, d) => sprite.setAlpha(clamp((d.until - now) / CFG.TRACK_MS, 0, 1) * 0.75));
  }
  makeFire({ x, y }) {
    const glow = this.add.image(x, y, 'spark').setDepth(3).setScale(16).setTint(0xff9a3c).setAlpha(0.4);
    this.tweens.add({ targets: glow, scale: 19, alpha: 0.28, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const flames = this.add.particles(x, y, 'spark', {
      speedY: { min: -46, max: -18 }, speedX: { min: -9, max: 9 }, lifespan: { min: 300, max: 650 }, scale: { start: 1.8, end: 0.2 }, tint: [0xffd166, 0xff8a3c, 0xe5484d], frequency: 45,
    }).setDepth(7);
    return { glow, flames };
  }
  makeSmoke({ x, y }) {
    return this.add.particles(x, y - 14, 'dust', {
      speedY: { min: -60, max: -35 }, speedX: { min: -4, max: 14 }, lifespan: 3200, scale: { start: 1, end: 4 }, alpha: { start: 0.35, end: 0 }, tint: 0x9a9a9a, frequency: 160,
    }).setDepth(27);
  }

  // ----- fire and poison closing in -----
  setupHazards() {
    this.groundG = this.add.graphics().setDepth(2.5); // scorched earth, under everyone's feet
    this.fogG = this.add.graphics().setDepth(23); // poison hangs over the treetops
    const drift = (key, config) => this.add.particles(0, 0, key, { emitting: false, ...config });
    this.hazardFx = {
      fire: drift('flame', { speedY: { min: -70, max: -30 }, speedX: { min: -10, max: 10 }, lifespan: { min: 450, max: 900 }, scale: { start: 1.1, end: 0.2 }, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD' }).setDepth(22),
      poison: drift('fog', { speed: { min: 4, max: 16 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.7, end: 1.5 }, alpha: { start: 0.4, end: 0 }, tint: 0xc98bf0 }).setDepth(24),
      smoke: drift('fog', { speedY: { min: -26, max: -10 }, speedX: { min: 4, max: 18 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.4, end: 1.2 }, alpha: { start: 0.6, end: 0 }, tint: 0x8a837c }).setDepth(24),
    };
  }
  drawHazards() {
    const { arena } = this, taken = arena.zones.filter((z) => z.stage === 'sweeping' || z.stage === 'closed');
    const fronts = taken.map((z) => arena.zoneFront(z)).join();
    if (fronts !== this.fronts) {
      this.fronts = fronts;
      this.groundG.clear(); this.fogG.clear();
      taken.forEach((z) => {
        const hazard = HAZARDS[z.kind], outline = arena.zoneOutline(z, arena.zoneFront(z));
        (z.kind === 'fire' ? this.groundG : this.fogG).fillStyle(hazard.ground, hazard.groundAlpha).fillPoints(outline, true, true);
        this.groundG.lineStyle(6, hazard.edge, 0.55).strokePoints(outline, true, true);
      });
    }
    // flames, fog and the first smoke, only where the camera is looking
    const { worldView } = this.camera;
    for (let i = 0; i < 5; i++) {
      const spot = { x: worldView.x + Math.random() * worldView.width, y: worldView.y + Math.random() * worldView.height };
      const z = arena.doomedAt(spot);
      if (!z) continue;
      if (z.kind === 'fire' && arena.hazardAt(spot)) this.hazardFx.fire.emitParticleAt(spot.x, spot.y);
      else if (i < 2) this.hazardFx[z.kind === 'fire' ? 'smoke' : 'poison'].emitParticleAt(spot.x, spot.y);
    }
  }

  // ----- moments -----
  // Birds break from the rim, away from the zone about to close, over this spot.
  birdsScattered(near) {
    const inward = Math.atan2(CENTER - near.y, CENTER - near.x);
    for (let i = 0; i < 4; i++) {
      const side = (Math.random() - 0.5) * 420, back = 380 + Math.random() * 120;
      const from = { x: near.x - Math.cos(inward) * back - Math.sin(inward) * side, y: near.y - Math.sin(inward) * back + Math.cos(inward) * side };
      const bird = this.add.image(from.x, from.y, 'bird').setDepth(28).setRotation(inward).setScale(0.8 + Math.random() * 0.4);
      this.tweens.add({ targets: bird, scaleY: bird.scaleY * 0.35, duration: 110 + Math.random() * 40, yoyo: true, repeat: -1 });
      this.tweens.add({ targets: bird, x: from.x + Math.cos(inward) * 1000, y: from.y + Math.sin(inward) * 1000, duration: 2600 + Math.random() * 700, delay: i * 90, onComplete: () => this.remove(bird) });
    }
  }
  // You heard something, this way: a ripple beside you.
  heard(angle, loud) {
    const { player: p } = this.arena, g = this.add.graphics({ x: p.x, y: p.y }).setDepth(25).setAlpha(0.35 + 0.5 * loud);
    [0, 1, 2].forEach((i) => g.lineStyle(3 - i * 0.7, 0xf2e6c9, 1 - i * 0.28).beginPath().arc(0, 0, 50 + i * 8, angle - 0.26, angle + 0.26).strokePath());
    this.tweens.add({ targets: g, alpha: 0, scale: 1.12, duration: 650, onComplete: () => g.destroy() });
  }
  jayCalled(jay) { this.tweens.add({ targets: this.drawingOf('jays', jay).sprite, scale: 1.3, duration: 160, yoyo: true, repeat: 2 }); }
  picked(bush) { this.tweens.add({ targets: this.drawingOf('bushes', bush).sprite, scale: { from: 1.15, to: 1 }, duration: 250 }); }
  // Someone working at something: chips fly between them.
  chipped(who, at, n) { this.arena.chipFx.explode(n, (who.x + at.x) / 2, (who.y + at.y) / 2); }
  gathered(source) {
    if (source.gives !== 'wood') return;
    const { sprite } = this.drawingOf('trees', source);
    this.tweens.add({ targets: sprite, scale: sprite.scale * 1.05, duration: 90, yoyo: true });
  }
  snareSprung({ x, y }) { this.arena.dustFx.explode(5, x, y); }
  nestFell({ x, y }) { this.arena.puffFx.explode(6, x, y); }
  shelterBuilt({ x, y }) { this.arena.puffFx.explode(10, x, y); }
  dawned() { this.camera.fadeIn(900, 5, 8, 24); }
}
