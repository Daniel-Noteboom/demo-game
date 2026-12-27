// How rivals live: what they carry, and the camps they build late in the day. A camp can be found, watched, robbed or taken over.
// Mixed into GameScene.
const CampMixin = {
  setupCamps() {
    this.camps = []; // { x, y, by: [who built it], sprite, shadow, fire: { parts, lit, smoking } | null }
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-goods`]);
    this.contenders.forEach((t) => { t.bag = t.info.type === 'hider' ? [rnd.pick(['bandage', 'snare', 'salve'])] : []; });
  },

  // ----- what they carry -----
  // Rivals keep a few things for later. Returns false if they've no room, or no use for it.
  stow(t, kind) {
    if (t.bag.length >= CFG.BAG_MAX || !BAGGABLE.includes(kind)) return false;
    t.bag.push(kind);
    return true;
  },
  takeFromBag(t, ...kinds) {
    const i = t.bag.findIndex((kind) => kinds.includes(kind));
    return i < 0 ? null : t.bag.splice(i, 1)[0];
  },
  // Eat, drink or patch up from the bag before going to look for anything.
  useBag(t, near) {
    if (t.hunger < 45) { const food = this.takeFromBag(t, ...FOODS); if (food) this.eat(t, food); }
    if (t.thirst < 45 && this.takeFromBag(t, 'water')) this.drinkBottle(t);
    if (!near && !t.aggro && (this.isBleeding(t) || t.hp < 55)) {
      const cure = this.takeFromBag(t, 'salve', 'bandage');
      if (!cure) return;
      this.healWounds(t);
      t.hp = Math.min(100, t.hp + (cure === 'salve' ? CFG.SALVE_HEAL : CFG.BANDAGE_HEAL) * (this.knows(t, 'healing') ? 2 : 1));
    }
  },
  // Something close by worth having, whether they need it yet or not.
  spareSupply(t, items, range) { return t.bag.length < CFG.BAG_MAX && this.nearest(items.filter((i) => BAGGABLE.includes(i.kind) && i.count !== 0), t, range); },

  // ----- making camp -----
  campOf(t) { return this.camps.find((c) => c.by.includes(t)); },
  atCamp(t) { return this.camps.some((c) => c.by.includes(t) && dist(c, t) < 40); },
  isCampTime(t) {
    const pack = this.packOf(t);
    return this.elapsed > CFG.DAY_SECONDS * CFG.CAMP_FROM && !this.isFinale() && !(pack && pack.vanguard);
  },
  // The leader picks a tree and builds; the rest come along and lie down when it's up.
  thinkCamp(t) {
    let camp = this.campOf(t);
    if (camp && this.doomedAt(camp)) { this.breakCamp([t]); camp = null; }
    if (!camp) {
      const pack = this.packOf(t), leader = pack ? this.squad(t)[0] : t;
      if (leader !== t) {
        const theirs = this.campOf(leader);
        if (!theirs) return this.setMode(t, 'follow', null, { x: leader.x + 30, y: leader.y + 20 });
        theirs.by.push(t);
        camp = theirs;
      } else {
        const tree = this.nearest(this.trees.filter((tr) => tr.canopy && !this.doomedAt(tr) && dist(tr, { x: CENTER, y: CENTER }) > CFG.CAMP_CLEAR && !this.camps.some((c) => dist(c, tr) < 260)), t);
        if (tree) this.setMode(t, 'build', null, tree); else this.hide(t);
        return;
      }
    }
    const i = camp.by.indexOf(t);
    this.setMode(t, 'camp', null, { x: camp.x + [0, 24, -22][i % 3], y: camp.y + [4, 14, 16][i % 3] });
    // someone keeps watch if there's anyone to share it with
    const others = camp.by.filter((o) => o.alive && dist(o, camp) < 60), watch = others.length > 1 && others[Math.floor(this.elapsed / CFG.WATCH_SECONDS) % others.length] === t;
    t.asleep = dist(t, t.dest) < 22 && !watch && this.time.now > t.wokenUntil;
  },
  updateBuild(t, dt) {
    if (dist(t, t.dest) > 40) return;
    t.building = (t.building || 0) + dt;
    this.workFx(t, t.dest);
    if (t.building < CFG.AI_BUILD_SECONDS) return;
    const tree = t.dest, a = Phaser.Math.Angle.Between(tree.x, tree.y, t.x, t.y);
    t.building = 0;
    this.pitchCamp(t, { x: tree.x + Math.cos(a) * 48, y: tree.y + Math.sin(a) * 48 });
    Object.assign(t, { mode: 'wander', dest: null, thinkAt: 0 });
  },
  workFx(t, at) { // chopping or knapping, seen and heard only from close by
    t.setRotation(Phaser.Math.Angle.Between(t.x, t.y, at.x, at.y));
    if (this.time.now < (t.knockAt || 0)) return;
    t.knockAt = this.time.now + 700;
    if (dist(t, this.player) < 350) { SFX.chop(); this.chipFx.explode(2, (t.x + at.x) / 2, (t.y + at.y) / 2); }
  },
  pitchCamp(t, { x, y }) {
    const camp = {
      x, y, by: [t], fire: null,
      shadow: this.add.image(x + 6, y + 8, 'treeShadow').setDepth(2).setScale(0.9),
      sprite: this.add.image(x, y, 'shelter').setDepth(21).setTint(0xd8cfae),
    };
    this.camps.push(camp);
    // a fire is warm, and gives them away. Those who know fire nearly always risk it.
    if (this.rnd.frac() < (this.knows(t, 'fire') ? 0.9 : CFG.CAMP_FIRE_CHANCE)) camp.fire = { x: x + 64, y: y + 34, lit: this.elapsed, smokeAfter: this.smokeAfter(t), smoking: false, parts: this.makeFire(x + 64, y + 34, false) };
    return camp;
  },
  // Leaves the shelter standing, for whoever finds it.
  breakCamp(who) {
    this.camps.forEach((c) => { c.by = c.by.filter((t) => !who.includes(t)); });
    who.forEach((t) => { t.asleep = false; });
  },
  removeCamp(camp) {
    if (camp.fire) this.douse(camp.fire.parts);
    camp.sprite.destroy();
    camp.shadow.destroy();
    this.camps = this.camps.filter((c) => c !== camp);
  },
  updateCamps() {
    const p = this.player;
    for (const camp of this.camps) {
      if (this.hazardAt(camp)) { this.removeCamp(camp); continue; }
      const cover = dist(camp, p) < 40 ? 0.5 : 1;
      camp.sprite.alpha += (cover - camp.sprite.alpha) * 0.15;
      const { fire } = camp;
      if (!fire) continue;
      camp.by.forEach((t) => this.cook(t, fire));
      if (fire.smoking || this.elapsed - fire.lit < fire.smokeAfter) continue;
      fire.smoking = true;
      fire.parts.push(this.makeSmoke(fire.x, fire.y));
      this.disturb(fire, CFG.SMOKE_RANGE, camp.by);
      if (dist(camp, p) < CFG.SMOKE_SEEN) this.log(`Smoke, to the ${this.bearing(camp)}. Someone has made camp.`);
    }
  },
  // What a fire is good for.
  cook(t, fire) {
    if (t.asleep || !t.alive || dist(t, fire) > CFG.FIRE_WARMTH) return;
    t.bag = t.bag.map((kind) => (kind === 'meat' ? 'cooked' : kind));
    if (this.rank(t) < WEAPONS.woodspear.rank && t.weapon !== 'bow') t.weapon = 'woodspear';
  },
  campNight() {
    this.camps.slice().forEach((c) => this.removeCamp(c));
    this.contenders.forEach((t) => { t.asleep = false; t.bag = t.bag.filter((kind) => kind !== 'meat'); }); // raw meat spoils
  },

  // ----- sleep -----
  // A sleeper sees nothing, but hears anyone who comes close without sneaking.
  hears(t, o) { return dist(t, o) < CFG.SLEEP_HEARING && o.body.velocity.length() > CFG.QUIET_SPEED; },
  wake(t) {
    this.contenders.forEach((o) => { if (o.alive && (o === t || this.packmates(o, t)) && dist(o, t) < 90) Object.assign(o, { asleep: false, wokenUntil: this.time.now + CFG.WAKE_MS, thinkAt: 0 }); });
  },
  drawSleep(t) {
    const breath = t.asleep ? 1 + 0.035 * Math.sin(this.time.now / 520) : 1;
    t.setScale(breath / RES);
    if (!t.asleep || this.time.now < (t.puffAt || 0) || dist(t, this.player) > 300) return;
    t.puffAt = this.time.now + 1700;
    this.breathFx.explode(1, t.x + Math.cos(t.rotation) * 12, t.y + Math.sin(t.rotation) * 12);
  },

  // ----- you, at someone else's camp -----
  sleeperInReach(p) { return this.nearest(this.contenders.filter((t) => t.alive && t.asleep && (t.bag.length || t.weapon)), p, 40); },
  startRobbing(t) {
    this.startAction('Going through their things', CFG.ROB_SECONDS, () => {
      if (!t.asleep) return;
      const p = this.player, loot = [...t.bag, t.weapon].filter(Boolean);
      let dropped = false;
      loot.forEach((kind) => {
        if (WEAPONS[kind] && !p.weapon) p.weapon = kind;
        else if ((kind !== 'water' || !p.pack.bottle) && p.pack.add(kind)) { this.dropItem(kind); dropped = true; }
        if (kind === 'water' && p.pack.bottle) p.pack.bottle.full = true;
      });
      p.arrows += t.arrows;
      this.log(`You take ${loot.map((kind) => labelOf(kind).toLowerCase()).join(', ')}. ${t.info.name} doesn't stir.${dropped ? ' What you can\'t carry is at your feet.' : ''}`);
      Object.assign(t, { bag: [], weapon: null, arrows: 0 });
      this.pleaseCrowd(p, CFG.FAVOR.robbed);
      this.story.robbed += 1;
    });
  },
  emptyCamp(p) { return this.nearest(this.camps.filter((c) => !c.by.some((t) => t.alive)), p, 40); },
  claimCamp(camp) {
    if (this.shelter) this.removeShelter();
    this.shelter = { x: camp.x, y: camp.y, sprite: camp.sprite.clearTint(), shadow: camp.shadow };
    if (camp.fire) this.douse(camp.fire.parts);
    this.camps = this.camps.filter((c) => c !== camp);
    this.log('Nobody is coming back for this shelter. It is yours now.');
    SFX.pickup();
  },
};
