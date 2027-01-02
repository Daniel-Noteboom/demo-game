// Word gets around. Whoever sees you catch somebody out by a ruse, and lives, is wise to it from then on, and tells whoever they travel with.
// Only what was really seen counts, and it shows: they say so, and then they look up into trees, walk wide of tall grass, prod the ground.
// Kill the only witness in time and nobody learns a thing. Rivals learn nothing like this from each other. Mixed into GameScene.

// says: what they call out. near: what makes t stop and look, if they're wise to it, or null. reveals: how close to it you have to be for that look to find you more easily.
const RUSES = {
  trees: { says: 'Up in the trees!', did: 'strike from the trees', near: (s, t) => s.nearest(s.trees.filter((tree) => tree.canopy), t, 70), reveals: 120 },
  grass: { says: 'Watch the grass!', did: 'strike from the grass', near: (s, t) => s.nearest(s.standingGrass(), t, CFG.RUSE_BERTH + 70), reveals: 70 },
  snares: { says: 'Snares!', did: 'set that snare', near: (s, t) => s.nearest(s.snares.filter((o) => o.owner.isPlayer && !o.seenBy.includes(t.index)), t, 70) },
  water: { says: 'Mind the water!', did: 'wait by the water', near: (s, t) => (t.mode === 'drink' && t.dest && dist(t, t.dest) > 40 && dist(t, t.dest) < 170 ? t.dest : null), reveals: 170 },
  sleepers: { says: 'Sleep light.', did: 'come in the night', near: () => null },
};

const RuseMixin = {
  setupRuses() {
    this.pulledOff = []; // what you've just done, for a moment: { ruse, who }
    this.ruseCheckAt = 0;
    this.tributes.forEach((t) => { t.mind.wise = t.mind.wise || {}; Object.assign(t, { probing: null, probeUntil: 0, probedAt: -Infinity }); }); // wise: when they learned of each ruse, by the arena's clock
  },
  isWise(t, ruse) { return t.mind.wise[ruse] !== undefined; },
  isProbing(t) { return !!t.probing && this.time.now < t.probeUntil; },

  // ----- seeing one -----
  // The ruse behind a blow of yours, or null if it was nothing but a blow.
  ruseIn(t) {
    const p = this.player;
    if (this.isBloodbath()) return null;
    if (t.asleep) return 'sleepers';
    if (p.up) return 'trees';
    if (t.notice[p.index] >= 1) return null; // they knew you were there
    if (this.standingGrass().some((g) => dist(g, p) < g.r)) return 'grass';
    return this.inPond(t.x, t.y, CFG.RUSE_BANK) ? 'water' : null;
  },
  // You caught somebody out. Whoever is left to tell of it is settled a moment later, once they're dead or not.
  pullOff(ruse, who) { if (ruse && !this.tutorial) this.pulledOff.push({ ruse, who }); },
  witnessesOf(who) { return this.aliveTributes().filter((t) => !t.isPlayer && !this.isAlly(t) && (t === who || (!t.asleep && this.couldWatch(t, who)))); },
  couldWatch(t, at) {
    const range = CFG.RUSE_SEEN * this.clearness() * (this.isNight() ? CFG.SIGHT_NIGHT : 1);
    return dist(t, at) < range && !this.wallBetween(t, at) && Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(t.x, t.y, at.x, at.y) - t.rotation)) < CFG.FIELD_OF_VIEW;
  },
  learn(t, ruse) {
    if (this.isWise(t, ruse)) return false;
    t.mind.wise[ruse] = this.clock();
    if (this.canMakeOut(t) && dist(t, this.player) < CFG.NAME_RANGE) this.view.word(t, `"${RUSES[ruse].says}"`, UI.cream);
    return true;
  },

  updateRuses() {
    this.pulledOff.splice(0).forEach(({ ruse, who }) => {
      if (who.alive && who.asleep) who.mind.wronged = ruse; // they find out when they wake
      const learned = this.witnessesOf(who).filter((t) => !t.asleep && this.learn(t, ruse)), seen = this.nearest(learned.filter((t) => this.knowsName(t)), this.player);
      if (seen) this.log(`${seen.info.name} saw you ${RUSES[ruse].did}, and won't fall for it again${this.packOf(seen) ? '. Nor will their friends, once told' : ''}.`);
    });
    if (this.time.now < this.ruseCheckAt) return;
    this.ruseCheckAt = this.time.now + 250;
    this.aliveTributes().filter((t) => t.mind.wronged && !t.asleep).forEach((t) => { this.learn(t, t.mind.wronged); t.mind.wronged = null; });
    const wise = this.aliveTributes().filter((t) => !t.isPlayer && !t.down && Object.keys(t.mind.wise).length);
    wise.forEach((t) => { this.passOn(t); this.probe(t); });
  },
  // Once they have their breath back, they tell whoever is with them.
  passOn(t) {
    if (t.asleep || t.aggro || !this.packOf(t)) return;
    const news = Object.keys(t.mind.wise).filter((ruse) => this.clock() - t.mind.wise[ruse] > CFG.RUSE_TOLD_AFTER);
    if (news.length) this.aliveTributes().filter((o) => o !== t && !o.isPlayer && !o.asleep && this.packmates(o, t) && dist(o, t) < CFG.RUSE_TOLD).forEach((o) => news.forEach((ruse) => this.learn(o, ruse)));
  },

  // ----- what it changes -----
  // They stop for a good look at the next place like it.
  probe(t) {
    const now = this.time.now;
    if (now < t.probedAt + CFG.RUSE_REST_MS || t.asleep || t.aggro || !['wander', 'goto', 'follow', 'drink', 'investigate'].includes(t.mode)) return;
    for (const ruse of Object.keys(t.mind.wise)) {
      const at = RUSES[ruse].near(this, t);
      if (!at) continue;
      if (ruse === 'snares') at.seenBy.push(t.index);
      Object.assign(t, { probing: { x: at.x, y: at.y, ruse }, probeUntil: now + CFG.RUSE_LOOK_MS, probedAt: now });
      return;
    }
  },
  // How far off a look like that finds someone who is hiding right there: 0 if it's no help.
  probeRange(t, other) { return this.isProbing(t) && dist(other, t.probing) < (RUSES[t.probing.ruse].reveals || 0) ? CFG.RUSE_FINDS : 0; },
  // Turn aside rather than brush past tall grass, unless it's where they're going.
  skirtGrass(t, ang, goal) {
    if (!this.isWise(t, 'grass') || this.isHardPressed(t)) return ang;
    const near = this.standingGrass().filter((g) => dist(g, t) < g.r + 110 && dist(g, t) > g.r && dist(g, goal) > g.r + CFG.RUSE_BERTH);
    const clear = (a) => near.every((g) => dist(g, { x: t.x + Math.cos(a) * 50, y: t.y + Math.sin(a) * 50 }) > Math.min(g.r + CFG.RUSE_BERTH, dist(g, t)));
    return ang + ([0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6].find((off) => clear(ang + off)) || 0);
  },
  // Whoever has been robbed or struck in their sleep, or seen it done, may wake to someone creeping up.
  sleepsLightly(t) { return t.asleep && this.isWise(t, 'sleepers'); },
  stirs(t, o) { return this.sleepsLightly(t) && dist(t, o) < CFG.RUSE_STIRS && this.whim.frac() < CFG.RUSE_STIR_CHANCE; },
};
