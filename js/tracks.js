// Footprints: walking on soft ground leaves them, for you and every rival. Marsh and the banks of ponds are always soft, frost shows
// every step, and everywhere is soft for a while after rain. Sneaking leaves none, and neither does wading. Hunters who lose someone follow the fresh ones.
// Mixed into GameScene.
const TrackMixin = {
  setupTracks() { this.tracks = []; }, // on the ground, oldest first: { x, y, angle, who, at, until }

  isSoft({ x, y }) { return !this.inPond(x, y) && !this.cragAt({ x, y }) && (this.isWet() || this.inFrost({ x, y }) || this.isIn({ x, y }, 'marsh') || this.inPond(x, y, CFG.BANK)); },
  updateTracks() {
    const now = this.time.now;
    this.aliveTributes().forEach((t) => {
      const v = t.body.velocity;
      if (t.up || t.leap || t.sneaking || v.length() < CFG.FOOTSTEPS || (t.track && dist(t, t.track) < CFG.TRACK_GAP) || !this.isSoft(t)) return;
      t.track = { x: t.x, y: t.y, angle: v.angle(), who: t, at: now, until: now + CFG.TRACK_MS };
      this.tracks.push(t.track);
    });
    this.tracks = this.tracks.filter((d) => d.until > now);
  },

  // The newest sign of someone within r: their blood, or a footprint fresh enough to trust.
  freshSign(x, y, r, who) {
    const now = this.time.now, print = this.tracks.findLast((d) => d.who === who && now - d.at < CFG.TRACK_FRESH_MS && Math.hypot(d.x - x, d.y - y) < r);
    return [this.freshBlood(x, y, r, who), print].filter(Boolean).sort((a, b) => b.at - a.at)[0];
  },
};
