// The cold: standing in a pond, and the frost, which the Gamemakers send over one of the far zones. The frost gets into you until it kills,
// but a hide cloak keeps most of it out and a fire or a shelter all of it. So it can be entered by whoever comes prepared.
// Mixed into GameScene.
const FROST_LAND = ['meadow', 'hills']; // where it may come

const ColdMixin = {
  inFrost(point) { const z = this.takenAt(point); return !!z && !!HAZARDS[z.kind].cold; },

  // How cold t has got, in seconds of it: first it slows you, then it hurts. A cloak is no use in the water.
  updateChill(t, dt) {
    const wet = this.isWading(t), frost = !wet && this.inFrost(t) && !this.isWarm(t);
    const biting = wet || frost, most = wet || (frost && !t.cloak) ? CFG.CHILL_MAX : frost ? CFG.CHILL_MAX * CFG.FROST_CLOAK : this.snowChill(t);
    t.chill = t.chill < most ? Math.min(most, t.chill + dt * (biting ? 1 : CFG.SNOW_BITE)) : Math.max(most, t.chill - dt * 0.7);
    if (wet && t.chill >= CFG.CHILL_GRACE) this.harm(t, CFG.CHILL_DPS * dt, 'water', 'froze in the water');
    if (frost) this.harm(t, CFG.FROST_DPS * (t.chill / CFG.CHILL_MAX) * dt, 'cold', 'froze in the frost');
    if (!t.isPlayer || !frost) return;
    if (t.chill > CFG.CHILL_GRACE) this.noteCause('frost', 4, 'The frost had slowed you down.');
    this.explain('frost', 'Frost. It gets deeper into you the longer you stay. A hide cloak keeps most of it out, and a fire all of it.');
  },
  // The first sign of it: breath hangs in the air some seconds before the frost comes, and as long as it stays.
  breathShows(t) { if (this.feelsCold()) return true; const z = this.doomedAt(t); return !!z && !!HAZARDS[z.kind].cold; },

  // As it passes over them, trees and rocks turn white and berries are lost for good.
  freeze(z) {
    if (z.frozen) return;
    const front = this.zoneFront(z);
    z.scenery.filter((o) => !o.frozen && Math.hypot(o.x - CENTER, o.y - CENTER) >= front).forEach((o) => { o.frozen = true; if (o.berries) o.berries = 0; });
    z.frozen = z.stage === 'closed';
  },
  // A shelter keeps it out for one night, and is gone by morning.
  frostNight() {
    if (!this.shelter || !this.inFrost(this.shelter)) return;
    this.removeShelter();
    this.log('The frost has brought down your shelter.');
  },
};
