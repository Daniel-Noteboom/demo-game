// The arena closes in, a zone at a time: with fire, with poison, with frost (js/cold.js),
// or with beasts that keep the ground for themselves (js/brindles.js).
// Five wedges (one per pond), each split into an outer and an inner zone. In each, the outer zone closes first.
// The centre and one inner zone, with the last pond, stay open. js/show.js decides when, and near whom.
// A zone's state follows from when it started closing (`at`, null while it's open) and the clock.
// In one arena a zone is also struck for a while on the hour (js/hours.js): `passing` marks those.
// Mixed into GameScene.
const WEDGES = ['east', 'south', 'south-west', 'north-west', 'north'];
const WEDGE_ANGLE = (Math.PI * 2) / WEDGES.length;
// Which wedge a point is in, by its bearing from the centre.
const wedgeOf = ({ x, y }) => (Math.round(Math.atan2(y - CENTER, x - CENTER) / WEDGE_ANGLE) + WEDGES.length) % WEDGES.length;
// What can take a zone. `deadly` ground hurts whoever is on it and ruins what stands there. The rest is only dangerous.
// `cold` ground spares whoever dresses for it. `trodden` ground shows a worn path round its edge, and nothing else.
const HAZARDS = {
  fire: { deadly: true, label: 'Fire', cause: 'burned in the fire', ground: 0x1c0d07, groundAlpha: 0.62, edge: 0xff7a2f, scenery: 0x40342d, text: '#ff8a4a' },
  poison: { deadly: true, label: 'Poison', cause: 'choked by poison', ground: 0x5b2a80, groundAlpha: 0.42, edge: 0xb06ae0, scenery: 0x9a7fb0, text: '#d6a2f7' },
  frost: { cold: true, label: 'Frost', ground: 0xe3eef6, groundAlpha: 0.72, edge: 0xffffff, scenery: 0xc4dcf0, text: '#cfe8ff' },
  brindles: { trodden: true, label: 'Brindles', ground: 0x4a3a24, groundAlpha: 0, edge: 0x6b5233 },
};

