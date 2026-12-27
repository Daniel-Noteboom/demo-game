// Wild animals: rabbits (food), boars (charge when startled or hurt), wolves (hunt in packs, bolder at dusk).
// Mixed into GameScene so animals share the arena's combat and helpers.
const AnimalMixin = {
  setupAnimals(saved) {
    this.animals = [];
    this.pounceG = this.add.graphics().setDepth(8);
    this.animalGroup = this.physics.add.group();
    this.physics.add.collider(this.animalGroup, this.obstacles);
    this.physics.add.collider(this.animalGroup, this.contenderGroup);
    this.physics.add.overlap(this.arrowGroup, this.animalGroup, (arrow, a) => this.arrowHit(arrow, a));
    this.wolfPacks = [];
    if (saved) {
      saved.forEach((s) => this.spawnAnimal(s.kind, s.x, s.y, s.pack, s.hp));
      return;
    }
    this.replenishAnimals();
    for (let i = 0; i < ANIMALS.boar.count; i++) { const p = this.wildSpot(); this.spawnAnimal('boar', p.x, p.y); }
    for (let k = 0; k < ANIMALS.wolf.packs; k++) {
      const p = this.wildSpot(900);
      for (let i = 0; i < ANIMALS.wolf.packSize; i++) this.spawnAnimal('wolf', p.x + this.rnd.between(-40, 40), p.y + this.rnd.between(-40, 40), k);
    }
  },

  animalSnapshot() { return this.aliveAnimals().map((a) => ({ kind: a.kind, x: a.x, y: a.y, hp: a.hp, pack: a.pack })); },

  // somewhere away from the Stockpile, not in water or a tree
  wildSpot(minCenter = 520, biome = null) {
    for (let i = 0; i < 300; i++) {
      if (i === 200) biome = null; // it may be all closed
      const x = this.rnd.between(80, CFG.WORLD - 80), y = this.rnd.between(80, CFG.WORLD - 80);
      if (Math.hypot(x - CENTER, y - CENTER) < minCenter || (biome && !this.isIn({ x, y }, biome))) continue;
      if (this.inPond(x, y, 1.6) || this.hazardAt({ x, y })) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 40)) continue;
      return { x, y };
    }
    return { x: 120, y: 120 };
  },

  spawnAnimal(kind, x, y, pack = null, hp = null) {
    const def = ANIMALS[kind];
    const radius = { rabbit: 6, boar: 11, wolf: 9 }[kind];
    const shadow = this.add.image(x, y + 3, 'shadow').setDepth(9).setScale(kind === 'rabbit' ? 0.5 : kind === 'boar' ? 1.1 : 0.95);
    const a = this.physics.add.sprite(x, y, `an_${kind}`, 'w0').setDepth(10);
    this.animalGroup.add(a);
    a.setOrigin(ANIM_FRAME.CX / ANIM_FRAME.W, ANIM_FRAME.CY / ANIM_FRAME.H).setScale(1 / RES);
    a.body.setCircle(radius * RES, (ANIM_FRAME.CX - radius) * RES, (ANIM_FRAME.CY - radius) * RES);
    a.setCollideWorldBounds(true);
    a.setRotation(this.rnd.realInRange(0, Math.PI * 2));
    Object.assign(a, {
      isAnimal: true, kind, def, alive: true, hp: hp ?? def.hp, shadow, pack,
      mode: 'wander', dest: null, target: null, aggro: null, aggroUntil: 0, thinkAt: 0, lastAttack: -9999,
      wounds: this.freshWounds(), idleUntil: 0, knockUntil: 0, attackingUntil: 0, calmUntil: 0, crouchUntil: 0,
    });
    if (pack !== null && kind === 'wolf') {
      this.wolfPacks[pack] = this.wolfPacks[pack] || { members: [], target: null, until: 0, restUntil: 0, scaredUntil: 0 };
      this.wolfPacks[pack].members.push(a);
    }
    this.animals.push(a);
    return a;
  },

  aliveAnimals() { return this.animals.filter((a) => a.alive); },

  // contenders an animal can notice; shelters and canopies hide you
  animalSees(a, t, range) {
    if (t.up || this.wallBetween(a, t)) return false;
    let r = range * this.clearness();
    if (t.concealed) r *= 0.3;
    else if (t.hidden || t.sneaking) r *= 0.6;
    if (t.sheltered) r *= 0.25;
    return dist(a, t) <= r;
  },

  thinkAnimal(a) {
    const now = this.time.now;
    const def = a.def;
    const dusk = this.isDusk();
    if (a.aggro && (!a.aggro.alive || a.aggro.up || now > a.aggroUntil)) a.aggro = null;
    const exit = this.escapeFrom(a);
    if (exit) return this.setMode(a, 'evacuate', null, exit);

    if (a.kind === 'rabbit') {
      const threat = this.nearest(this.aliveContenders().filter((t) => this.animalSees(a, t, def.sight)), a);
      if (threat || a.aggro) return this.setMode(a, 'flee', threat || a.aggro);
    } else if (a.kind === 'boar') {
      if (a.aggro) return this.setMode(a, 'charge', a.aggro);
      const close = now > a.calmUntil && this.nearest(this.aliveContenders().filter((t) => this.animalSees(a, t, def.sight)), a);
      if (close) { a.aggro = close; a.aggroUntil = now + 4000; a.calmUntil = now + 14000; return this.setMode(a, 'charge', close); }
    } else if (a.kind === 'wolf') {
      const pack = this.wolfPacks[a.pack];
      if (a.hp < 15 || (pack && now < pack.scaredUntil)) return this.setMode(a, 'flee', a.aggro || this.nearest(this.aliveContenders(), a));
      if (a.aggro) return this.setMode(a, 'chase', a.aggro);
      if (pack && pack.target && pack.target.alive && !pack.target.up && now < pack.until && dist(a, pack.target) < 420) return this.setMode(a, 'chase', pack.target);
      const prey = (!pack || now > pack.restUntil) && this.nearest(this.aliveContenders().filter((t) => this.animalSees(a, t, dusk ? def.duskSight : def.sight) && !this.nearFire(t, CFG.FIRE_WOLVES)), a);
      if (prey) {
        if (pack) { pack.target = prey; pack.until = now + 9000; pack.restUntil = now + (dusk ? 22000 : 40000); } // one chase, then they lose interest
        if (prey.isPlayer && now > (this.wolfWarnAt || 0)) { this.wolfWarnAt = now + 20000; this.log('A howl, close by.'); SFX.howl(); }
        return this.setMode(a, 'chase', prey);
      }
      // followers trail the pack leader
      const leader = pack && pack.members.find((m) => m.alive);
      if (leader && leader !== a) {
        const i = pack.members.indexOf(a);
        a.mode = 'follow';
        a.dest = { x: leader.x + Math.cos(i * 2.1) * 36, y: leader.y + Math.sin(i * 2.1) * 36 };
        return;
      }
    }
    // wander and graze, with pauses
    if (a.mode !== 'wander' || !a.dest || dist(a, a.dest) < 20) {
      a.mode = 'wander';
      a.idleUntil = now + this.rnd.between(800, 3500);
      const r = a.kind === 'wolf' ? 400 : 180;
      a.dest = { x: clamp(a.x + this.rnd.between(-r, r), 60, CFG.WORLD - 60), y: clamp(a.y + this.rnd.between(-r, r), 60, CFG.WORLD - 60) };
      const bush = a.kind === 'rabbit' && this.rnd.frac() < 0.6 && this.nearest(this.bushes.filter((b) => !b.nightlock && !this.doomedAt(b)), a, 400);
      if (bush) a.dest = { x: bush.x + this.rnd.between(-20, 20), y: bush.y + this.rnd.between(-20, 20) };
      if (a.kind === 'wolf' && dusk && !this.isIn(a, 'meadow')) a.dest = this.wildSpot(520, 'meadow');
      if (this.inPond(a.dest.x, a.dest.y, 1.2)) a.dest = { x: a.x, y: a.y };
    }
  },

  updateAnimal(a) {
    const now = this.time.now;
    const def = a.def;
    if (now >= a.thinkAt) { this.thinkAnimal(a); a.thinkAt = now + 280; }

    let tx = a.x, ty = a.y, speed = def.speed;
    if (a.mode === 'flee' && a.target) {
      const ang = Phaser.Math.Angle.Between(a.target.x, a.target.y, a.x, a.y);
      tx = a.x + Math.cos(ang) * 150; ty = a.y + Math.sin(ang) * 150;
      speed = def.flee || def.chase || def.charge || def.speed * 1.6;
    } else if ((a.mode === 'charge' || a.mode === 'chase') && a.target) {
      tx = a.target.x; ty = a.target.y;
      speed = a.mode === 'charge' ? def.charge : def.chase;
      const d = dist(a, a.target);
      if (d < def.pounce.from && !a.crouchUntil && now - a.lastAttack > def.cooldown && !this.isStaggered(a) && !a.target.up) {
        a.crouchUntil = now + def.pounce.crouch;
        a.setRotation(Phaser.Math.Angle.Between(a.x, a.y, a.target.x, a.target.y)); // the line is set now, so stepping off it works
      }
    } else if (a.dest && !(a.mode === 'wander' && now < a.idleUntil)) {
      tx = a.dest.x; ty = a.dest.y;
      if (a.mode === 'follow') speed = def.speed * 1.2;
      if (a.mode === 'evacuate') speed = def.flee || def.chase || def.charge;
    }

    if (this.pouncing(a)) this.updatePounce(a);
    else if (now >= a.knockUntil) {
      const want = Math.hypot(tx - a.x, ty - a.y) > 6;
      if (want) {
        let ang = Phaser.Math.Angle.Between(a.x, a.y, tx, ty);
        if (a.blockedUntil && now < a.blockedUntil) ang += a.detour;
        ang = this.skirtHazard(a, ang);
        const s = speed * this.groundScale(a.x, a.y) * this.woundPace(a);
        a.setVelocity(Math.cos(ang) * s, Math.sin(ang) * s);
        a.setRotation(Phaser.Math.Angle.RotateTo(a.rotation, ang, 0.18));
        if ((!a.body.blocked.none || !a.body.touching.none) && !(a.blockedUntil && now < a.blockedUntil)) { a.blockedUntil = now + 600; a.detour = this.rnd.frac() < 0.5 ? 1.4 : -1.4; }
      } else a.setVelocity(0, 0);
    }

    if (this.isHeld(a)) a.setVelocity(0, 0);
    a.shadow.setPosition(a.x + 2, a.y + 3);
    if (now >= a.attackingUntil) {
      const v = a.body.velocity.length();
      if (v > 12) { a.anims.play(`an_${a.kind}_walk`, true); a.anims.timeScale = clamp(v / (def.speed * 1.3), 0.6, 2); }
      else { a.anims.stop(); a.setFrame('w0'); }
    }
  },

  // Boars and wolves crouch, then go in a straight line for whoever is on it.
  pouncing(a) { return !!a.crouchUntil; },
  updatePounce(a) {
    const now = this.time.now, { pounce } = a.def, away = now - a.crouchUntil, held = this.isStaggered(a) || this.isHeld(a) || now < a.knockUntil;
    if (held || away > pounce.ms) { Object.assign(a, { crouchUntil: 0, lastAttack: now }); return; }
    if (away < 0) return a.setVelocity(0, 0);
    a.setVelocity(Math.cos(a.rotation) * pounce.speed, Math.sin(a.rotation) * pounce.speed);
    const t = this.nearest(this.aliveContenders().filter((o) => !o.up), a, pounce.reach);
    if (!t) return;
    Object.assign(a, { crouchUntil: 0, lastAttack: now, attackingUntil: now + 260 });
    a.anims.play(`an_${a.kind}_attack`);
    if (!this.pullsUp(t)) this.damage(t, a.def.damage, a, pounce.knock, { def: a.def, reach: dist(a, t), angle: a.rotation });
    if (pounce.recoil) { a.knockUntil = now + 500; a.setVelocity(-Math.cos(a.rotation) * 120, -Math.sin(a.rotation) * 120); }
  },
  // the ground they're about to cross
  drawPounces() {
    const g = this.pounceG.clear(), now = this.time.now;
    this.aliveAnimals().filter((a) => a.crouchUntil > now).forEach((a) => {
      const { pounce } = a.def, length = (pounce.speed * pounce.ms) / 1000, part = 1 - (a.crouchUntil - now) / pounce.crouch;
      const line = (to, alpha) => g.lineStyle(pounce.reach, 0xff5a4f, alpha).lineBetween(a.x, a.y, a.x + Math.cos(a.rotation) * to, a.y + Math.sin(a.rotation) * to);
      line(length, 0.12);
      line(length * part, 0.2);
    });
  },

  damageAnimal(a, amount, src, knock) {
    a.hp -= amount;
    this.freeFromSnare(a);
    a.setTint(0xff8080);
    this.time.delayedCall(130, () => a.active && a.clearTint());
    if (src) {
      const ang = Phaser.Math.Angle.Between(src.x, src.y, a.x, a.y);
      a.setVelocity(Math.cos(ang) * knock, Math.sin(ang) * knock);
      a.knockUntil = this.time.now + 140;
      this.hitFx.explode(6, (a.x + src.x) / 2, (a.y + src.y) / 2);
      if (dist(a, this.player) < 450) SFX.hit();
      a.aggro = src;
      a.aggroUntil = this.time.now + 10000;
      if (a.kind === 'wolf' && this.wolfPacks[a.pack]) { this.wolfPacks[a.pack].target = src; this.wolfPacks[a.pack].until = this.time.now + 12000; }
    }
    if (a.hp <= 0) this.killAnimal(a, src);
  },

  killAnimal(a, src) {
    a.alive = false;
    a.body.enable = false;
    a.anims.stop();
    this.puffFx.explode(10, a.x, a.y);
    this.tweens.add({ targets: [a, a.shadow], alpha: 0, duration: 600, onComplete: () => { a.setVisible(false); a.shadow.setVisible(false); } });
    const pack = a.kind === 'wolf' && this.wolfPacks[a.pack];
    if (pack) { // killing one drives the others off
      const now = this.time.now;
      Object.assign(pack, { target: null, scaredUntil: now + 7000, restUntil: now + 30000 });
      pack.members.forEach((m) => { m.aggro = null; });
    }
    for (let i = 0; i < a.def.meat; i++) this.addItem('meat', a.x + this.rnd.between(-10, 10), a.y + this.rnd.between(-10, 10));
    if (a.def.hide) this.addItem('hide', a.x + 12, a.y + 12);
    if (src && !src.isAnimal && a.kind !== 'rabbit') this.pleaseCrowd(src, CFG.FAVOR.beast);
    if (src && src.isPlayer) this.log(`You bring down a ${a.def.label.toLowerCase()}. It leaves ${a.def.meat > 1 ? 'meat' : 'a cut of meat'}${a.def.hide ? ' and a hide' : ''}.`);
  },

  // a few rabbits come back each dawn
  replenishAnimals() {
    const rabbits = this.aliveAnimals().filter((a) => a.kind === 'rabbit').length;
    for (let i = rabbits; i < ANIMALS.rabbit.count; i++) { const p = this.wildSpot(520, i % 2 ? 'meadow' : null); // half live in the meadow
      this.spawnAnimal('rabbit', p.x, p.y); }
  },
};
