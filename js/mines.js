// Landmines: a few of those under the starting plates still work. Dig one up, bury it somewhere else, and it kills whoever steps on it.
// The same rules bind you and every rival, except that a rival never forgets where they put their own. Mixed into GameScene.
const MineMixin = {
  // Buried ones are { x, y, owner, seenBy, armedAt }. plate.mine says that a plate still has a live one.
  setupMines(saved) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-mines`]), live = saved ? saved.plates : rnd.shuffle(this.plates.map((_, i) => i)).slice(0, CFG.MINES);
    this.plates.forEach((plate, i) => { plate.mine = live.includes(i); });
    this.mines = saved ? saved.buried.map((m) => ({ ...m, owner: this.tributes[m.owner], armedAt: -Infinity })) : [];
    this.tickAt = 0;
  },
  mineSnapshot() {
    return { plates: this.plates.flatMap((plate, i) => (plate.mine ? [i] : [])), buried: this.mines.map(({ x, y, owner, seenBy }) => ({ x, y, owner: owner.index, seenBy })) };
  },
  minedPlates() { return this.isBloodbath() ? [] : this.plates.filter((plate) => plate.mine); },
  isArmed(mine) { return this.time.now >= mine.armedAt; },

  // ----- yours -----
  startDigging(plate) {
    this.startAction('Digging up the mine', CFG.MINE_DIG_SECONDS, () => {
      if (!plate.mine) return this.log('Someone else got there first.');
      plate.mine = false;
      if (this.give('mine')) this.explain('mine', `Landmine: ${ITEMS.mine.about}`);
    }, { kneels: true });
  },
  startBurying() {
    const p = this.player, spot = this.ahead(CFG.MINE_AHEAD);
    if (!this.canPlace(spot) || this.mines.some((m) => dist(m, spot) < CFG.MINE_BLAST)) return this.log("You can't bury a mine here.");
    this.startAction('Burying the mine', CFG.MINE_BURY_SECONDS, () => {
      p.pack.remove('mine');
      this.buryMine(spot, p, this.aliveTributes().filter((t) => !t.isPlayer && t.notice[p.index] >= 1).map((t) => t.index));
      this.log(`The mine is buried. In ${CFG.MINE_ARMS_MS / 1000} seconds it is live, for you too.`);
    }, { uses: 'mine', kneels: true });
  },
  buryMine({ x, y }, owner, seenBy = []) { this.mines.push({ x, y, owner, seenBy, armedAt: this.time.now + CFG.MINE_ARMS_MS }); },
  startLifting(mine) {
    this.startAction('Lifting the mine, gently', CFG.MINE_BURY_SECONDS, () => {
      if (!this.mines.includes(mine)) return;
      this.removeMine(mine);
      this.give('mine');
    }, { kneels: true });
  },
  removeMine(mine) { this.mines = this.mines.filter((m) => m !== mine); },

  // ----- going off -----
  knowsMine(t, { owner, seenBy }) { return t === owner ? !t.isPlayer : !t.isAnimal && (seenBy.includes(t.index) || this.packmates(t, owner)); },
  updateMines() {
    for (const mine of this.mines) {
      if (this.hazardAt(mine)) { this.setOff(mine); continue; }
      const step = (t) => t.kind !== 'rabbit' && !t.up && !t.leap && dist(t, mine) < CFG.MINE_TRIGGER && !this.knowsMine(t, mine); // a rabbit is too light
      if (this.isArmed(mine) && [...this.aliveTributes(), ...this.aliveAnimals()].some(step)) this.setOff(mine);
    }
    this.tick();
  },
  // toucher: whoever's hand set it off, if it wasn't stepped on
  setOff(mine, toucher = null) {
    const { owner } = mine, near = dist(mine, this.player);
    this.removeMine(mine);
    this.view.blasted(mine);
    SFX.blast(clamp(1.2 - near / CFG.MINE_HEARD, 0.15, 1));
    this.disturb(mine, CFG.MINE_HEARD, owner.isPlayer ? [] : [owner]);
    if (near > CFG.MINE_BLAST) this.log(`An explosion, to the ${this.bearing(mine)}.`);
    this.aliveAnimals().filter((a) => dist(a, mine) < CFG.MINE_BLAST).forEach((a) => this.killAnimal(a, owner.alive ? owner : null));
    this.aliveTributes().filter((t) => !t.up && dist(t, mine) < CFG.MINE_BLAST).forEach((t) => this.blast(t, mine, t === toucher));
    if (this.hoard.goods.length && dist(mine, this.hoard) < CFG.HOARD_REACH) this.ruinHoard(owner);
  },
  // Whoever stepped on it dies. Farther off it hurts less, down to a last few px that only knock you about.
  blast(t, { x, y, owner }, touched = false) {
    const d = dist(t, { x, y }), own = t === owner, away = Phaser.Math.Angle.Between(x, y, t.x, t.y);
    const amount = touched || d < CFG.MINE_KILLS ? CFG.MINE_DAMAGE[0] : CFG.MINE_DAMAGE[1] * (1 - (d - CFG.MINE_KILLS) / (CFG.MINE_BLAST - CFG.MINE_KILLS));
    if (t.isPlayer) this.noteCause('mine', 6, own ? 'You were too close to your own mine.' : `${owner.info.name} had buried a mine there.`, own ? null : owner);
    this.loseGrip(t);
    Object.assign(t, { action: null, glassing: false, revealedUntil: this.time.now + CFG.REVEAL_MS, lull: 0 });
    if (t.asleep) this.wake(t);
    this.freeFromSnare(t);
    this.dropWindup(t);
    this.stagger(t);
    if (!this.isBraced(t)) {
      t.body.velocity.x += Math.cos(away) * CFG.MINE_KNOCK;
      t.body.velocity.y += Math.sin(away) * CFG.MINE_KNOCK;
      t.knockUntil = this.time.now + 120;
      this.rock(t, CFG.MINE_KNOCK);
    }
    this.view.struck(t, null);
    this.wound(t, LEG, own ? null : owner);
    this.harm(t, amount, 'mine', own ? 'killed by their own mine' : 'blown up by a mine', own ? null : owner);
  },

  // It ticks, faintly. That, and a red light no bigger than a berry, is all the warning anyone gets.
  tick() {
    const now = this.time.now, p = this.player, mine = now > this.tickAt && this.nearest(this.mines.filter((m) => m.owner !== p), p, CFG.MINE_TICKS);
    if (!mine) return;
    const near = 1 - dist(mine, p) / CFG.MINE_TICKS;
    this.tickAt = now + 1000 - 600 * near;
    SFX.tick(0.4 + 0.6 * near);
    this.explain('ticking', 'Something ticks, faintly. There is a mine in the ground close by. Look for its red light, and go round.');
  },

  // ----- theirs -----
  // The patient, and anyone from District 3, dig one up when they are near and need no shelter first. They bury it by the way in to their shelter, or where people come to drink.
  minePlate(t) {
    if (this.carries(t, 'mine') || !(t.info.district === 3 || t.nature.patient > CFG.MINE_PATIENCE)) return null;
    return this.nearest(this.minedPlates().filter((plate) => !this.doomedAt(plate)), t, CFG.MINE_REACH);
  },
  thinkMine(t) {
    const home = this.homeOf(t), plate = !this.wantsShelter(t) && this.minePlate(t); // a shelter comes first
    if (plate) return this.startJob(t, plate, plate, CFG.MINE_DIG_SECONDS, () => { if (plate.mine) { plate.mine = false; this.stow(t, 'mine'); } });
    if (!this.carries(t, 'mine')) return false;
    const by = home || this.nearestPondPoint(t), way = Math.atan2(CENTER - by.y, CENTER - by.x), off = home ? 85 : 45;
    const spot = [0.5, -0.5, 1.2, -1.2].map((turn) => ({ x: by.x + Math.cos(way + turn) * off, y: by.y + Math.sin(way + turn) * off })).find((at) => this.canPlace(at) && !this.doomedAt(at));
    if (!spot) return false;
    return this.startJob(t, 'bury mine', spot, CFG.MINE_BURY_SECONDS, () => { t.bag.remove('mine'); this.buryMine(spot, t); }, 30);
  },
};
