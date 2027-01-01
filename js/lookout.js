// What high ground is for: seeing farther, and making out who is where. And lying flat, there or anywhere, so that fewer see you.
// How high someone stands is js/crags.js.
// Mixed into GameScene.
const LookoutMixin = {
  setupLookout() {
    this.sightings = new Map(); // whoever, and whatever smoke, you made out from a crag or through binoculars: { x, y, at, smoke }
    this.scannedAt = -Infinity;
  },

  // ----- how far you see -----
  // How much farther than on level ground, for the camera. A crag in the hills adds to what the hills give, and binoculars make up for low ground.
  farther(t) {
    const hills = this.isIn(t, 'hills') ? CFG.HILLS_VIEW : 1;
    return Math.max(t.up ? CFG.HILLS_VIEW : hills * this.byHeight(CFG.CRAG_VIEW, t), t.glassing ? CFG.BINOCULARS_VIEW : 1);
  },
  // How far off you make things out, in px: the ground, for your map, and from a crag people and smoke too.
  scanRange(t) {
    if (!this.isHigh(t)) return CFG.EXPLORE_RANGE * this.farther(t);
    return this.byHeight(CFG.LOOKOUT_RANGE, t) * (this.isIn(t, 'hills') ? CFG.HILLS_VIEW : 1) * this.clearness() * (this.isNight() ? this.darkShare(t) : 1);
  },

  // ----- who is where -----
  // From a crag you make out people and smoke far past the edge of the screen. Your map keeps where you last saw them for a while.
  updateLookout() {
    const p = this.player, now = this.time.now;
    if (now - this.scannedAt < CFG.SCAN_MS) return;
    this.scannedAt = now;
    this.sightings.forEach(({ at }, what) => { if (now - at > CFG.SIGHTING_MS) this.sightings.delete(what); });
    if (!this.isHigh(p) || p.leap) return;
    if (!this.tierAt(p)) this.explain('hill', `High ground: from above you hit ${harder(CFG.DOWNHILL_DAMAGE)} harder. You see farther up here, and are seen from farther.`);
    this.aliveTributes().filter((o) => o !== p && !this.isAlly(o) && this.makesOut(p, o)).forEach((o) => this.sight(o));
    this.fires().filter((f) => f !== this.fire && f.smoking && dist(f, p) < this.scanRange(p)).forEach((f) => this.sight(f, true));
    if (this.sightings.size) this.explain('lookout', 'You make out people and smoke from up here. Your map (M) keeps where you last saw them for a while.');
  },
  // Marks someone, or a fire's smoke, on your map.
  sight(what, smoke = false) { this.sightings.set(what, { x: what.x, y: what.y, at: this.time.now, smoke }); },
  // Cover, trees and rock hide people from up here too.
  makesOut(p, o) {
    return !o.concealed && !o.up && !this.cragBetween(p, o) && !this.hillBetween(p, o) && dist(p, o) < this.scanRange(p) * Math.min(1, this.exposure(o)) * this.lowness(o, p);
  },

  // ----- lying flat -----
  // t.lying runs from 0, on their feet, to 1, flat on the ground. Until they're back on their feet they can do nothing else.
  isFlat(t) { return t.lying >= 1; },
  isOnFeet(t) { return !t.lying && !t.liesDown; },
  toggleLying(p) {
    if (this.over || this.frozen || !p.alive || p.leap || p.action || p.down) return;
    const why = !p.liesDown && this.whyNotLie(p);
    if (why) return this.log(why);
    p.liesDown = !p.liesDown;
    if (p.liesDown) {
      this.lowerGuard(p);
      this.dropWindup(p);
      this.explain('lying', 'Flat out, you are harder to spot, but not for anyone above you or already after you. Getting up takes a second.');
    }
    p.haltsFirst = p.liesDown; // the step they were in the middle of doesn't get them up again
  },
  whyNotLie(t) {
    return t.up ? 'There is no room to lie down in a tree.' : this.isWading(t) ? 'You would drown. Get out of the water first.' : this.onBeam(t) ? 'The beam is too narrow to lie down on.' : null;
  },
  // The share of the usual distance someone is spotted from for lying down. From above, they're in plain view all the same.
  lowness(t, by) { return 1 - (1 - this.byHeight(CFG.LYING_EXPOSED, t)) * t.lying * (1 - Math.max(0, this.advantage(by, t))); },
  // Once a frame. True while they're down, or on the way there or back.
  settle(t, dt) {
    if (t.leap || t.down || ((t.lying || t.liesDown) && this.whyNotLie(t))) Object.assign(t, { lying: 0, liesDown: false });
    t.lying = clamp(t.lying + (t.liesDown ? dt / CFG.LIE_SECONDS : -dt / CFG.RISE_SECONDS), 0, 1);
    return !this.isOnFeet(t);
  },
  // Rivals lie flat while they keep watch from high ground, wait up there for an animal to lose interest, or hide where there is no cover.
  wantsToLie(t) {
    if (t.mode === 'hide') return this.time.now < t.hideUntil && dist(t, t.dest) < 16 && !t.hidden && !t.sheltered && !t.load && !this.whyNotLie(t);
    return this.isHigh(t) && (t.mode === 'watch' ? dist(t, t.dest) < 16 : t.mode === 'flee' && !!t.target && t.target.isAnimal && this.apart(t, t.target));
  },
  // The crag or hill a hunter would keep watch from: the one they've picked until they've had their look, then none for a while.
  watchpost(t) {
    const now = this.time.now;
    if (t.post && !t.onWatch && dist(t, t.post) < 16) this.beginWatch(t);
    if (t.post && now < t.watchUntil) return t.post;
    if (t.post) Object.assign(t, { post: null, onWatch: false, watchAgainAt: now + CFG.WATCH_EVERY_MS });
    if (now < t.watchAgainAt || this.isLame(t) || this.isDusk() || this.isNight()) return null;
    const post = this.nearest([...this.hills, ...this.crags.filter((c) => !this.crags.some((upper) => upper.base === c))].filter((spot) => !this.doomedAt(spot)), t, CFG.WATCH_REACH);
    if (post) t.watchUntil = now + CFG.WATCH_EVERY_MS; // long enough to get there
    return post;
  },
  // At the top. The patient stay longest.
  beginWatch(t) { Object.assign(t, { onWatch: true, watchUntil: this.time.now + CFG.WATCH_MS * (0.5 + t.nature.patient) }); },
};
