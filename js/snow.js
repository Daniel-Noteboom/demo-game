// First snow, one of the plots (js/plots.js). Breath shows from the evening of day 1. On day 2 snow lies everywhere: it takes every step, and the berries freeze, so there are only those that hang there already. Now and then
// more falls and covers the tracks. By SNOW.ice the ponds, the river and the lake are frozen: you walk over them, and can't drink from them.
// Without a hide cloak the cold slows you and your healing, away from a fire or shelter. Snow can be eaten, which chills you, or melted at a fire, which doesn't.
// It all follows from the seed and the day. Mixed into GameScene.
const SnowMixin = {
  hasSnow() { return plotOf(this.seed) === 'snow' && !this.lesson; },
  // Does it lie everywhere, and has the water frozen?
  isSnowy() { return this.hasSnow() && this.day >= SNOW.first; },
  isIced() { return this.hasSnow() && this.day >= SNOW.ice; },

  // Once the land is laid out, and before anything saved is put back in it.
  setupSnow(day = 1) { if (this.hasSnow()) this.coverInSnow(day); },
  coverInSnow(day) {
    if (day < SNOW.first) return;
    [...this.trees, ...this.bushes, ...this.grass, ...this.herbs, ...this.crags, this.cave, this.cache].forEach((o) => { o.frozen = true; });
    if (day < SNOW.ice || this.beds) return;
    this.beds = { ponds: this.ponds, river: this.river };
    Object.assign(this, { ponds: [], river: null });
    if (this.lake) this.lake.frozen = true;
  },
  // At dawn.
  snowNight() {
    if (!this.hasSnow() || this.day > SNOW.ice) return;
    this.coverInSnow(this.day);
    this.log(this.day === SNOW.first ? 'You wake to silence. Snow has fallen on everything, and the berries hang frozen. No more will grow.' : 'The water has frozen over in the night. The ice will bear you.');
    this.relayLand();
  },

  // This day's weather in Games with snow, as in js/weather.js: it falls for part of every day, and it never rains.
  snowSpells(rnd) {
    if (!this.hasSnow()) return null;
    return this.day < SNOW.first ? [] : SNOW.falls.map(([from, to]) => { const at = rnd.realInRange(from, to) * CFG.DAY_SECONDS; return { kind: 'snow', from: at, to: at + rnd.realInRange(...SNOW.lasts) * CFG.DAY_SECONDS }; });
  },
  updateSnow() {
    if (!this.hasSnow()) return;
    if (this.feelsCold()) this.explain('breath', 'You can see your breath. It is getting colder by the hour.');
    if (this.isSnowy() && !this.player.cloak && this.player.chill > 1) this.explain('snow', 'The cold slows you, and you heal more slowly in it. A hide cloak keeps it out, and a fire or a shelter warms you.');
    if (this.weather('snow') > 0.5) { this.washAway(CFG.SNOW_COVERS_MS); this.explain('snowfall', 'Snow is falling. It covers tracks, yours too.'); }
  },
  feelsCold() { return this.hasSnow() && (this.day > 1 || this.elapsed > SNOW.breath * CFG.DAY_SECONDS); },
  // How far into someone the cold gets now, as in updateChill (js/cold.js). A cloak keeps all of this out.
  snowChill(t) { return this.isSnowy() && !t.cloak && !this.isWarm(t) ? CFG.CHILL_MAX * CFG.SNOW_CHILL : 0; },

  // ----- water -----
  // What there is to drink where someone stands: 'water', or in the ice 'melt' by a fire and 'snow' anywhere else. Or null.
  drinkAt(t) {
    if (this.ponds.some((p) => this.pondValue(p, t.x, t.y) < 1.35) || (!this.site.salt && this.inPond(t.x, t.y, 1.35))) return 'water'; // the sea is no use
    return !this.isIced() || t.up || this.inCave(t) ? null : this.nearFire(t, CFG.FIRE_WARMTH) ? 'melt' : 'snow';
  },
  // What someone swallows in this much time.
  swallow(t, dt) {
    const snow = this.drinkAt(t) === 'snow';
    t.thirst = Math.min(100, t.thirst + (snow ? CFG.SNOW_SIP : CFG.SIP) * dt);
    if (snow) t.chill = Math.min(CFG.CHILL_MAX, t.chill + CFG.SNOW_SIP_CHILL * dt);
    return !snow; // is it enough to fill a bottle with?
  },
};
