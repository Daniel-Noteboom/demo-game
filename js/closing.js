// The arena closes in, a zone at a time, with fire and poison.
// Five wedges (one per pond), each split into an outer and an inner zone. In each, the outer zone closes first.
// The centre and one inner zone, with the last pond, stay open. js/show.js decides when, and near whom.
// A zone's state follows from when it started closing (`at`, null while it's open) and the clock.
// Mixed into GameScene.
const WEDGES = ['east', 'south', 'south-west', 'north-west', 'north'];
const WEDGE_ANGLE = (Math.PI * 2) / WEDGES.length;
// Which wedge a point is in, by its bearing from the centre.
const wedgeOf = ({ x, y }) => (Math.round(Math.atan2(y - CENTER, x - CENTER) / WEDGE_ANGLE) + WEDGES.length) % WEDGES.length;
const HAZARDS = {
  fire: { label: 'Fire', cause: 'burned in the fire', ground: 0x1c0d07, groundAlpha: 0.62, edge: 0xff7a2f, scenery: 0x40342d, text: '#ff8a4a' },
  poison: { label: 'Poison', cause: 'choked by poison', ground: 0x5b2a80, groundAlpha: 0.42, edge: 0xb06ae0, scenery: 0x9a7fb0, text: '#d6a2f7' },
};

