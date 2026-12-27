// How a day ends and the next begins, and the snapshot that a retry goes back to.
// Mixed into GameScene.
const DayMixin = {
  endDay(reason) {
    if (reason === 'victory') Run.finish(this);
    if (reason === 'dead') Run.markUnderway();
    this.over = true;
    this.result = reason; // for automated checks
    this.physics.pause();
    this.setHint('');
    const night = reason === 'nightfall' ? this.nightOutcome() : null;
    this.time.delayedCall(reason === 'nightfall' ? 200 : 1200, () => {
      if (reason === 'nightfall') this.scene.pause();
      this.scene.launch('dayEnd', {
        reason, seed: this.seed, day: this.day, night, trouble: night && this.sleepTrouble(), snapshot: this.snapshot, retries: this.retries, story: this.story,
        fallen: this.fallen.filter((f) => reason !== 'nightfall' || f.day === this.day)
          .map((f) => ({ key: f.info.key, name: f.info.name, region: f.info.region, cause: f.cause, isPlayer: f.info === PLAYER_INFO })),
        remaining: this.aliveContenders().length,
      });
      this.scene.bringToTop('dayEnd');
    });
  },

  // Called from the nightfall screen: the night passes and the next day begins.
  nextDay() {
    const p = this.player;
    const night = this.nightOutcome();
    if (night.fatal) { // still today, so that's the day to retry
      this.over = false;
      this.scene.resume();
      this.kill(p, night.cause);
      return;
    }
    p.hp = night.sheltered ? Math.min(100, p.hp + night.heal) : p.hp - night.cost;
    if (night.cost) p.hurtBy = 'cold';
    const left = this.nightLeft();
    if (left > 0) p.tired = false;
    this.clearBlood();
    this.tracks = [];
    this.aliveContenders().forEach((t) => {
      t.wounds = this.freshWounds(); // closed by dawn
      t.hunger = Math.max(0, t.hunger - CFG.NIGHT_DRAIN * left);
      t.thirst = Math.max(0, t.thirst - CFG.NIGHT_DRAIN * left);
      Object.assign(t, { stamina: 100, winded: false, lost: null, down: null });
      if (!t.isPlayer) { t.hp = Math.max(10, t.hp - (this.campOf(t) || t.cloak ? 0 : CFG.AI_COLD_DAMAGE)); t.aggro = null; t.notice = {}; t.hideUntil = 0; t.mode = 'wander'; }
    });
    this.craftingNight();
    this.campNight();
    this.allyNight(night.sheltered);
    this.day += 1;
    this.elapsed = 0;
    this.awake = false;
    this.result = null;
    this.duskWarned = false;
    this.aiKills = 0;
    this.douseCampfire();
    this.bushes.forEach((b) => { b.berries = Math.min(CFG.BERRIES_PER_BUSH, b.berries + 1); this.showBush(b); });
    this.replenishAnimals();
    this.regrowPlants();
    this.gifts.slice().forEach((g) => this.landGift(g));
    this.updateStory();
    this.snapshot = this.takeSnapshot();
    this.underway = false;
    Run.save(this);
    this.over = false;
    this.physics.resume();
    this.scene.resume();
    this.announceDawn();
    if (this.isFinale()) this.log('So few left. The survivors are closing in on the Cornucopia.');
  },

  // Everything needed to restart the current day from dawn.
  takeSnapshot() {
    return JSON.parse(JSON.stringify({
      day: this.day,
      tired: !!this.player.tired,
      contenders: this.contenders.map((t) => ({ alive: t.alive, x: t.x, y: t.y, r: t.rotation, hp: t.hp, hunger: t.hunger, thirst: t.thirst, weapon: t.weapon, arrows: t.arrows, bag: t.bag.slots, cloak: t.cloak, grudge: t.grudge, owes: t.owes, band: t.isPlayer ? null : t.pack })),
      items: this.items.map((i) => ({ kind: i.kind, x: i.x, y: i.y, count: i.count ?? null })),
      bushes: this.bushes.map((b) => b.berries),
      biomes: this.biomeSnapshot(),
      explored: [...this.explored],
      crafting: this.craftingSnapshot(),
      camps: this.campsSnapshot(),
      zones: this.zones.map((z) => z.at),
      nests: this.nestSnapshot(),
      jays: this.jaySnapshot(),
      show: this.showSnapshot(),
      story: this.story,
      animals: this.aliveAnimals().map((a) => ({ kind: a.kind, x: a.x, y: a.y, hp: a.hp, pack: a.pack })),
      shelter: this.shelter ? { x: this.shelter.x, y: this.shelter.y } : null,
      fallen: this.fallen.map((f) => ({ index: ALL_CONTENDERS.indexOf(f.info), cause: f.cause, day: f.day, time: f.time, witnessed: f.witnessed })),
      pact: this.pact && { ally: this.pact.ally.index, loyalty: this.pact.loyalty, warned: this.pact.warned },
      minds: this.mindSnapshot(),
      packs: Object.fromEntries(Object.entries(this.packs).map(([k, v]) => [k, v.broken])),
    }));
  },

  restore(s) {
    this.day = s.day;
    this.items.slice().forEach((i) => this.removeItem(i));
    s.items.forEach((i) => { const it = this.addItem(i.kind, i.x, i.y); if (i.count !== null) it.count = i.count; });
    this.bushes.forEach((b, i) => { b.berries = s.bushes[i]; this.showBush(b); });
    this.restoreBiomes(s.biomes);
    s.contenders.forEach((st, i) => {
      const t = this.contenders[i];
      Object.assign(t, { hp: st.hp, hunger: st.hunger, thirst: st.thirst, weapon: st.weapon, arrows: st.arrows, bag: Pack.load(st.bag), cloak: !!st.cloak, grudge: st.grudge, owes: st.owes, mode: 'wander', dest: null });
      if (!t.isPlayer && st.band !== undefined && t.pack !== st.band) this.joinPack(t, st.band);
      t.body.reset(st.x, st.y);
      t.setRotation(st.r);
      t.setTexture(this.sheet(t), 'w0');
      if (!st.alive) this.kill(t, '', null, true);
    });
    this.fallen = s.fallen.map((f) => ({ info: ALL_CONTENDERS[f.index], cause: f.cause, day: f.day, time: f.time, witnessed: f.witnessed }));
    Object.entries(s.packs).forEach(([k, broken]) => { if (this.packs[k]) this.packs[k].broken = broken; });
    if (s.shelter) this.placeShelter(s.shelter.x, s.shelter.y);
  },
};
