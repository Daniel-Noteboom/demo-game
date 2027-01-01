// Hiding in one place doesn't last. Whoever spends most of a day around the same spot has the ground there closed on them,
// or wolves sent after them where it can't close. Rivals know it, and move on in time.
// A stay is { x, y, seconds }: the spot, and the daylight spent around it. Time away undoes it, second for second,
// so a trip for water changes little, but moving house starts a new one. Mixed into GameScene.
const HideoutMixin = {
  setupHideouts(saved) { this.tributes.forEach((t, i) => { t.stay = { ...((saved && saved[i]) || { x: t.x, y: t.y, seconds: 0 }) }; }); },
  hideoutSnapshot() { return this.tributes.map((t) => ({ ...t.stay })); },

  // How much daylight around one spot is too much.
  longestStay() { return CFG.STAY_SHARE * CFG.DAY_SECONDS; },
  isAroundStay(t) { return dist(t, t.stay) < CFG.STAY_RANGE; },
  // The Careers hold the Cornucopia for all to see, and your partner waits where you agreed to meet.
  isHidingOut(t) { const pack = this.packOf(t); return !(pack && pack.careers) && !this.isWaiting(t); },
  updateHideouts(dt) {
    if (this.isNight()) return;
    for (const t of this.aliveTributes()) {
      if (this.isBeingClosed(this.zoneAt(t))) continue; // they've been told
      t.stay.seconds += this.isAroundStay(t) ? dt : -dt;
      if (t.stay.seconds < 0 || !this.isHidingOut(t)) t.stay = { x: t.x, y: t.y, seconds: 0 };
    }
  },

  // The Gamemakers go after someone who has stayed too long. True if there was anyone, and something to send.
  flushOut() {
    const settled = this.aliveTributes().filter((t) => t.stay.seconds >= this.longestStay() && this.isAroundStay(t));
    return settled.some((t) => {
      const zone = this.zoneAt(t), closes = this.canClose(zone);
      if (closes) this.closeZone(zone); else if (!this.releaseWolves(t)) return false;
      // stepping over the line isn't moving: whoever is still around here gets half as long again
      settled.forEach((o) => { if (o === t || (closes && this.zoneAt(o) === zone)) o.stay.seconds = this.longestStay() / 2; });
      return true;
    });
  },

  // ----- rivals -----
  // Time to go? They leave by day, well before the Gamemakers step in, and keep away until the old place is nearly forgotten.
  hasOverstayed(t) {
    t.leaving = t.stay.seconds > this.longestStay() * (t.leaving ? CFG.STAY_BACK : CFG.STAY_LEAVE);
    return t.leaving && !this.isCampTime(t);
  },
  // Pack up and find other cover, all the way there: stopping just past the line, work near the old place would draw them back.
  // False once they've arrived.
  moveOut(t) {
    if (this.isAroundStay(t)) t.onTheMove = true; else if (t.moveTo && dist(t, t.moveTo) < 60) t.onTheMove = false;
    if (!t.onTheMove) return false;
    if (!t.moveTo || this.doomedAt(t.moveTo) || dist(t.moveTo, t.stay) < CFG.STAY_RANGE) {
      t.moveTo = this.nearest(this.coverSpots().filter((spot) => dist(spot, t.stay) > CFG.STAY_RANGE + 100 && !this.doomedAt(spot) && !this.shuns(t, spot)), t);
    }
    if (!t.moveTo) return false;
    if (this.campOf(t)) this.breakCamp(this.packOf(t) ? this.squad(t) : [t]);
    this.setMode(t, 'goto', null, t.moveTo);
    return true;
  },
};
