// What rivals do with a quiet day: gather, craft, build, cook, trap and steal, with the same materials, recipes and costs as you.
// Mixed into GameScene.

// Most wanted first. Each is done once `wants` holds and everything it takes can be found nearby.
// brings = what they gather as well, and keep. urgent = even hunters stop for it. quick = the Careers and your ally do it too. evening = still worth doing once they've made camp.
const CHORES = [
  { id: 'stoneknife', urgent: true, quick: true, wants: (s, t) => !t.weapon },
  { id: 'arrows', urgent: true, quick: true, wants: (s, t) => t.weapon === 'bow' && t.arrows < 3 },
  { id: 'stones', urgent: true, quick: true, seconds: 0.3, brings: { stone: 4 }, wants: (s, t) => t.weapon === 'sling' && t.bag.count('stone') < 2 }, // to throw
  { id: 'bandage', quick: true, wants: (s, t) => !t.bag.count('bandage') && !t.bag.count('salve') },
  { id: 'shelter', evening: true, wants: (s, t) => s.wantsShelter(t) },
  { id: 'cooked', evening: true, wants: (s, t) => t.bag.count('meat') > 0 },
  { id: 'cloak', evening: true, wants: (s, t) => !t.cloak && t.bag.count('hide') >= 2 },
  { id: 'woodspear', evening: true, wants: (s, t) => t.weapon !== 'bow' && s.rank(t) < WEAPONS.woodspear.rank },
  { id: 'sling', brings: { stone: 4 }, wants: (s, t) => s.rank(t) < WEAPONS.sling.rank && t.nature.patient > 0.4 },
  { id: 'salve', wants: (s, t) => !t.bag.count('salve') },
  { id: 'warmth', evening: true, atFire: true, wants: (s, t) => s.isCampTime(t) && !s.campOf(t).fire },
  { id: 'branch', evening: true, wants: (s, t) => s.rank(t) < WEAPONS.stoneknife.rank && (s.isNight() || s.isDusk()) },
  { id: 'net', wants: (s, t) => !t.bag.count('net') && t.nature.patient > 0.55 },
  { id: 'snare', wants: (s, t) => !t.bag.count('snare') && s.wantsSnare(t) },
].map((chore) => ({ cost: {}, ...RECIPES.find((r) => r.id === chore.id), ...chore }));
CHORES.find((c) => c.id === 'shelter').cost = SHELTER_RECIPE.cost;
const CAMPFIRE = RECIPES.find((r) => r.id === 'campfire');

