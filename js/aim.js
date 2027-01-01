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

  // What to show at whoever you've locked on to or, with hints on, could: { who, lock, charge, text }, or null.
  aiming() {
    const p = this.player;
    if (p.charging) return p.mark && { who: p.mark, lock: this.lockOf(p), charge: this.chargeOf(p), text: this.chargeHint(p) };
    if (!this.givesHints() || !this.canPointOut(p)) return null;
    const who = this.markFor(p);
    return who && !this.isFriendly(who) ? { who, lock: 0, charge: 0, text: 'Hold click to lock on' } : null;
  },
  canPointOut(p) { return p.alive && !this.tutorial && !this.over && !this.frozen && !p.windupUntil && !p.guarding && !p.up && !p.down && !p.action && !p.glassing && !p.running && this.isOnFeet(p) && !this.isWading(p) && !(this.talkHeld > 0); },
};
