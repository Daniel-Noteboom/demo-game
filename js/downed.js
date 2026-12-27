// Going down before dying: a blow that would kill sometimes only puts you on the ground. From there you can crawl, and nothing else.
// Anyone can finish you with one more blow, some would rather walk away, and if nobody does you get back up, barely.
// The same rules bind you and every rival. Mixed into GameScene.
const DownedMixin = {
  // Only a tribute's blow, once the opening is over, and never the one that ends the Games.
  goesDown(t, src) {
    return !!src && !src.isAnimal && !t.down && !t.up && !this.isOpening() && !this.inPond(t.x, t.y) && this.aliveContenders().length > 2 && this.rnd.frac() < CFG.DOWN_CHANCE;
  },
  putDown(t, by) {
    this.lowerGuard(t);
    if (t.weapon) this.dropWeapon(t);
    Object.assign(t, { down: { by, until: this.time.now + CFG.DOWN_SECONDS * 1000, begAt: this.time.now + 1000 }, hp: CFG.DOWN_HP, windupUntil: 0, move: null, dodgeUntil: 0, running: false, sneaking: false, action: null, job: null, aggro: null, lost: null });
    if (!t.isPlayer) this.setMode(t, 'down');
    if (t.isPlayer) this.log(`${by.info.name} puts you on the ground. Crawl!`);
    else if (by.isPlayer) this.log(`${t.info.name} is down. One more blow ends it.`);
    if (this.spares(by, t)) this.walkAway(by, t);
  },
  getUp(t) {
    Object.assign(t, { down: null, stamina: CFG.WINDED_UNTIL, winded: false, revealedUntil: 0 });
    if (t.isPlayer) this.log('You get back on your feet. Bind your wounds.');
    else Object.assign(t, { mode: 'wander', target: null, dest: null, thinkAt: 0, truceUntil: this.time.now + CFG.PART_TRUCE_MS }); // they want no more of you
  },

  // Careers finish what they start, and near the end so does everyone.
  spares(by, t) { return !by.isPlayer && !by.info.pack && !this.isFinale() && !(t.isPlayer && by.grudge) && this.rnd.frac() < CFG.MERCY * (0.5 + by.nature.loyal); },
  walkAway(by, t) {
    const pack = this.packOf(by);
    if (pack && pack.target === t) pack.target = null;
    Object.assign(by, { aggro: null, lost: null, mode: 'wander', target: null, dest: null, restUntil: this.time.now + CFG.CHASE_REST_MS });
    if (t.isPlayer) this.log(`${by.info.name} looks at you, and lowers their weapon.`);
  },

  // Each frame, for whoever is down. You steer your own crawl (updatePlayer).
  updateDowned(t) {
    const now = this.time.now;
    if (now > t.down.until) return this.getUp(t);
    if (t.isPlayer) return;
    const threat = this.nearest(this.aliveContenders().filter((o) => o !== t && !o.down && !this.packmates(o, t)), t, 260);
    const away = threat ? Phaser.Math.Angle.Between(threat.x, threat.y, t.x, t.y) : t.rotation;
    t.setVelocity(threat ? Math.cos(away) * CFG.CRAWL_SPEED : 0, threat ? Math.sin(away) * CFG.CRAWL_SPEED : 0);
    t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, away, 0.06));
    this.drawTag(t);
    if (now > t.down.begAt && dist(t, this.player) < CFG.NAME_RANGE && !t.info.pack) {
      t.down.begAt = now + 2600;
      this.floatWord(t, BEGGING[(t.index + Math.floor(now / 2600)) % BEGGING.length], UI.cream);
    }
  },
  // Flat on the ground, or breathing in their sleep.
  drawPose(t) {
    const breath = t.asleep ? 1 + 0.035 * Math.sin(this.time.now / 520) : 1;
    t.setScale((t.down ? 1.25 : breath) / RES, (t.down ? 0.8 : breath) / RES);
  },
};
const BEGGING = ['"Please."', '"Don\'t."', '"I have a sister."', '"Take it. Take all of it."', '"Not like this."'];
