// Fights that find you. When you've had a calm spell, the Gamemakers drive two sides who are near into each other, just out of your sight.
// Once a day at most, in place of that day's wolves. It spends one of the deaths the day allows rivals anyway (AI_KILLS_PER_DAY), so nobody extra dies.
// What you make of it is up to you: wait and search the dead, save somebody, or slip away while they're busy. Mixed into GameScene.
const HUNTING_MODES = ['fight', 'charge', 'chase', 'search'];

const StagedFightMixin = {
  setupStagedFights() {
    this.staged = null; // { sides: two lists of rivals, x, y: where they're to meet, began: null until they do, until, clashAt }
    this.stagedOn = 0; // the last day that had one
    this.stageCheckAt = 0;
  },
  updateStagedFight() {
    const now = this.time.now;
    if (this.staged) {
      if (this.staged.began === null) this.bringTogether(); else this.carryOn();
    } else if (now >= this.stageCheckAt) {
      this.stageCheckAt = now + 1000;
      if (this.wantsStagedFight()) this.stageFight();
    }
  },
  // Only in a calm spell of yours, by day, while rivals may still kill each other.
  wantsStagedFight() {
    const p = this.player, share = this.elapsed / CFG.DAY_SECONDS;
    return share > CFG.SHOW_FROM && share < CFG.SHOW_UNTIL && this.stagedOn !== this.day && this.wolvesOn !== this.day && !this.isFinale() && !(this.feast && !this.feast.over)
      && p.lull > CFG.STAGED_CALM && !p.down && !this.doomedAt(p) && this.aiKills < CFG.AI_KILLS_PER_DAY && !this.isAfterYou();
  },
  isAfterYou() { return [...this.aliveTributes(), ...this.aliveAnimals()].some((o) => o.target === this.player && HUNTING_MODES.includes(o.mode)); },

  // ----- choosing who and where -----
  // Everyone fit for it, in the groups they travel in. Not the Careers: nobody would call that a favor.
  stageable() {
    const fit = (t) => !t.isPlayer && !t.info.pack && !this.isAlly(t) && !this.isPartner(t, this.player) && !this.honours(t, this.player) && !t.down && !t.asleep && !t.aggro && !t.up && t.hp > CFG.STAGED_HEALTH && Math.min(t.hunger, t.thirst) > CFG.STAGED_FED
      && dist(t, this.player) < CFG.STAGED_FROM && !this.doomedAt(t);
    const groups = new Map();
    this.aliveTributes().filter(fit).forEach((t) => { const key = this.packOf(t) || t; groups.set(key, [...(groups.get(key) || []), t]); });
    return [...groups.values()].filter((side) => side.some((t) => this.rank(t) > 0));
  },
  // The two sides with the shortest way to somewhere out of your sight, if neither would cross your path to get there.
  stageFight() {
    const p = this.player, sides = this.stageable();
    const spots = Array.from({ length: 16 }, (_, i) => ({ x: p.x + Math.cos((i * Math.PI) / 8) * CFG.STAGED_AT, y: p.y + Math.sin((i * Math.PI) / 8) * CFG.STAGED_AT })).filter((at) => this.isStage(at));
    let best = null, shortest = CFG.STAGED_FROM;
    for (const at of spots) {
      const near = sides.filter((side) => side.every((t) => this.passesWide(t, at))).map((side) => ({ side, far: Math.max(...side.map((t) => dist(t, at))) })).sort((a, b) => a.far - b.far);
      if (near.length > 1 && near[1].far < shortest) { shortest = near[1].far; best = { ...at, sides: [near[0].side, near[1].side] }; }
    }
    if (best) this.staged = { ...best, began: null, until: this.elapsed + CFG.STAGED_GATHER, clashAt: 0 };
  },
  isStage(at) {
    return Math.min(at.x, at.y) > 60 && Math.max(at.x, at.y) < CFG.WORLD - 60 && !this.inPond(at.x, at.y, 1.4) && !this.onRock(at) && !this.isBeingClosed(this.zoneAt(at)) && !this.takenAt(at)
      && (this.careers().length === 0 || dist(at, this.hoard) > CFG.GUARD_LEASH);
  },
  passesWide(t, at) {
    const line = new Phaser.Geom.Line(t.x, t.y, at.x, at.y), by = Phaser.Geom.Line.GetNearestPoint(line, this.player), along = clamp(((by.x - t.x) * (at.x - t.x) + (by.y - t.y) * (at.y - t.y)) / (dist(t, at) ** 2 || 1), 0, 1);
    return dist({ x: t.x + (at.x - t.x) * along, y: t.y + (at.y - t.y) * along }, this.player) > CFG.STAGED_CLEAR;
  },

  // ----- on their way -----
  // Where the Gamemakers are driving t, or null.
  drivenTo(t) { const { staged } = this; return staged && staged.began === null && staged.sides.some((side) => side.includes(t)) ? staged : null; },
  // Nobody is hauled there: whoever has something more pressing to do goes and does it, and if you come too close it's off.
  bringTogether() {
    const { staged } = this, gap = dist(staged, this.player), [one, other] = staged.sides.map((side) => side.filter((t) => t.alive && !t.down && !t.aggro));
    if (!one.length || !other.length || gap < CFG.STAGED_CLEAR || gap > CFG.STAGED_AT * 1.6 || this.elapsed > staged.until) { this.staged = null; return; }
    if (Math.min(...one.map((t) => dist(t, this.nearest(other, t)))) < CFG.STAGED_CLASH && [...one, ...other].some((t) => dist(t, staged) < CFG.STAGED_CLASH)) this.beginStaged([one, other]);
  },
  beginStaged(sides) {
    const everyone = sides.flat();
    Object.assign(this.staged, { sides, began: this.elapsed, until: this.elapsed + CFG.STAGED_LASTS });
    this.stagedOn = this.day;
    this.packsReleased = Math.max(this.packsReleased, this.day); // no wolves today
    this.quiet = 0;
    sides.forEach((side, i) => side.forEach((t) => {
      const foe = this.nearest(sides[1 - i], t);
      Object.assign(t, { restUntil: 0, standsUntil: this.time.now + CFG.STAGED_STANDS_MS, thinkAt: 0, lull: 0 });
      this.provoke(t, foe);
    }));
    const at = this.nearest(everyone, this.player);
    if (dist(at, this.player) < CFG.SHOUTS_RANGE) this.log(`Steel and shouting, to the ${this.bearing(at)}. ${everyone.length > 2 ? 'More than two of them' : 'Two of them'}.`);
  },
  // You can tell where it is from the noise, for as long as they're at it.
  carryOn() {
    const { staged } = this, at = staged.sides.flat().filter((t) => t.alive && t.mode === 'fight' && t.target && !t.target.isPlayer && !t.target.isAnimal);
    if (!at.length || this.elapsed > staged.until) { if (this.elapsed - staged.began > 1) this.staged = null; return; }
    if (this.time.now < staged.clashAt) return;
    staged.clashAt = this.time.now + CFG.STAGED_CLASH_MS;
    const loudest = this.nearest(at, this.player);
    if (dist(loudest, this.player) > CFG.EARSHOT && dist(loudest, this.player) < CFG.SHOUTS_RANGE) this.hearFrom(loudest, CFG.SHOUTS_RANGE, SFX.parry);
  },
};
