// The drought, one of the plots (js/plots.js). It never rains. The ponds and the river stand low on day 1 and lower on day 2, and by the dawn of DROUGHT_DRY they are
// dry beds you can walk over. Then the only water is in the middle of the arena: the lake, if there is one, or else a spring by the Cornucopia, which wells up on day 2.
// So everyone who is thirsty comes to the same bank. It all follows from the seed and the day. Mixed into GameScene.
const DroughtMixin = {
  hasDrought() { return plotOf(this.seed) === 'drought' && !this.lesson; },
  // Is the middle the only place with water?
  isParched() { return this.hasDrought() && this.day >= CFG.DROUGHT_DRY; },

  // Once the land is laid out, and before anything saved is put back in it.
  setupDrought(day = 1) {
    this.beds = null; // { ponds, river }: how far the water once reached, once it is less, or frozen (js/snow.js)
    if (!this.hasDrought()) return;
    this.beds = { ponds: this.ponds.map((p) => ({ ...p })), river: this.river };
    this.spring = this.lake ? null : this.springPlace();
    this.dryUp(day);
  },
  // Between the horn and the plates, away from where the Careers sleep and keep their supplies.
  springPlace() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-drought`]), from = rnd.frac() * Math.PI * 2, { SPRING: [far, ...size] } = CFG;
    const spots = Array.from({ length: 24 }, (_, i) => ({ x: CENTER + Math.cos(from + (i / 24) * Math.PI * 2) * far, y: CENTER + Math.sin(from + (i / 24) * Math.PI * 2) * far }));
    const room = (at) => Math.min(CFG.SPRING_ROOM, dist(at, PACK_CAMP), dist(at, this.hoard), ...this.trees.map((tree) => dist(tree, at)));
    const { x, y } = spots.reduce((best, at) => (room(at) > room(best) ? at : best));
    return { x, y, rx: size[0], ry: size[1] };
  },
  dryUp(day) {
    const left = CFG.DROUGHT_LEFT[day - 1] || 0, { ponds, river } = this.beds, shrunk = (o) => ({ rx: o.rx * left, ry: o.ry * left });
    if (left) { this.ponds.forEach((p, i) => Object.assign(p, shrunk(ponds[i]))); this.river = river && riverOf(river.pond, river.arms, river.half * left); } else { this.ponds = []; this.river = null; }
    if (this.spring && day > 1) this.ponds = [...this.ponds.filter((p) => p !== this.spring), this.spring];
  },
  // At dawn.
  droughtNight() {
    if (!this.hasDrought() || this.day > CFG.DROUGHT_DRY) return;
    this.dryUp(this.day);
    this.clearWater();
    if (this.isParched()) this.log('Not a frog or a bird by the ponds this morning. They have gone to the Cornucopia to drink.');
    this.relayLand();
  },
  // Where there is no water any more, or less of it.
  inBed(at) {
    const { ponds, river } = this.beds || { ponds: [] };
    return ponds.some((bed) => this.pondValue(bed, at.x, at.y) < 1) || (!!river && Math.abs(nearestOn(river.points, at).off) < river.half);
  },
  // Standing in a bed that has water no more.
  feelDrought(p) {
    if (!this.hasDrought() || this.known.has('dry') || !this.inBed(p)) return;
    if (this.isParched()) this.explain('dry', 'Dry. Nothing but cracked mud. If there is water left, it is in the middle.');
    else this.explain('low', 'This pond was deeper once. The mud round it is cracked.');
  },
};
