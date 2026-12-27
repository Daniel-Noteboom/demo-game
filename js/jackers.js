// Tracker jackers: they nest in three trees, different ones every Games. Climb the tree, chop it, run beneath it or put an arrow in it,
// and the nest may come down on whoever is nearest, friend or foe. Mixed into GameScene.
const JackerMixin = {
  setupJackers(saved) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-nests`]);
    this.swarms = []; // { x, y, by, until, stingAt, target }
    this.nests = [];
    for (const tree of rnd.shuffle(this.trees.filter((tr) => tr.canopy))) {
      if (this.nests.length === CFG.NESTS) break;
      if (this.nests.some((n) => dist(n, tree) < CFG.NESTS_APART)) continue;
      const nest = { x: tree.x + 14, y: tree.y + 12, tree, hanging: true };
      nest.spottedBy = this.tributes.filter((t) => !t.isPlayer && rnd.frac() < CFG.NEST_SPOTTED).map((t) => t.index); // the rest find out the hard way
      tree.nest = nest;
      this.nests.push(nest);
    }
    if (saved) this.nests.forEach((n, i) => { if (!saved[i]) this.dropNest(n); });
    this.buzzAt = 0;
  },
  nestSnapshot() { return this.nests.map((n) => n.hanging); },

  // A rival who has spotted the nest keeps out of that tree.
  shuns(t, tree) { return !!tree.nest && tree.nest.spottedBy.includes(t.index); },

  dropNest(nest) {
    nest.hanging = false;
    nest.tree.nest = null;
  },
  // Something shook the tree. `by` gets the blame for whatever the tracker jackers do next.
  stirNest(nest, by, chance = 1) {
    if (!nest || !nest.hanging || this.rnd.frac() >= chance) return;
    this.dropNest(nest);
    this.view.nestFell(nest);
    this.swarms.push({ x: nest.x, y: nest.y, by, until: this.time.now + CFG.SWARM_MS, stingAt: this.time.now + 500, target: null, buzzAt: 0 });
    if (dist(nest, this.player) < CFG.SWARM_RANGE) this.log('The nest splits open. Tracker jackers! Run, or get into water.');
  },

  // Water and smoke keep them off.
  safeFromSwarm(t) { return this.inPond(t.x, t.y) || this.nearFire(t, CFG.FIRE_WARMTH); },
  // The swarm someone should be running from, if any.
  swarmNear(t) { return this.swarms.find((w) => !this.safeFromSwarm(t) && (w.target === t || dist(w, t) < CFG.SWARM_ALARM)); },

  updateJackers(dt) {
    const now = this.time.now, p = this.player;
    for (const nest of this.nests) {
      if (!nest.hanging) continue;
      if (this.hazardAt(nest)) { this.dropNest(nest); continue; }
      const runner = this.aliveTributes().find((t) => t.running && dist(t, nest.tree) < nest.tree.r);
      if (runner) this.stirNest(nest, runner, CFG.NEST_RUN_CHANCE * dt);
    }
    const close = now > this.buzzAt && this.nearest(this.nests.filter((n) => n.hanging), p, CFG.NEST_HUM);
    if (close) {
      this.buzzAt = now + 1100;
      SFX.buzz(0.03 * (1.2 - dist(close, p) / CFG.NEST_HUM));
      this.explain('jackers', 'A low hum. Tracker jackers are nesting in one of these trees.');
    }
    this.swarms = this.swarms.filter((w) => now < w.until);
    this.swarms.forEach((w) => this.moveSwarm(w, dt));
  },
  // They go for whoever is nearest, faster than anyone walks but slower than you run.
  moveSwarm(w, dt) {
    const now = this.time.now;
    w.target = this.nearest(this.aliveTributes().filter((t) => !this.safeFromSwarm(t)), w, CFG.SWARM_RANGE);
    if (now > w.buzzAt && dist(w, this.player) < CFG.SWARM_RANGE * 1.5) { w.buzzAt = now + 350; SFX.buzz(0.07); }
    if (!w.target) return;
    const d = dist(w, w.target), a = Phaser.Math.Angle.Between(w.x, w.y, w.target.x, w.target.y), step = Math.min(d, CFG.SWARM_SPEED * dt);
    w.x += Math.cos(a) * step;
    w.y += Math.sin(a) * step;
    if (d > CFG.SWARM_REACH || now < w.stingAt) return;
    w.stingAt = now + CFG.STING_MS * this.rnd.realInRange(0.6, 1.4);
    this.sting(w.target, w.by);
  },
  sting(t, by) {
    const now = this.time.now, w = t.wounds;
    if (t.up) this.climb(t, null); // nobody holds on through that
    this.loseGrip(t);
    if (t.asleep) this.wake(t);
    if (t.isPlayer) this.noteCause('venom', 4, 'Tracker jacker venom had slowed you.');
    if (t.isPlayer && !this.isEnvenomed(t)) this.log('Stung! The venom slows you, and the ground will not keep still.');
    w.venomUntil = Math.min(Math.max(now, w.venomUntil) + CFG.VENOM_MS, now + CFG.VENOM_MAX_MS);
    w.binding = 0;
    Object.assign(t, { action: null, lull: 0 });
    this.view.stung(t);
    if (dist(t, this.player) < 450) SFX.graze();
    this.harm(t, CFG.STING_DAMAGE, 'jackers', 'stung to death by tracker jackers', by === t ? null : by);
  },
};
