// What you hear without listening for it: feet in sight and your own, your breath, birds by day and insects by night. It changes nothing in the
// Games, so it draws on Math.random and never on the arena's own chance. Mixed into GameScene.
const SONGS = 3; // see SFX.birdsong
const SoundscapeMixin = {
  setupSoundscape() { this.ownSounds = { breathAt: 0, callAt: 0, hushedUntil: 0, listening: false, feet: new Map() }; }, // feet: { px since the last footfall, side, wet }
  updateSoundscape(dt) {
    this.hearFeet(dt);
    this.hearBreath();
    this.hearForest();
  },
  // Plays a sound as you'd hear it from where it happens, if that's in earshot.
  soundAt(at, sound, earshot = CFG.EARSHOT) {
    const p = this.player, d = dist(at, p);
    if (d > earshot) return;
    const side = this.view.controls.pan(Phaser.Math.Angle.Between(p.x, p.y, at.x, at.y));
    sound(1 - (1 - CFG.FARTHEST) * (d / earshot), side * Math.min(1, d / 150)); // up close, it's all around you
  },

  // The feet of those in sight, and of those out of sight that your ears have picked up (see updateHearing). Whoever comes your way treads
  // heavier, and you listen past your own feet and the music. Nothing gives away someone who sneaks.
  hearFeet(dt) {
    const p = this.player, { feet } = this.ownSounds;
    const near = this.aliveTributes().filter((t) => t !== p && t.body.velocity.length() > CFG.STRIDE && (this.inPlainSight(t) ? dist(t, p) < CFG.EARSHOT_FEET : this.isHeard(t))).sort((a, b) => dist(a, p) - dist(b, p));
    const heard = [p, ...near.slice(0, CFG.FEET_AT_ONCE)];
    [...feet.keys()].filter((t) => !heard.includes(t)).forEach((t) => feet.delete(t));
    this.ownSounds.listening = heard.some((t) => this.isClosingIn(t));
    heard.forEach((t) => {
      if (!feet.has(t)) feet.set(t, { px: 0, side: 0.12, wet: this.isWading(t) });
      this.tread(t, feet.get(t), dt);
    });
  },
  // Loudly enough to hear, whoever they are and whatever they want. In the bloodbath everyone does.
  isClosingIn(t) { return t !== this.player && !this.isBloodbath() && !this.isAlly(t) && this.onTheMove(t) && this.isHeadedForYou(t); },
  tread(t, foot, dt) {
    const speed = t.body.velocity.length(), wet = this.isWading(t), pace = (t === this.player ? CFG.FEET : CFG.FEET_OF_OTHERS)[t.running ? 'run' : t.sneaking ? 'sneak' : 'walk'];
    const share = t === this.player && this.ownSounds.listening ? CFG.FEET_LISTENING : 1, earshot = this.inPlainSight(t) ? CFG.EARSHOT_FEET : this.earshotOf(t);
    const sound = (play) => this.soundAt(t, (loud, pan) => play(loud * pace * share, pan + foot.side), earshot);
    foot.px += speed * dt;
    if (wet !== foot.wet) {
      foot.wet = wet;
      if (!wet) sound(SFX.dripping);
      else if (t.running || t.swims) { foot.px = 0; return sound(SFX.plunge); }
    }
    if (speed <= CFG.STRIDE || t.leap || foot.px < (t.running ? CFG.STRIDE_RUN : CFG.STRIDE_WALK)) return;
    Object.assign(foot, { px: 0, side: -foot.side });
    sound((loud, pan) => SFX.footstep(this.groundAt(t), loud, pan));
    if (!this.isClosingIn(t)) return;
    this.soundAt(t, SFX.tramp, earshot);
    Music.duck(1);
  },
  // What is underfoot, as EFFECTS names it.
  groundAt(t) {
    if (this.lesson && this.lesson.visit) return 'rock'; // the floor of the Training Centre
    if (this.isWading(t)) return 'water';
    if (this.inMud(t.x, t.y)) return 'mud';
    if (this.onBeam(t) || this.tierAt(t) || this.inCave(t)) return 'rock';
    return this.landAt(t).footstep;
  },
  hearBreath() {
    const p = this.player, now = this.time.now, own = this.ownSounds;
    const baking = this.isBaking(p);
    if (now < own.breathAt || (!p.winded && p.stamina > 35 && !baking)) return;
    own.breathAt = now + (p.winded ? 480 : baking ? 1300 : 850);
    SFX.breath(p.winded ? 1 : 0.4);
  },
  // Now and then, never on a beat. They fall silent around a fight or a flock going up, in the rain, and when the wind gets up.
  hearForest() {
    const now = this.time.now, own = this.ownSounds, dark = this.isNight();
    if (this.isBloodbath() || this.weather('rain') || this.weather('wind') > 0.25 || this.time.now - this.player.lastAttack < CFG.NOISE_FIGHT_MS) own.hushedUntil = now + CFG.HUSH_MS;
    if (now < own.callAt || now < own.hushedUntil) return;
    own.callAt = now + (dark ? 900 + Math.random() * 900 : 2500 + Math.random() * 5500);
    if (dark) SFX.insects(); else SFX.birdsong(Math.floor(Math.random() * SONGS));
  },
};
