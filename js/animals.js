// Wild animals: rabbits (food), boars (charge when startled or hurt), wolves (hunt in packs, bolder at dusk). Brindles have their own rules (js/brindles.js).
// Mixed into GameScene so animals share the arena's combat and helpers.

// What each kind does about whoever it notices, as [mode, whom], or nothing if it has no reason to stop wandering. Brindles are in js/brindles.js.
const INSTINCTS = {
  rabbit(s, a) {
    const threat = s.nearest(s.aliveTributes().filter((t) => s.animalSees(a, t, a.def.sight)), a) || a.aggro;
    return threat && ['flee', threat];
  },
  boar(s, a) {
    if (a.aggro) return ['charge', a.aggro];
    const near = s.time.now > a.calmUntil && s.nearest(s.aliveTributes().filter((t) => s.animalSees(a, t, a.def.warns)), a);
    return near && ['warn', near];
  },
  wolf(s, a) {
    const { now } = s.time, dusk = s.isDusk(), pack = s.wolfPacks[a.pack];
    if (a.hp < 15 || (pack && now < pack.scaredUntil)) return ['flee', a.aggro || s.nearest(s.aliveTributes(), a)];
    if (a.aggro) return ['chase', a.aggro];
    if (pack && pack.target && pack.target.alive && !s.beyondReach(a, pack.target) && now < pack.until && dist(a, pack.target) < 420) return ['chase', pack.target];
    const prey = (!pack || now > pack.restUntil) && !s.isStorming() && s.nearest(s.aliveTributes().filter((t) => s.animalSees(a, t, dusk ? a.def.duskSight : a.def.sight) && !s.nearFire(t, CFG.FIRE_WOLVES)), a);
    if (prey) {
      if (pack) { pack.target = prey; pack.until = now + 9000; pack.restUntil = now + (dusk ? 22000 : 40000); } // one chase, then they lose interest
      if (prey.isPlayer && now > (s.wolfWarnAt || 0)) { s.wolfWarnAt = now + 20000; s.log('A howl, close by.'); SFX.howl(); }
      return ['chase', prey];
    }
    // followers trail the pack leader
    const leader = pack && pack.members.find((m) => m.alive), i = pack && pack.members.indexOf(a);
    return leader && leader !== a && ['follow', { x: leader.x + Math.cos(i * 2.1) * 36, y: leader.y + Math.sin(i * 2.1) * 36 }];
  },
};

