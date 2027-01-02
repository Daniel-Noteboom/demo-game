// How rivals live: what they carry, and the shelters they build. A camp can be found, watched, robbed or taken over.
// What they gather and make is in js/chores.js. Mixed into GameScene.
const CampMixin = {
  setupCamps(saved) {
    this.camps = []; // { x, y, by: [who lives there], fire: { x, y, lit, smoking } | null }
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-goods`]);
    this.tributes.forEach((t) => {
      t.bag = new Pack();
      if (t.info.type === 'hider') t.bag.add(rnd.pick(['bandage', 'snare', 'salve']));
    });
    (saved || []).forEach(({ x, y, by }) => this.placeCamp({ x, y }, by.map((i) => this.tributes[i])));
  },
  campsSnapshot() { return this.camps.map(({ x, y, by }) => ({ x, y, by: by.map((t) => t.index) })); },

  // ----- what they carry -----
  // Rivals keep a few supplies for later, and leave room for materials. Returns false if they've no room, or no use for it.
  hasRoomFor(t, kind) {
    if (PRIZED.includes(kind)) return t.bag.count(kind) < (THROWN[kind] ? ITEMS[kind].stack : 1) && t.bag.slots.some((slot) => !slot || !SUPPLIES.includes(slot.kind));
    const supplies = t.bag.slots.filter((slot) => slot && SUPPLIES.includes(slot.kind) && !PRIZED.includes(slot.kind)).length;
    return SUPPLIES.includes(kind) && supplies < CFG.SUPPLIES_MAX && t.bag.room(kind) > 0 && !(kind === 'water' && t.bag.bottle);
  },
  stow(t, kind, full = true, n = 1) {
    if (!this.hasRoomFor(t, kind)) return false;
    if (!t.bag.room(kind)) this.dropMaterial(t);
    t.bag.add(kind, n);
    if (kind === 'water') t.bag.bottle.full = full;
    return true;
  },
  takeFromBag(t, ...kinds) {
    const i = t.bag.find(...kinds);
    if (i < 0) return null;
    const { kind } = t.bag.slots[i];
    t.bag.removeAt(i);
    return kind;
  },
  // Eat, drink or patch up from the bag before going to look for anything. It takes them as long as it takes you.
  useBag(t, near) {
    if (this.usingNow(t)) return;
    const { bag } = t, has = (...kinds) => (bag.find(...kinds) < 0 ? null : bag.slots[bag.find(...kinds)].kind);
    const food = t.hunger < CFG.PECKISH && has(...FOODS);
    if (food) return this.startUse(t, food, CFG.USE_SECONDS, () => this.eat(t, food));
    if (t.thirst < CFG.PECKISH && bag.bottle && bag.bottle.full) return this.startUse(t, 'water', CFG.USE_SECONDS, () => { if (bag.bottle) bag.bottle.full = false; this.drinkBottle(t); });
    if (!near && !t.aggro && this.usePaint(t)) return;
    if (near || t.aggro || !(this.isBleeding(t) || t.hp < 55)) return;
    const cure = has('salve', 'bandage'), skill = this.knows(t, 'healing') ? 2 : 1;
    if (cure) {
      return this.startUse(t, cure, cure === 'salve' ? CFG.USE_SECONDS : CFG.BANDAGE_SECONDS, () => {
        this.healWounds(t);
        t.hp = Math.min(100, t.hp + (cure === 'salve' ? CFG.SALVE_HEAL : CFG.BANDAGE_HEAL) * skill);
      });
    }
    if (this.isBleeding(t) && has('herbs')) this.startUse(t, 'herbs', CFG.USE_SECONDS, () => this.bindWound(t));
  },
  // Something close by worth having, whether they need it yet or not.
  spareSupply(t, items, range) { return this.nearest(items.filter((i) => this.hasRoomFor(t, i.kind) && i.count !== 0), t, range); },

  // ----- making camp -----
  campOf(t) { return this.camps.find((c) => c.by.includes(t)); },
  // Where they live, unless fire or poison is coming for it.
  homeOf(t) {
    const camp = this.campOf(t);
    if (!camp || !this.doomedAt(camp)) return camp;
    this.breakCamp([t]);
    return undefined;
  },
  atCamp(t) { return this.camps.some((c) => c.by.includes(t) && dist(c, t) < 40); },
  isCampTime(t) {
    const pack = this.packOf(t);
    return this.elapsed > CFG.DAY_SECONDS * CFG.CAMP_FROM && !this.isFinale() && !(pack && pack.careers);
  },
  // Hiders build early and live there; loners only want a roof for the night. A band's leader builds for all of them.
  wantsShelter(t) {
    const pack = this.packOf(t);
    if (this.homeOf(t) || this.isHolder(t) || this.isFinale() || (pack && this.squad(t)[0] !== t)) return false;
    return t.info.type === 'hider' ? this.elapsed > CFG.DAY_SECONDS * CFG.SHELTER_FROM : this.isCampTime(t);
  },
  // Go home and lie down, once there's a home. The rest of a band waits for whoever is building it.
  thinkCamp(t) {
    if (this.isHolder(t)) return this.sleepByPile(t, this.holders());
    let camp = this.homeOf(t);
    const pack = this.packOf(t), leader = pack ? this.squad(t)[0] : t;
    if (!camp && leader !== t) {
      camp = this.homeOf(leader);
      if (!camp) return this.setMode(t, 'follow', null, { x: leader.x + 30, y: leader.y + 20 });
      camp.by.push(t);
    }
    if (!t.asleep && this.thinkChores(t, { only: (chore) => chore.evening, range: camp ? CFG.EVENING_RANGE : Infinity })) return;
    if (!camp) return this.hide(t);
    const i = camp.by.indexOf(t);
    this.setMode(t, 'camp', null, { x: camp.x + [0, 24, -22][i % 3], y: camp.y + [4, 14, 16][i % 3] });
    // someone keeps watch if there's anyone to share it with
    const others = camp.by.filter((o) => o.alive && dist(o, camp) < 60), watch = others.length > 1 && others[Math.floor(this.elapsed / CFG.WATCH_SECONDS) % others.length] === t;
    t.asleep = dist(t, t.dest) < 22 && !watch && this.time.now > t.wokenUntil;
  },
  // With the wood in hand: put it up against a tree.
  buildCamp(t) {
    const spot = this.nearest(this.trees.filter((tr) => tr.canopy && !this.doomedAt(tr) && !this.shuns(t, tr) && dist(tr, { x: CENTER, y: CENTER }) > CFG.CAMP_CLEAR && !this.camps.some((c) => dist(c, tr) < 260)), t);
    if (!spot) return false;
    const a = Phaser.Math.Angle.Between(spot.x, spot.y, t.x, t.y), site = { x: spot.x + Math.cos(a) * 48, y: spot.y + Math.sin(a) * 48, progress: 0 };
    return this.startJob(t, 'shelter', spot, CFG.BUILD_SECONDS, () => {
      this.stirNest(spot.nest, t);
      t.bag.pay({ wood: CFG.WOOD_FOR_SHELTER });
      this.placeCamp(site, [t]);
    }, 44, site);
  },
  // Nobody is coming back for an empty one.
  takeOverCamp(t) {
    const camp = this.nearest(this.camps.filter((c) => !c.by.some((o) => o.alive) && !this.doomedAt(c)), t, CFG.CHORE_RANGE);
    return !!camp && this.startJob(t, camp, camp, 1, () => { if (this.camps.includes(camp) && !camp.by.some((o) => o.alive)) camp.by = [t]; });
  },
  // Going up, pole by pole: yours and theirs.
  sites() { return this.aliveTributes().map((t) => (t.isPlayer ? t.action : t.job)).filter((work) => work && work.site && work.time > 0).map((work) => work.site); },
  placeCamp({ x, y }, by) {
    const camp = { x, y, by, fire: null };
    this.camps.push(camp);
    return camp;
  },
  // Leaves the shelter standing, for whoever finds it.
  breakCamp(who) {
    this.camps.forEach((c) => { c.by = c.by.filter((t) => !who.includes(t)); });
    who.forEach((t) => { t.asleep = false; });
  },
  removeCamp(camp) { this.camps = this.camps.filter((c) => c !== camp); },

  // ----- their fires -----
  // A fire cooks, warms, and gives them away, so only some risk one on any given day. Those who know fire nearly always do.
  risksFire(t) { return !this.isStorming() && ((this.isSnowy() && !t.cloak) || new Phaser.Math.RandomDataGenerator([`${this.seed}-fire-${this.day}-${t.index}`]).frac() < (this.knows(t, 'fire') ? 0.9 : CFG.CAMP_FIRE_CHANCE)); },
  fireSpot(camp) { return { x: camp.x + 64, y: camp.y + 34 }; },
  lightCamp(camp, t) {
    if (camp.fire) return;
    const { x, y } = this.fireSpot(camp);
    camp.fire = { x, y, lit: this.elapsed, smokeAfter: this.smokeAfter(t), smoking: false };
  },
  douseCamp(camp) { camp.fire = null; },
  updateCamps() {
    const p = this.player;
    for (const camp of this.camps) {
      if (this.hazardAt(camp)) { this.removeCamp(camp); continue; }
      const { fire } = camp;
      if (!fire) continue;
      if (!this.isDusk() && this.elapsed - fire.lit > CFG.FIRE_SECONDS) { this.douseCamp(camp); continue; } // after dusk they keep it fed
      if (fire.smoking || this.elapsed - fire.lit < fire.smokeAfter) continue;
      fire.smoking = true;
      this.disturb(fire, CFG.SMOKE_RANGE, camp.by);
      if (dist(camp, p) < CFG.SMOKE_SEEN) this.log(`Smoke, to the ${this.bearing(camp)}. Someone has made camp.`);
    }
  },
  // Shelters outlast the night if someone still lives there. Fires don't, and raw meat spoils.
  campNight() {
    this.camps.slice().forEach((c) => { if (c.by.some((t) => t.alive)) this.douseCamp(c); else this.removeCamp(c); });
    this.tributes.forEach((t) => { t.asleep = false; t.bag.remove('meat', Infinity); });
  },

  // ----- sleep -----
  // A sleeper sees nothing, but may hear anyone who comes close without sneaking (js/hearing.js).
  wake(t) {
    this.tributes.forEach((o) => { if (o.alive && (o === t || this.packmates(o, t)) && dist(o, t) < 90) Object.assign(o, { asleep: false, wokenUntil: this.time.now + CFG.WAKE_MS, thinkAt: 0 }); });
  },

  // ----- you, at someone else's camp -----
  helplessInReach(p) { return this.nearest(this.tributes.filter((t) => t.alive && (t.asleep || t.down) && (t.weapon || t.bag.slots.some(Boolean)) && t !== p), p, 40); },
  startRobbing(t) {
    this.startAction('Going through their things', CFG.ROB_SECONDS, () => {
      const { down } = t;
      if (!t.asleep && !down) return;
      if (down) down.robbed = true; // nobody is grateful for that
      this.log(`You take ${this.takeAll(t)} ${t.info.name} ${down ? 'only watches' : 'doesn\'t stir'}.`);
      this.pleaseCrowd(this.player, 'robbed');
      this.story.robbed += 1;
      this.keepStill('camp', 0);
    });
    if (this.player.action) this.player.action.kneels = true;
  },
  // Everything someone has becomes yours. Says what it was, or '' if there was nothing.
  takeAll(from) {
    const p = this.player, loot = [...from.bag.slots.filter(Boolean), ...(from.weapon ? [{ kind: from.weapon, n: 1 }] : [])];
    let dropped = false;
    loot.forEach(({ kind, n, full }) => {
      if (WEAPONS[kind] && !p.weapon) p.weapon = kind;
      else if (kind !== 'water' || !p.pack.bottle) {
        const left = p.pack.add(kind, n);
        if (left) { this.dropItem(kind, kind === 'water' && !full ? 0 : left); dropped = true; }
      }
      if (kind === 'water' && full && p.pack.bottle) p.pack.bottle.full = true;
    });
    p.arrows += from.arrows || 0;
    Object.assign(from, { bag: new Pack(), weapon: null, arrows: 0 });
    return loot.length ? `${loot.map(({ kind }) => labelOf(kind).toLowerCase()).join(', ')}.${dropped ? ' What you can\'t carry is at your feet.' : ''}` : '';
  },
  emptyCamp(p) { return this.nearest(this.camps.filter((c) => !c.by.some((t) => t.alive)), p, 40); },
  claimCamp(camp) {
    this.removeCamp(camp);
    this.shelter = camp;
    this.log('Nobody is coming back for this shelter. It is yours now.');
    SFX.pickup();
  },
};
