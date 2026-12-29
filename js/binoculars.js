// Binoculars, which a sponsor sends now and then: through them you make out even those hiding in trees and grass, off in the direction you look.
// It takes both hands, so you walk slowly, and see nothing of what is behind you.
// Mixed into GameScene.
const BinocularMixin = {
  setupBinoculars() {
    this.player.glassing = false; // looking through them
    this.foundUntil = new Map(); // whoever you made out through them, and until when you keep sight of them
  },

  toggleBinoculars() {
    const p = this.player;
    p.glassing = !p.glassing && this.canGlass(p);
    SFX.click();
  },
  // Anything else you do with your hands, or in a hurry, puts them down. Up a tree or flat on a crag you can still use them.
  canGlass(p) {
    return p.pack.count('binoculars') > 0 && !p.action && !p.running && !p.guarding && !p.gather && !p.wounds.binding && !p.down && !p.leap && !this.climbOf(p) && !this.isCommitted(p) && !this.isDodging(p);
  },

  updateBinoculars() {
    const p = this.player, now = this.time.now;
    if (!p.glassing) return;
    if (!this.canGlass(p)) { p.glassing = false; return; }
    this.aliveTributes().filter((o) => o !== p && !this.isAlly(o) && this.findsThroughBinoculars(p, o)).forEach((o) => {
      this.foundUntil.set(o, now + CFG.BINOCULARS_KEEP_MS);
      this.sight(o);
    });
  },
  // Leaves and grass don't hide them. Rock, walls, the roof of a shelter, the dark and thick mist still do.
  findsThroughBinoculars(p, o) {
    const off = Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(p.x, p.y, o.x, o.y) - p.rotation);
    return dist(p, o) < CFG.BINOCULARS_RANGE * this.clearness() && Math.abs(off) < CFG.BINOCULARS_ARC && this.isLit(o) && !o.sheltered && !this.inCave(o) && !this.wallBetween(p, o);
  },
  // You keep your eye on them for a moment after you look away, long enough to take up a bow.
  isFound(o) { return this.time.now < (this.foundUntil.get(o) || 0) && !o.sheltered && !this.inCave(o); },
};
