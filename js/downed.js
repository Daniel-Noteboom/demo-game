// Going down before dying: a blow that would kill sometimes only puts you on the ground. From there you can crawl, and nothing else.
// Anyone can finish you with one more blow, some would rather walk away, and if nobody does you get back up, barely.
// The same rules bind you and every rival. Mixed into GameScene.
const DownedMixin = {
  // Only a tribute's blow, once the bloodbath is over, and never the one that ends the Games.
  goesDown(t, src) {
    return !!src && !src.isAnimal && !t.down && !t.up && !this.isBloodbath() && !this.isWading(t) && this.aliveTributes().length > 2 && this.rnd.frac() < CFG.DOWN_CHANCE;
  },
  putDown(t, by) {
    this.lowerGuard(t);
    if (t.weapon) this.dropWeapon(t);
    this.dropLoad(t);
    Object.assign(t, { down: { by, until: this.time.now + CFG.DOWN_SECONDS * 1000, begAt: this.time.now + 1000 }, hp: CFG.DOWN_HP, windupUntil: 0, move: null, charging: false, mark: null, dodgeUntil: 0, running: false, sneaking: false, action: null, job: null, aggro: null, lost: null });
    if (!t.isPlayer) this.setMode(t, 'down');
    if (t.isPlayer) this.noteCause('down', 3, `${by.info.name} put you on the ground.`, by);
    if (t.isPlayer) this.log(`${by.info.name} puts you on the ground. Crawl!`);
    else if (by.isPlayer) this.log(`${t.info.name} is down. One more blow ends it.${t.info.pack ? '' : ' Walk away, and they owe you their life.'}`);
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
    t.down.spared = true;
    const pack = this.packOf(by);
    if (pack && pack.target === t) pack.target = null;
    Object.assign(by, { aggro: null, lost: null, mode: 'wander', target: null, dest: null, restUntil: this.time.now + CFG.CHASE_REST_MS });
    if (t.isPlayer) this.log(`${by.info.name} looks at you, and lowers their weapon.`);
  },

  // Each frame, for whoever is down. You steer your own crawl (updatePlayer).
  updateDowned(t) {
    const now = this.time.now;
    if (now > t.down.until) {
      const { by, spared, robbed } = t.down;
      this.getUp(t);
      if (by.alive && !robbed && (by.isPlayer || spared)) this.owe(t, by, 'spared');
      return;
    }
    if (t.isPlayer) return;
    const threat = this.nearest(this.aliveTributes().filter((o) => o !== t && !o.down && !this.packmates(o, t)), t, 260);
    const away = threat ? Phaser.Math.Angle.Between(threat.x, threat.y, t.x, t.y) : t.rotation;
    t.setVelocity(threat ? Math.cos(away) * CFG.CRAWL_SPEED : 0, threat ? Math.sin(away) * CFG.CRAWL_SPEED : 0);
    t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, away, 0.06));
    if (now > t.down.begAt && dist(t, this.player) < CFG.FACE_RANGE && !t.info.pack) {
      t.down.begAt = now + 2600;
      this.view.word(t, BEGGING[(t.index + Math.floor(now / 2600)) % BEGGING.length], UI.cream);
    }
  },
};
const BEGGING = ['"Please."', '"Don\'t."', '"I have a sister."', '"Take it. Take all of it."', '"Not like this."'];
