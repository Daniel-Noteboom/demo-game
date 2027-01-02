// Weather: mist hangs over some mornings, and rain falls on some days. Mist hides everyone; rain drowns out sound, washes away
// blood and footprints, and leaves the ground soft (js/tracks.js). All of it follows from the seed and the hour, so there is nothing to save.
// Mixed into GameScene.
const WeatherMixin = {
  setupWeather() { this.forecast = { day: 0, spells: [] }; this.rainAt = this.gustAt = 0; },

  // Today's spells: { kind, from, to, fade }, in seconds of the day. `fade` is how long it takes to set in, if not as long as usual.
  spells() {
    if (this.forecast.day !== this.day) {
      const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-weather-${this.day}`]), spells = [], { weather: usual = {} } = this.site;
      Object.entries(WEATHER).forEach(([kind, { chance, start, lasts }]) => {
        const comes = rnd.frac() < chance * (usual[kind] ?? 1), earliest = this.day === 1 ? CFG.BLOODBATH_SECONDS : 0; // the Gamemakers want a clear view of the bloodbath
        const from = Math.max(earliest, rnd.realInRange(...start) * CFG.DAY_SECONDS), to = from + rnd.realInRange(...lasts) * CFG.DAY_SECONDS;
        if (comes) spells.push({ kind, from, to });
      });
      this.forecast = { day: this.day, spells: this.stormSpells(rnd) || this.snowSpells(rnd) || spells.filter(({ kind }) => kind !== 'rain' || !this.hasDrought()) };
    }
    return this.forecast.spells;
  },
  // How hard it is raining, or how thick the mist is, from 0 to 1.
  weather(kind) {
    return this.spells().reduce((most, w) => (w.kind === kind ? Math.max(most, clamp(Math.min(this.elapsed - w.from, w.to - this.elapsed) / (w.fade || CFG.WEATHER_FADE), 0, 1)) : most), 0);
  },
  // How much of the view is gone, in mist or in a storm.
  haze() { return Math.max(this.weather('mist'), CFG.STORM_HAZE * this.weather('storm')); },
  // Does this rival stay in cover until the storm or the midday heat is over? Most do, but not the Careers.
  sitsOut(t) { const { bold } = t.nature; return (this.isStorming() && bold < CFG.STORM_NERVE) || (this.isHot() && bold < CFG.HEAT_NERVE); },
  // The ground stays soft for a while after rain, and for a day after a storm.
  isWet() { return (this.hasStorm() && this.day === STORM.last + 1) || this.spells().some((w) => w.kind === 'rain' && this.elapsed > w.from && this.elapsed < w.to + CFG.WET_SECONDS); },

  // shares of normal hearing and sight, for you, the rivals and the animals
  muffled() { return (1 - (1 - CFG.RAIN_MUFFLE) * this.weather('rain')) * (1 - (1 - CFG.STORM_MUFFLE) * this.weather('storm')); },
  clearness() { return 1 - (1 - CFG.MIST_SIGHT) * this.haze(); },
  // Far enough off that you can't make them out in the mist.
  isLostInMist(o) { return this.haze() > 0.5 && dist(o, this.player) > CFG.MIST_SEE; },

  updateWeather() {
    const rain = this.weather('rain');
    if (rain > 0.5) this.washAway();
    if (rain && this.time.now > this.rainAt) { this.rainAt = this.time.now + 900; SFX.rain(rain); }
    if (rain && !this.hasStorm()) this.explain('rain', 'Rain. It drowns out footsteps and washes away blood. The ground will be soft after.');
    if (this.weather('mist')) this.explain('mist', 'Mist. Nobody sees far in this, you included.');
    this.updateHeat();
    this.updateStorm();
    this.updateSnow();
  },
  // Blood and footprints out in the rain fade within seconds.
  washAway(within = CFG.WASH_MS) {
    const gone = this.time.now + within;
    [...this.blood, ...this.tracks].forEach((d) => { d.until = Math.min(d.until, gone); });
  },
};
