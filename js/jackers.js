// Tracker jackers: they nest in three trees, different ones every Games. Climb the tree, chop it, run beneath it or put an arrow in it,
// and the nest may come down on whoever is nearest, friend or foe. Mixed into GameScene.
const JackerMixin = {
  setupJackers(saved) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-nests`]);
    this.swarms = []; // { x, y, by, until, stingAt, target, fx }
    this.nests = [];
    for (const tree of rnd.shuffle(this.trees.filter((tr) => tr.canopy))) {
      if (this.nests.length === CFG.NESTS) break;
      if (this.nests.some((n) => dist(n, tree) < CFG.NESTS_APART)) continue;
      const nest = { x: tree.x + 14, y: tree.y + 12, tree, hanging: true, sprite: this.add.image(tree.x + 14, tree.y + 12, 'nest').setDepth(22) };
      nest.spottedBy = this.contenders.filter((t) => !t.isPlayer && rnd.frac() < CFG.NEST_SPOTTED).map((t) => t.index); // the rest find out the hard way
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
    nest.sprite.destroy();
  },
  // Something shook the tree. `by` gets the blame for whatever the tracker jackers do next.
  stirNest(nest, by, chance = 1) {
    if (!nest || !nest.hanging || this.rnd.frac() >= chance) return;
    this.dropNest(nest);
    const fx = this.add.particles(0, 0, 'jacker', { x: { min: -16, max: 16 }, y: { min: -16, max: 16 }, speed: { min: 20, max: 70 }, lifespan: 260, rotate: { min: 0, max: 360 }, frequency: 14 }).setDepth(27);
    this.puffFx.explode(6, nest.x, nest.y);
    this.swarms.push({ x: nest.x, y: nest.y, by, until: this.time.now + CFG.SWARM_MS, stingAt: this.time.now + 500, target: null, buzzAt: 0, fx: fx.setPosition(nest.x, nest.y) });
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
      nest.sprite.rotation = Math.sin(now / 700 + nest.x) * 0.08;
      const runner = this.aliveContenders().find((t) => t.running && dist(t, nest.tree) < nest.tree.r);
      if (runner) this.stirNest(nest, runner, CFG.NEST_RUN_CHANCE * dt);
    }
    const close = now > this.buzzAt && this.nearest(this.nests.filter((n) => n.hanging), p, CFG.NEST_HUM);
    if (close) {
      this.buzzAt = now + 1100;
      SFX.buzz(0.03 * (1.2 - dist(close, p) / CFG.NEST_HUM));
      this.explain('jackers', 'A low hum. Tracker jackers are nesting in one of these trees.');
    }
    this.swarms = this.swarms.filter((w) => {
      if (now < w.until) { this.moveSwarm(w, dt); return true; }
      w.fx.destroy();
      return false;
    });
    this.cameras.main.setRotation(this.isEnvenomed(p) ? Math.sin(now / 420) * CFG.VENOM_SWAY : 0); // your head swims
  },
  // They go for whoever is nearest, faster than anyone walks but slower than you run.
  moveSwarm(w, dt) {
    const now = this.time.now;
    w.target = this.nearest(this.aliveContenders().filter((t) => !this.safeFromSwarm(t)), w, CFG.SWARM_RANGE);
    if (now > w.buzzAt && dist(w, this.player) < CFG.SWARM_RANGE * 1.5) { w.buzzAt = now + 350; SFX.buzz(0.07); }
    if (!w.target) return;
    const d = dist(w, w.target), a = Phaser.Math.Angle.Between(w.x, w.y, w.target.x, w.target.y), step = Math.min(d, CFG.SWARM_SPEED * dt);
    w.x += Math.cos(a) * step;
    w.y += Math.sin(a) * step;
    w.fx.setPosition(w.x, w.y);
    if (d > CFG.SWARM_REACH || now < w.stingAt) return;
    w.stingAt = now + CFG.STING_MS * this.rnd.realInRange(0.6, 1.4);
    this.sting(w.target, w.by);
  },
  sting(t, by) {
    const now = this.time.now, w = t.wounds;
    if (t.up) this.climb(t, null); // nobody holds on through that
    this.loseGrip(t);
    if (t.asleep) this.wake(t);
    if (t.isPlayer && !this.isEnvenomed(t)) this.log('Stung! The venom slows you, and the ground will not keep still.');
    w.venomUntil = Math.min(Math.max(now, w.venomUntil) + CFG.VENOM_MS, now + CFG.VENOM_MAX_MS);
    w.binding = 0;
    Object.assign(t, { action: null, hurtBy: 'jackers', lull: 0 });
    t.hp -= CFG.STING_DAMAGE;
    t.setTint(0xffe08a);
    this.time.delayedCall(130, () => t.active && t.clearTint());
    if (dist(t, this.player) < 450) SFX.graze();
    if (t.hp <= 0) this.kill(t, 'stung to death by tracker jackers', by === t ? null : by);
  },
};
