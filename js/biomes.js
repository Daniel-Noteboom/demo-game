// The land: one biome per wedge of the arena, each with its own rule, growth and materials.
// The centre is neutral ground. Everything here follows from the seed, except what gets used up.
// Mixed into GameScene.
const BiomeMixin = {
  setupBiomes() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-biomes`]);
    this.biomes = rnd.shuffle(Object.keys(BIOMES)); // by wedge
    const middle = (kind) => this.biomes.indexOf(kind) * WEDGE_ANGLE;
    const spot = (kind, r) => { const a = middle(kind) + rnd.realInRange(-0.35, 0.35); return { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }; };

    this.cave = this.clearOfPonds(() => ({ ...spot('hills', rnd.between(640, 1040)), r: CFG.CAVE_RADIUS }));
    this.cache = { ...spot('ruins', 1180), open: false };
    this.mud = [];
    for (let tries = 0; this.mud.length < 9 && tries < 500; tries++) {
      const m = { ...this.somewhereIn('marsh', this.mud.length % 2 === 0, rnd), rx: rnd.between(70, 110), ry: rnd.between(45, 75) };
      const crowded = this.mud.some((o) => dist(o, m) < 130) || this.ponds.some((p) => this.pondValue(p, m.x, m.y) < 2.6);
      if (!crowded) this.mud.push(m);
    }
  },
  clearOfPonds(pick) {
    let spot;
    for (let tries = 0; tries < 60; tries++) { spot = pick(); if (!this.inPond(spot.x, spot.y, 3)) break; }
    return spot;
  },

  // ----- where things are -----
  biomeAt(point) { return dist(point, { x: CENTER, y: CENTER }) < CFG.CLOSE_CORE ? null : this.biomes[wedgeOf(point)]; },
  isIn(point, biome) { return this.biomeAt(point) === biome; },
  inCave(point) { return dist(point, this.cave) < this.cave.r; },
  inMud(x, y) { return this.mud.some((m) => this.pondValue(m, x, y) < 1); },
  // Speed on this ground, for people and animals alike.
  groundScale(x, y) { return this.inPond(x, y) ? 0.5 : this.inMud(x, y) ? CFG.MUD_SLOW : 1; },
  // How much farther or nearer someone standing in the open here is spotted.
  exposure(t) { const biome = this.biomeAt(t); return biome ? BIOMES[biome].sight : 1; },
  // A random point in a biome's far or near zone (or the centre, for null).
  somewhereIn(biome, far, rnd = this.rnd) {
    for (let tries = 0; tries < 2000; tries++) {
      const at = { x: rnd.between(60, CFG.WORLD - 60), y: rnd.between(60, CFG.WORLD - 60) };
      const r = dist(at, { x: CENTER, y: CENTER });
      if (biome ? this.biomeAt(at) === biome && r >= CFG.CLOSE_MID === far : r < CFG.CLOSE_CORE) return at;
    }
    return { x: 120, y: 120 };
  },
  // Do ruined walls stand between two people?
  wallBetween(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    return this.walls.some((w) => {
      const along = ((w.x - a.x) * dx + (w.y - a.y) * dy) / len2;
      return along > 0 && along < 1 && Math.hypot(a.x + dx * along - w.x, a.y + dy * along - w.y) < 14;
    });
  },

  // ----- growing the arena -----
  // Calls plant(spot, biome) for every tree, rock and so on. It returns false if the spot won't do.
  grow(what, plant, rnd = this.rnd) {
    for (const [biome, growth] of [...Object.entries(BIOMES), [null, CENTRE_GROWTH]]) {
      const total = growth[what], far = Math.round(total * (growth.far.includes(what) ? 0.65 : 0.5));
      for (let done = 0, tries = 0; done < total && tries < 3000; tries++) {
        if (plant(this.somewhereIn(biome, done < far, rnd), biome) !== false) done += 1;
      }
    }
  },

  buildLandmarks() {
    const { cave, cache } = this;
    this.add.image(cave.x + 8, cave.y + 12, 'treeShadow').setDepth(2).setScale(1.1);
    cave.sprite = this.add.image(cave.x, cave.y, 'cave').setDepth(21);
    this.add.image(cache.x + 4, cache.y + 6, 'shadow').setDepth(2).setScale(1.3);
    cache.sprite = this.add.image(cache.x, cache.y, 'cache').setDepth(4);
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
        this.add.image(x + 5, y + 7, 'shadow').setDepth(2).setScale(1.2);
        const sprite = this.obstacles.create(x, y, `wall${rnd.between(0, 1)}`).setDepth(5).setRotation(a);
        sprite.body.setCircle(17, 5, 5);
        const block = { x, y, canopy: false, wall: true, left: 0, sprite };
        this.walls.push(block);
        this.trees.push(block);
      });
    }
  },
  buildHerbs(free) {
    this.herbs = [];
    this.grow('herbs', (at) => {
      if (!free(at.x, at.y, 420, 36) || this.herbs.some((h) => dist(h, at) < 60)) return false;
      this.herbs.push({ ...at, gives: 'herbs', left: 1, sprite: this.add.image(at.x, at.y, 'herbplant').setDepth(4) });
    });
  },

  // ----- gathering -----
  sources() { return [...this.trees, ...this.herbs, ...this.grass]; },
  setSourceLeft(source, left) {
    source.left = left;
    if (source.gives === 'herbs') source.sprite.setVisible(left > 0);
    if (source.gives === 'fibre') source.sprite.setTexture(left > 0 ? source.texture : 'grass_cut');
  },
  // What the player could gather from where they stand: the first kind they have room for.
  nearSource(p) {
    const within = (list, reach) => this.nearest(list.filter((s) => s.left > 0), p, reach);
    const found = [within(this.herbs, 36), within(this.trees.filter((t) => t.canopy), 34), within(this.trees.filter((t) => !t.canopy), 42), within(this.grass, 34)].filter(Boolean);
    return found.find((s) => p.pack.room(s.gives)) || found[0];
  },
  gatherTime(p, source) { return CFG.GATHER_SECONDS[source.gives] * (source.gives === 'wood' && p.weapon === 'axe' ? 0.5 : 1); },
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
      p.anims.play(this.animKey(p, 'attack'));
      this.chipFx.explode(3, (p.x + source.x) / 2, (p.y + source.y) / 2);
      SFX.chop();
    }
    p.gather += dt;
    if (p.gather < this.gatherTime(p, source)) return;
    p.gather = 0;
    const kind = source.gives;
    p.pack.add(kind);
    this.setSourceLeft(source, source.left - 1);
    this.stirNest(source.nest, p, CFG.NEST_CHOP_CHANCE);
    this.explain(kind, `${ITEMS[kind].label}: ${ITEMS[kind].about}`);
    if (kind === 'wood') this.tweens.add({ targets: source.sprite, scale: source.sprite.scale * 1.05, duration: 90, yoyo: true });
    if (kind === 'wood' && p.pack.count('wood') === CFG.WOOD_FOR_SHELTER && !this.shelter) this.log(`You have ${CFG.WOOD_FOR_SHELTER} wood: enough for a shelter. Press B.`);
  },
  // Overnight a few herbs come back, and grass that wasn't stripped bare thickens again.
  regrowPlants() {
    const bare = this.herbs.filter((h) => !h.left && !this.doomedAt(h));
    this.rnd.shuffle(bare).slice(0, CFG.HERBS_REGROW).forEach((h) => this.setSourceLeft(h, 1));
    this.standingGrass().filter((g) => !this.doomedAt(g)).forEach((g) => this.setSourceLeft(g, CFG.SOURCE_YIELD.fibre));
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
  openCache() { this.cache.open = true; this.cache.sprite.setTexture('cache_open'); },

  // ----- each frame -----
  updateBiomes() {
    const p = this.player, biome = this.biomeAt(p), cam = this.cameras.main;
    if (biome) this.explain(`biome-${biome}`, `${BIOMES[biome].label}: ${BIOMES[biome].rule}`);
    const zoom = biome === 'hills' ? CFG.HILLS_ZOOM : CFG.ZOOM; // high ground: you see farther
    if (Math.abs(cam.zoom - zoom) > 0.001) cam.setZoom(cam.zoom + (zoom - cam.zoom) * 0.03);
    const { sprite } = this.cave;
    sprite.alpha += ((this.inCave(p) ? 0.45 : 1) - sprite.alpha) * 0.15;
  },

  biomeSnapshot() { return { sources: this.sources().map((s) => s.left ?? null), cacheOpen: this.cache.open }; },
  restoreBiomes(saved) {
    this.sources().forEach((s, i) => { if (saved.sources[i] !== null) this.setSourceLeft(s, saved.sources[i]); });
    if (saved.cacheOpen) this.openCache();
  },
};