const ClosingMixin = {
  setupClosing(saved) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-closing`]);
    const ring = (outer) => WEDGES.map((name, wedge) => ({
      wedge, outer, name: `${outer ? 'far ' : ''}${name}`,
      inner: outer ? CFG.CLOSE_MID : CFG.CLOSE_CORE,
      rim: outer ? CFG.WORLD * Math.SQRT1_2 : CFG.CLOSE_MID,
    }));
    const first = rnd.between(0, 1);
    this.zones = [...ring(true), ...ring(false)].map((z, i) => ({ ...z, at: saved ? saved[i] : null, kind: (i + first) % 2 ? 'fire' : 'poison', stage: 'open', scenery: [] }));

    for (const o of [...this.trees, ...this.grass, ...this.bushes, ...this.herbs, this.cave, this.cache]) {
      const zone = this.zoneAt(o);
      if (zone) zone.scenery.push(o);
    }

    this.groundG = this.add.graphics().setDepth(2.5); // scorched earth, under everyone's feet
    this.fogG = this.add.graphics().setDepth(23); // poison hangs over the treetops
    const drift = (key, config) => this.add.particles(0, 0, key, { emitting: false, ...config });
    this.hazardFx = {
      fire: drift('flame', { speedY: { min: -70, max: -30 }, speedX: { min: -10, max: 10 }, lifespan: { min: 450, max: 900 }, scale: { start: 1.1, end: 0.2 }, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD' }).setDepth(22),
      poison: drift('fog', { speed: { min: 4, max: 16 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.7, end: 1.5 }, alpha: { start: 0.4, end: 0 }, tint: 0xc98bf0 }).setDepth(24),
      smoke: drift('fog', { speedY: { min: -26, max: -10 }, speedX: { min: 4, max: 18 }, lifespan: { min: 1800, max: 3000 }, scale: { start: 0.4, end: 1.2 }, alpha: { start: 0.6, end: 0 }, tint: 0x8a837c }).setDepth(24),
    };
  },

  closingSnapshot() { return this.zones.map((z) => z.at); },

  // ----- where and when -----
  // Seconds of daylight since the Games began. It stands still at night.
  clock() { return (this.day - 1) * CFG.DAY_SECONDS + Math.min(this.elapsed, CFG.DAY_SECONDS); },
  // The signs start now, and the fire or poison follows.
  closeZone(z) { z.at = this.clock() + CFG.CLOSE_SIGNS * CFG.DAY_SECONDS; },
  // The nearest ground to someone that can close: far zones before the near ones behind them, and never the last near one.
  zoneToClose(near) {
    const spent = (z) => z.at !== null, sweep = CFG.CLOSE_SWEEP * CFG.DAY_SECONDS;
    const inner = this.zones.filter((z) => !z.outer && !spent(z)), outer = this.zones.filter((z) => z.outer);
    const ready = [...outer.filter((z) => !spent(z)), ...(inner.length > 1 ? inner.filter((z) => this.zoneAge(outer[z.wedge]) > sweep) : [])];
    if (ready.includes(this.zoneAt(near))) return this.zoneAt(near);
    const middle = (z) => { const r = (z.inner + CFG.CLOSE_MID + (z.outer ? 300 : 0)) / 2, a = z.wedge * WEDGE_ANGLE; return { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }; };
    return ready.reduce((a, b) => (!a || dist(middle(b), near) < dist(middle(a), near) ? b : a), null);
  },
  // Seconds since the zone started closing; negative means still to come.
  zoneAge(z) { return z.at === null ? -Infinity : this.clock() - z.at; },
  // Fire and poison sweep in from the rim. Beyond this distance from the centre, the zone is deadly.
  zoneFront(z) {
    const swept = clamp(this.zoneAge(z) / (CFG.CLOSE_SWEEP * CFG.DAY_SECONDS), 0, 1);
    return z.rim - (z.rim - z.inner) * swept;
  },
  // The zone this point belongs to, whatever state it's in. The centre belongs to none.
  zoneAt({ x, y }) {
    const r = Math.hypot(x - CENTER, y - CENTER);
    if (r < CFG.CLOSE_CORE) return null;
    const wedge = wedgeOf({ x, y });
    return this.zones.find((z) => z.wedge === wedge && z.outer === r >= CFG.CLOSE_MID) || null;
  },
  // The fire or poison at this point right now.
  hazardAt(point) {
    const z = this.zoneAt(point);
    return z && this.zoneAge(z) >= 0 && Math.hypot(point.x - CENTER, point.y - CENTER) >= this.zoneFront(z) ? z : null;
  },
  // The zone at this point if it's closed, closing or about to: no place to be heading.
  doomedAt(point) {
    const z = this.zoneAt(point);
    return z && this.zoneAge(z) >= -CFG.CLOSE_SIGNS * CFG.DAY_SECONDS ? z : null;
  },
  // A point of this zone within r of someone (where they stand, if they're in it), or undefined.
  zoneNear(z, { x, y }, r) {
    const around = Array.from({ length: 8 }, (_, i) => ({ x: x + Math.cos((i * Math.PI) / 4) * r, y: y + Math.sin((i * Math.PI) / 4) * r }));
    return [{ x, y }, ...around].find((at) => this.zoneAt(at) === z);
  },
  // Outline in arena coordinates, from the given distance out to the rim, clipped to the arena's edge.
  zoneOutline(z, from = z.inner) {
    const points = [], steps = 48, start = (z.wedge - 0.5) * WEDGE_ANGLE;
    const arc = (r, i) => {
      const cos = Math.cos(start + (i / steps) * WEDGE_ANGLE), sin = Math.sin(start + (i / steps) * WEDGE_ANGLE);
      const d = Math.min(r, CENTER / Math.max(Math.abs(cos), Math.abs(sin)));
      points.push({ x: CENTER + cos * d, y: CENTER + sin * d });
    };
    for (let i = 0; i <= steps; i++) arc(from, i);
    for (let i = steps; i >= 0; i--) arc(z.rim, i);
    return points;
  },

  // ----- each frame -----
  updateClosing() {
    let moved = false;
    for (const z of this.zones) {
      const age = this.zoneAge(z), hazard = HAZARDS[z.kind];
      const stage = age < -CFG.CLOSE_SIGNS * CFG.DAY_SECONDS ? 'open' : age < 0 ? 'signs' : age < CFG.CLOSE_SWEEP * CFG.DAY_SECONDS ? 'sweeping' : 'closed';
      if (stage !== z.stage) {
        moved = true;
        z.stage = stage;
      }
      if (stage === 'sweeping') moved = true;
      if (stage === 'signs' || stage === 'sweeping') this.showSigns(z);
      if (age >= 0 && z.scenery.length) {
        const front = this.zoneFront(z);
        z.scenery = z.scenery.filter((o) => {
          if (Math.hypot(o.x - CENTER, o.y - CENTER) < front) return true;
          o.sprite.setTint(hazard.scenery);
          return false;
        });
      }
    }
    if (this.shelter && this.hazardAt(this.shelter)) {
      const inView = dist(this.shelter, this.player) < CFG.EXPLORE_RANGE; // from afar, only the arrow home goes out
      if (inView) this.log(this.hazardAt(this.shelter).kind === 'fire' ? 'Your shelter burns down.' : 'Poison swallows your shelter.');
      this.removeShelter();
    }
    if (moved) this.drawZones();
    this.driftHazards();
  },

  drawZones() {
    this.groundG.clear(); this.fogG.clear();
    for (const z of this.zones) {
      const hazard = HAZARDS[z.kind];
      if (z.stage !== 'sweeping' && z.stage !== 'closed') continue;
      const outline = this.zoneOutline(z, this.zoneFront(z));
      (z.kind === 'fire' ? this.groundG : this.fogG).fillStyle(hazard.ground, hazard.groundAlpha).fillPoints(outline, true, true);
      this.groundG.lineStyle(6, hazard.edge, 0.55).strokePoints(outline, true, true);
    }
  },

  // Nobody announces a closing. If you're near, you hear it build and see birds break from the rim, away from it.
  showSigns(z) {
    const p = this.player, now = this.time.now;
    const near = now >= (z.signAt || 0) && this.zoneNear(z, p, CFG.CLOSE_SIGNS_RANGE);
    if (!near) return;
    z.signAt = now + 1700;
    const here = this.zoneAt(p) === z;
    SFX.rumble(here ? 0.5 : 0.25);
    if (z.stage === 'signs') this.scatterBirds(near);
  },
  scatterBirds(near) {
    const inward = Math.atan2(CENTER - near.y, CENTER - near.x);
    for (let i = 0; i < 4; i++) {
      const side = (Math.random() - 0.5) * 420, back = 380 + Math.random() * 120;
      const from = { x: near.x - Math.cos(inward) * back - Math.sin(inward) * side, y: near.y - Math.sin(inward) * back + Math.cos(inward) * side };
      const bird = this.add.image(from.x, from.y, 'bird').setDepth(28).setRotation(inward).setScale(0.8 + Math.random() * 0.4);
      this.tweens.add({ targets: bird, scaleY: bird.scaleY * 0.35, duration: 110 + Math.random() * 40, yoyo: true, repeat: -1 });
      this.tweens.add({ targets: bird, x: from.x + Math.cos(inward) * 1000, y: from.y + Math.sin(inward) * 1000, duration: 2600 + Math.random() * 700, delay: i * 90, onComplete: () => { this.tweens.killTweensOf(bird); bird.destroy(); } });
    }
  },

  // Flames, fog and the first smoke, only where the camera is looking.
  driftHazards() {
    const view = this.cameras.main.worldView;
    for (let i = 0; i < 5; i++) {
      const spot = { x: view.x + Math.random() * view.width, y: view.y + Math.random() * view.height };
      const z = this.doomedAt(spot);
      if (!z) continue;
      const burning = this.hazardAt(spot);
      if (z.kind === 'fire' && burning) this.hazardFx.fire.emitParticleAt(spot.x, spot.y);
      else if (i < 2) this.hazardFx[z.kind === 'fire' ? 'smoke' : 'poison'].emitParticleAt(spot.x, spot.y);
    }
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
    if (!z) return null;
    const nerve = who.isAnimal ? 1 : 0.35 + ((who.index * 0.37) % 0.6);
    if (this.zoneAge(z) < -nerve * CFG.CLOSE_SIGNS * CFG.DAY_SECONDS) return null;
    const a = Math.atan2(who.y - CENTER, who.x - CENTER), r = z.inner - 70;
    return { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r };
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
    const z = this.doomedAt(this.player);
    if (!z) return null;
    return { kind: z.kind, burning: false, strength: clamp(1 + this.zoneAge(z) / (CFG.CLOSE_SIGNS * CFG.DAY_SECONDS), 0, 1), text: '' };
  },
};
