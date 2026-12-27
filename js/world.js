// The arena itself: ponds, trees, rocks, bushes, grass, the Stockpile and your shelter, what lies on the ground, and what hides you.
// Mixed into GameScene.
const WorldMixin = {
  layoutPonds() {
    const rnd = this.rnd;
    for (let i = 0; i < 5; i++) {
      const a = ((Math.PI * 2) / 5) * i + rnd.realInRange(-0.35, 0.35);
      const d = rnd.between(560, 820) * K;
      this.ponds.push({ x: CENTER + Math.cos(a) * d, y: CENTER + Math.sin(a) * d, rx: rnd.between(95, 150), ry: rnd.between(62, 100) });
    }
  },

  buildWater() {
    // Slowly drifting ripples, clipped to each pond
    this.ponds.forEach((p) => {
      const shape = this.make.graphics({ add: false });
      shape.fillStyle(0xffffff).fillEllipse(p.x, p.y, p.rx * 2 - 6, p.ry * 2 - 6);
      const mask = shape.createGeometryMask();
      const a = this.add.tileSprite(p.x, p.y, p.rx * 2, p.ry * 2, 'waves').setDepth(1).setAlpha(0.32).setMask(mask);
      const b = this.add.tileSprite(p.x, p.y, p.rx * 2, p.ry * 2, 'waves').setDepth(1).setAlpha(0.2).setMask(mask).setTileScale(1.4);
      this.waveSprites.push(a, b);
      const glint = this.add.ellipse(p.x - p.rx * 0.3, p.y - p.ry * 0.35, p.rx * 0.7, p.ry * 0.35, 0xffffff, 0.08).setDepth(1).setMask(mask);
      this.tweens.add({ targets: glint, alpha: 0.16, scaleX: 1.15, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
  },

  buildArena() {
    const rnd = this.rnd;
    this.obstacles = this.physics.add.staticGroup();

    this.add.image(CENTER + 14, CENTER + 22, 'stockShadow').setDepth(2);
    const stock = this.obstacles.create(CENTER, CENTER, 'stockpile').setDepth(6);
    stock.body.setCircle(48, 50, 22);

    const free = (x, y, minCenter, gap) => {
      if (Math.hypot(x - CENTER, y - CENTER) < minCenter) return false;
      if (this.ponds.some((p) => this.pondValue(p, x, y) < 1.7)) return false;
      if ([this.cave, this.cache].some((l) => Math.hypot(l.x - x, l.y - y) < 80)) return false;
      return !this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < gap);
    };

    this.buildLandmarks();
    this.buildWalls(free);
    this.grow('rocks', (at) => (free(at.x, at.y, 420, 72) ? this.plantRock(at) : false));
    this.grow('trees', (at, biome) => (free(at.x, at.y, 420, 66) ? this.plantTree(at, biome) : false));
    this.grow('bushes', (at) => (free(at.x, at.y, 320, 40) ? this.plantBush(at) : false));
    this.buildHerbs(free);
    this.buildGrass(free);

    // Stockpile supplies near the mouth, and a little food and water farther out
    const ring = (n, r0, r1, kind) => {
      for (let i = 0; i < n; i++) {
        const a = rnd.realInRange(0, Math.PI * 2), r = rnd.between(r0, r1);
        this.addItem(kind, CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r);
      }
    };
    // every real weapon in the arena starts here
    ring(5, 95, 150, 'knife');
    ring(4, 95, 150, 'spear');
    ring(2, 95, 135, 'axe');
    ring(2, 95, 135, 'bow');
    ring(3, 120, 170, 'arrows');
    ring(6, 100, 210, 'food');
    ring(6, 100, 240, 'water');
    ring(3, 150, 240, 'bandage');
    ring(1, 450 * K, 900 * K, 'food');
    ring(3, 450 * K, 900 * K, 'water');
    // the rest was left behind in the ruins
    ['bandage', 'food', 'snare', 'stone', 'water'].forEach((kind, i) => { const at = this.somewhereIn('ruins', i % 2 === 0); this.addItem(kind, at.x, at.y); });
  },

  plantRock({ x, y }) {
    const rnd = this.rnd;
    this.add.image(x + 5, y + 7, 'shadow').setDepth(2).setScale(1.3);
    const s = this.obstacles.create(x, y, `rock${rnd.between(0, 2)}`).setDepth(5).setRotation(rnd.realInRange(-0.5, 0.5));
    s.body.setCircle(17, 11, 11);
    this.trees.push({ x, y, canopy: false, sprite: s, gives: 'stone', left: CFG.SOURCE_YIELD.stone });
  },

  plantTree({ x, y }, biome) {
    const rnd = this.rnd;
    const pines = { forest: 0.5, hills: 0.9, marsh: 0, meadow: 0 }[biome] ?? 0.3;
    const key = rnd.frac() < pines ? `pine${rnd.between(0, 1)}` : `tree${rnd.between(0, 2)}`;
    const scale = rnd.realInRange(0.85, 1.2);
    this.add.image(x + 14, y + 16, 'treeShadow').setDepth(2).setScale(scale);
    const s = this.add.image(x, y, key).setDepth(20).setScale(scale).setRotation(rnd.realInRange(0, Math.PI * 2));
    // only the trunk blocks movement; the canopy is overhead
    const trunk = this.add.zone(x, y, 20, 20);
    this.physics.add.existing(trunk, true);
    trunk.body.setCircle(10);
    this.obstacles.add(trunk);
    this.tweens.add({ targets: s, angle: s.angle + rnd.realInRange(1.5, 3), scaleX: scale * 1.025, scaleY: scale * 1.025, duration: rnd.between(1800, 3400), yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: rnd.between(0, 2000) });
    this.trees.push({ x, y, canopy: true, sprite: s, r: 40 * scale, gives: 'wood', left: CFG.SOURCE_YIELD.wood });
  },

  plantBush({ x, y }) {
    this.add.image(x + 3, y + 5, 'shadow').setDepth(2).setScale(0.9);
    const s = this.add.image(x, y, 'bush').setDepth(4).setRotation(this.rnd.realInRange(0, 6));
    this.bushes.push({ x, y, sprite: s, berries: CFG.BERRIES_PER_BUSH, regen: 0 });
  },

  // Patches of tall grass: cover to hide in, for you and for them.
  buildGrass(free) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-grass`]);
    this.grow('grass', ({ x, y }) => {
      if (!free(x, y, 400, 46) || this.grass.some((g) => Math.hypot(g.x - x, g.y - y) < 120)) return false;
      const scale = rnd.realInRange(0.9, 1.25), texture = `grass${rnd.between(0, 2)}`;
      const sprite = this.add.image(x, y, texture).setDepth(12).setScale(scale).setFlipX(rnd.frac() < 0.5);
      this.grass.push({ x, y, sprite, texture, r: 48 * scale, gives: 'fibre', left: CFG.SOURCE_YIELD.fibre });
    }, rnd);
  },

  pondValue(p, x, y) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    return dx * dx + dy * dy; // < 1 means inside
  },
  inPond(x, y, margin = 1) { return this.ponds.some((p) => this.pondValue(p, x, y) <= margin); },
  // The nearest dry ground: where things that fall in a pond wash up, and as close as a rival will go.
  ashore(x, y) {
    const pond = this.ponds.find((p) => this.pondValue(p, x, y) < 1.3);
    if (!pond) return { x, y };
    const a = Math.atan2((y - pond.y) / pond.ry, (x - pond.x) / pond.rx), out = Math.sqrt(1.3);
    return { x: pond.x + Math.cos(a) * pond.rx * out, y: pond.y + Math.sin(a) * pond.ry * out };
  },
  inCover(t) { return this.underCanopy(t) || this.inCave(t) || this.standingGrass().some((g) => Math.hypot(g.x - t.x, g.y - t.y) < g.r); },
  standingGrass() { return this.grass.filter((g) => g.left > 0); }, // stripped clumps hide no one
  // hidden = in cover; concealed = in cover, keeping still or sneaking, and not just fought
  updateCover(t) {
    t.hidden = !!t.up || this.inCover(t);
    t.sheltered = this.inShelter(t) || this.atCamp(t);
    t.concealed = t.sheltered || (t.hidden && t.body.velocity.length() < CFG.QUIET_SPEED && this.time.now > t.revealedUntil);
  },
  underCanopy({ x, y }) { return this.trees.some((tr) => tr.canopy && (tr.x - x) ** 2 + (tr.y - y) ** 2 < (tr.r * 0.75) ** 2); },
  inShelter(t) { return !!this.shelter && (t.isPlayer || this.isAlly(t)) && Math.hypot(this.shelter.x - t.x, this.shelter.y - t.y) < 36; },

  addItem(kind, atX, atY) {
    const { x, y } = this.ashore(atX, atY);
    const sprite = this.add.image(x, y, kind).setDepth(3).setRotation(this.rnd.realInRange(-0.8, 0.8));
    this.tweens.add({ targets: sprite, scale: 1.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: this.rnd.between(0, 900) });
    const item = { kind, x, y, sprite };
    this.items.push(item);
    return item;
  },
  removeItem(item) {
    this.tweens.killTweensOf(item.sprite);
    item.sprite.destroy();
    this.items = this.items.filter((i) => i !== item);
  },

  removeShelter() {
    this.shelter.sprite.destroy();
    this.shelter.shadow.destroy();
    this.shelter = null;
  },

  placeShelter(x, y) {
    const shadow = this.add.image(x + 6, y + 8, 'treeShadow').setDepth(2).setScale(0.9);
    const sprite = this.add.image(x, y, 'shelter').setDepth(21);
    sprite.setScale(0.2);
    this.tweens.add({ targets: sprite, scale: 1, duration: 450, ease: 'Back.out' });
    this.shelter = { x, y, sprite, shadow };
  },

  nearestPondPoint(from) {
    const banks = this.ponds.flatMap((p) => {
      const facing = Math.atan2((from.y - p.y) / p.ry, (from.x - p.x) / p.rx);
      // the near bank, or another side if fire or poison has reached it
      return [0, 1, -1, 2, -2, 3].map((turn) => ({ x: p.x + Math.cos(facing + turn) * p.rx * 1.08, y: p.y + Math.sin(facing + turn) * p.ry * 1.08 }));
    });
    return this.nearest(banks.filter((b) => !this.doomedAt(b)), from) || this.nearest(banks, from);
  },

  // ----- from one day to the next -----
  worldSnapshot() {
    return {
      items: this.items.map((i) => ({ kind: i.kind, x: i.x, y: i.y, count: i.count ?? null })),
      bushes: this.bushes.map((b) => b.berries),
      shelter: this.shelter ? { x: this.shelter.x, y: this.shelter.y } : null,
    };
  },
  restoreWorld({ items, bushes, shelter }) {
    this.items.slice().forEach((i) => this.removeItem(i));
    items.forEach((i) => { const item = this.addItem(i.kind, i.x, i.y); if (i.count !== null) item.count = i.count; });
    this.bushes.forEach((b, i) => { b.berries = bushes[i]; this.showBush(b); });
    if (shelter) this.placeShelter(shelter.x, shelter.y);
  },
  regrowBushes() { this.bushes.forEach((b) => { b.berries = Math.min(CFG.BERRIES_PER_BUSH, b.berries + 1); this.showBush(b); }); },
};
