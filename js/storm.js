// The storm, one of the plots (js/plots.js). The wind gets up on day 1, and the storm blows through days 2 and 3 and the night between, but for one still moment: its eye.
// In it sound and sight hardly carry (js/weather.js), arrows blow off course, no fire burns in the open, and most hunters sit it out.
// Lightning goes for metal, carried or lying about, and the more of it in one place the better. Only the cave and the Cornucopia keep it off.
// Wood and stone never draw it. The air crackles first, so there is time to drop what you hold and run. Mixed into GameScene.
const StormMixin = {
  hasStorm() { return plotOf(this.seed) === 'storm' && !this.lesson; },
  setupStorm() { Object.assign(this, { charge: null, strikeAt: 0, rainwaterAt: 0 }); }, // charge: { on, at }, what the lightning is about to strike, and when
  isStorming() { return this.weather('storm') > 0.5; },

  // This day's weather in Games with a storm, as in js/weather.js, or null once it has passed.
  stormSpells(rnd) {
    const { day } = this, { first, last, wind, eye, still } = STORM, hour = (share) => share * CFG.DAY_SECONDS, blow = (from, to) => ['storm', 'rain', 'wind'].map((kind) => ({ kind, from, to }));
    if (!this.hasStorm() || day > last + 1) return null;
    if (day < first) return [{ kind: 'wind', from: hour(wind), to: Infinity, fade: hour(1 - wind) }];
    if (day > last) return []; // a clear day after it
    if (day > first) return blow(-Infinity, Infinity);
    const from = hour(rnd.realInRange(...eye));
    return [...blow(-Infinity, from), ...blow(from + still, Infinity)];
  },

  updateStorm() {
    const wind = this.weather('wind'), now = this.time.now;
    if (wind && now > this.gustAt) { this.gustAt = now + 1500 + Math.random() * 1500; SFX.gust(wind); }
    if (wind > 0.25) this.explain('wind', 'The wind is getting up, and the birds have gone quiet.');
    if (!this.isStorming()) { this.charge = null; return; }
    this.explain('storm', 'A storm. Nobody hears or sees far in this, and no fire burns in the open. Metal draws the lightning.');
    this.drownFires();
    this.catchRain();
    this.updateLightning();
  },
  drownFires() {
    if (this.fire && !this.fire.hidden) { this.stampOutFire(); this.log('The rain puts your fire out.'); }
    this.camps.filter((camp) => camp.fire && !this.inCave(camp.fire)).forEach((camp) => this.douseCamp(camp));
    this.douseCampfire();
  },
  // Every so often, whoever is out in it has a full bottle.
  catchRain() {
    const now = this.time.now;
    if (now < this.rainwaterAt) return;
    this.rainwaterAt = now + CFG.RAINWATER_MS;
    this.aliveTributes().filter((t) => !this.isOutOfRain(t)).forEach((t) => {
      const { bottle } = this.bagOf(t);
      if (!bottle || bottle.full) return;
      bottle.full = true;
      if (t.isPlayer) this.log('Rain has filled your bottle.');
    });
  },
  // The wind takes an arrow sideways, the longer it flies the farther. It blows one way all through the Games.
  blowOff(arrow) {
    const push = this.weather('storm') * CFG.STORM_PUSH, way = new Phaser.Math.RandomDataGenerator([`${this.seed}-wind`]).angle() * (Math.PI / 180);
    arrow.body.setAcceleration(Math.cos(way) * push, Math.sin(way) * push);
  },

  // ----- lightning -----
  isOutOfLightning(at) { return this.inCave(at) || dist(at, { x: CENTER, y: CENTER }) < CFG.HORN_SHIELDS; },
  // How many pieces of metal someone carries, or something lying about is.
  metalIn(thing) {
    if (thing.kind) return METAL.includes(thing.kind) ? thing.count || 1 : 0;
    return METAL.reduce((n, kind) => n + this.bagOf(thing).count(kind), METAL.includes(thing.weapon) ? 1 : 0);
  },
  // All the metal it could strike: { on, pull }. Pieces close together pull for each other, so a heap of them pulls far more than its share.
  conductors() {
    const metal = [...this.aliveTributes(), ...this.items].filter((o) => !this.isOutOfLightning(o)).map((on) => ({ on, metal: this.metalIn(on) })).filter((o) => o.metal);
    return metal.map((o) => ({ on: o.on, pull: o.metal * metal.reduce((sum, other) => sum + (dist(other.on, o.on) < CFG.METAL_HEAP ? other.metal : 0), 0) }));
  },
  updateLightning() {
    const now = this.time.now;
    if (this.charge) {
      this.followMetal(this.charge);
      if (now > this.charge.crackleAt) { this.charge.crackleAt = now + 420; this.soundAt(this.charge.on, SFX.crackle, CFG.CRACKLE_HEARD); }
      if (now >= this.charge.at) this.strikeDown(this.charge);
      return;
    }
    if (now < this.strikeAt) return;
    this.strikeAt = now + this.rnd.between(...CFG.LIGHTNING_MS);
    // the horn is the tallest metal there is, and then there are the trees, when nobody is by them
    const trees = this.trees.filter((tree) => tree.canopy && !this.aliveTributes().some((t) => dist(t, tree) < CFG.BOLT_REACH));
    const all = [...this.conductors(), { on: { x: CENTER, y: CENTER }, pull: CFG.HORN_PULL }, { on: this.rnd.pick(trees), pull: CFG.TREE_PULL }];
    let left = this.rnd.frac() * all.reduce((sum, { pull }) => sum + pull, 0);
    const { on } = all.find(({ pull }) => (left -= pull) < 0) || all.at(-1);
    this.charge = { on, at: now + CFG.CRACKLE_MS, crackleAt: 0 };
    this.aliveTributes().filter((t) => !t.isPlayer && dist(t, on) < CFG.BOLT_REACH * 1.3 && !this.isOutOfLightning(t)).forEach((t) => this.feelCharge(t, on));
    if (on === this.player) this.explain('charge', 'Your hair stands on end. Hold G and press Q to drop your weapon, and get away from it!');
  },
  // Some have the sense to throw their metal down and run from it. Nobody does in the middle of a fight.
  feelCharge(t, on) {
    if (t.mode === 'fight' || t.up || t.down || this.rnd.frac() > CFG.LIGHTNING_SENSE) return;
    if (t.weapon && METAL.includes(t.weapon)) this.dropWeapon(t);
    METAL.forEach((kind) => { const n = t.bag.count(kind); if (n) { t.bag.remove(kind, n); this.addItem(kind, t.x - 8, t.y + 8).count = n; } });
    const way = on === t ? this.rnd.realInRange(0, Math.PI * 2) : Phaser.Math.Angle.Between(on.x, on.y, t.x, t.y), to = CFG.BOLT_REACH * 1.6;
    this.setMode(t, 'evacuate', null, this.ashore(t.x + Math.cos(way) * to, t.y + Math.sin(way) * to));
    t.thinkAt = this.time.now + CFG.CRACKLE_MS + 300;
  },
  // It follows whoever carries the metal, and stays with the metal if they let go of it.
  followMetal(charge) {
    const { on } = charge;
    if (on.info && !(on.alive && this.metalIn(on))) charge.on = this.nearest(this.items.filter((item) => this.metalIn(item)), on, CFG.METAL_HEAP * 2) || { x: on.x, y: on.y };
  },
  strikeDown({ on }) {
    const at = { x: on.x, y: on.y }, near = dist(at, this.player), by = on.from && on.from.isPlayer ? on.from : null; // whoever laid it there
    this.charge = null;
    this.view.lightningStruck(at);
    SFX.thunder(clamp(1.1 - near / CFG.THUNDER_HEARD, 0.15, 1), Math.min(1500, near));
    this.aliveAnimals().filter((a) => dist(a, at) < CFG.BOLT_KILLS).forEach((a) => this.killAnimal(a));
    this.aliveTributes().filter((t) => dist(t, at) < CFG.BOLT_REACH && !this.isOutOfLightning(t)).forEach((t) => this.jolt(t, at, by));
  },
  jolt(t, at, by) {
    const d = dist(t, at), direct = d < CFG.BOLT_KILLS, [most, least] = CFG.BOLT_DAMAGE;
    if (t.isPlayer) this.noteCause('lightning', 6, this.metalIn(t) && direct ? 'The metal you carried drew the lightning.' : 'You stood too close to where the lightning struck.');
    this.loseGrip(t);
    Object.assign(t, { action: null, glassing: false });
    if (t.asleep) this.wake(t);
    this.dropWindup(t);
    this.stagger(t);
    this.view.struck(t, null);
    this.harm(t, direct ? most : least * (1 - (d - CFG.BOLT_KILLS) / (CFG.BOLT_REACH - CFG.BOLT_KILLS)), 'lightning', 'was struck by lightning', by && by !== t ? by : null);
  },
  // You, or something within reach of you, is about to be struck.
  isCharged(p) { return !!this.charge && !this.isOutOfLightning(p) && dist(this.charge.on, p) < CFG.BOLT_REACH; },
};
