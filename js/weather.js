// Weather: mist hangs over some mornings, and rain falls on some days. Mist hides everyone; rain drowns out sound, washes away
// blood and footprints, and leaves the ground soft (js/tracks.js). All of it follows from the seed and the hour, so there is nothing to save.
// Mixed into GameScene.
const WeatherMixin = {
  setupWeather() { this.forecast = { day: 0, spells: [] }; this.rainAt = 0; },

  // Today's spells: { kind, from, to }, in seconds of the day.
  spells() {
    if (this.forecast.day !== this.day) {
      const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-weather-${this.day}`]), spells = [];
      Object.entries(WEATHER).forEach(([kind, { chance, start, lasts }]) => {
        const comes = rnd.frac() < chance, from = rnd.realInRange(...start) * CFG.DAY_SECONDS, to = from + rnd.realInRange(...lasts) * CFG.DAY_SECONDS;
        if (comes) spells.push({ kind, from: this.day === 1 ? Math.max(from, CFG.OPENING_SECONDS) : from, to }); // the Gamemakers want a clear view of the opening
      });
      this.forecast = { day: this.day, spells };
    }
    return this.forecast.spells;
  },
  // How hard it is raining, or how thick the mist is, from 0 to 1.
  weather(kind) {
    const spell = this.spells().find((w) => w.kind === kind);
    return spell ? clamp(Math.min(this.elapsed - spell.from, spell.to - this.elapsed) / CFG.WEATHER_FADE, 0, 1) : 0;
  },
  // The ground stays soft for a while after rain.
  isWet() { const rain = this.spells().find((w) => w.kind === 'rain'); return !!rain && this.elapsed > rain.from && this.elapsed < rain.to + CFG.WET_SECONDS; },

  // shares of normal hearing and sight, for you, the rivals and the animals
  muffled() { return 1 - (1 - CFG.RAIN_MUFFLE) * this.weather('rain'); },
  clearness() { return 1 - (1 - CFG.MIST_SIGHT) * this.weather('mist'); },
  // Far enough off that you can't make them out in the mist.
  isLostInMist(o) { return this.weather('mist') > 0.5 && dist(o, this.player) > CFG.MIST_SEE; },

  updateWeather() {
    const rain = this.weather('rain');
    if (rain > 0.5) this.washAway();
    if (rain && this.time.now > this.rainAt) { this.rainAt = this.time.now + 900; SFX.rain(rain); }
    if (rain) this.explain('rain', 'Rain. It drowns out footsteps and washes away blood. The ground will be soft after.');
    if (this.weather('mist')) this.explain('mist', 'Mist. Nobody sees far in this, you included.');
  },
  // Blood and footprints out in the rain fade within seconds.
  washAway() {
    const gone = this.time.now + CFG.WASH_MS;
    this.blood.filter((d) => d.until > gone).forEach((d) => {
      d.until = gone;
      this.tweens.killTweensOf(d.sprite);
      this.tweens.add({ targets: d.sprite, alpha: 0, duration: CFG.WASH_MS });
    });
    this.tracks.forEach((d) => { d.until = Math.min(d.until, gone); });
  },
};
