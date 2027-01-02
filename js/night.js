// The night. At nightfall you sleep, if it's quiet enough, or stay awake for a minute of dark while most of the arena sleeps.
// Mixed into GameScene.
const NightMixin = {
  isNight() { return this.elapsed >= CFG.DAY_SECONDS; },
  // share of the night still to come
  nightLeft() { return clamp(1 - (this.elapsed - CFG.DAY_SECONDS) / CFG.NIGHT_SECONDS, 0, 1); },
  // out of the wind, or beside a fire
  isWarm(t) { return t.sheltered || this.inCave(t) || this.nearFire(t, CFG.FIRE_WARMTH); },

  // What a whole night of it costs someone, unless they keep warm.
  nightCold(t) { return (t.cloak ? CFG.CLOAK_COLD_DAMAGE : t.isPlayer ? CFG.NIGHT_COLD_DAMAGE : CFG.AI_COLD_DAMAGE) * (this.isSnowy() ? CFG.SNOW_NIGHT : 1); },

  // up at night with nothing to keep the cold off. Rivals are used to it.
  isFreezing(t) { return t.isPlayer && this.isNight() && !this.isWarm(t); },

  // ----- sleeping -----
  // Why you can't sleep yet, or null if you can. The better hidden you are, the closer they can pass.
  sleepTrouble() {
    const p = this.player, range = p.sheltered || p.up ? CFG.SLEEP_SAFE.hidden : this.inCave(p) || p.hidden ? CFG.SLEEP_SAFE.cover : CFG.SLEEP_SAFE.open;
    const lit = this.fire && !this.fire.hidden && dist(p, this.fire) < CFG.FIRE_WARMTH ? CFG.SLEEP_SAFE.lit : 0;
    const awake = (t) => !t.isPlayer && !t.asleep && !this.isAlly(t) && !this.isPartner(t, p) && (t.info.type === 'hunter' || t.target === p);
    if (this.nearest(this.aliveTributes().filter(awake), p, Math.max(range, lit))) return 'Someone is moving about, close by. You don\'t dare sleep.';
    const ground = this.takenAt(p);
    if (ground && this.brindlesOf(ground).length) return 'Something is laughing out there. You don\'t dare sleep on its ground.';
    const wolves = !lit && this.aliveAnimals().filter((a) => a.kind === 'wolf');
    if (wolves && this.nearest(wolves, p, range * 0.7)) return 'Wolves are close. You don\'t dare sleep.';
    return null;
  },
  // What sleeping from now until dawn would do to you. Half a night costs half as much, and heals half as much.
  nightOutcome() {
    const p = this.player, left = this.nightLeft(), part = left < 0.95 ? ' for what is left of the night' : '';
    if (this.hazardAt(p)) return { sheltered: false, fatal: true, cause: HAZARDS[this.hazardAt(p).kind].cause, text: `Night falls with you still in the ${this.hazardAt(p).kind}.` };
    if (p.sheltered) return { sheltered: true, heal: CFG.NIGHT_SHELTER_HEAL * left, text: `You can sleep in your shelter${part}. +${Math.round(CFG.NIGHT_SHELTER_HEAL * left)} health.` };
    const frost = this.inFrost(p) && !this.inCave(p); // no fire lasts long enough
    if (frost && !p.cloak) return { sheltered: false, fatal: true, cause: 'froze in the frost', text: 'You are out in the frost, without a shelter or a cloak.' };
    const warm = !frost && this.isWarm(p), bleeding = this.isBleeding(p);
    const cold = warm ? 0 : (frost ? CFG.NIGHT_COLD_DAMAGE : this.nightCold(p)) * left, cost = cold + (bleeding ? CFG.NIGHT_BLEED_DAMAGE * left : 0);
    const where = this.inCave(p) ? 'The cave is out of the wind' : warm ? 'The fire keeps you warm' : `You are out in the ${frost ? 'frost' : 'open'}${p.cloak ? ', wrapped in your cloak' : ''}`;
    if (p.hp <= cold) return { sheltered: false, fatal: true, cause: 'froze in the night', text: `${where}, too weak to last the cold.` };
    if (p.hp <= cost) return { sheltered: false, fatal: true, cause: 'bled to death in the night', text: `${where}, with a wound you never bound.` };
    const causes = [cold && 'the cold', bleeding && 'your open wound'].filter(Boolean).join(' and ');
    return { sheltered: false, cost, text: causes ? `${where}. Sleep, and ${causes} will cost you ${Math.round(cost)} health.` : `${where}.` };
  },

  // ----- staying awake -----
  stayAwake() {
    this.awake = true;
    this.over = false;
    this.result = null;
    this.physics.resume();
    this.scene.resume();
    this.announce(`Night ${this.day}`, 'Most of the arena sleeps. Some of it hunts.');
    this.log(this.isWarm(this.player) ? 'You stay up. Press Z when you want to sleep.' : 'You stay up. Find warmth, or the cold will wear you down. Press Z to sleep.');
  },
  trySleep() {
    if (this.over || !this.isNight()) return;
    const trouble = this.sleepTrouble();
    if (trouble) return this.log(trouble);
    const night = this.nightOutcome();
    if (night.fatal) return this.log(`${night.text} If you sleep now, you won't wake.`);
    if (this.tutorial) this.tutorial.slept = true; else this.dawn();
  },
  // Up all night: nothing healed, and tomorrow you tire sooner.
  updateNight(dt) {
    if (!this.isNight()) return;
    const p = this.player;
    if (this.isFreezing(p)) {
      this.harm(p, (this.nightCold(p) / CFG.NIGHT_SECONDS) * dt, 'cold', 'froze in the night');
      if (!p.alive) return;
    }
    if (this.nightLeft() > 0) return;
    p.tired = true;
    this.story.nights += 1;
    this.keepStill('night', 0);
    this.dawn();
    this.log('You saw the whole night through. You will tire sooner today.');
  },
  dawn() {
    this.over = true;
    this.view.dawned();
    this.nextDay();
  },

  // ----- the Careers at night -----
  // Half of them hunt by torchlight. The rest sleep by the fire, with one on watch.
  careersSleep(t) {
    const pack = this.packOf(t);
    if (!this.isNight() || !pack || !pack.careers || this.isFinale()) return false;
    const members = this.membersOf(t.pack), home = members.slice(Math.ceil(members.length / 2)), i = home.indexOf(t);
    if (i < 0) return false;
    this.setMode(t, 'camp', null, { x: PACK_CAMP.x + [-44, 44, 0][i % 3], y: PACK_CAMP.y + [10, 14, 46][i % 3] });
    const watch = home.length > 1 && Math.floor(this.elapsed / CFG.WATCH_SECONDS) % home.length === i;
    t.asleep = dist(t, t.dest) < 22 && !watch && this.time.now > t.wokenUntil;
    return true;
  },

  // ----- what lights the dark (drawn by HudScene) -----
  // Every light on screen: { x, y, r } in world px.
  lightSources() {
    const p = this.player;
    const glints = this.aliveTributes().filter((t) => !t.isPlayer && !t.concealed && !t.asleep && this.seesInDark(t)); // lenses, which give their wearer away
    return [{ x: p.x, y: p.y, r: this.darkSight(p) }, ...this.flames(), ...[...glints, ...this.brindles().map((a) => this.collarOf(a))].map(({ x, y }) => ({ x, y, r: CFG.GLINT }))];
  },
  // Fires, the Careers' torches, and burning branches.
  flames() {
    const torches = this.aliveTributes().filter((t) => !t.isPlayer && this.packOf(t) && t.info.pack && t.mode !== 'camp' && !this.seesInDark(t));
    return [...this.fires().map(({ x, y }) => ({ x, y, r: CFG.FIRE_LIGHT })), ...[...torches, ...this.branches()].map(({ x, y }) => ({ x, y, r: CFG.TORCH_LIGHT }))];
  },
  isLit(t) { return !this.isNight() || this.lightSources().some((l) => dist(l, t) < l.r); },
};
