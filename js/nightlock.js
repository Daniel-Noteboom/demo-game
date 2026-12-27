// Nightlock: some berry bushes are deadly. The berries are nearly black where good ones are red, and rabbits won't feed there.
// Anyone who knows healing can tell, most rivals have learned to, and the rest find out. Mixed into GameScene.
const NightlockMixin = {
  setupNightlock() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-nightlock`]);
    rnd.shuffle(this.bushes.slice()).slice(0, CFG.NIGHTLOCK).forEach((b) => { b.nightlock = true; this.showBush(b); });
    this.contenders.forEach((t) => { t.knowsBerries = !t.isPlayer && rnd.frac() < CFG.NIGHTLOCK_KNOWN; });
  },
  showBush(b) { b.sprite.setTexture(b.berries <= 0 ? 'bush_empty' : b.nightlock ? 'nightlock' : 'bush'); },

  // Someone can tell it's nightlock: they know their plants, or an ally beside them does.
  spotsNightlock(t, b) {
    const knows = (o) => o.knowsBerries || this.knows(o, 'healing');
    return !!b.nightlock && (knows(t) || (t.isPlayer && !!this.pact && knows(this.pact.ally) && dist(this.pact.ally, t) < CFG.TALK_RANGE * 2));
  },
  // Bushes with berries that t would eat from.
  ripeFor(t) { return this.bushes.filter((b) => b.berries > 0 && !this.doomedAt(b) && !this.spotsNightlock(t, b)); },

  isPoisoned(t) { return this.time.now < t.wounds.poisonUntil; },
  // A second handful doubles it. Salve or a bandage stops it (healWounds).
  swallowNightlock(t) {
    const now = this.time.now, { wounds } = t;
    wounds.poisonUntil = Math.max(now, wounds.poisonUntil) + CFG.NIGHTLOCK_SECONDS * 1000;
    if (t.isPlayer) this.log('The berries are bitter, and your throat burns. Nightlock!');
  },
  updatePoison(t, dt) {
    if (!this.isPoisoned(t)) return;
    t.hp -= CFG.NIGHTLOCK_DPS * dt;
    t.hurtBy = 'nightlock';
    if (t.hp <= 0) this.kill(t, 'poisoned by nightlock');
  },
};
