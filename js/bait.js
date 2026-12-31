// Bait: on ground that is only dangerous, the Gamemakers leave a weapon to tempt people in. Rivals who are greedy or starving go for it,
// and for whatever else lies there. Mixed into GameScene.
const BAIT = ['spear', 'axe', 'bow'];

const BaitMixin = {
  // Once for each zone, when it has closed.
  updateBait() {
    this.zones.filter((z) => z.stage === 'closed' && !z.baited && !HAZARDS[z.kind].deadly).forEach((z) => {
      z.baited = true;
      if (z.at + CFG.CLOSE_SWEEP >= (this.day - 1) * CFG.DAY_SECONDS) this.dropBait(z); // it was dropped on an earlier day
    });
  },
  dropBait(z) {
    const deep = (at) => dist(at, { x: CENTER, y: CENTER }), at = Array.from({ length: 3 }, () => this.spotOn(z, 90)).reduce((a, b) => (deep(b) > deep(a) ? b : a));
    this.gifts.push({ to: {}, kind: this.rnd.pick(BAIT), x: at.x, y: at.y, lands: this.elapsed + CFG.GIFT_FALL, chimeAt: 0 });
    if (dist(at, this.player) < CFG.GIFT_CHIME) this.log('A chime, not far off. The Gamemakers have left bait on dangerous ground.');
  },
  // Somewhere in a zone that has been taken, at least this far in.
  spotOn(z, depth) {
    for (let i = 0; i < 80; i++) {
      const a = (z.wedge + this.rnd.realInRange(-0.5, 0.5)) * WEDGE_ANGLE, r = this.rnd.realInRange(z.inner, CFG.WORLD * Math.SQRT1_2);
      const at = this.insideOf(z, { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }, depth);
      if (!this.onRock(at) && !this.inPond(at.x, at.y, 1.3) && !this.trees.some((tr) => dist(tr, at) < 30)) return at;
    }
    return this.insideOf(z, { x: CENTER, y: CENTER }, depth);
  },

  // What on ground that is only dangerous is worth the risk to t, or null.
  baitFor(t) {
    const need = this.needFor(t.hunger), wants = (i) => (WEAPONS[i.kind] ? this.rankFor(t, i) > this.rank(t) : FOODS.includes(i.kind) ? need > 0 && this.hasRoomFor(t, i.kind) : ['salve', 'bandage'].includes(i.kind) && this.hasRoomFor(t, i.kind));
    const kept = (i) => this.brindles().some((a) => dist(a, i) < CFG.BRINDLE_PACE && dist(a, t) < CFG.SIGHT); // not while one is standing over it
    return this.nearest(this.items.filter((i) => { const z = this.takenAt(i); return z && !HAZARDS[z.kind].deadly && this.canBear(t, z) && wants(i) && !kept(i); }), t, CFG.DARE_REACH);
  },
};