const ClosingMixin = {
  setupClosing(saved, kinds) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-closing`]);
    const ring = (outer) => WEDGES.map((name, wedge) => ({
      wedge, outer, biome: this.biomes[outer ? 'far' : 'near'][wedge], name: `${outer ? 'far ' : ''}${name}`,
      inner: outer ? CFG.CLOSE_MID : CFG.CLOSE_CORE,
      rim: outer ? CFG.WORLD * Math.SQRT1_2 : CFG.CLOSE_MID,
    }));
    const first = rnd.between(0, 1);
    this.zones = [...ring(true), ...ring(false)].map((z, i) => ({ ...z, at: saved ? saved[i] : null, kind: (i + first) % 2 ? 'fire' : 'poison', stage: 'open', scenery: [] }));

    for (const o of [...this.trees, ...this.grass, ...this.bushes, ...this.herbs, ...this.crags, this.cave, this.cache]) {
      const zone = this.zoneAt(o);
      if (zone) zone.scenery.push(o);
    }
    if (kinds) this.zones.forEach((z, i) => { z.kind = kinds[i]; });
    if (saved) return; // runs saved before there were other kinds keep their fire and poison
    Object.entries(this.site.closing).forEach(([kind, { count, lands }]) => {
      const free = lands.flatMap((biome) => this.zones.filter((z) => z.outer && z.biome === biome && HAZARDS[z.kind].deadly));
      rnd.shuffle(free).slice(0, count).forEach((z) => { z.kind = kind; });
    });
  },

  closingSnapshot() { return { zones: this.zones.map((z) => z.at), zoneKinds: this.zones.map((z) => z.kind) }; },

  // ----- where and when -----
  // Seconds of daylight since the Games began. It stands still at night.
  clock() { return (this.day - 1) * CFG.DAY_SECONDS + Math.min(this.elapsed, CFG.DAY_SECONDS); },
  // The signs start now, and what takes the zone follows. If people could still be alive in the zone behind it, that goes first, so nobody is cut off.
  closeZone(z) {
    const behind = !z.outer && this.zones.find((o) => o.outer && o.wedge === z.wedge), start = this.clock() + CFG.CLOSE_SIGNS;
    if (behind && (behind.at === null || !HAZARDS[behind.kind].deadly)) Object.assign(behind, { kind: z.kind, at: start });
    z.at = behind ? Math.max(start, behind.at + CFG.CLOSE_SWEEP) : start;
  },
  hasPond(z) { return this.ponds.some((pond) => this.zoneAt(pond) === z); },
  // Still open, and not the last near zone with a pond, which never closes.
  canClose(z) { return !!z && z.at === null && (z.outer || this.zones.some((o) => o !== z && !o.outer && o.at === null && this.hasPond(o))); },
  // On its way: signs still to come, signs, or the sweep.
  isBeingClosed(z) { return !!z && z.at !== null && this.zoneAge(z) < CFG.CLOSE_SWEEP; },
  // The nearest ground to someone that can close: far zones before the near ones behind them, and never the last near one.
  zoneToClose(near) {
    const outer = this.zones.filter((z) => z.outer), ready = this.zones.filter((z) => this.canClose(z) && (z.outer || this.zoneAge(outer[z.wedge]) > CFG.CLOSE_SWEEP));
    if (ready.includes(this.zoneAt(near))) return this.zoneAt(near);
    const middle = (z) => { const r = (z.inner + CFG.CLOSE_MID + (z.outer ? 300 : 0)) / 2, a = z.wedge * WEDGE_ANGLE; return { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }; };
    return ready.reduce((a, b) => (!a || dist(middle(b), near) < dist(middle(a), near) ? b : a), null);
  },
  // Seconds since the zone started closing; negative means still to come.
  zoneAge(z) { return z.at === null ? -Infinity : this.clock() - z.at; },
  // Fire and poison sweep in from the rim, and what passes draws back there. Beyond this distance from the centre, the zone is deadly.
  zoneFront(z) {
    const age = this.zoneAge(z), swept = clamp(z.passing ? Math.min(age, CFG.HOUR_LASTS - age) / CFG.HOUR_SWEEP : age / CFG.CLOSE_SWEEP, 0, 1);
    return z.rim - (z.rim - z.inner) * swept;
  },
  // All of them, with the one struck this hour.
  zonesNow() { return this.hour ? [...this.zones, this.hour] : this.zones; },
  // Those that something has reached.
  takenZones() { return this.zonesNow().filter((z) => z.stage === 'sweeping' || z.stage === 'closed'); },
  // The zone this point belongs to, whatever state it's in. The centre belongs to none.
  zoneAt({ x, y }) {
    const r = Math.hypot(x - CENTER, y - CENTER);
    if (r < CFG.CLOSE_CORE) return null;
    const wedge = wedgeOf({ x, y });
    return this.zones.find((z) => z.wedge === wedge && z.outer === r >= CFG.CLOSE_MID) || null;
  },
  isInZone(point, z) { return z.passing ? z === this.hour && this.isInHour(point) : this.zoneAt(point) === z; },
  // The zone that has taken this point, with whatever it is.
  takenAt(point) { return this.closedAt(point) || this.struckAt(point); },
  // The same, but only if it is for good.
  closedAt(point) {
    const z = this.zoneAt(point);
    return z && this.zoneAge(z) >= 0 && Math.hypot(point.x - CENTER, point.y - CENTER) >= this.zoneFront(z) ? z : null;
  },
  // The one that has, but only if it kills whoever stays: fire or poison.
  hazardAt(point) {
    const z = this.takenAt(point);
    return z && HAZARDS[z.kind].deadly ? z : null;
  },
  // Where fire or poison has come to stay, and ruined what stood there.
  isRuined(point) { const z = this.closedAt(point); return !!z && !!HAZARDS[z.kind].deadly; },
  // The zone at this point if it's closed, closing or about to: no place to be heading.
  doomedAt(point) { return this.lostAt(point) || (this.isInHour(point) ? this.hour : null); },
  // The same, but only if it is for good: no place to live.
  lostAt(point) {
    const z = this.zoneAt(point);
    return z && this.zoneAge(z) >= -CFG.CLOSE_SIGNS ? z : null;
  },
  // Where the ground of whatever takes a zone begins. Beasts have the run of it at once.
  groundFrom(z) { return HAZARDS[z.kind].trodden ? z.inner : this.zoneFront(z); },
  // How far a point is outside that ground, in px, and 0 on it.
  outsideBy(z, { x, y }) {
    const r = Math.hypot(x - CENTER, y - CENTER), off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - CENTER, x - CENTER) - z.wedge * WEDGE_ANGLE));
    return Math.hypot(Math.max(0, this.groundFrom(z) - r), Math.max(0, off - WEDGE_ANGLE / 2) * r);
  },
  // The nearest point to this one that is at least `depth` px within that ground.
  insideOf(z, { x, y }, depth) {
    const far = Math.max(Math.hypot(x - CENTER, y - CENTER), this.groundFrom(z) + depth), half = Math.max(0, WEDGE_ANGLE / 2 - depth / far), middle = z.wedge * WEDGE_ANGLE;
    const a = middle + clamp(Phaser.Math.Angle.Wrap(Math.atan2(y - CENTER, x - CENTER) - middle), -half, half), cos = Math.cos(a), sin = Math.sin(a);
    const r = Math.min(far, (CFG.WORLD / 2 - 50) / Math.max(Math.abs(cos), Math.abs(sin))); // the arena is square
    return { x: CENTER + cos * r, y: CENTER + sin * r };
  },
  // A point of this zone within r of someone (where they stand, if they're in it), or undefined.
  zoneNear(z, { x, y }, r) {
    const around = Array.from({ length: 8 }, (_, i) => ({ x: x + Math.cos((i * Math.PI) / 4) * r, y: y + Math.sin((i * Math.PI) / 4) * r }));
    return [{ x, y }, ...around].find((at) => this.isInZone(at, z));
  },
  // Outline in arena coordinates, from the given distance out past the rim, clipped to the edge of the land.
  zoneOutline(z, from = z.inner) {
    const points = [], steps = 48, start = (z.wedge - 0.5) * WEDGE_ANGLE;
    const arc = (r, i) => {
      const cos = Math.cos(start + (i / steps) * WEDGE_ANGLE), sin = Math.sin(start + (i / steps) * WEDGE_ANGLE);
      const d = Math.min(r, LAND.size / 2 / Math.max(Math.abs(cos), Math.abs(sin)));
      points.push({ x: CENTER + cos * d, y: CENTER + sin * d });
    };
    for (let i = 0; i <= steps; i++) arc(from, i);
    for (let i = steps; i >= 0; i--) arc(z.outer ? LAND.size : z.rim, i);
    return points;
  },

  // ----- each frame -----
  updateClosing() {
    for (const z of this.zonesNow()) {
      const age = this.zoneAge(z);
      z.stage = age < -CFG.CLOSE_SIGNS ? 'open' : age < 0 ? 'signs' : age < CFG.CLOSE_SWEEP ? 'sweeping' : 'closed';
      if (z.stage === 'signs' || z.stage === 'sweeping') this.showSigns(z);
      if (age >= 0 && HAZARDS[z.kind].cold) this.freeze(z);
      if (age >= 0 && z.scenery.length && HAZARDS[z.kind].deadly) {
        const front = this.zoneFront(z);
        z.scenery = z.scenery.filter((o) => {
          if (Math.hypot(o.x - CENTER, o.y - CENTER) < front) return true;
          o.ruinedBy = z.kind;
          return false;
        });
      }
    }
    if (this.shelter && this.isRuined(this.shelter)) {
      const inView = dist(this.shelter, this.player) < CFG.EXPLORE_RANGE; // from afar, only the arrow home goes out
      if (inView) this.log(this.closedAt(this.shelter).kind === 'fire' ? 'Your shelter burns down.' : 'Poison swallows your shelter.');
      this.removeShelter();
    }
  },

  // Nobody announces a closing. If you're near, you hear it build and see birds break from the rim, away from it.
  showSigns(z) {
    const p = this.player, now = this.time.now;
    const near = now >= (z.signAt || 0) && this.zoneNear(z, p, CFG.CLOSE_SIGNS_RANGE);
    if (!near) return;
    z.signAt = now + 1700;
    const here = this.isInZone(p, z);
    if (z.kind === 'brindles') this.laughFrom(this.insideOf(z, near, 120)); else if (z.kind === 'frost') SFX.ice(here ? 0.3 : 0.15); else SFX.rumble(here ? 0.5 : 0.25);
    if (z.stage !== 'signs') return;
    this.view.birdsScattered(near);
    this.stir('bolt');
  },

  // Fire hurts at once. Poison builds up the longer you breathe it, so a short dash is survivable.
  updateHazard(t, dt) {
    const z = this.hazardAt(t);
    t.fumes = Math.max(0, t.fumes + (z && z.kind === 'poison' ? dt : -dt));
    if (!z) return;
    this.harm(t, (z.kind === 'fire' ? CFG.FIRE_DPS * this.burn(t) : CFG.POISON_DPS + CFG.POISON_RAMP * t.fumes) * dt, z.kind, HAZARDS[z.kind].cause);
  },

  hurtAnimal(a, dt) {
    const z = this.hazardAt(a);
    if (!z) return;
    a.hp -= (z.kind === 'fire' ? CFG.FIRE_DPS : CFG.POISON_DPS) * dt;
    if (a.hp <= 0) this.killAnimal(a);
  },

  // ----- keeping rivals and animals out of it -----
  // Where to run if this ground is deadly or soon will be. Animals know first; some rivals cut it fine.
  escapeFrom(who) {
    const z = this.doomedAt(who);
    if (!z || (!who.isAnimal && this.braves(who, z))) return null;
    const nerve = who.isAnimal ? 1 : 0.35 + ((who.index * 0.37) % 0.6);
    if (this.zoneAge(z) < -nerve * CFG.CLOSE_SIGNS) return null;
    if (z.passing) return this.wayOut(who, z);
    const a = Math.atan2(who.y - CENTER, who.x - CENTER), r = z.inner - 70;
    return { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r };
  },
  // Does this rival choose to be on ground that is only dangerous? The bold follow whoever they're after, an ally follows you,
  // and some go in for what lies there (`dare` in js/choices.js). Nobody goes into the frost without a cloak.
  braves(t, z) {
    if (HAZARDS[z.kind].deadly || !this.canBear(t, z)) return false;
    if (this.isAlly(t)) return this.isInZone(this.player, z);
    return t.choice === 'dare' || [t.aggro, t.target].some((foe) => foe && !foe.isAnimal && this.isInZone(foe, z) && this.followsIn(t, z));
  },
  canBear(t, z) { return !HAZARDS[z.kind].cold || t.cloak; },
  followsIn(t, z) { return this.canBear(t, z) && t.hp > CFG.DARE_HEALTH && (HAZARDS[z.kind].cold || t.nature.bold >= CFG.DARE_BOLD); },
  // Would going after someone take t onto ground they won't set foot on?
  wontFollow(t, foe) {
    const z = this.takenAt(foe);
    return !!z && (!!HAZARDS[z.kind].deadly || !this.canBear(t, z) || (this.takenAt(t) !== z && !this.followsIn(t, z)));
  },
  // Turn aside rather than walk into fire or poison.
  skirtHazard(who, ang) {
    const clear = (a) => !this.hazardAt({ x: who.x + Math.cos(a) * 50, y: who.y + Math.sin(a) * 50 });
    if (clear(ang) || this.hazardAt(who)) return ang;
    const turn = [0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, Math.PI].find((off) => clear(ang + off));
    return ang + (turn || 0);
  },

  // ----- for the HUD -----
  // What the player feels where they stand: the haze as a zone nears closing, then the fire or poison itself.
  hazardFelt() {
    const here = this.hazardAt(this.player);
    if (here) return { kind: here.kind, burning: true, strength: 1, text: here.kind === 'fire' ? 'You are in the fire. Get out!' : 'You are breathing poison. Get out!' };
    const p = this.player, z = this.doomedAt(p);
    if (!z || HAZARDS[z.kind].trodden) return null;
    if (this.inFrost(p)) return { kind: z.kind, burning: false, strength: 0.4 + p.chill / CFG.CHILL_MAX, text: p.chill > CFG.CHILL_GRACE ? 'The cold is getting into your bones. Find a fire, or get out!' : '' };
    return { kind: z.kind, burning: false, strength: clamp(1 + this.zoneAge(z) / CFG.CLOSE_SIGNS, 0, 1), text: '' };
  },
};
