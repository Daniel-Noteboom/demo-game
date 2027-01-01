// What sponsors send that you wear: body armor, night glasses and camouflage paint. The same rules bind you and every rival.
// Armor counts from the moment it's in a pack. Mixed into GameScene.
const WearingMixin = {
  bagOf(t) { return t.isPlayer ? t.pack : t.bag; },
  carries(t, kind) { return !t.isAnimal && (this.bagOf(t).count(kind) > 0 || t.weapon === kind); },

  updateWearing(dt) {
    this.aliveTributes().forEach((t) => { this.wearOffPaint(t, dt); this.shieldEyes(t); });
  },

  // ----- body armor: a stack of plates -----
  // A plate takes a blow to the body and breaks. Legs aren't covered: spears find them, and so does any blow on someone running away.
  armorTakes(t, hit) {
    const legs = hit.wound && hit.wound.kind === 'leg';
    if (hit.parried || hit.blocked || hit.hooked || hit.graze || legs || t.down || !this.carries(t, 'armor')) return hit;
    this.bagOf(t).remove('armor');
    if (t.isPlayer) this.log(this.carries(t, 'armor') ? 'Your armor takes the blow, and a plate breaks.' : 'The last plate of your armor breaks.');
    return { ...hit, armored: true, scale: hit.scale * CFG.ARMOR_DAMAGE, wound: null, stagger: false, holds: hit.holds === 'arrow' ? null : hit.holds };
  },
  // It is heavy: they run slower, and tire sooner.
  armorRun(t) { return this.carries(t, 'armor') ? CFG.ARMOR_RUN : 1; },
  armorWind(t) { return this.carries(t, 'armor') ? CFG.ARMOR_WIND : 1; },

  // ----- camouflage paint: t.paint is how much is left, from 1 to 0 -----
  whyNotPaint(t) {
    if (t.paint > 0.9) return 'You are painted already.';
    return this.weather('rain') && !this.isOutOfRain(t) ? 'The rain would wash it straight off.' : null;
  },
  isOutOfRain(t) { return t.sheltered || this.inCave(t); },
  putOnPaint(t) {
    t.paint = 1;
    if (t.isPlayer) this.log('You are the colour of the ground. Lie still anywhere and you all but vanish. Water, rain and running take it off.');
  },
  wearOffPaint(t, dt) {
    if (t.body.velocity.length() > CFG.STRIDE) t.stirredAt = this.time.now;
    if (!t.paint) return;
    const rain = this.isOutOfRain(t) ? 0 : this.weather('rain') / CFG.PAINT_RAIN_SECONDS, run = t.running ? 1 / CFG.PAINT_RUN_SECONDS : 0;
    t.paint = this.isWading(t) ? 0 : Math.max(0, t.paint - (rain + run) * dt);
    if (!t.paint && t.isPlayer) this.log('The last of your paint is gone.');
  },
  // Painted and quite still, out in the open: as good as cover.
  blendsIn(t) { return t.paint > 0 && this.time.now - t.stirredAt > CFG.PAINT_STILL_MS && !this.climbOf(t) && !t.down; },

  // ----- night glasses -----
  // Rivals put theirs on when it gets dark. You decide.
  seesInDark(t) { return this.isNight() && this.carries(t, 'nightglasses') && (!t.isPlayer || t.goggled); },
  isDazzled(t) { return this.time.now < t.dazzledUntil; },
  toggleNightGlasses() {
    const p = this.player;
    if (!this.isNight()) return this.log('Night glasses are no use by day. Stay up after nightfall and put them on.');
    p.goggled = !p.goggled;
    SFX.click();
  },
  // A flame close by is blinding through them, and for a moment after.
  shieldEyes(t) {
    if (!this.seesInDark(t) || !this.flames().some((f) => dist(f, t) < f.r)) return;
    if (t.isPlayer && !this.isDazzled(t)) this.log('The flames blind you through the glasses. Get away from them, or take the glasses off.');
    t.dazzledUntil = this.time.now + CFG.DAZZLE_MS;
  },
  // How far you see in the dark, in px, and a rival's share of their sight by day.
  darkSight(p) { return !this.seesInDark(p) ? CFG.NIGHT_SEE : this.isDazzled(p) ? CFG.DAZZLED_SEE : CFG.NIGHT_GLASSES_SEE; },
  darkShare(t) { return !this.seesInDark(t) ? CFG.SIGHT_NIGHT : this.isDazzled(t) ? CFG.DAZZLED_SIGHT : 1; },

  // Rivals paint themselves as soon as they have a quiet moment.
  usePaint(t) {
    if (!this.carries(t, 'paint') || this.whyNotPaint(t) || this.isWading(t)) return false;
    this.startUse(t, 'paint', CFG.PAINT_SECONDS, () => this.putOnPaint(t));
    return true;
  },
};
