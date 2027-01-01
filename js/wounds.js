// Hits and wounds: what hits you decides the wound, and how it lands decides how bad it is.
// Edge hits graze, solid hits wound, and hits on someone running away take their legs.
// Mixed into GameScene, like the animals.
const WoundMixin = {
  setupWounds() { this.blood = []; }, // drops on the ground, oldest first

  freshWounds: () => ({
    bleed: null, // { severity (0 to 1), by, bound (seconds until it closes, once bound), rested (seconds in shelter), drop (last one left) }
    legUntil: 0, legSafeUntil: 0,
    staggerUntil: 0, steadyUntil: 0,
    venomUntil: 0, // from tracker jackers
    poisonUntil: 0, // from nightlock
    binding: 0, // seconds spent binding so far
  }),

  isBleeding(t) { return !!t.wounds.bleed && !t.wounds.bleed.bound; },
  isWounded(t) { return !!t.wounds.bleed || this.isLame(t) || this.isEnvenomed(t) || this.isPoisoned(t); },
  isEnvenomed(t) { return this.time.now < t.wounds.venomUntil; },
  isLame(t) { return this.time.now < t.wounds.legUntil; },
  isStaggered(t) { return this.time.now < t.wounds.staggerUntil; },
  // share of full speed; part of moveScale
  woundPace(t) { return (this.isLame(t) ? CFG.LEG_PACE : 1) * (this.isStaggered(t) ? CFG.STAGGER_PACE : 1) * (this.isEnvenomed(t) ? CFG.VENOM_PACE : 1); },

  // share of normal healing left
  healPace(t) { return t.wounds.bleed ? 1 - t.wounds.bleed.severity : 1; },

  // ----- judging a hit -----
  // blow: def = the weapon or animal, reach = how far it travelled, angle = its direction. First match wins, no dice.
  judgeHit(t, src, { def, reach, angle, riposte }) {
    const solid = { scale: riposte ? this.riposteScale(src) : 1, riposte, wound: def.solid, stagger: def.stagger, holds: def.holds };
    // catching a rival unaware with a blade hurts twice as much
    if (src.isPlayer && !t.isAnimal && !def.ranged && !(t.notice[src.index] >= 1)) return { ...solid, ambush: true, scale: CFG.AMBUSH_DAMAGE };
    const edge = !src.isAnimal && (def.ranged ? reach > (def.spent || CFG.ARROW_SPENT) : reach > def.range || reach < (t.up ? 0 : def.tooClose || 0)); // up a tree, nobody is inside a spear's reach
    if (edge) return { graze: true, scale: CFG.GRAZE_DAMAGE };
    // travel, not facing: you face the mouse, whichever way you run
    const v = t.body.velocity;
    const running = v.length() > CFG.RUNNING && !(this.time.now < t.knockUntil)
      && Math.abs(Phaser.Math.Angle.Wrap(v.angle() - angle)) < CFG.RUNNING_ARC;
    return running ? { ...solid, running, wound: def.running } : solid;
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
  stagger(t, ms = CFG.STAGGER_MS) {
    const w = t.wounds, now = this.time.now;
    if (now < w.steadyUntil) return false;
    w.staggerUntil = now + ms;
    w.steadyUntil = w.staggerUntil + CFG.STEADY_MS;
    this.dropWindup(t);
    return true;
  },

  // Applies what a judged hit does beyond its damage, and shows it if you're in the fight.
  applyHit(t, hit, src, severity) {
    const staggered = hit.stagger && this.stagger(t);
    const wounded = hit.wound && !t.isAnimal && this.wound(t, hit.wound, src, severity);
    if (!t.isPlayer && !src.isPlayer) return;
    if (hit.armored) { this.view.word(t, 'Armor', '#c9d3da'); SFX.block(); }
    else if (hit.holds) this.view.word(t, hit.holds === 'net' ? 'Netted' : 'Pinned', UI.gold);
    else if (hit.graze) this.view.word(t, 'Grazed', '#d5d5d5');
    else if (hit.riposte) this.view.word(t, 'Riposte', UI.gold);
    else if (hit.pierced) this.view.word(t, 'Past the guard', '#ff7a6b');
    else if (wounded) this.view.word(t, hit.wound.kind === 'bleed' ? 'Bleeding' : 'Leg hit', '#ff7a6b');
    else if (staggered) this.view.word(t, 'Staggered', UI.gold);
    else if (Math.abs(this.advantage(src, t)) === 1) this.view.word(t, this.advantage(src, t) > 0 ? 'From above' : 'From below', '#d5d5d5');
  },

  // ----- treatment -----
  // Both return false if there was nothing to treat.
  bindWound(t) { // slows bleeding to a seep that closes by itself
    if (!this.isBleeding(t)) return false;
    t.wounds.bleed.bound = CFG.BOUND_SECONDS;
    return true;
  },
  healWounds(t) { // closes everything at once
    if (!this.isWounded(t)) return false;
    t.wounds = this.freshWounds();
    return true;
  },
  canBind(t) { return this.isBleeding(t) && !this.isWading(t); },
  // Binding takes a few seconds of standing still. Sneaking, you can keep a hand pressed on the wound: it leaves no trail, and closes
  // half as fast. Any other step, an attack or a blow starts it over.
  updateBinding(t, trying, dt) {
    const w = t.wounds, still = t.body.velocity.length() <= CFG.STRIDE;
    t.pressing = trying && this.canBind(t) && !still && t.sneaking;
    if (!trying || !this.canBind(t) || !(still || t.pressing)) { w.binding = 0; return; }
    w.binding += dt * (still ? 1 : CFG.PRESS_PACE);
    if (w.binding < this.bindSeconds(t)) return;
    w.binding = 0;
    this.bindWound(t);
    if (t.isPlayer) this.log('You bind the wound. It will close in a while.');
  },

  // Rivals do it as they slip away, once nobody has them in sight.
  slipsAway(t) {
    return this.canBind(t) && ['hide', 'flee'].includes(t.mode) && !this.wantsToRun(t)
      && !this.aliveTributes().some((o) => o !== t && !o.asleep && !this.packmates(o, t) && dist(o, t) <= this.spotRange(o, t));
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
    if (!bleed.bound && !t.pressing && (!bleed.drop || dist(bleed.drop, t) > CFG.BLOOD_GAP)) bleed.drop = this.dropBlood(t);
    this.harm(t, (bleed.bound ? CFG.SEEP_DPS : CFG.BLEED_DPS) * bleed.severity * dt, 'bleeding', 'bled to death', bleed.by);
  },

  // ----- blood trails -----
  dropBlood(who) {
    const drop = { x: who.x, y: who.y, who, at: this.time.now, until: this.time.now + CFG.BLOOD_MS };
    this.blood.push(drop);
    return drop;
  },
  updateBlood() { this.blood = this.blood.filter((d) => this.time.now <= d.until).slice(-CFG.BLOOD_MAX); },
  // the newest drop within r, from anyone or from one tribute
  freshBlood(x, y, r, who = null) {
    return this.blood.findLast((d) => (!who || d.who === who) && Math.hypot(d.x - x, d.y - y) < r);
  },

  // A hunter who has reached the last place they saw you picks up your trail: blood, or footprints (js/tracks.js). Neither ever starts a hunt.
  // Returns true if it gave them a new place to look (js/stamina.js runs the search).
  followTrail(t, foe) {
    const seen = t.lastSeen[foe.index];
    if (dist(t, seen) > 60) return false;
    const drop = this.freshSign(seen.x, seen.y, CFG.TRAIL_RANGE, foe);
    if (!drop || drop.at <= (seen.at || 0)) return false;
    t.lastSeen[foe.index] = { x: drop.x, y: drop.y, at: drop.at };
    if (foe.isPlayer) this.noteTrail(t, drop);
    return true;
  },

  // ----- for the HUD -----
  woundText(t) {
    const parts = [];
    if (t.wounds.bleed) parts.push(t.wounds.bleed.bound ? 'Wound bound' : 'Bleeding: hold F to bind, or sneak and press it');
    if (this.isLame(t)) parts.push('Leg hurt');
    if (this.isEnvenomed(t)) parts.push('Venom');
    if (this.isPoisoned(t)) parts.push('Poisoned: salve or a bandage stops it');
    return parts.join('  ·  ');
  },
};
