// Footprints: walking on soft ground leaves them, for you and every rival. Some lands, such as marsh, and the banks of ponds are always soft, frost shows
// every step, as snow does, and everywhere is soft for a while after rain. Sneaking leaves none, and neither does wading. Hunters who lose someone follow the fresh ones.
// Mixed into GameScene.
const TrackMixin = {
  setupTracks() { this.tracks = []; }, // on the ground, oldest first: { x, y, angle, who, at, until }

  isSoft({ x, y }) { return !this.inPond(x, y) && !(this.isIced() && this.inBed({ x, y })) && !this.cragAt({ x, y }) && (this.isSnowy() || this.isWet() || this.inFrost({ x, y }) || this.landAt({ x, y }).soft || this.inPond(x, y, CFG.BANK)); },
  updateTracks() {
    const now = this.time.now;
    this.aliveTributes().forEach((t) => {
      const v = t.body.velocity;
      if (t.up || t.leap || t.sneaking || v.length() < CFG.FOOTSTEPS || (t.track && dist(t, t.track) < CFG.TRACK_GAP) || !this.isSoft(t)) return;
      t.track = { x: t.x, y: t.y, angle: v.angle(), who: t, at: now, until: now + CFG.TRACK_MS };
      this.tracks.push(t.track);
    });
    this.tracks = this.tracks.filter((d) => d.until > now);
    const found = this.known.has('tracks') ? null : this.tracks.find((d) => d.who !== this.player && dist(d, this.player) < CFG.TRACK_NOTICED);
    if (found) this.explain('tracks', `Footprints in the soft ground, to the ${this.bearing(found)}. Someone came this way.`);
  },
  // How clearly one still shows, from 1 to 0.
  trackStrength(d) { return clamp((d.until - this.time.now) / CFG.TRACK_FADE_MS, 0, 1); },

  // The newest sign of someone within r: their blood, or a footprint fresh enough to trust.
  freshSign(x, y, r, who) {
    const now = this.time.now, print = this.tracks.findLast((d) => d.who === who && now - d.at < CFG.TRACK_FRESH_MS * (this.isSnowy() ? CFG.SNOW_TRUST : 1) && Math.hypot(d.x - x, d.y - y) < r);
    return [this.freshBlood(x, y, r, who), print].filter(Boolean).sort((a, b) => b.at - a.at)[0];
  },
};
