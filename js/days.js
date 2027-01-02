// How a day ends and the next begins, and the snapshot that a retry goes back to.
// Mixed into GameScene.
const DayMixin = {
  endDay(reason) {
    if (reason === 'victory') { Run.finish(this); this.keepStill('end', 500); }
    if (reason === 'dead') Run.markUnderway();
    this.over = true;
    this.result = reason; // for automated checks
    this.physics.pause();
    this.setHint('');
    const night = reason === 'nightfall' ? this.nightOutcome() : null;
    this.time.delayedCall(reason === 'nightfall' ? 200 : 1200, () => {
      if (reason === 'nightfall') this.scene.pause();
      this.scene.launch('dayEnd', {
        reason, how: this.how || [], seed: this.seed, day: this.day, night, trouble: night && this.sleepTrouble(), snapshot: this.snapshot, retries: this.retries, prelude: this.prelude, story: this.story,
        fallen: this.fallen.filter((f) => reason !== 'nightfall' || f.day === this.day)
          .map(({ info, cause }) => ({ info, cause, isPlayer: info === PLAYER_INFO })),
        remaining: this.aliveTributes().length,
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
    this.blood = [];
    this.tracks = [];
    this.sightings.clear();
    p.goggled = false;
    this.aliveTributes().forEach((t) => {
      t.wounds = this.freshWounds(); // closed by dawn
      t.hunger = Math.max(0, t.hunger - CFG.NIGHT_DRAIN * left);
      t.thirst = Math.max(0, t.thirst - CFG.NIGHT_DRAIN * left);
      Object.assign(t, { stamina: 100, winded: false, lost: null, down: null });
      if (!t.isPlayer) { t.hp = Math.max(10, t.hp - (this.campOf(t) || t.cloak ? 0 : this.nightCold(t))); t.aggro = null; t.notice = {}; t.hideUntil = 0; t.mode = 'wander'; }
    });
    this.clearBodies();
    this.craftingNight();
    this.campNight();
    this.frostNight();
    this.branchNight();
    this.restockHoard();
    this.debtNight();
    this.allyNight(night.sheltered);
    this.day += 1;
    this.elapsed = 0;
    this.awake = false;
    this.result = null;
    this.duskWarned = false;
    this.aiKills = 0;
    this.douseCampfire();
    this.floodNight();
    this.droughtNight();
    this.snowNight();
    this.regrowBushes();
    this.replenishAnimals();
    this.regrowPlants();
    this.landGifts();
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

  // Everything needed to restart the current day from dawn. Each part of the arena says what it needs kept (its ...Snapshot),
  // and takes it back in its setup or restore. Saved runs hold these too, so keep the names.
  takeSnapshot() {
    return JSON.parse(JSON.stringify({
      day: this.day,
      tired: !!this.player.tired,
      tributes: this.tributes.map((t) => ({ alive: t.alive, x: t.x, y: t.y, r: t.rotation, hp: t.hp, hunger: t.hunger, thirst: t.thirst, weapon: t.weapon, flame: t.flame, arrows: t.arrows, bag: t.bag.slots, cloak: t.cloak, paint: t.paint, grudge: t.grudge, debt: t.debt, band: t.isPlayer ? null : t.pack })),
      ...this.worldSnapshot(),
      biomes: this.biomeSnapshot(),
      explored: this.exploringSnapshot(),
      crafting: this.craftingSnapshot(),
      camps: this.campsSnapshot(),
      ...this.closingSnapshot(),
      nests: this.nestSnapshot(),
      jays: this.jaySnapshot(),
      mines: this.mineSnapshot(),
      hoard: this.hoardSnapshot(),
      show: this.showSnapshot(),
      stays: this.hideoutSnapshot(),
      story: this.story,
      animals: this.animalSnapshot(),
      fallen: this.fallen.map((f) => ({ index: ALL_TRIBUTES.indexOf(f.info), cause: f.cause, day: f.day, time: f.time, witnessed: f.witnessed })),
      pact: this.pactSnapshot(),
      minds: this.mindSnapshot(),
      packs: this.packSnapshot(),
    }));
  },

  restore(s) {
    this.day = s.day;
    this.restoreWorld(s);
    this.restoreBiomes(s.biomes);
    s.tributes.forEach((st, i) => {
      const t = this.tributes[i];
      Object.assign(t, { hp: st.hp, hunger: st.hunger, thirst: st.thirst, weapon: st.weapon, flame: st.flame || 0, arrows: st.arrows, bag: Pack.load(st.bag), cloak: !!st.cloak, paint: st.paint || 0, grudge: st.grudge, debt: st.debt || (st.owes ? { to: this.player.index, life: true } : null), mode: 'wander', dest: null });
      if (!t.isPlayer && st.band !== undefined && t.pack !== st.band) this.joinPack(t, st.band);
      t.body.reset(st.x, st.y);
      t.setRotation(st.r);
      if (!st.alive) this.kill(t, '', null, true);
    });
    this.fallen = s.fallen.map((f) => ({ info: ALL_TRIBUTES[f.index], cause: f.cause, day: f.day, time: f.time, witnessed: f.witnessed }));
    this.restorePacks(s.packs);
  },
};
