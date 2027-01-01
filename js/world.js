// The arena itself: ponds, trees, rocks, bushes, grass, the Cornucopia and your shelter, what lies on the ground, and what hides you.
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

  buildArena() {
    const rnd = this.rnd;
    this.obstacles = this.physics.add.staticGroup();

    this.addObstacle(CENTER, CENTER, 48);

    const free = (x, y, minCenter, gap) => {
      if (Math.hypot(x - CENTER, y - CENTER) < Math.max(minCenter, this.lake ? CFG.LAKE_PLATES + 40 : 0)) return false; // nothing on or between the plates
      if (this.ponds.some((p) => this.pondValue(p, x, y) < 1.7)) return false;
      if (dist(this.cache, { x, y }) < 80 || dist(this.cave, { x, y }) < CFG.CAVE_WALL.r + 60) return false;
      return !this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < gap);
    };

    this.buildWalls(free);
    this.buildCave();
    this.grow('rocks', (at) => (free(at.x, at.y, 420, 72) ? this.plantRock(at) : false));
    this.grow('trees', (at, biome) => (free(at.x, at.y, 420, 66) ? this.plantTree(at, biome) : false));
    this.grow('bushes', (at) => (free(at.x, at.y, 320, 40) ? this.plantBush(at) : false));
    this.buildHerbs(free);
    this.buildGrass(free);
    this.digRiver();
    this.buildCrags();
    this.buildHills();
    this.buildHurdles();

    // Cornucopia supplies near the mouth, and a little food and water farther out
    const ring = (n, r0, r1, kind) => {
      for (let i = 0; i < n; i++) {
        const a = rnd.realInRange(0, Math.PI * 2), r = rnd.between(r0, r1);
        this.addItem(kind, CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r);
      }
    };
    // every real weapon in the arena starts here
    ring(5, 75, 120, 'knife');
    ring(4, 70, 115, 'spear');
    ring(2, 65, 95, 'axe');
    ring(2, 65, 95, 'bow');
    ring(3, 120, 170, 'arrows');
    ring(6, 100, 210, 'food');
    ring(6, 100, 240, 'water');
    ring(3, 150, 240, 'bandage');
    ring(1, 450 * K, 900 * K, 'food');
    ring(3, 450 * K, 900 * K, 'water');
    // the rest was left behind in the ruins
    ['bandage', 'food', 'snare', 'stone', 'water'].forEach((kind, i) => { const at = this.somewhereIn('ruins', i % 2 === 0); this.addItem(kind, at.x, at.y); });
  },

  brace({ body }, on) { body.immovable = on; body.pushable = !on; }, // Phaser moves a round body unless both say no
  // Rocks stop people, braced or not.
  blockTributes() { this.physics.add.collider(this.tributeGroup, this.obstacles, null, (t, solid) => { this.brace(t, false); return !(t.leap && solid.low); }); },
  // Something solid that people and arrows run into.
  addObstacle(x, y, r) {
    const zone = this.add.zone(x, y, r * 2, r * 2);
    this.physics.add.existing(zone, true);
    zone.body.setCircle(r);
    this.obstacles.add(zone);
    return zone;
  },

  // Each plant and rock keeps how it looks (art, turn, scale), so it's the same every time this seed is played.
  plantRock({ x, y }) {
    const rnd = this.rnd;
    this.trees.push({ x, y, canopy: false, art: `rock${rnd.between(0, 2)}`, turn: rnd.realInRange(-0.5, 0.5), gives: 'stone', left: CFG.SOURCE_YIELD.stone, solid: Object.assign(this.addObstacle(x, y, 17), { low: true }) }); // low enough to jump
  },

  // Logs, fallen columns and low walls: three pieces in a row, solid to whoever doesn't jump. They come last, so everything else stays where it was.
  buildHurdles() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-hurdles`]), centre = { x: CENTER, y: CENTER };
    const open = (at) => dist(at, centre) > CFG.CLOSE_CORE && !this.inPond(at.x, at.y, 1.6) && this.riseAt(at) === 0 && !this.crags.some((c) => this.edgeOf(c, at).gap < CFG.CRAG_CLEAR)
      && dist(this.cave, at) > CFG.CAVE_WALL.r + 90 && dist(this.cache, at) > 80 && !this.trees.some((o) => dist(o, at) < 70);
    HURDLES.forEach(({ art, biome, count }) => {
      for (let built = 0, tries = 0; built < count && tries < 1000; tries++) {
        const at = this.somewhereIn(biome, tries % 2 === 0, rnd), turn = rnd.realInRange(0, Math.PI), pieces = [-1, 0, 1].map((i) => ({ x: at.x + Math.cos(turn) * 34 * i, y: at.y + Math.sin(turn) * 34 * i }));
        if (!pieces.every(open)) continue;
        built += 1;
        pieces.forEach(({ x, y }, i) => this.trees.push({ x, y, canopy: false, hurdle: art, left: 0, art: `${art}${i === 1 ? 1 : 0}`, turn: i === 2 ? turn + Math.PI : turn, solid: Object.assign(this.addObstacle(x, y, 17), { low: true, hurdle: true }) })); // the ends look alike
      }
    });
  },

  plantTree({ x, y }, biome) {
    const rnd = this.rnd;
    const pines = { forest: 0.5, hills: 0.9, marsh: 0, meadow: 0 }[biome] ?? 0.3;
    const art = rnd.frac() < pines ? `pine${rnd.between(0, 1)}` : `tree${rnd.between(0, 2)}`;
    const scale = rnd.realInRange(0.85, 1.2), turn = rnd.realInRange(0, Math.PI * 2);
    const sway = { by: rnd.realInRange(1.5, 3), ms: rnd.between(1800, 3400), delay: rnd.between(0, 2000) };
    this.trees.push({ x, y, canopy: true, art, scale, turn, sway, r: 40 * scale, gives: 'wood', left: CFG.SOURCE_YIELD.wood, solid: this.addObstacle(x, y, 10) }); // only the trunk blocks movement; the canopy is overhead
  },

  plantBush({ x, y }) { this.bushes.push({ x, y, turn: this.rnd.realInRange(0, 6), berries: CFG.BERRIES_PER_BUSH, regen: 0 }); },

  // Patches of tall grass: cover to hide in, for you and for them.
  buildGrass(free) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-grass`]);
    this.grow('grass', ({ x, y }) => {
      if (!free(x, y, 400, 46) || this.grass.some((g) => Math.hypot(g.x - x, g.y - y) < 120)) return false;
      const scale = rnd.realInRange(0.9, 1.25), art = `grass${rnd.between(0, 2)}`, flip = rnd.frac() < 0.5;
      this.grass.push({ x, y, art, scale, flip, r: 48 * scale, gives: 'fibre', left: CFG.SOURCE_YIELD.fibre });
    }, rnd);
  },

  pondValue(p, x, y) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    return dx * dx + dy * dy; // < 1 means inside
  },
  inPond(x, y, margin = 1) { return this.ponds.some((p) => this.pondValue(p, x, y) <= margin) || Math.min(this.lakeGap({ x, y }), this.riverGap({ x, y })) < (Math.sqrt(margin) - 1) * 100; }, // the lake and river count, as if they were 100 px from its middle to its bank
  // The nearest dry ground: where things that fall in a pond wash up, and as close as a rival will go.
  ashore(x, y) {
    if (this.lakeGap({ x, y }) < 14) return this.nearestBank({ x, y }, 14);
    if (this.riverGap({ x, y }) < 14 && this.pondValue(this.river.pond, x, y) >= 1.3) return this.riverBank({ x, y }, 1, 14);
    const pond = this.ponds.find((p) => this.pondValue(p, x, y) < 1.3);
    if (!pond) return { x, y };
    const a = Math.atan2((y - pond.y) / pond.ry, (x - pond.x) / pond.rx), out = Math.sqrt(1.3);
    const at = { x: pond.x + Math.cos(a) * pond.rx * out, y: pond.y + Math.sin(a) * pond.ry * out };
    return this.riverGap(at) < 14 ? this.riverBank(at, 1, 14) : at; // not in the river's mouth
  },
  leftArena({ x, y }) { return Math.min(x, y) < 0 || Math.max(x, y) > CFG.WORLD; },
  // The nearest spot to this one that someone could walk to from the ground, or from the top of the crag they stand on:
  // inside the arena, on dry land, and neither up on another crag nor in its edge.
  footing({ x, y }, crag = null) {
    const inside = (v) => clamp(v, CFG.EDGE_ROOM, CFG.WORLD - CFG.EDGE_ROOM), levels = [null, crag, crag && crag.base];
    const open = (at) => { const dry = this.ashore(at.x, at.y); return dry.x === at.x && dry.y === at.y && levels.includes(this.cragAt(at)) && !this.crags.some((c) => Math.abs(this.edgeOf(c, at).gap) < CFG.CRAG_STEP); };
    for (let far = 0; far < CFG.WORLD; far += 8) {
      const n = Math.max(1, Math.ceil(far / 2));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, at = { x: inside(x + Math.cos(a) * far), y: inside(y + Math.sin(a) * far) };
        if (open(at)) return at;
      }
    }
    return this.ashore(inside(x), inside(y));
  },
  inCover(t) { return this.underCanopy(t) || this.inCave(t) || this.standingGrass().some((g) => Math.hypot(g.x - t.x, g.y - t.y) < g.r); },
  standingGrass() { return this.grass.filter((g) => g.left > 0); }, // stripped clumps hide no one
  // hidden = in cover; concealed = in cover, keeping still or sneaking, and not climbing or just fought
  updateCover(t) {
    this.brace(t, false); // only for as long as someone leans on them: see jostle
    const painted = this.blendsIn(t);
    t.hidden = !!t.up || painted || this.inCover(t);
    t.sheltered = this.inShelter(t) || this.atCamp(t);
    t.concealed = t.sheltered || (t.hidden && t.body.velocity.length() < CFG.QUIET_SPEED && !this.climbOf(t) && this.time.now > t.revealedUntil);
  },
  // Up a tree or with a cave's rock at your back, nobody shoves you out. Nor into the river, from its very edge: only a blow does that.
  isBraced(t) { return !!t.up || this.inCave(t) || (!t.swims && !t.fords && this.riverGap(t) < 14); },
  // When two who move bump into each other: false if one is over the other's head. Those who are braced stay put.
  jostle(a, b) {
    this.bump(a, b);
    const braced = [a, b].map((o) => !o.isAnimal && this.isBraced(o)), both = braced[0] && braced[1];
    [a, b].forEach((o, i) => this.brace(o, braced[i] && !both));
    return !a.up && !b.up;
  },
  underCanopy({ x, y }) { return this.trees.some((tr) => tr.canopy && (tr.x - x) ** 2 + (tr.y - y) ** 2 < (tr.r * 0.75) ** 2); },
  inShelter(t) { return !!this.shelter && (t.isPlayer || this.isAlly(t)) && Math.hypot(this.shelter.x - t.x, this.shelter.y - t.y) < 36; },

  addItem(kind, atX, atY) {
    const item = { kind, ...this.ashore(atX, atY), turn: this.rnd.realInRange(-0.8, 0.8), bob: this.rnd.between(0, 900) };
    this.items.push(item);
    return item;
  },
  removeItem(item) {
    this.items = this.items.filter((i) => i !== item);
    this.losePull(item);
  },

  removeShelter() { this.shelter = null; },
  placeShelter(x, y) { this.shelter = { x, y }; },

  nearestPondPoint(from) {
    const banks = this.ponds.flatMap((p) => {
      const facing = Math.atan2((from.y - p.y) / p.ry, (from.x - p.x) / p.rx);
      // the near bank, or another side if fire or poison has reached it
      return [0, 1, -1, 2, -2, 3].map((turn) => ({ x: p.x + Math.cos(facing + turn) * p.rx * 1.08, y: p.y + Math.sin(facing + turn) * p.ry * 1.08 }));
    });
    if (this.lake) banks.push(this.nearestBank(from, 8));
    banks.push(this.riverBank(from, 1, 8));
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
    this.bushes.forEach((b, i) => { b.berries = bushes[i]; });
    if (shelter) this.placeShelter(shelter.x, shelter.y);
  },
  regrowBushes() { this.bushes.filter((b) => !b.frozen).forEach((b) => { b.berries = Math.min(CFG.BERRIES_PER_BUSH, b.berries + 1); }); },
};
