// Aiming and charging: keep the button down after a click and, instead of a quick blow, you lock on to whoever you point at and gather a harder
// one, until you let go. Meanwhile you can't guard, roll or run, and being hurt spoils it. Yours alone: see docs/adr/0005.
// Mixed into GameScene.
const AimMixin = {
  // A quick blow is ready to land. Do you hold it back instead? Not a thrust, nor a riposte, which is always quick.
  startCharging(p) {
    if (p.move || !this.holdsBlow() || this.time.now < p.riposteUntil) return false;
    Object.assign(p, { charging: true, windupUntil: p.windupUntil - CFG.PLAYER_WINDUP + CFG.CHARGE_MS });
    return true;
  },
  holdsBlow() { return !!(this.input.activePointer.buttons & 1); },
  heldMs(t) { return t.charging ? CFG.CHARGE_MS - (t.windupUntil - this.time.now) : 0; },
  // From 0 to 1: how nearly you've locked on, and then how far the blow is charged.
  lockOf(t) { return clamp((this.heldMs(t) - CFG.PLAYER_WINDUP) / (CFG.AIM_MS - CFG.PLAYER_WINDUP), 0, 1); },
  chargeOf(t) { return clamp((this.heldMs(t) - CFG.AIM_MS) / (CFG.CHARGE_MS - CFG.AIM_MS), 0, 1); },
  // Whether anyone can tell by now that this will be a hard one. Rivals keep out of its reach until it's spent.
  isCharging(t) { return this.heldMs(t) > CFG.AIM_MS + CFG.REACT_MS; },
  // What holding it adds to a blow of theirs. Let go before you've locked on and it's a quick one after all.
  charged(t, w) {
    if (this.lockOf(t) < 1) return w;
    const power = this.chargeOf(t);
    return { ...w, mark: t.mark, power, damage: w.damage * Phaser.Math.Linear(CFG.AIMED_DAMAGE, CFG.CHARGED_DAMAGE, power), breaks: power === 1 };
  },

  // Each frame while you hold it: keeps you on your mark, or finds one where you point. False if there's nobody to turn to.
  followMark(p, dt) {
    if (!p.charging) return false;
    if (!p.mark || !this.canMark(p, p.mark)) p.mark = this.markFor(p);
    if (p.mark) this.turnTo(p, this.angleToMark(p), dt);
    return !!p.mark;
  },
  markFor(p) {
    const aim = this.view.aim(), angle = Phaser.Math.Angle.Between(p.x, p.y, aim.x, aim.y), wide = this.stats(p).arc || CFG.AIM_ARC;
    const off = (o) => Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(p.x, p.y, o.x, o.y) - angle));
    return [...this.aliveTributes(), ...this.aliveAnimals()].filter((o) => o !== p && !this.packmates(p, o) && off(o) < wide && this.canMark(p, o)).sort((a, b) => off(a) - off(b))[0] || null;
  },
  canMark(p, o) {
    const w = this.stats(p);
    return o.alive && dist(p, o) < w.range + (w.ranged ? 0 : CFG.AIM_NEAR) && this.view.shows(o) && this.canMakeOut(o) && !this.wallBetween(p, o);
  },
  // Straight at them or, with a bow, at where they'll be when the arrow gets there if they keep going as they are.
  angleToMark(p) {
    const { mark } = p, w = this.stats(p), { x: vx, y: vy } = mark.body.velocity, x = mark.x - p.x, y = mark.y - p.y;
    if (!w.ranged) return Math.atan2(y, x);
    const a = w.speed ** 2 - vx ** 2 - vy ** 2, b = x * vx + y * vy, flight = (b + Math.sqrt(b * b + a * (x * x + y * y))) / a; // an arrow outruns everyone, so a > 0
    return Math.atan2(y + vy * flight, x + vx * flight);
  },

  // ----- a word of advice in a fight -----
  chargeHint(p) {
    if (!p.charging) return '';
    const who = p.mark ? this.nameOf(p.mark) : '', { ranged, range } = this.stats(p);
    if (this.lockOf(p) < 1) return who ? `Locking on to ${who}…` : 'Drawing back…';
    if (who && !ranged && dist(p, p.mark) > range) return `Locked on to ${who}. Step closer, then let go`;
    return `${who ? `Locked on to ${who}. ` : ''}${this.chargeOf(p) < 1 ? 'Let go to strike, or hold on to charge' : 'Fully charged: let go!'}`;
  },
  // What answers whoever is on you, or what to try when nobody is about to strike.
  battleHint(p) {
    const foe = this.nearest(this.attackers(p).filter((o) => !o.isAnimal && this.canMakeOut(o)), p), now = this.time.now;
    if (!foe || p.winded) return '';
    if (now < p.riposteUntil) return `Click  Strike back now, ${harder(CFG.RIPOSTE_DAMAGE)} harder`;
    const w = this.stats(foe), near = dist(foe, p) < this.blowOf(foe).range + CFG.GUARD_NEAR;
    if (foe.windupUntil && near && !w.ranged) return this.isHeavy(foe) ? 'Space  Roll clear. No guard stops this' : foe.move ? 'Step aside, or guard at the last moment' : 'Right click  Guard';
    if (foe.guarding) return 'Q  Break their guard   ·   Click while guarding  Thrust past it';
    if (this.isStaggered(foe) || now < foe.openUntil) return 'Click  Strike while they are open';
    return near && !w.ranged ? 'Click  Strike   ·   Hold click  Lock on and charge' : 'Hold click  Lock on and charge, before they reach you';
  },
};
