// Roosts: birds sit in some of the trees, others each day. Run or fight beneath them and the whole flock goes up,
// and everyone nearby knows that someone is there. Mixed into GameScene.
const RoostMixin = {
  setupRoosts() { Object.assign(this, { roosts: [], roostedOn: 0, roostsAt: 0 }); }, // { x, y, tree, backAt }
  // Where they sit depends only on the seed and the day, so a saved run needs nothing kept.
  settleRoosts() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-roosts-${this.day}`]);
    Object.assign(this, { roostedOn: this.day, roosts: [] });
    for (const tree of rnd.shuffle(this.trees.filter((tr) => tr.canopy && !tr.nest))) {
      if (this.roosts.length === CFG.ROOSTS) break;
      if (!this.roosts.some((o) => dist(o, tree) < CFG.ROOSTS_APART)) this.roosts.push({ x: tree.x, y: tree.y, tree, backAt: 0 });
    }
  },
  updateRoosts() {
    const now = this.time.now;
    if (this.roostedOn !== this.day) this.settleRoosts();
    if (now < this.roostsAt || this.isBloodbath()) return;
    this.roostsAt = now + CFG.ROOST_EVERY_MS;
    this.roosts = this.roosts.filter((roost) => !this.hazardAt(roost));
    const loud = this.aliveTributes().filter((t) => !t.up && !this.climbOf(t) && this.loudness(t) >= CFG.NOISE.run);
    this.roosting().forEach((roost) => {
      const who = this.nearest(loud, roost, CFG.ROOST_STARTLE);
      if (who) this.flush(roost, who);
    });
  },
  // Those with birds in them now.
  roosting() { return this.roosts.filter((roost) => this.time.now >= roost.backAt); },
  // The flock goes up. It gives away the place, and whoever hears it can guess the rest.
  flush(roost, who) {
    const p = this.player;
    roost.backAt = this.time.now + CFG.ROOST_REST_MS;
    this.view.flockRose(roost);
    if (dist(roost, p) < CFG.FLOCK_HEARD) this.ownSounds.hushedUntil = this.time.now + CFG.HUSH_MS;
    this.aliveTributes().forEach((t) => {
      if (t.isPlayer || t === who || this.packmates(t, who) || (t.notice[who.index] >= 1 && t.lost !== who)) return;
      if (this.carriesTo(t, roost, CFG.FLOCK_HEARD, this.rnd)) this.notices(t, who, roost);
    });
    if (who === p) SFX.flock(1, 0);
    if (who === p) return this.explain('roost', 'A flock bursts out of the tree above you. Anyone near will have noticed. Walk under birds, don\'t run.');
    if (this.isAlly(who) || !this.carriesTo(p, roost, CFG.FLOCK_HEARD, this.luck)) return;
    this.hearFrom(roost, CFG.FLOCK_HEARD, SFX.flock);
    this.stir('bolt');
    this.explain('flock', 'Birds going up. Someone is running or fighting beneath them.');
  },
};
