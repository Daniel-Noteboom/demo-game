// Footprints: walking on soft ground leaves them, for you and every rival. Marsh and the banks of ponds are always soft, and everywhere
// is for a while after rain. Sneaking leaves none, and neither does wading. Hunters who lose someone follow the fresh ones.
// Mixed into GameScene.
const TrackMixin = {
  setupTracks() {
    this.tracks = []; // on the ground, oldest first: { x, y, angle, who, at, until }
    this.prints = []; // images to draw them with, shared out among those in view
  },

  isSoft({ x, y }) { return !this.inPond(x, y) && (this.isWet() || this.isIn({ x, y }, 'marsh') || this.inPond(x, y, CFG.BANK)); },
  updateTracks() {
    const now = this.time.now;
    this.aliveContenders().forEach((t) => {
      const v = t.body.velocity;
      if (t.up || t.sneaking || v.length() < CFG.FOOTSTEPS || (t.track && dist(t, t.track) < CFG.TRACK_GAP) || !this.isSoft(t)) return;
      t.track = { x: t.x, y: t.y, angle: v.angle(), who: t, at: now, until: now + CFG.TRACK_MS };
      this.tracks.push(t.track);
    });
    this.tracks = this.tracks.filter((d) => d.until > now);
    this.drawTracks();
  },

  // The newest sign of someone within r: their blood, or a footprint fresh enough to trust.
  freshSign(x, y, r, who) {
    const now = this.time.now, print = this.tracks.findLast((d) => d.who === who && now - d.at < CFG.TRACK_FRESH_MS && Math.hypot(d.x - x, d.y - y) < r);
    return [this.freshBlood(x, y, r, who), print].filter(Boolean).sort((a, b) => b.at - a.at)[0];
  },

  drawTracks() {
    const view = this.cameras.main.worldView, now = this.time.now;
    const seen = this.tracks.filter((d) => view.contains(d.x, d.y));
    while (this.prints.length < seen.length) this.prints.push(this.add.image(0, 0, 'footprints').setDepth(2));
    this.prints.forEach((image, i) => {
      const d = seen[i];
      image.setVisible(!!d);
      if (d) image.setPosition(d.x, d.y).setRotation(d.angle).setAlpha(clamp((d.until - now) / CFG.TRACK_MS, 0, 1) * 0.75);
    });
  },
};
