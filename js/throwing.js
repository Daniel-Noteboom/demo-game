// Nets and throwing knives: thrown from the pack with the number of their slot, whatever is in your hands. No guard stops them, and what misses
// lies there for anyone to pick up. What each does is THROWN in js/config.js. Mixed into GameScene, for you and for rivals.
const ThrowingMixin = {
  startThrow(t, kind) { if (this.canStrike(t) && !this.isWading(t)) this.windUp(t, THROWN[kind]); },
  // The wind-up is over, and it leaves their hand. The other hand is soon ready to strike.
  throwFromPack(t, w) {
    if (t.isPlayer) { const aim = this.view.aim(); t.setRotation(Phaser.Math.Angle.Between(t.x, t.y, aim.x, aim.y)); } // even over your shoulder, at whoever is after you
    if (!this.bagOf(t).count(w.item) || !this.attack(t, null, w)) return false;
    this.bagOf(t).remove(w.item);
    t.lastAttack = this.time.now - this.cooldown(t) + w.recover;
    return true;
  },

  // ----- under a net -----
  // Held like in a snare, and their arms are caught too: no striking, guarding or rolling. A blade cuts through it sooner, and any blow tears it.
  isNetted(t) { return this.isHeld(t) && t.heldBy === 'net'; },
  hasBlade(t) { const { solid, ranged } = this.stats(t); return !ranged && !!solid && solid.kind === 'bleed'; },
  holdMs(t, by) { return by === 'net' && !t.isAnimal && this.hasBlade(t) ? CFG.NET_CUT_MS : CFG.HOLD_MS[by]; },

  // ----- how rivals throw -----
  // What t would throw at their foe right now, if anything. They think it over now and then, as with heavy moves (wantsMove).
  wantsThrow(t, foe, d) {
    const now = this.time.now, has = (kind) => t.bag.count(kind) > 0;
    if (foe.isAnimal || now < t.throwThinkAt || !this.canStrike(t) || this.isHeld(foe) || this.apart(t, foe) || this.wallBetween(t, foe)) return null;
    const kind = has('net') && d > 55 && d < CFG.NET_FROM ? 'net' : has('throwknife') && d > 75 && d < CFG.KNIFE_FROM ? 'throwknife' : null;
    if (!kind) return null;
    t.throwThinkAt = now + CFG.MOVE_THINK_MS;
    return this.rnd.frac() < CFG.THROW_CHANCE ? kind : null;
  },
  // Where to aim for it to meet them, if they keep going as they are.
  leadOn(t, foe, { speed, windup }) {
    const lead = dist(t, foe) / speed + windup / 1000;
    return Phaser.Math.Angle.Between(t.x, t.y, foe.x + foe.body.velocity.x * lead, foe.y + foe.body.velocity.y * lead);
  },
};
