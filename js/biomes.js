// The land: one biome per wedge of the arena, each with its own rule, growth and materials.
// The centre is neutral ground. Everything here follows from the seed, except what gets used up.
// Mixed into GameScene.
const BiomeMixin = {
  setupBiomes() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-biomes`]);
    this.biomes = rnd.shuffle(Object.keys(BIOMES)); // by wedge
    this.dryPonds();
    const middle = (kind) => this.biomes.indexOf(kind) * WEDGE_ANGLE;
    const spot = (kind, r) => { const a = middle(kind) + rnd.realInRange(-0.35, 0.35); return { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }; };

    this.cave = this.clearOfPonds(() => ({ ...spot('hills', rnd.between(640, 1040)), r: CFG.CAVE_RADIUS }));
    this.cave.stones = [];
    this.cache = { ...spot('ruins', 1180), open: false };
    this.mud = [];
    for (let tries = 0; this.mud.length < 9 && tries < 500; tries++) {
      const m = { ...this.somewhereIn('marsh', this.mud.length % 2 === 0, rnd), rx: rnd.between(70, 110), ry: rnd.between(45, 75) };
      const crowded = this.mud.some((o) => dist(o, m) < 130) || this.ponds.some((p) => this.pondValue(p, m.x, m.y) < 2.6);
      if (!crowded) this.mud.push(m);
    }
  },
  // Harder Games leave some areas without a pond. The forest keeps the one its river runs into.
  dryPonds() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-ponds`]), others = this.ponds.filter((p) => !this.isIn(p, 'forest'));
    const dry = rnd.shuffle(others).slice(0, this.ponds.length - CFG.PONDS);
    this.ponds = this.ponds.filter((p) => !dry.includes(p));
  },
  clearOfPonds(pick) {
    let spot;
    for (let tries = 0; tries < 60; tries++) { spot = pick(); if (!this.inPond(spot.x, spot.y, 3) && !this.inPond(spot.x, spot.y + CFG.CAVE_WALL.r * 2, 1.7)) break; } // nor may its mouth open on one
    return spot;
  },

  // ----- where things are -----
  biomeAt(point) { return dist(point, { x: CENTER, y: CENTER }) < CFG.CLOSE_CORE ? null : this.biomes[wedgeOf(point)]; },
  isIn(point, biome) { return this.biomeAt(point) === biome; },
  inCave(point) { return dist(point, this.cave) < this.cave.r; },
  // Boulders on three sides: solid to people, animals, sight and arrows.
  buildCave() {
    const { r, stone, from, to, stones } = CFG.CAVE_WALL, { x, y } = this.cave;
    for (let i = 0; i < stones; i++) {
      const a = from + ((to - from) * i) / (stones - 1), at = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      this.addObstacle(at.x, at.y, stone);
      this.cave.stones.push(at);
      this.walls.push(at);
    }
  },
  // Where to head first when the cave's wall is between two points: its mouth, or round it if both are outside.
  roundCave(from, to) {
    const { cave } = this, { r, stone } = CFG.CAVE_WALL, rim = r + stone, mouth = { x: cave.x, y: cave.y + rim + stone };
    const within = (o) => dist(o, cave) < r || (Math.abs(o.x - cave.x) < stone * 1.5 && o.y > cave.y && o.y < cave.y + r + 10); // the mouth itself counts
    if (within(from)) return within(to) ? to : mouth;
    if (within(to)) return Math.abs(from.x - cave.x) < (from.y - cave.y - r) * 0.5 ? to : this.roundCave(from, mouth);
    const dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy) || 1, cx = cave.x - from.x, cy = cave.y - from.y;
    const along = (cx * dx + cy * dy) / long, off = Math.abs(cx * dy - cy * dx) / long; // how far on they'd pass it, and how far to its side
    if (along < 0 || along > long || off > rim + 14) return to;
    const a = Math.atan2(-cy, -cx), turn = Phaser.Math.Angle.Wrap(Math.atan2(to.y - cave.y, to.x - cave.x) - a) < 0 ? -0.6 : 0.6;
    return { x: cave.x + Math.cos(a + turn) * (rim + 40), y: cave.y + Math.sin(a + turn) * (rim + 40) }; // a little farther round
  },
  inMud(x, y) { return this.mud.some((m) => this.pondValue(m, x, y) < 1); },
  // Speed on this ground, for people and animals alike.
  groundScale(t) { return this.isWading(t) ? (this.isDeep(t) ? this.swimPace(t) : 0.5) : this.inMud(t.x, t.y) ? CFG.MUD_SLOW : 1; },
  // How much farther or nearer someone standing in the open here is spotted.
  exposure(t) { const biome = this.biomeAt(t); return (biome ? BIOMES[biome].sight : 1) * this.byHeight(CFG.CRAG_EXPOSED, t); },
  // A random point in a biome's far or near zone (or the centre, for null).
  somewhereIn(biome, far, rnd = this.rnd) {
    for (let tries = 0; tries < 2000; tries++) {
      const at = { x: rnd.between(60, CFG.WORLD - 60), y: rnd.between(60, CFG.WORLD - 60) };
      const r = dist(at, { x: CENTER, y: CENTER });
      if (biome ? this.biomeAt(at) === biome && r >= CFG.CLOSE_MID === far : r < CFG.CLOSE_CORE) return at;
    }
    return { x: 120, y: 120 };
  },
  // Do ruined walls, the cave's wall, a hill or a crag stand between two people?
  wallBetween(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    return this.cragBetween(a, b) || this.hillBetween(a, b) || this.walls.some((w) => {
      const along = ((w.x - a.x) * dx + (w.y - a.y) * dy) / len2;
      return along > 0 && along < 1 && Math.hypot(a.x + dx * along - w.x, a.y + dy * along - w.y) < 14;
    });
  },

  // ----- growing the arena -----
  // Calls plant(spot, biome) for every tree, rock and so on. It returns false if the spot won't do.
  grow(what, plant, rnd = this.rnd) {
    for (const [biome, growth] of [...Object.entries(BIOMES), [null, CENTRE_GROWTH]]) {
      const total = what === 'bushes' ? plenty(growth.bushes) : growth[what], far = Math.round(total * (growth.far.includes(what) ? 0.65 : 0.5));
      for (let done = 0, tries = 0; done < total && tries < 3000; tries++) {
        if (plant(this.somewhereIn(biome, done < far, rnd), biome) !== false) done += 1;
      }
    }
  },

  // Broken walls: three blocks in a row, solid to people, sight and arrows.
  buildWalls(free) {
    this.walls = [];
    const rnd = this.rnd;
    for (let built = 0, tries = 0; built < CFG.WALLS && tries < 2000; tries++) {
      const at = this.somewhereIn('ruins', built % 2 === 0), a = rnd.realInRange(0, Math.PI);
      const blocks = [-1, 0, 1].map((i) => ({ x: at.x + Math.cos(a) * 34 * i, y: at.y + Math.sin(a) * 34 * i }));
      if (!blocks.every((b) => free(b.x, b.y, 600, 75))) continue;
      built += 1;
      blocks.forEach(({ x, y }) => {
        const block = { x, y, canopy: false, wall: true, left: 0, art: `wall${rnd.between(0, 1)}`, turn: a };
        this.addObstacle(x, y, 17);
        this.walls.push(block);
        this.trees.push(block);
      });
    }
  },
  buildHerbs(free) {
    this.herbs = [];
    this.grow('herbs', (at) => {
      if (!free(at.x, at.y, 420, 36) || this.herbs.some((h) => dist(h, at) < 60)) return false;
      this.herbs.push({ ...at, gives: 'herbs', left: 1 });
    });
  },

  // ----- gathering -----
  sources() { return [...this.trees, ...this.herbs, ...this.grass]; },
  // What the player could gather from where they stand: the first kind they have room for.
  nearSource(p) {
    const within = (list, reach) => this.nearest(list.filter((s) => s.left > 0), p, reach);
    const found = [within(this.herbs, 36), within(this.trees.filter((t) => t.canopy), 34), within(this.trees.filter((t) => !t.canopy), 42), within(this.grass, 34)].filter(Boolean);
    return found.find((s) => p.pack.room(s.gives)) || found[0];
  },
  gatherTime(p, source) { return CFG.GATHER_SECONDS[source.gives] * (source.gives === 'wood' && p.weapon === 'axe' ? 0.5 : 1) * (this.knows(p, 'hands') ? 0.5 : 1); },
  gatherHint(p, source) {
    const name = ITEMS[source.gives].label.toLowerCase();
    if (!p.pack.room(source.gives)) return `No room for ${name}`;
    if (p.gather > 0) return `Gathering ${name}… ${Math.round((p.gather / this.gatherTime(p, source)) * 100)}%`;
    return `Hold E  Gather ${name}${source.left > 1 ? ` (${source.left} left)` : ''}${source.gives === 'fibre' ? ' · stripped grass hides no one' : ''}`;
  },
  updateGather(p, source, dt) {
    if (!source || !p.pack.room(source.gives)) { p.gather = 0; return; }
    p.setRotation(Phaser.Math.Angle.Between(p.x, p.y, source.x, source.y));
    if (this.time.now > p.attackingUntil) {
      p.attackingUntil = this.time.now + 400;
      this.view.worked(p, source);
      SFX.chop();
    }
    p.gather += dt;
    if (p.gather < this.gatherTime(p, source)) return;
    p.gather = 0;
    const kind = source.gives;
    p.pack.add(kind);
    source.left -= 1;
    this.view.gathered(source);
    this.stirNest(source.nest, p, CFG.NEST_CHOP_CHANCE);
    this.explain(kind, `${ITEMS[kind].label}: ${ITEMS[kind].about}`);
    if (kind === 'wood' && p.pack.count('wood') === CFG.WOOD_FOR_SHELTER && !this.shelter) this.log(`You have ${CFG.WOOD_FOR_SHELTER} wood: enough for a shelter. Press B.`);
  },
  // Overnight a few herbs come back, and grass that wasn't stripped bare thickens again.
  regrowPlants() {
    const bare = this.herbs.filter((h) => !h.left && !this.doomedAt(h));
    this.rnd.shuffle(bare).slice(0, CFG.HERBS_REGROW).forEach((h) => { h.left = 1; });
    this.standingGrass().filter((g) => !this.doomedAt(g)).forEach((g) => { g.left = CFG.SOURCE_YIELD.fibre; });
  },

  // ----- the cache: one search, and it can be heard -----
  startCache() {
    this.startAction('Forcing the cache open', CFG.CACHE_SECONDS, () => {
      this.lootCache();
      this.log('The cache holds a ration, a salve and a snare. That was loud.');
    });
  },
  lootCache(by = []) {
    this.openCache();
    this.disturb(this.cache, CFG.CACHE_NOISE, by);
    ['food', 'salve', 'snare'].forEach((kind, i) => this.addItem(kind, this.cache.x - 24 + i * 24, this.cache.y + 26));
  },
  openCache() { this.cache.open = true; },

  // ----- each frame -----
  updateBiomes() {
    const biome = this.biomeAt(this.player);
    if (biome) this.explain(`biome-${biome}`, `${BIOMES[biome].label}: ${BIOMES[biome].rule}`);
    this.feelDrought(this.player);
  },

  biomeSnapshot() { return { sources: this.sources().map((s) => s.left ?? null), cacheOpen: this.cache.open }; },
  restoreBiomes(saved) {
    this.sources().forEach((s, i) => { if (saved.sources[i] !== null) s.left = saved.sources[i]; });
    if (saved.cacheOpen) this.openCache();
  },
};
