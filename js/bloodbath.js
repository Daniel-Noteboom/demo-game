// The bloodbath: the first minute, when everyone who runs for the Cornucopia fights over what's there.
// Mixed into GameScene.
const BloodbathMixin = {
  isBloodbath() { return this.day === 1 && this.elapsed < CFG.BLOODBATH_SECONDS; },
  isRush() { return this.day === 1 && this.elapsed < CFG.BLOODBATH_RUSH; }, // the sprint off the plates

  // ----- the pile -----
  // Every weapon is wedged in the pile, and pulling one free takes a moment with your back turned.
  pullSeconds(t, item) {
    if (!this.isBloodbath() || !(WEAPONS[item.kind] || THROWN[item.kind]) || dist(item, { x: CENTER, y: CENTER }) > CFG.PILE) return 0;
    return this.gripSeconds(t);
  },
  pullHint(p, item) {
    const seconds = this.pullSeconds(p, item);
    return seconds ? `Pull the ${labelOf(item.kind).toLowerCase()} free: stand still for ${secondsText(seconds)}` : null;
  },
  // yours: E takes it, or starts pulling
  reachFor(item) {
    const p = this.player, seconds = this.pullSeconds(p, item);
    if (!seconds) return this.pickUp(p, item);
    this.startAction(`Pulling the ${labelOf(item.kind).toLowerCase()} free`, seconds, () => this.pickUp(p, item));
    if (p.action) p.action.pulling = item;
  },
  // someone took it out of your hands
  losePull(item) {
    const p = this.player;
    if (!p.action || p.action.pulling !== item) return;
    p.action = null;
    this.log('Someone else got there first.');
  },
  // Theirs: true once it's free. A blow makes them start over, as it does you.
  pullFree(t, item, dt) {
    const seconds = this.pullSeconds(t, item);
    if (!seconds) return true;
    if (!t.action || t.action.pulling !== item) t.action = { pulling: item, time: 0 };
    t.action.time += dt;
    return t.action.time >= seconds;
  },
  // You moved or were hit, and have to start over.
  slipOff(p) { if (this.isPulling(p)) this.view.word(p, 'Lost your grip: stand still', '#ff7a6b'); },
  isPulling(t) { return !!t.action && !!t.action.pulling; },

  // ----- the killing -----
  // Whoever gets clear of the Cornucopia is let go: what lies there is worth more than one more kill.
  gotClear(foe) { return !foe.isAnimal && Math.hypot(foe.x - CENTER, foe.y - CENTER) > CFG.BLOODBATH_GROUND; },
  // Whoever is nearest, but someone with their back turned looks nearer.
  easiestPrey(t, seen) {
    const ease = (o) => dist(t, o) * (this.isPulling(o) ? CFG.BACK_TURNED : 1);
    return seen.filter((o) => dist(t, o) < CFG.BLOODBATH_SIGHT).sort((a, b) => ease(a) - ease(b))[0] || null;
  },

  // The first minute. Fighters arm themselves and turn on whoever is near; the bold snatch something and get out; the rest are already running.
  thinkBloodbath(t, seen, pack) {
    const now = this.time.now, armed = this.rank(t) > 0, out = Math.hypot(t.x - CENTER, t.y - CENTER);
    const fighter = t.info.type === 'hunter', prey = this.easiestPrey(t, seen);
    if (t.hp < 30 && prey) return this.flee(t, prey);
    if (t.rushes && !armed) {
      const weapon = this.nearest(this.items.filter((i) => this.rankFor(t, i) > 0 && Math.hypot(i.x - CENTER, i.y - CENTER) < CFG.BLOODBATH_GROUND), t);
      if (weapon) return this.setMode(t, 'goto', null, weapon);
    }
    if (fighter && armed && prey && out < CFG.BLOODBATH_GROUND) {
      this.provoke(t, prey);
      return this.setMode(t, 'fight', prey);
    }
    if (pack && pack.careers) return this.setMode(t, 'wander', null, PACK_CAMP);
    const grab = t.rushes && t.bag.slots.filter(Boolean).length < 2 && !(prey && dist(prey, t) < 110) && this.spareSupply(t, this.items, 200);
    if (grab) return this.setMode(t, 'goto', null, grab);
    if (prey && dist(prey, t) < 160) return this.flee(t, prey);
    if (this.isWaiting(t)) return this.waitForYou(t);
    if (t.mode === 'goto' && t.dest && !t.dest.kind && dist(t, t.dest) > 40) return;
    const lead = pack ? this.squad(t)[0] : t; // a band runs the same way
    const a = Math.atan2(lead.y - CENTER, lead.x - CENTER) + ((lead.index * 0.7) % 0.8) - 0.4;
    if (out < 800) return this.setMode(t, 'goto', null, { x: CENTER + Math.cos(a) * 1000, y: CENTER + Math.sin(a) * 1000 });
    this.hide(t);
  },

  // Nobody can count the dead while the fighting lasts. Once it's over, a shot for each.
  endBloodbath() {
    this.bloodbathOver = true;
    this.story.armed = !!this.player.weapon && !WEAPONS[this.player.weapon].art; // a real one, not one they made
    this.liftFallen();
    const shots = this.fallen.length;
    if (!shots) return;
    this.log(`The fighting at the Cornucopia is over. ${shots === 1 ? 'One cannon sounds' : `${shots} cannons sound, one after another`}.`);
    this.time.addEvent({ delay: CFG.CANNON_GAP_MS, repeat: shots - 1, callback: () => this.fireCannon() });
  },
};