const ChoreMixin = {
  // Picks the first chore they want and can manage. False if there is nothing to do.
  thinkChores(t, { only = () => true, range = CFG.CHORE_RANGE } = {}) {
    return CHORES.some((chore) => only(chore) && (!chore.atFire || (this.homeOf(t) && this.risksFire(t))) && chore.wants(this, t) && this.doChore(t, chore, range));
  },
  // Gather what's missing, then make it. Fire work also takes a lit fire at home.
  doChore(t, chore, range) {
    const home = chore.atFire && this.campOf(t), unlit = home && !home.fire;
    const cost = { ...chore.cost, ...chore.brings };
    if (unlit) Object.entries(CAMPFIRE.cost).forEach(([kind, n]) => { cost[kind] = (cost[kind] || 0) + n; });
    if (chore.id === 'shelter' && this.takeOverCamp(t)) return true;
    const missing = Object.keys(cost).filter((kind) => t.bag.count(kind) < cost[kind]);
    if (missing.length) {
      const source = t.mode === 'work' && t.job.key; // see through what they've started
      if (missing.includes(source.gives) && source.left > 0 && !this.doomedAt(source)) return this.gatherFrom(t, source, cost);
      const sources = missing.map((kind) => this.sourceFor(t, kind, range));
      if (sources.some((source) => !source)) return false;
      return this.gatherFrom(t, this.nearest(sources, t), cost);
    }
    if (chore.id === 'shelter') return this.buildCamp(t);
    if (unlit) return this.startJob(t, 'campfire', this.fireSpot(home), this.craftSeconds(t, CAMPFIRE), () => { t.bag.pay(CAMPFIRE.cost); this.lightCamp(home, t); });
    return this.startJob(t, chore.id, home ? home.fire : { x: t.x, y: t.y }, this.craftSeconds(t, chore), () => this.finishChore(t, chore));
  },
  finishChore(t, chore) {
    if (!t.bag.has(chore.cost)) return;
    t.bag.pay(chore.cost);
    if (chore.id === 'branch') this.lightBranch(t);
    else if (chore.id === 'arrows') t.arrows += chore.count;
    else if (chore.id === 'cloak') t.cloak = true;
    else if (WEAPONS[chore.id]) this.wield(t, chore.id);
    else if (ITEMS[chore.id]) t.bag.add(chore.id);
  },

  // ----- work -----
  // Something done standing still at a spot. It starts over if they're called away.
  startJob(t, key, at, seconds, done, reach = 44, site = null) {
    const working = t.mode === 'work' && t.job && t.job.key === key;
    if (!working) t.job = { key, seconds, done, reach, site, time: 0 };
    this.setMode(t, 'work', null, working ? t.dest : at);
    return true;
  },
  updateJob(t, dt) {
    if (t.mode !== 'work') { t.job = null; this.dropLoad(t); return; }
    const { job } = t;
    if (!this.canTouch(t, t.dest, job.reach)) return;
    job.time += dt;
    if (job.site) job.site.progress = job.time / job.seconds;
    this.workFx(t, t.dest);
    if (job.time < job.seconds) return;
    Object.assign(t, { job: null, mode: 'wander', dest: null, thinkAt: 0 });
    job.done();
  },
  workFx(t, at) { // seen and heard only from close by
    if (dist(t, at) > 5) t.setRotation(Phaser.Math.Angle.Between(t.x, t.y, at.x, at.y));
    if (this.time.now < (t.knockAt || 0)) return;
    t.knockAt = this.time.now + 700;
    this.soundAt(t, SFX.chop);
    if (dist(t, this.player) < 350) this.view.chipped(t, at);
  },

  // ----- gathering -----
  // They leave the last of the grass standing: it hides them too.
  sourceFor(t, kind, range) { return this.nearest(this.sources().filter((o) => o.gives === kind && o.left > (kind === 'fibre' ? 1 : 0) && !this.doomedAt(o) && !this.shuns(t, o)), t, range); },
  gatherFrom(t, source, cost) {
    return this.startJob(t, source, source, this.gatherTime(t, source), () => {
      if (source.left <= 0) return; // someone else had the last of it
      if (!t.bag.room(source.gives)) this.dropMaterial(t, cost);
      if (t.bag.add(source.gives) === 0) source.left -= 1;
      this.stirNest(source.nest, t, CFG.NEST_CHOP_CHANCE);
    });
  },
  // Makes room by leaving behind whatever this job doesn't need.
  dropMaterial(t, cost = {}) {
    const i = t.bag.slots.findIndex((slot) => slot && !SUPPLIES.includes(slot.kind) && !cost[slot.kind]);
    if (i < 0) return;
    const { kind, n } = t.bag.slots[i];
    this.addItem(kind, t.x, t.y).count = n;
    t.bag.slots[i] = null;
  },

  // ----- snares -----
  wantsSnare(t) { return this.snares.filter((o) => o.owner === t).length < this.snareLimit(t); },
  // The first guards the way in to their shelter; the rest go by berry bushes, where rabbits feed.
  thinkSnare(t, range) {
    if (!t.bag.count('snare') || !this.wantsSnare(t)) return false;
    const open = (at) => this.canPlace(at) && !this.doomedAt(at) && !this.snares.some((o) => dist(o, at) < 80) && !this.trees.some((tr) => dist(tr, at) < 24);
    const home = this.campOf(t), a = home && Math.atan2(CENTER - home.y, CENTER - home.x);
    const spots = [home && { x: home.x + Math.cos(a) * 60, y: home.y + Math.sin(a) * 60 }, ...this.bushes.map((b) => ({ x: b.x + 22, y: b.y }))];
    const spot = spots[0] && open(spots[0]) ? spots[0] : this.nearest(spots.slice(1).filter(open), t, range);
    if (!spot) return false;
    return this.startJob(t, 'set snare', spot, this.snareSeconds(t), () => {
      t.bag.remove('snare');
      this.placeSnare(spot.x, spot.y, [], t);
    }, 26);
  },

  // ----- the supply cache -----
  // The bold force it open if it's near. Whoever hears it may come to look, you included.
  thinkCache(t) {
    if (this.cache.open || !(t.info.bold || t.info.type === 'hunter') || dist(t, this.cache) > CFG.CHORE_RANGE || this.doomedAt(this.cache)) return false;
    return this.startJob(t, 'cache', this.cache, CFG.CACHE_SECONDS, () => {
      if (this.cache.open) return;
      this.lootCache([t]);
      if (dist(this.cache, this.player) < CFG.CACHE_NOISE) this.log(`Splintering wood, to the ${this.bearing(this.cache)}.`);
    });
  },

  // ----- stealing -----
  // The stealthy creep up on a sleeper once a day, and take what they can use.
  thinkTheft(t, seen) {
    if (t.info.stats.stealth < CFG.THIEF_STEALTH || t.stoleOn === this.day || seen.some((o) => !o.asleep)) return false;
    const mark = this.nearest(this.tributes.filter((o) => o.alive && o.asleep && !this.packmates(t, o) && !this.isPartner(t, o) && !this.doomedAt(o) && (o.weapon || o.bag.slots.some(Boolean))), t, CFG.THEFT_RANGE);
    if (!mark) return false;
    return this.startJob(t, mark, mark, CFG.ROB_SECONDS, () => {
      t.stoleOn = this.day;
      if (!mark.asleep) return;
      this.takeUseful(t, mark);
      this.pleaseCrowd(t, 'robbed');
    }, 34);
  },
  takeUseful(t, mark) {
    mark.bag.slots.forEach((slot, i) => {
      if (!slot || !SUPPLIES.includes(slot.kind) || !this.stow(t, slot.kind, slot.full, ITEMS[slot.kind].comes ? slot.n : 1)) return;
      mark.bag.removeAt(i, ITEMS[slot.kind].comes ? slot.n : 1);
    });
    if (mark.weapon && this.rankFor(t, { kind: mark.weapon, count: mark.arrows }) > this.rank(t)) {
      this.wield(t, mark.weapon);
      t.arrows += mark.arrows;
      Object.assign(mark, { weapon: null, arrows: 0 });
    }
  },
  // Near someone else's camp they go slowly enough not to be heard, coming and going.
  isCreeping(t) {
    if ((t.job && t.job.key === 'raid') || (t.choice === 'dare' && this.takenAt(t))) return true;
    if (t.info.stats.stealth < CFG.THIEF_STEALTH || this.isHardPressed(t) || this.isAlly(t)) return false;
    return this.tributes.some((o) => o.alive && o.asleep && dist(t, o) < CFG.NOISE.walk && !this.packmates(t, o));
  },
};