const AnimalMixin = {
  setupAnimals(saved) {
    this.animals = [];
    this.animalGroup = this.physics.add.group();
    this.physics.add.collider(this.animalGroup, this.obstacles, null, (a, solid) => !(a.leap && solid.low));
    this.physics.add.collider(this.animalGroup, this.tributeGroup, null, (a, b) => this.jostle(a, b));
    this.physics.add.overlap(this.arrowGroup, this.animalGroup, (arrow, a) => this.arrowHit(arrow, a));
    this.wolfPacks = [];
    if (saved) {
      saved.forEach((s) => { this.spawnAnimal(s.kind, s.x, s.y, s.pack, s.hp).keeps = this.zones[s.keeps] || null; });
      return;
    }
    this.replenishAnimals();
    for (let i = 0; i < ANIMALS.boar.count; i++) { const p = this.wildSpot(); this.spawnAnimal('boar', p.x, p.y); }
    for (let k = 0; k < ANIMALS.wolf.packs; k++) {
      const p = this.wildSpot(900);
      for (let i = 0; i < ANIMALS.wolf.packSize; i++) this.spawnAnimal('wolf', p.x + this.rnd.between(-40, 40), p.y + this.rnd.between(-40, 40), k);
    }
  },

  animalSnapshot() { return this.aliveAnimals().map((a) => ({ kind: a.kind, x: a.x, y: a.y, hp: a.hp, pack: a.pack, keeps: a.keeps ? this.zones.indexOf(a.keeps) : undefined })); },

  // somewhere away from the Cornucopia, not in water or a tree. trait = one of a land's, in BIOMES, that it should have
  wildSpot(minCenter = 520, trait = null) {
    for (let i = 0; i < 300; i++) {
      if (i === 200) trait = null; // it may be all closed
      const x = this.rnd.between(80, CFG.WORLD - 80), y = this.rnd.between(80, CFG.WORLD - 80);
      if (Math.hypot(x - CENTER, y - CENTER) < minCenter || (trait && !this.landAt({ x, y })[trait])) continue;
      if (this.inPond(x, y, 1.6) || this.onRock({ x, y }) || this.takenAt({ x, y })) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 40)) continue;
      return { x, y };
    }
    return { x: 120, y: 120 };
  },

  spawnAnimal(kind, x, y, pack = null, hp = null) {
    const def = ANIMALS[kind];
    const a = this.addBody(this.animalGroup, x, y, def.radius);
    a.setCollideWorldBounds(true).setRotation(this.rnd.realInRange(0, Math.PI * 2));
    Object.assign(a, {
      isAnimal: true, kind, def, alive: true, hp: hp ?? def.hp, pack,
      mode: 'wander', dest: null, target: null, aggro: null, aggroUntil: 0, thinkAt: 0, lastAttack: -9999,
      wounds: this.freshWounds(), idleUntil: 0, knockUntil: 0, attackingUntil: 0, calmUntil: 0, crouchUntil: 0, keeps: null,
    });
    if (pack !== null && kind === 'wolf') {
      this.wolfPacks[pack] = this.wolfPacks[pack] || { members: [], target: null, until: 0, restUntil: 0, scaredUntil: 0 };
      this.wolfPacks[pack].members.push(a);
    }
    this.animals.push(a);
    return a;
  },

  aliveAnimals() { return this.animals.filter((a) => a.alive); },
  isHarmless(t) { return !!t.isAnimal && !!t.def.harmless; },

  // tributes an animal can notice; shelters and canopies hide you
  animalSees(a, t, range) {
    if (this.beyondReach(a, t) || this.wallBetween(a, t)) return false;
    return dist(a, t) <= range * this.showing(t);
  },

  // How plain to an animal's senses someone is: 1 out in the open.
  showing(t) { return this.clearness() * (t.concealed ? 0.3 : t.hidden || t.sneaking || this.isFlat(t) ? 0.6 : 1) * (t.sheltered ? 0.25 : 1); },

  thinkAnimal(a) {
    if (a.keeps) return this.thinkBrindle(a);
    const now = this.time.now;
    if (a.aggro && (!a.aggro.alive || this.beyondReach(a, a.aggro) || now > a.aggroUntil)) a.aggro = null;
    const exit = this.escapeFrom(a);
    if (exit) return this.setMode(a, 'evacuate', null, exit);

    const [mode, target] = INSTINCTS[a.kind]?.(this, a) || [];
    if (mode === 'follow') return Object.assign(a, { mode, dest: target });
    if (mode === 'warn') return this.faceDown(a, target);
    if (mode) return this.setMode(a, mode, target);
    // wander and graze, with pauses, and out of the wind once it gets up
    if (this.weather('wind') > 0.6) {
      if (a.mode !== 'shelter') Object.assign(a, { mode: 'shelter', dest: this.nearest(this.standingGrass(), a, 400) || { x: a.x, y: a.y } });
      return;
    }
    if (a.mode !== 'wander' || !a.dest || dist(a, a.dest) < 20) {
      a.mode = 'wander';
      a.idleUntil = now + this.rnd.between(800, 3500);
      const r = a.def.roams || 180;
      a.dest = { x: clamp(a.x + this.rnd.between(-r, r), 60, CFG.WORLD - 60), y: clamp(a.y + this.rnd.between(-r, r), 60, CFG.WORLD - 60) };
      const bush = a.def.browses && this.rnd.frac() < 0.6 && this.nearest(this.bushes.filter((b) => !b.nightlock && !this.doomedAt(b)), a, 400);
      if (bush) a.dest = { x: bush.x + this.rnd.between(-20, 20), y: bush.y + this.rnd.between(-20, 20) };
      if (a.kind === 'wolf' && this.isDusk() && !this.landAt(a).grazing) a.dest = this.wildSpot(520, 'grazing');
      if (this.inPond(a.dest.x, a.dest.y, 1.2) || this.onRock(a.dest)) a.dest = { x: a.x, y: a.y };
    }
  },

  // A boar snorts and paws the ground at whoever comes near. Back away and it settles. Come closer or run, and it charges.
  faceDown(a, t) {
    const now = this.time.now;
    if (a.mode !== 'warn' || a.target !== t) {
      a.warnedAt = now;
      if (dist(a, this.player) < CFG.SNORT_HEARD) SFX.snort(1 - dist(a, this.player) / CFG.SNORT_HEARD);
      if (t.isPlayer) this.explain('boar', 'The boar snorts and paws the ground. Back away slowly and it will settle. Run or come closer and it charges.');
      return this.setMode(a, 'warn', t);
    }
    if (now < a.warnedAt + a.def.warning || !(t.running || this.animalSees(a, t, a.def.sight))) return;
    Object.assign(a, { aggro: t, aggroUntil: now + 4000, calmUntil: now + 14000 });
    this.setMode(a, 'charge', t);
  },

  updateAnimal(a) {
    const now = this.time.now;
    const def = a.def;
    if (now >= a.thinkAt) { this.thinkAnimal(a); a.thinkAt = now + 280; }

    let tx = a.x, ty = a.y, speed = def.speed;
    const flame = this.flameBy(a);
    if (flame) ({ x: tx, y: ty, speed } = this.keepBack(a, flame));
    else if (a.mode === 'flee' && a.target) {
      const ang = Phaser.Math.Angle.Between(a.target.x, a.target.y, a.x, a.y);
      tx = a.x + Math.cos(ang) * 150; ty = a.y + Math.sin(ang) * 150;
      speed = def.flee || def.chase || def.charge || def.speed * 1.6;
    } else if ((a.mode === 'charge' || a.mode === 'chase') && a.target) {
      tx = a.target.x; ty = a.target.y;
      speed = a.mode === 'charge' ? def.charge : def.chase;
      const d = dist(a, a.target);
      if (d < def.pounce.from && !a.crouchUntil && now - a.lastAttack > def.cooldown && !this.isStaggered(a) && !this.beyondReach(a, a.target) && !a.leap && !this.hurdleBetween(a, a.target)) {
        a.crouchUntil = now + def.pounce.crouch;
        a.setRotation(Phaser.Math.Angle.Between(a.x, a.y, a.target.x, a.target.y)); // the line is set now, so stepping off it works
      }
    } else if (a.mode === 'warn') a.setRotation(Phaser.Math.Angle.RotateTo(a.rotation, Phaser.Math.Angle.Between(a.x, a.y, a.target.x, a.target.y), 0.12));
    else if (a.dest && !(a.mode === 'wander' && now < a.idleUntil)) {
      tx = a.dest.x; ty = a.dest.y;
      if (a.mode === 'follow' || a.mode === 'pace') speed = def.speed * 1.2;
      if (a.mode === 'evacuate') speed = def.flee || def.chase || def.charge;
    }

    if (this.wolfInAir(a)) return;
    if (this.pouncing(a)) this.updatePounce(a);
    else if (now >= a.knockUntil) {
      const want = Math.hypot(tx - a.x, ty - a.y) > 6;
      const row = this.hurdleBetween(a, { x: tx, y: ty });
      if (row && (!def.jumps || this.isLame(a))) ({ x: tx, y: ty } = this.roundHurdle(row, a, { x: tx, y: ty }));
      ({ x: tx, y: ty } = this.roundCave(a, { x: tx, y: ty }));
      if (want) {
        let ang = Phaser.Math.Angle.Between(a.x, a.y, tx, ty);
        if (a.blockedUntil && now < a.blockedUntil) ang += a.detour;
        if (['chase', 'charge'].includes(a.mode)) ang = this.skirtRiver(a, ang);
        ang = this.skirtHazard(a, ang);
        if (this.wolfJumps(a, ang, row)) return;
        const s = speed * this.groundScale(a) * this.woundPace(a);
        a.setVelocity(Math.cos(ang) * s, Math.sin(ang) * s);
        a.setRotation(Phaser.Math.Angle.RotateTo(a.rotation, ang, 0.18));
        if ((!a.body.blocked.none || !a.body.touching.none) && !(a.blockedUntil && now < a.blockedUntil)) { a.blockedUntil = now + 600; a.detour = this.rnd.frac() < 0.5 ? 1.4 : -1.4; }
      } else a.setVelocity(0, 0);
    }

    if (this.isHeld(a)) a.setVelocity(0, 0);
  },

  // Boars and wolves crouch, then go in a straight line for whoever is on it.
  pouncing(a) { return !!a.crouchUntil; },
  updatePounce(a) {
    const now = this.time.now, { pounce } = a.def, away = now - a.crouchUntil, held = this.isStaggered(a) || this.isHeld(a) || now < a.knockUntil;
    if (held || away > pounce.ms) { Object.assign(a, { crouchUntil: 0, lastAttack: now }); return; }
    if (away < 0) return a.setVelocity(0, 0);
    a.setVelocity(Math.cos(a.rotation) * pounce.speed, Math.sin(a.rotation) * pounce.speed);
    const t = this.nearest(this.aliveTributes().filter((o) => !this.beyondReach(a, o)), a, pounce.reach);
    if (!t) return;
    Object.assign(a, { crouchUntil: 0, lastAttack: now, attackingUntil: now + 260 });
    this.view.pounced(a);
    if (!this.pullsUp(t)) this.damage(t, a.def.damage, a, pounce.knock, { def: a.def, reach: dist(a, t), angle: a.rotation });
    if (pounce.recoil) { a.knockUntil = now + 500; a.setVelocity(-Math.cos(a.rotation) * 120, -Math.sin(a.rotation) * 120); }
  },
  damageAnimal(a, amount, src, knock) {
    a.hp -= amount;
    this.freeFromSnare(a);
    this.view.struck(a, src);
    if (src) {
      const ang = Phaser.Math.Angle.Between(src.x, src.y, a.x, a.y);
      a.setVelocity(Math.cos(ang) * knock, Math.sin(ang) * knock);
      a.knockUntil = this.time.now + 140;
      this.soundAt(a, src.isPlayer && this.stats(src).blunt ? SFX.thud : SFX.hit);
      a.aggro = src;
      a.aggroUntil = this.time.now + 10000;
      if (a.kind === 'wolf' && this.wolfPacks[a.pack]) { this.wolfPacks[a.pack].target = src; this.wolfPacks[a.pack].until = this.time.now + 12000; }
    }
    if (a.hp <= 0) this.killAnimal(a, src);
  },

  killAnimal(a, src) {
    a.alive = false;
    a.body.enable = false;
    this.view.died(a);
    const pack = a.kind === 'wolf' && this.wolfPacks[a.pack];
    if (pack) { // killing one drives the others off
      const now = this.time.now;
      Object.assign(pack, { target: null, scaredUntil: now + 7000, restUntil: now + 30000 });
      pack.members.forEach((m) => { m.aggro = null; });
    }
    for (let i = 0; i < a.def.meat; i++) this.addItem('meat', a.x + this.rnd.between(-10, 10), a.y + this.rnd.between(-10, 10));
    if (a.def.hide) this.addItem('hide', a.x + 12, a.y + 12);
    if (src && !src.isAnimal && !a.def.harmless && !a.keeps) this.pleaseCrowd(src, 'beast');
    if (src && src.isPlayer) this.log(`You bring down a ${a.def.label.toLowerCase()}. It leaves ${a.def.meat > 1 ? 'meat' : 'a cut of meat'}${a.def.hide ? ' and a hide' : ''}.`);
  },

  // a few rabbits come back each dawn
  replenishAnimals() {
    const rabbits = this.aliveAnimals().filter((a) => a.kind === 'rabbit').length;
    for (let i = rabbits; i < plenty(ANIMALS.rabbit.count); i++) { const p = this.wildSpot(520, i % 2 ? 'grazing' : null); // half live where there is grazing
      this.spawnAnimal('rabbit', p.x, p.y); }
  },
};
