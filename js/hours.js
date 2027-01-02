// The Clock's hours (`hours` in js/arenas.js). On the hour a bell tolls, and the next wedge clockwise is struck, from the centre's edge to the rim: with fire, fog, beasts or cold, or with
// nothing, always the same in the same wedge. It passes after some seconds, and the pool there fills. The hand stands still at night and carries on in the morning.
// An hour is a zone like those that close for good (js/closing.js), but one that is there and gone, in `this.hour`. What stands on its ground survives it.
// It all follows from the seed and the clock, so there is nothing to save but what the player has noticed. Mixed into GameScene.
const HourMixin = {
  setupHours() {
    const { hours } = this.site;
    if (!hours) return;
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-hours`]);
    this.dial = { from: rnd.between(0, WEDGES.length - 1), kinds: rnd.shuffle([...hours.kinds]) }; // the first wedge to be struck, and what comes to each
    this.tolled = this.hoursGone(); // those before a saved morning have been heard
    this.beds = { ponds: this.ponds.map((p) => ({ ...p })), river: null };
    this.ponds.forEach((pond) => { pond.level = this.isFilled(pond) ? 1 : 0; });
    this.levelPools();
  },

  // ----- when -----
  // Hours are numbered from 0 through all the days. None comes during the bloodbath.
  hoursSkipped() { return this.site.hours.at.filter((share) => share * CFG.DAY_SECONDS < CFG.BLOODBATH_SECONDS).length; },
  hourTime(n) { const { at } = this.site.hours, i = n + this.hoursSkipped(); return (Math.floor(i / at.length) + at[i % at.length]) * CFG.DAY_SECONDS; },
  // The last one whose bell has tolled, or -1.
  hoursGone() {
    const { at } = this.site.hours, today = at.filter((share) => this.clock() - (this.day - 1) * CFG.DAY_SECONDS >= share * CFG.DAY_SECONDS - CFG.CLOSE_SIGNS).length;
    return Math.max(-1, (this.day - 1) * at.length + today - this.hoursSkipped() - 1);
  },
  hourWedge(n) { return (this.dial.from + n) % WEDGES.length; },
  // Until so little ground is left that there is nowhere to step aside.
  isTicking() { return !!this.dial && this.zones.filter((z) => !z.outer && z.at === null).length > CFG.HOURS_LEAVE; },

  // ----- each frame -----
  updateHours(dt) {
    if (!this.dial) return;
    const n = this.hoursGone(), ticking = this.isTicking(), at = n < 0 ? 0 : this.hourTime(n), wedge = this.hourWedge(n), kind = this.dial.kinds[wedge], taken = this.zones.every((z) => z.wedge !== wedge || z.at !== null);
    if (ticking && n > this.tolled) { this.tolled = n; SFX.toll(); this.explain('bell', 'A bell tolls, from nowhere and everywhere.'); }
    if (!ticking || n < 0 || !kind || taken || this.clock() - at >= CFG.HOUR_LASTS) this.hour = null;
    else if (!this.hour || this.hour.at !== at) this.hour = { wedge, kind, at, outer: true, passing: true, inner: CFG.CLOSE_CORE, rim: CFG.WORLD * Math.SQRT1_2, name: 'hour', stage: 'open', scenery: [] };
    this.noticeHour(n);
    this.ponds.forEach((pond) => { const filled = this.isFilled(pond); pond.level = clamp(pond.level + (filled ? dt : -dt) / CFG.POOL_FILLS, 0, 1); });
    this.levelPools();
  },
  // What the player makes of it. Having seen a wedge struck, they know what comes there, and the map says so.
  noticeHour(n) {
    const { hour, player: p } = this, wedge = this.hourWedge(n);
    if (hour) {
      if (this.zoneAge(hour) < 0 || !this.zoneNear(hour, p, CFG.EXPLORE_RANGE)) return;
      this.known.add(`hour-${wedge}`);
      this.explain('hour', 'It came with the bell, over this whole side of the arena. It will pass.');
    } else if (n >= 0 && this.isTicking() && !this.dial.kinds[wedge] && wedgeOf(p) === wedge && this.zoneAt(p) && this.clock() - this.hourTime(n) > 0 && this.clock() - this.hourTime(n) < CFG.HOUR_LASTS) this.explain(`hour-${wedge}`, 'The bell tolled for this side of the arena, and nothing came.');
  },
  hoursKnown() { return !this.dial ? [] : WEDGES.map((_, wedge) => ({ wedge, kind: this.dial.kinds[wedge] })).filter(({ wedge }) => this.known.has(`hour-${wedge}`)); },

  // ----- the ground it strikes -----
  isInHour({ x, y }) { return !!this.hour && Math.hypot(x - CENTER, y - CENTER) >= this.hour.inner && wedgeOf({ x, y }) === this.hour.wedge; },
  struckAt(point) { return this.isInHour(point) && this.zoneAge(this.hour) >= 0 && Math.hypot(point.x - CENTER, point.y - CENTER) >= this.zoneFront(this.hour) ? this.hour : null; },
  // The best way off its ground: back onto the wedge struck before, or else on into the next one or to the centre.
  wayOut({ x, y }, { wedge, inner }) {
    const half = WEDGE_ANGLE / 2, middle = wedge * WEDGE_ANGLE, r = Math.hypot(x - CENTER, y - CENTER), off = wrapAngle(Math.atan2(y - CENTER, x - CENTER) - middle), past = CFG.HOUR_CLEAR / r;
    const inside = (v) => clamp(v, CFG.EDGE_ROOM, CFG.WORLD - CFG.EDGE_ROOM), at = (turn, out = r) => ({ x: inside(CENTER + Math.cos(middle + turn) * out), y: inside(CENTER + Math.sin(middle + turn) * out) });
    const ways = [[at(-half - past), (off + half) * r], [at(half + past), (half - off) * r + CFG.HOUR_AHEAD], [at(off, inner - CFG.HOUR_CLEAR), r - inner + CFG.HOUR_AHEAD]];
    return ways.filter(([to]) => !this.lostAt(to)).sort(([, a], [, b]) => a - b)[0][0];
  },

  // ----- the pools -----
  // Each is full for a while after its hour has passed. All of them are until the second hour has, and again once the hours are over.
  isFilled(pond) {
    if (!this.dial || !this.isTicking()) return true;
    const now = this.clock(), last = this.hoursGone(), passed = (n) => this.hourTime(n) + CFG.HOUR_LASTS;
    if (now < passed(1)) return true;
    return [0, 1, 2].some((back) => { const n = last - back, since = n < 0 ? -1 : now - passed(n); return since >= 0 && since < CFG.POOL_LASTS && this.hourWedge(n) === wedgeOf(pond); });
  },
  // The water in each reaches as far as it stands high.
  levelPools() { this.ponds.forEach((pond, i) => { const { rx, ry } = this.beds.ponds[i], k = Math.max(0.01, pond.level); Object.assign(pond, { rx: rx * k, ry: ry * k }); }); },
  isDrained(pond) { return pond.level < 0.5; },
  // What you find out at the water: a pool with none in it, and the sea.
  feelPool(p) {
    if (!this.dial) return;
    if (this.lakeGap(p) < 0) this.explain('salt', 'Salt water. Nobody can drink from it.');
    if (!this.known.has('pool') && this.inBed(p) && !this.inPond(p.x, p.y)) this.explain('pool', 'Dry, but the mud is fresh, and there is a ring where the water stood. It was full not long ago.');
  },
};
