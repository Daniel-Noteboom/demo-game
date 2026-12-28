// The dead: a body lies where it fell, pack still on, until a hovercraft takes it. What it carried is there for whoever stops to search it.
// Mixed into GameScene.
const BodyMixin = {
  setupBodies() { this.bodies = []; },
  // In the bloodbath their things scatter, and nobody comes for them until the fighting is over.
  layOut(t) {
    const body = { who: t, x: t.x, y: t.y, rest: this.ashore(t.x, t.y), bag: t.bag, searchedBy: new Set(), liftAt: this.isBloodbath() ? Infinity : this.elapsed + CFG.BODY_SECONDS };
    t.bag = new Pack();
    this.bodies.push(body);
    if (this.isBloodbath()) this.emptyBody(body);
  },
  emptyBody(body) {
    body.bag.slots.forEach((slot, i) => {
      if (slot) this.addItem(slot.kind, body.x - 10 + i * 9, body.y + 10 + (i % 2) * 9).count = slot.kind === 'water' && !slot.full ? 0 : slot.n;
    });
    body.bag = new Pack();
  },
  // One hovercraft for each cannon.
  liftFallen() { this.bodies.forEach((body, i) => { body.liftAt = this.elapsed + (i * CFG.CANNON_GAP_MS) / 1000; }); },
  // How far the hovercraft is through its visit, from 0 as it comes to 1 as it goes. Below 0 it isn't here yet.
  liftOf(body) { return (this.elapsed - body.liftAt) / CFG.LIFT_SECONDS; },
  updateBodies(dt) {
    this.bodies.forEach((body) => {
      ['x', 'y'].forEach((axis) => { body[axis] += (body.rest[axis] - body[axis]) * Math.min(1, dt * 2); }); // the water brings them in to the bank
      this.recognise(body);
      if (this.liftOf(body) < 0) return;
      if (body.bag.slots.some(Boolean)) this.emptyBody(body);
      if (body.lifting) return;
      body.lifting = true;
      if (dist(body, this.player) < CFG.HOVERCRAFT_HEARD) SFX.hovercraft(1 - dist(body, this.player) / CFG.HOVERCRAFT_HEARD);
    });
    this.bodies = this.bodies.filter((body) => this.liftOf(body) < 1);
  },
  // Up close you see who it was, before the sky tells everyone.
  knowsBody(body) { return dist(body, this.player) < CFG.NAME_RANGE; },
  recognise(body) { if (this.knowsBody(body)) this.fallen.find((f) => f.info === body.who.info).witnessed = true; },
  // By dawn they are all gone, and what nobody took is left lying.
  clearBodies() {
    this.bodies.forEach((body) => this.emptyBody(body));
    this.bodies = [];
  },

  // ----- searching them -----
  // Nobody can tell from a distance whether there is anything left to find.
  searchable(t) { return this.bodies.filter((body) => this.liftOf(body) < 0 && !body.searchedBy.has(t) && !this.doomedAt(body)); },
  bodyInReach(p) { return this.nearest(this.searchable(p).filter((body) => this.canTouch(p, body, 40)), p); },
  startSearchingBody(body) {
    const p = this.player, { name } = body.who.info;
    this.startAction(`Searching ${name}`, CFG.ROB_SECONDS, () => {
      if (this.liftOf(body) >= 0) return;
      body.searchedBy.add(p);
      const loot = this.takeAll(body);
      this.log(loot ? `You take ${loot}` : `${name} had nothing left.`);
    });
    if (p.action) p.action.kneels = true;
  },
  // Theirs: the greedy come for whatever there is, and the careful only when they are going hungry.
  bodyFor(t) {
    if (this.isBloodbath()) return null;
    const need = Math.max(this.needFor(t.hunger), this.needFor(t.thirst));
    if (t.nature.greedy < CFG.SEARCH_GREED && need < 1) return null;
    return this.nearest(this.searchable(t), t, 260 + 200 * t.nature.greedy);
  },
  searchBody(t, body) {
    return this.startJob(t, body, body, CFG.ROB_SECONDS, () => {
      body.searchedBy.add(t);
      if (this.liftOf(body) < 0) this.takeUseful(t, body);
    }, 34);
  },
  // On their knees: over someone's things, at the water's edge, or seeing to a wound.
  isKneeling(t) {
    if ((t.action && t.action.kneels) || (t.wounds.binding > 0 && !t.pressing)) return true;
    if (t.isPlayer) return t.filling > 0;
    if (t.mode === 'drink' && this.atWater(t) && t.body.velocity.length() < CFG.STRIDE) return true;
    return t.mode === 'work' && !!t.job && !!t.job.key.bag && this.canTouch(t, t.dest, t.job.reach);
  },
};
