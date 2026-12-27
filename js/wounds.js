// Hits and wounds: what hits you decides the wound, and how it lands decides how bad it is.
// Edge hits graze, solid hits wound, and hits on someone running away take their legs.
// Mixed into GameScene, like the animals.
const WoundMixin = {
  setupWounds() { this.blood = []; }, // drops on the ground, oldest first

  freshWounds: () => ({
    bleed: null, // { severity (0 to 1), by, bound (seconds until it closes, once bound), rested (seconds in shelter), drop (last one left) }
    legUntil: 0, legSafeUntil: 0,
    staggerUntil: 0, steadyUntil: 0,
    binding: 0, // seconds spent binding so far
  }),

  isBleeding(t) { return !!t.wounds.bleed && !t.wounds.bleed.bound; },
  isWounded(t) { return !!t.wounds.bleed || this.isLame(t); },
  isLame(t) { return this.time.now < t.wounds.legUntil; },
  isStaggered(t) { return this.time.now < t.wounds.staggerUntil; },
  // share of full speed; part of moveScale
  woundPace(t) { return (this.isLame(t) ? CFG.LEG_PACE : 1) * (this.isStaggered(t) ? CFG.STAGGER_PACE : 1); },

  // share of normal healing left
  healPace(t) { return t.wounds.bleed ? 1 - t.wounds.bleed.severity : 1; },

  // ----- judging a hit -----
  // blow: def = the weapon or animal, reach = how far it travelled, angle = its direction. First match wins, no dice.
  judgeHit(t, src, { def, reach, angle }) {
    const solid = { scale: 1, wound: def.solid, stagger: def.stagger };
    // catching a rival unaware with a blade hurts twice as much
    if (src.isPlayer && !t.isAnimal && !def.ranged && !(t.notice[src.index] >= 1)) return { ...solid, ambush: true, scale: CFG.AMBUSH_DAMAGE };
    const edge = !src.isAnimal && (def.ranged ? reach > CFG.ARROW_SPENT : reach > def.range || reach < (def.tooClose || 0));
    if (edge) return { graze: true, scale: CFG.GRAZE_DAMAGE };
    // travel, not facing: you face the mouse, whichever way you run
    const v = t.body.velocity;
    const running = v.length() > CFG.RUNNING && !(this.time.now < t.knockUntil)
      && Math.abs(Phaser.Math.Angle.Wrap(v.angle() - angle)) < CFG.RUNNING_ARC;
    return running ? { ...solid, wound: def.running } : solid;
  },

  // Wounds refresh, they never stack. severity scales how fast it bleeds and how far it stops healing.
  wound(t, { kind, secs }, by, severity = 1) {
    const w = t.wounds, now = this.time.now;
    if (kind === 'bleed') {
      w.bleed = { severity: Math.max(severity, this.isBleeding(t) ? w.bleed.severity : 0), by, bound: 0, rested: 0, drop: null };
      return true;
    }
    if (now < w.legSafeUntil && !this.isLame(t)) return false;
    w.legUntil = Math.max(w.legUntil, now + secs * 1000);
    w.legSafeUntil = w.legUntil + CFG.LEG_SAFE_MS;
    return true;
  },
  // Knocked off balance: half speed, no swinging, and any wind-up is lost.
  stagger(t) {
    const w = t.wounds, now = this.time.now;
    if (now < w.steadyUntil) return false;
    w.staggerUntil = now + CFG.STAGGER_MS;
    w.steadyUntil = w.staggerUntil + CFG.STEADY_MS;
    t.windupUntil = 0;
    return true;
  },

  // Applies what a judged hit does beyond its damage, and shows it if you're in the fight.
  applyHit(t, hit, src, severity) {
    const staggered = hit.stagger && this.stagger(t);
    const wounded = hit.wound && !t.isAnimal && this.wound(t, hit.wound, src, severity);
    if (!t.isPlayer && !src.isPlayer) return;
    if (hit.graze) this.floatWord(t, 'Grazed', '#d5d5d5');
    else if (wounded) this.floatWord(t, hit.wound.kind === 'bleed' ? 'Bleeding' : 'Leg hit', '#ff7a6b');
    else if (staggered) this.floatWord(t, 'Staggered', UI.gold);
  },
  floatWord(t, text, color) {
    const word = this.add.text(t.x, t.y - 34, text, { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', color, stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(32);
    this.tweens.add({ targets: word, y: t.y - 66, alpha: 0, duration: 900, ease: 'Quad.in', onComplete: () => word.destroy() });
  },

  // ----- treatment -----
  // Both return false if there was nothing to treat.
  bindWound(t) { // slows bleeding to a seep that closes by itself
    if (!this.isBleeding(t)) return false;
    t.wounds.bleed.bound = CFG.BOUND_SECONDS;
    return true;
  },
  healWounds(t) { // closes everything at once
    if (!t.wounds.bleed && !this.isLame(t)) return false;
    t.wounds = this.freshWounds();
    return true;
  },
  canBind(t) { return this.isBleeding(t) && !this.inPond(t.x, t.y); },
  // Binding takes a few seconds of standing still. Moving, attacking or being hit starts it over.
  updateBinding(t, trying, dt) {
    const w = t.wounds;
    if (!trying || !this.canBind(t) || t.body.velocity.length() > 15) { w.binding = 0; return; }
    w.binding += dt;
    if (w.binding < CFG.BIND_SECONDS) return;
    w.binding = 0;
    this.bindWound(t);
    if (t.isPlayer) this.log('You bind the wound. It will close in a while.');
  },

  updateWounds(t, dt) {
    const { bleed } = t.wounds;
    if (!bleed) return;
    bleed.rested = t.sheltered ? bleed.rested + dt : 0;
    const closed = bleed.bound && (bleed.bound -= dt) <= 0;
    if (closed || bleed.rested >= CFG.SHELTER_MEND_SECONDS) {
      t.wounds.bleed = null;
      if (t.isPlayer) this.log('Your wound has closed.');
      return;
    }
    if (!bleed.bound && (!bleed.drop || dist(bleed.drop, t) > CFG.BLOOD_GAP)) bleed.drop = this.dropBlood(t);
    t.hp -= (bleed.bound ? CFG.SEEP_DPS : CFG.BLEED_DPS) * bleed.severity * dt;
    if (t.hp <= 0) this.kill(t, 'bled to death', bleed.by);
  },

  // ----- blood trails -----
  dropBlood(who) {
    const { x, y } = who;
    const sprite = this.add.image(x, y, 'blood').setDepth(2).setRotation(Math.random() * 6).setScale(0.7 + Math.random() * 0.5);
    this.tweens.add({ targets: sprite, alpha: 0, duration: CFG.BLOOD_MS, ease: 'Cubic.in' });
    const drop = { x, y, who, at: this.time.now, sprite };
    this.blood.push(drop);
    return drop;
  },
  clearBlood(expired = () => true) {
    while (this.blood.length && expired(this.blood[0])) {
      const { sprite } = this.blood.shift();
      this.tweens.killTweensOf(sprite);
      sprite.destroy();
    }
  },
  updateBlood() { this.clearBlood((d) => this.time.now - d.at > CFG.BLOOD_MS || this.blood.length > CFG.BLOOD_MAX); },
  // the newest drop within r, from anyone or from one tribute
  freshBlood(x, y, r, who = null) {
    return this.blood.findLast((d) => (!who || d.who === who) && Math.hypot(d.x - x, d.y - y) < r);
  },

  // A hunter who has reached the last place they saw you picks up your trail. Blood never starts a hunt.
  // Returns true if it gave them a new place to look (js/stamina.js runs the search).
  followTrail(t, foe) {
    const seen = t.lastSeen[foe.index];
    if (dist(t, seen) > 60) return false;
    const drop = this.freshBlood(seen.x, seen.y, CFG.TRAIL_RANGE, foe);
    if (!drop || drop.at <= (seen.at || 0)) return false;
    t.lastSeen[foe.index] = { x: drop.x, y: drop.y, at: drop.at };
    return true;
  },

  // ----- drawing -----
  // One mark per wound beside a rival's health bar: a drop (hollow once bound) and a bent leg.
  drawWounds(t, g) {
    let x = t.x + 24;
    const y = t.y - 19;
    if (t.wounds.bleed) {
      if (t.wounds.bleed.bound) g.lineStyle(1.5, 0xff5a4f, 1).strokeCircle(x, y, 3);
      else g.fillStyle(0xff3b30, 1).fillCircle(x, y + 1, 3.5).fillTriangle(x - 3, y, x + 3, y, x, y - 6);
      x += 11;
    }
    if (this.isLame(t)) g.lineStyle(2.5, 0xffd166, 1).beginPath().moveTo(x - 1, y - 5).lineTo(x + 2, y - 1).lineTo(x - 2, y + 4).lineTo(x + 3, y + 4).strokePath();
  },
  woundText(t) {
    const parts = [];
    if (t.wounds.bleed) parts.push(t.wounds.bleed.bound ? 'Wound bound' : 'Bleeding: hold F to bind');
    if (this.isLame(t)) parts.push('Leg hurt');
    return parts.join('  ·  ');
  },
};
