// The midday heat of some arenas (`heat` in js/arenas.js): out in the sun everyone gets thirsty faster, you and the rivals alike. Shade is under a tree, in the cave or a shelter, or close
// by a crag or a rock, so at noon a stone is worth stopping at. Most rivals sit it out. It follows from the hour and the weather, so there is nothing to save. Mixed into GameScene.
const HeatMixin = {
  // From 0 to 1.
  heat() {
    if (!this.site.heat || this.isNight()) return 0;
    const [from, to] = this.site.heat.map((share) => share * CFG.DAY_SECONDS);
    return clamp(Math.min(this.elapsed - from, to - this.elapsed) / CFG.HEAT_FADE, 0, 1) * (1 - Math.max(this.weather('rain'), this.weather('storm')));
  },
  isHot() { return this.heat() > 0.5; },
  inShade(t) {
    return this.underCanopy(t) || this.inCave(t) || this.inShelter(t) || this.atCamp(t) || this.trees.some((o) => o.gives === 'stone' && dist(o, t) < CFG.SHADE_ROCK)
      || this.crags.some((crag) => { const { gap } = this.edgeOf(crag, t); return gap > 0 && gap < CFG.SHADE_CRAG; });
  },
  isBaking(t) { return this.isHot() && !this.inShade(t); },
  // How many times as fast someone gets thirsty.
  thirstPace(t) { return this.isBaking(t) ? CFG.HEAT_THIRST : 1; },
  updateHeat() {
    if (this.isHot()) this.explain('heat', 'The sun is right overhead. Out in it you get thirsty twice as fast. Keep under a tree, in the cave or close by a rock.');
  },
};
