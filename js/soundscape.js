// What you hear without listening for it: your own feet and breath, birds by day and insects by night. It changes nothing in the Games,
// so it draws on Math.random and never on the arena's own chance. Mixed into GameScene.
const SONGS = 3; // see SFX.birdsong
const SoundscapeMixin = {
  setupSoundscape() { this.ownSounds = { stride: 0, breathAt: 0, callAt: 0, hushedUntil: 0 }; },
  updateSoundscape(dt) {
    this.hearYourself(dt);
    this.hearForest();
  },
  hearYourself(dt) {
    const p = this.player, now = this.time.now, own = this.ownSounds, speed = p.body.velocity.length();
    own.stride += speed * dt;
    if (speed > CFG.STRIDE && own.stride > (p.running ? 62 : 44)) {
      own.stride = 0;
      if (this.inPond(p.x, p.y)) SFX.wade(0.16); else SFX.footstep(p.running ? 0.16 : p.sneaking ? 0.02 : 0.07);
    }
    if (now < own.breathAt || (!p.winded && p.stamina > 35)) return;
    own.breathAt = now + (p.winded ? 480 : 850);
    SFX.breath(p.winded ? 0.1 : 0.04);
  },
  // Now and then, never on a beat. They fall silent around a fight or a flock going up, and in the rain.
  hearForest() {
    const now = this.time.now, own = this.ownSounds, dark = this.isNight();
    if (this.isBloodbath() || this.weather('rain') || this.time.now - this.player.lastAttack < CFG.NOISE_FIGHT_MS) own.hushedUntil = now + CFG.HUSH_MS;
    if (now < own.callAt || now < own.hushedUntil) return;
    own.callAt = now + (dark ? 900 + Math.random() * 900 : 2500 + Math.random() * 5500);
    if (dark) SFX.insects(); else SFX.birdsong(Math.floor(Math.random() * SONGS));
  },
};
