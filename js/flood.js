// High water, one of the plots (js/plots.js). On day 2 the forest pond has broken out: a new arm of the river runs from it past the Cornucopia to the far rim,
// so that nobody can go round any more. Every dawn until the last of FLOOD_DAYS, the river and the ponds are wider.
// From midday on the water shows where it will be tomorrow (`shallows`). It all follows from the seed and the day. Mixed into GameScene.
const FloodMixin = {
  hasFlood() { return plotOf(this.seed) === 'flood' && !this.lesson; },

  // ----- where it will be -----
  // Once the land is laid out, and before anything saved is put back in it.
  setupFlood(day = 1) {
    this.shallows = null;
    if (!this.hasFlood()) return;
    const { ponds, river } = this;
    this.before = { ponds: ponds.map(({ rx, ry }) => ({ rx, ry })), half: river.half, arms: [...river.arms, this.newArm()] };
    this.raiseWater(day);
  },
  // Where the pond breaks out to: round the Cornucopia to the far rim, clear of rock, hills and what people look for, and leaving each side a fair share of the land.
  newArm() {
    const { pond, arms: [old] } = this.river, rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-flood`]), middle = { x: CENTER, y: CENTER }, home = Phaser.Math.Angle.BetweenPoints(middle, pond), step = CFG.WORLD / 12;
    const at = (turn, r) => ({ x: CENTER + Math.cos(home + turn) * r, y: CENTER + Math.sin(home + turn) * r }), bends = (side) => CFG.FLOOD_BENDS.map((turn) => at(rnd.realInRange(...turn) * side, rnd.between(...CFG.FLOOD_PASSES)));
    const ponds = this.ponds.filter((p) => p !== pond), inTheWay = [...this.crags, ...this.hills, { ...this.cave, rx: CFG.CAVE_WALL.r + CFG.CAVE_WALL.stone }, { ...this.cache, rx: 40 }, { ...middle, rx: this.lake ? this.lake.outer : this.startRadius }];
    const grid = Array.from({ length: 144 }, (_, i) => ({ x: ((i % 12) + 0.5) * step, y: (Math.floor(i / 12) + 0.5) * step }));
    const room = (arm, things) => clamp(things.reduce((least, o) => Math.min(least, Math.abs(nearestOn(arm, o).off) - o.rx), Infinity) / CFG.FLOOD_ROOM, 0, 1), share = (arm) => { const { points } = riverOf(pond, [old, arm]); return grid.filter((spot) => runsBetween(points, spot, middle)).length / grid.length; };
    let best = null;
    for (let tries = 0; tries < CFG.FLOOD_TRIES && !(best && best.fits >= 4); tries++) {
      const side = rnd.frac() < 0.5 ? -1 : 1, arm = new Phaser.Curves.Spline([pond, ...bends(side), at(rnd.realInRange(...CFG.FLOOD_EXIT) * side, LAND.size)].map(({ x, y }) => new Phaser.Math.Vector2(x, y))).getPoints(CFG.FLOOD_POINTS);
      const clear = 2.5 * room(arm, inTheWay); // what matters most
      if (best && clear + 1.5 <= best.fits) continue;
      const fits = clear + 0.5 * room(arm, ponds) + Math.min(1, share(arm) / CFG.FLOOD_SHARE);
      if (!best || fits > best.fits) best = { arm, fits };
    }
    return best.arm;
  },
  // All of the water on a day: { ponds: [{ rx, ry }], half, arms }.
  waterOn(day) {
    const { ponds, half, arms } = this.before, risen = Math.min(day, CFG.FLOOD_DAYS) - 1;
    return { ponds: ponds.map(({ rx, ry }) => ({ rx: rx + risen * CFG.FLOOD_PONDS, ry: ry + risen * CFG.FLOOD_PONDS })), half: half + risen * CFG.FLOOD_RIVER, arms: day > 1 ? arms : arms.slice(0, 1) };
  },

  // ----- the rise -----
  // What grew low where the water now stands is gone. Trees and rocks stick out of it.
  raiseWater(day) {
    const { ponds, half, arms } = this.waterOn(day), { pond } = this.river, next = this.waterOn(day + 1), wet = (o) => this.inPond(o.x, o.y, 1.1);
    this.ponds.forEach((p, i) => Object.assign(p, ponds[i]));
    this.river = riverOf(pond, arms, half);
    ['bushes', 'herbs', 'grass'].forEach((plants) => { this[plants] = this[plants].filter((o) => !wet(o)); });
    this.shallows = day < CFG.FLOOD_DAYS && { ponds: this.ponds.map((p, i) => ({ ...p, ...next.ponds[i] })), rivers: next.arms.map((arm, i) => ({ pond, points: arm, half: arms[i] ? next.half : CFG.FLOOD_TRICKLE })) };
  },
  // At dawn. Whoever lay where the water came wakes on its bank, unless they are up a tree.
  floodNight() {
    if (!this.hasFlood() || this.day > CFG.FLOOD_DAYS) return;
    this.raiseWater(this.day);
    this.log(this.day === 2 ? 'You wake to the roar of water. Something has burst its banks.' : 'The water has risen again.');
    this.clearWater();
    this.relayLand();
  },
  // Moves everyone and everything out from where there is water now. What someone built or set there is lost.
  clearWater() {
    const wet = (o) => !this.isAbove(o) && this.inPond(o.x, o.y, 1.1), caught = wet(this.player);
    this.aliveTributes().filter(wet).forEach((t) => this.washUp(t));
    this.aliveAnimals().filter(wet).forEach((a) => this.washUp(a));
    this.items.filter(wet).forEach((item) => Object.assign(item, this.ashore(item.x, item.y)));
    this.snares = this.snares.filter((o) => !wet(o));
    this.mines = this.mines.filter((o) => !wet(o));
    this.camps.filter(wet).forEach((camp) => this.removeCamp(camp));
    if (caught) this.log('The water came in the night, and left you on its bank.');
    if (this.shelter && wet(this.shelter)) { this.removeShelter(); this.log('The water has taken your shelter.'); }
  },
  washUp(who) { const { x, y } = this.ashore(who.x, who.y); who.body.reset(x, y); },

  // How far the water is over its banks today, from 0 to 1, for the views to draw.
  swell() { return this.shallows ? clamp((this.elapsed / CFG.DAY_SECONDS - CFG.FLOOD_SHOWS) / (1 - CFG.FLOOD_SHOWS), 0, 1) : 0; },
};
