// Mockingjays: a few of them sit in the trees and repeat what they hear, a little late and from where they are. Rivals and you may
// both take the echo for the real thing. What gives them away is the whistle in it. Mixed into GameScene.
const MockingjayMixin = {
  setupMockingjays(saved) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-mockingjays`]);
    this.jays = []; // { x, y, tree, echo: { who, carries, at } or null, restUntil, sprite }
    const perches = saved ? saved.map((i) => this.trees[i]) : rnd.shuffle(this.trees.filter((tr) => tr.canopy && !tr.nest));
    for (const tree of perches) {
      if (this.jays.length === CFG.JAYS) break;
      if (!saved && this.jays.some((j) => dist(j, tree) < CFG.JAYS_APART)) continue;
      this.jays.push({ x: tree.x, y: tree.y, tree, echo: null, restUntil: 0, sprite: this.add.image(tree.x, tree.y, 'mockingjay').setDepth(23) });
    }
    this.jaysAt = 0;
  },
  jaySnapshot() { return this.jays.map((j) => this.trees.indexOf(j.tree)); },

  updateMockingjays() {
    const now = this.time.now;
    if (now < this.jaysAt) return;
    this.jaysAt = now + CFG.LISTEN_EVERY_MS;
    this.jays.forEach((jay) => {
      if (this.hazardAt(jay) || this.nearest(this.aliveContenders().filter((t) => t.running), jay, CFG.JAY_STARTLE)) return this.flyOff(jay);
      if (jay.echo) { if (now >= jay.echo.at) this.repeat(jay); return; }
      if (now < jay.restUntil || this.isOpening()) return;
      // only what is loud enough to be worth repeating: running, work and fighting
      const who = this.nearest(this.aliveContenders().filter((t) => this.noise(t) > CFG.NOISE.walk && dist(t, jay) < this.noise(t)), jay);
      if (who) jay.echo = { who, carries: this.noise(who), at: now + this.rnd.between(...CFG.JAY_DELAY_MS) };
    });
  },
  // A rival who hears it takes it for whoever made the sound, unless they can see them.
  repeat(jay) {
    const now = this.time.now, { who, carries } = jay.echo;
    Object.assign(jay, { echo: null, restUntil: now + this.rnd.between(...CFG.JAY_REST_MS) });
    const reaches = (t, rnd) => dist(t, jay) < carries * this.keenness(t) && rnd.frac() < 2 * (1 - dist(t, jay) / (carries * this.keenness(t)));
    this.aliveContenders().forEach((t) => {
      if (t.isPlayer || t === who || this.packmates(t, who) || (t.notice[who.index] >= 1 && t.lost !== who)) return;
      if (reaches(t, this.rnd)) this.notices(t, who, jay);
    });
    if (reaches(this.player, this.luck)) this.hearMockingjay(jay, carries);
  },
  // Startled, it makes for another tree. Someone is there, if you were watching.
  flyOff(jay) {
    const free = this.trees.filter((tr) => tr.canopy && !tr.nest && !this.doomedAt(tr) && dist(tr, jay) > 150 && !this.jays.some((j) => j.tree === tr));
    const tree = this.nearest(free, jay);
    if (!tree) return;
    Object.assign(jay, { x: tree.x, y: tree.y, tree, echo: null });
    jay.sprite.setRotation(Phaser.Math.Angle.Between(jay.sprite.x, jay.sprite.y, tree.x, tree.y));
    this.tweens.add({ targets: jay.sprite, x: tree.x, y: tree.y, duration: 1100, ease: 'Sine.inOut' });
    if (dist(jay.sprite, this.player) < 450) SFX.flutter();
  },

  // What you get: the same ripple as any sound, and a whistle no person makes.
  hearMockingjay(jay, carries) {
    const p = this.player, angle = Phaser.Math.Angle.Between(p.x, p.y, jay.x, jay.y), loud = clamp(1 - dist(p, jay) / (carries * this.keenness(p)), 0.25, 1);
    this.showSound(angle, loud);
    SFX.mockingjay(loud, Math.cos(angle));
    this.tweens.add({ targets: jay.sprite, scale: 1.3, duration: 160, yoyo: true, repeat: 2 });
    this.explain('mockingjay', 'Footsteps, then a whistle. A mockingjay, repeating what it heard.');
  },
};
