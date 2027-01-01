// Hearing: footsteps, running, work and fighting carry, and how well someone hears is part of who they are.
// Yours is chosen in training; every rival's is rolled anew each Games. A sound says roughly where, never who.
// The same rules bind you and every rival. Mixed into GameScene.
const HearingMixin = {
  setupHearing() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-ears`]);
    this.tributes.forEach((t) => Object.assign(t, { ears: t.isPlayer ? t.info.stats.hearing : rnd.between(1, 5), heard: null, listenUntil: 0, listenAngle: 0 }));
    this.sensedAt = new Map(); // when you last saw, heard or were hit by each of the others
    this.heardAt = new Map(); // when you last heard each of those you can't see
    this.listenAt = 0;
    this.luck = new Phaser.Math.RandomDataGenerator([`${this.seed}-luck`]); // yours alone: what is on screen must never change how a seed plays out
  },

  // How far the noise someone is making carries, in px. Rain drowns some of it out.
  noise(o) { return this.loudness(o) * this.muffled(); },
  // Sneaking and keeping still are silent.
  loudness(o) {
    if (this.time.now - o.lastAttack < CFG.NOISE_FIGHT_MS) return CFG.NOISE.fight;
    if (o.running || this.time.now - o.landedAt < CFG.NOISE_LAND_MS) return CFG.NOISE.run;
    const speed = o.body.velocity.length();
    if (o.isAnimal) return speed > CFG.FOOTSTEPS && o.kind !== 'rabbit' ? CFG.NOISE.walk : 0;
    if (this.isWorking(o)) return CFG.NOISE.work;
    if (speed > CFG.FOOTSTEPS && !o.sneaking) return CFG.NOISE.walk;
    return this.isPanting(o) ? CFG.NOISE.pant : 0;
  },
  isPanting(t) { return !!t.winded && !t.isAnimal; }, // however still they keep
  // Chopping, breaking rock, building and forcing the cache can be heard. Tying knots, picking grass or herbs and robbing sleepers can't.
  isWorking(o) {
    if (o.isPlayer) return o.gather > 0 && ['wood', 'stone'].includes((this.nearSource(o) || {}).gives);
    const { job } = o;
    return o.mode === 'work' && !!job && job.time > 0 && (['shelter', 'cache'].includes(job.key) || ['wood', 'stone'].includes(job.key.gives));
  },

  // Sleep, venom, and your own running all dull your ears.
  keenness(t) {
    return (1 + (t.ears - 3) * CFG.HEARING_STEP) * (t.asleep ? CFG.HEARING_ASLEEP : 1) * (this.isEnvenomed(t) || t.running || t.winded ? CFG.HEARING_DULLED : 1);
  },
  // Close by, a sound is certain to be heard. Farther off it's a matter of luck, down to none at the edge.
  hears(t, o, rnd = this.rnd) {
    return this.carriesTo(t, o, this.noise(o), rnd);
  },
  carriesTo(t, at, carries, rnd) {
    const range = carries * this.keenness(t), d = dist(t, at);
    return d < range && rnd.frac() < 2 * (1 - d / range);
  },

  // A rival hears someone they can't see: they turn to look, and remember roughly where it came from.
  // `from` is where the sound was, if it wasn't them: a mockingjay's echo.
  notices(t, o, from = o) {
    if (o.isPlayer) this.noteHeard(t, from);
    const now = this.time.now, off = dist(t, from) * CFG.HEARING_ERROR;
    const at = { x: from.x + this.rnd.realInRange(-off, off), y: from.y + this.rnd.realInRange(-off, off), at: now };
    t.heard = { ...at, who: o };
    t.lastSeen[o.index] = at;
    t.notice[o.index] = Math.max(t.notice[o.index] || 0, CFG.HEARING_NOTICE);
    if (now < t.listenUntil + CFG.LISTEN_REST_MS || this.isHardPressed(t)) return;
    t.listenUntil = now + CFG.LISTEN_MS;
    t.listenAngle = Phaser.Math.Angle.Between(t.x, t.y, at.x, at.y);
  },
  // What a hunter with nothing better to do goes to look at: a glimpse of you, or a sound.
  hunch(t) {
    const { heard } = t, p = this.player;
    if (heard && heard.who.alive && this.time.now < heard.at + CFG.HEARD_MS && (heard.who.isPlayer || this.wantsFight(t, heard.who))) return { who: heard.who, at: heard };
    return p.alive && (t.notice[p.index] || 0) > 0.35 && t.lastSeen[p.index] ? { who: p, at: t.lastSeen[p.index] } : null;
  },
  // While searching for someone, a fresh sound from them starts the search over from there. Used up once acted on.
  heardAgain(t, foe) {
    if (!t.heard || t.heard.who !== foe || this.time.now > t.heard.at + CFG.HEARD_MS) return false;
    t.heard = null;
    return true;
  },

  // ----- your own ears -----
  // How far off you can follow someone's noise once you know they're about. By then you can pick them out over your own running.
  earshotOf(o) {
    const p = this.player, dulled = p.running && !p.winded && !this.isEnvenomed(p);
    return this.noise(o) * this.keenness(p) / (dulled ? CFG.HEARING_DULLED : 1);
  },
  // No luck needed to hear the steps of someone coming your way, or of someone you know is about.
  picksUp(o) {
    const d = dist(o, this.player);
    return this.onTheMove(o) && (this.isSensed(o) ? d < this.earshotOf(o) : d < this.noise(o) * this.keenness(this.player) && this.isHeadedForYou(o));
  },
  // Someone out of sight whose feet you're hearing. It stops the moment they sneak or stand still.
  isHeard(o) { return !this.isBloodbath() && this.onTheMove(o) && (this.time.now - this.heardAt.get(o) < CFG.HEARD_FOR_MS || this.picksUp(o)); },
  onTheMove(o) { return !o.sneaking && o.body.velocity.length() > CFG.FOOTSTEPS; },
  // Ripples beside you, toward what you can hear but not see: how loud it is to you, and from which side.
  updateHearing() {
    const p = this.player, now = this.time.now, deafened = this.isBloodbath(); // it drowns everything out
    if (now < this.listenAt) return;
    this.listenAt = now + CFG.LISTEN_EVERY_MS;
    [...this.aliveTributes(), ...this.aliveAnimals()].forEach((o) => {
      if (o === p || this.isAlly(o)) return;
      if (this.inPlainSight(o)) return this.sense(o);
      if (deafened || !(this.picksUp(o) || this.hears(p, o, this.luck))) return;
      this.sense(o);
      this.heardAt.set(o, now);
      const footfalls = !o.isAnimal && this.onTheMove(o); // one by one, as they fall: see hearFeet
      this.hearFrom(o, this.noise(o), footfalls ? () => {} : this.loudness(o) === CFG.NOISE.pant ? SFX.pant : SFX.steps, CFG.HEARING_ERROR);
    });
  },
  sense(o) { this.sensedAt.set(o, this.time.now); },
  // Do you know they're about, even with your back to them?
  isSensed(o) { return this.time.now - this.sensedAt.get(o) < CFG.SENSED_MS; },
  inPlainSight(o) { return this.view.shows(o) && this.isLit(o) && !this.isLostInMist(o) && !(o.concealed && !o.isAnimal); },
  hearFrom(at, carries, sound, off = 0) {
    const p = this.player, angle = Phaser.Math.Angle.Between(p.x, p.y, at.x, at.y) + this.luck.realInRange(-off, off);
    const loud = clamp(1 - dist(p, at) / (carries * this.keenness(p)), 0.25, 1);
    this.view.heard(angle, loud);
    sound(loud, this.view.controls.pan(angle));
    Music.duck(1);
    this.stir('wary');
  },
};
