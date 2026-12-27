// Hearing: footsteps, running, work and fighting carry, and how well someone hears is part of who they are.
// Yours is chosen in training; every rival's is rolled anew each Games. A sound says roughly where, never who.
// The same rules bind you and every rival. Mixed into GameScene.
const HearingMixin = {
  setupHearing() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-ears`]);
    this.contenders.forEach((t) => Object.assign(t, { ears: t.isPlayer ? t.info.stats.hearing : rnd.between(1, 5), heard: null, listenUntil: 0, listenAngle: 0 }));
    this.listenAt = 0;
    this.luck = new Phaser.Math.RandomDataGenerator([`${this.seed}-luck`]); // yours alone: what is on screen must never change how a seed plays out
  },

  // How far the noise someone is making carries, in px. Rain drowns some of it out.
  noise(o) { return this.loudness(o) * this.muffled(); },
  // Sneaking and keeping still are silent.
  loudness(o) {
    if (this.time.now - o.lastAttack < CFG.NOISE_FIGHT_MS) return CFG.NOISE.fight;
    if (o.running) return CFG.NOISE.run;
    const speed = o.body.velocity.length();
    if (o.isAnimal) return speed > CFG.FOOTSTEPS && o.kind !== 'rabbit' ? CFG.NOISE.walk : 0;
    if (this.isWorking(o)) return CFG.NOISE.work;
    return speed > CFG.FOOTSTEPS && !o.sneaking ? CFG.NOISE.walk : 0;
  },
  // Chopping, breaking rock, building and forcing the cache can be heard. Tying knots and robbing sleepers can't.
  isWorking(o) {
    if (o.isPlayer) return o.gather > 0;
    const { job } = o;
    return o.mode === 'work' && !!job && job.time > 0 && (['shelter', 'cache'].includes(job.key) || ['wood', 'stone'].includes(job.key.gives));
  },

  // Sleep, venom, and your own running all dull your ears.
  keenness(t) {
    return (1 + (t.ears - 3) * CFG.HEARING_STEP) * (t.asleep ? CFG.HEARING_ASLEEP : 1) * (this.isEnvenomed(t) || t.running || t.winded ? CFG.HEARING_DULLED : 1);
  },
  // Close by, a sound is certain to be heard. Farther off it's a matter of luck, down to none at the edge.
  hears(t, o, rnd = this.rnd) {
    const range = this.noise(o) * this.keenness(t), d = dist(t, o);
    return d < range && rnd.frac() < 2 * (1 - d / range);
  },

  // A rival hears someone they can't see: they turn to look, and remember roughly where it came from.
  // `from` is where the sound was, if it wasn't them: a mockingjay's echo.
  notices(t, o, from = o) {
    const now = this.time.now, off = dist(t, from) * CFG.HEARING_ERROR;
    const at = { x: from.x + this.rnd.realInRange(-off, off), y: from.y + this.rnd.realInRange(-off, off), at: now };
    t.heard = { ...at, who: o };
    t.lastSeen[o.index] = at;
    t.notice[o.index] = Math.max(t.notice[o.index] || 0, CFG.HEARING_NOTICE);
    if (now < t.listenUntil + CFG.LISTEN_REST_MS || ['fight', 'flee', 'evacuate'].includes(t.mode)) return;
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
  // Ripples beside you, toward what you can hear but not see.
  updateHearing() {
    const p = this.player, now = this.time.now;
    if (now < this.listenAt || this.isOpening()) return; // the opening drowns everything out
    this.listenAt = now + CFG.LISTEN_EVERY_MS;
    const view = this.cameras.main.worldView, seen = (o) => view.contains(o.x, o.y) && this.isLit(o) && !this.isLostInMist(o) && !(o.concealed && !o.isAnimal);
    [...this.aliveContenders(), ...this.aliveAnimals()].forEach((o) => {
      if (o === p || this.isAlly(o) || seen(o) || !this.hears(p, o, this.luck)) return;
      const off = CFG.HEARING_ERROR, angle = Phaser.Math.Angle.Between(p.x, p.y, o.x, o.y) + this.luck.realInRange(-off, off);
      const loud = clamp(1 - dist(p, o) / (this.noise(o) * this.keenness(p)), 0.25, 1);
      this.showSound(angle, loud);
      SFX.steps(loud, Math.cos(angle));
    });
  },
  showSound(angle, loud) {
    const g = this.add.graphics({ x: this.player.x, y: this.player.y }).setDepth(25).setAlpha(0.35 + 0.5 * loud);
    [0, 1, 2].forEach((i) => g.lineStyle(3 - i * 0.7, 0xf2e6c9, 1 - i * 0.28).beginPath().arc(0, 0, 50 + i * 8, angle - 0.26, angle + 0.26).strokePath());
    this.tweens.add({ targets: g, alpha: 0, scale: 1.12, duration: 650, onComplete: () => g.destroy() });
  },
};
