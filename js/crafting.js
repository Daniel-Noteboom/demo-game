// Carrying, crafting, medicine, snares and campfires. What rivals carry is in js/camps.js, and what they make in js/chores.js.
// Mixed into GameScene, like the animals.
const CraftingMixin = {
  setupCrafting(saved) {
    const p = this.player;
    Object.assign(p, { pack: new Pack(), cloak: false, mending: 0, action: null, gather: 0, filling: 0 });
    this.known = new Set(); // materials and biomes already explained
    this.craftOpen = false;
    this.snares = [];
    this.fire = null;
    this.disturbances = []; // smoke and noise that hunters come to look at

    this.input.keyboard.on('keydown', (e) => {
      if (e.repeat || this.over || this.frozen) return;
      if (e.code === 'KeyQ' && this.dropping()) return this.dropHeld();
      if (e.code === 'KeyC') { this.craftOpen = !this.craftOpen; return; }
      const i = RECIPE_KEYS.indexOf({ Minus: '-', Equal: '=' }[e.code] || e.code.replace(/^(Digit|Numpad)/, '')); // by position, so it works while sneaking with Shift
      if (i >= 0) this.pressNumber(i);
    });

    if (!saved) return;
    Object.assign(p, { pack: new Pack(saved.pack), cloak: saved.cloak });
    this.known = new Set(saved.known);
    saved.snares.forEach((s) => this.placeSnare(s.x, s.y, s.seenBy, this.tributes[s.owner]));
  },
  // What a key of the top row does, counted from 0: with G it drops what is in that slot, whatever else you're doing. Otherwise it makes something
  // while the panel is open, and uses what is in that slot while it isn't.
  pressNumber(i) {
    if (this.dropping()) return this.dropSlot(i);
    const p = this.player, slot = p.pack.slots[i];
    if (slot && !this.craftOpen && !p.down) { // also up a tree, or lying flat
      if (slot.kind === 'binoculars') return this.toggleBinoculars();
      if (slot.kind === 'nightglasses') return this.toggleNightGlasses();
    }
    if (this.handsFull()) return;
    if (this.craftOpen) this.craft(RECIPES[i]);
    else if (i < CFG.PACK_SLOTS) this.useItem(i);
  },
  craftingSnapshot() {
    const { pack, cloak } = this.player;
    return { pack: pack.slots, cloak, known: [...this.known], snares: this.snares.map(({ x, y, seenBy, owner }) => ({ x, y, seenBy, owner: owner.index })) };
  },

  // The first time you meet something, say what it's for.
  explain(id, text) {
    if (this.known.has(id)) return;
    this.known.add(id);
    this.log(text);
  },

  // ----- picking things up -----
  // What E would do with an item on the ground: { verb, act }, or { full } if there's nowhere to put it.
  itemAction(item) {
    const p = this.player, { pack } = p, { kind } = item;
    if (kind === 'arrows') return { verb: `Pick up ${item.count ?? ARROWS_PER_BUNDLE} arrows`, act: () => { p.arrows += item.count ?? ARROWS_PER_BUNDLE; } };
    if (WEAPONS[kind]) {
      const { label, blurb } = WEAPONS[kind], name = `${label.toLowerCase()} (${blurb})`;
      const take = (hold) => () => { p.arrows += this.arrowsWith(item); hold(); };
      if (!p.weapon) return { verb: `Pick up ${name}`, act: take(() => { p.weapon = kind; }) };
      if (pack.room(kind)) return { verb: `Pack ${name}`, act: take(() => pack.add(kind)) };
      return { verb: `Swap your ${labelOf(p.weapon).toLowerCase()} for the ${name}`, act: take(() => this.wield(p, kind)) };
    }
    if (kind === 'water') return this.bottleAction(item);
    const n = item.count ?? ITEMS[kind].comes ?? 1;
    if (pack.room(kind) >= n) return { verb: `Take ${labelOf(kind).toLowerCase()}${n > 1 ? ` ×${n}` : ''}`, act: () => { pack.add(kind, n); this.explain(kind, `${labelOf(kind)}: ${ITEMS[kind].about}`); } };
    if (FOODS.includes(kind) && p.hunger < 95) return { verb: `Eat ${labelOf(kind).toLowerCase()} (your pack is full)`, act: () => this.eat(p, kind) };
    return { full: true };
  },
  // One bottle is all you need: spare ones top it up, or are drunk on the spot.
  bottleAction(item) {
    const p = this.player, { bottle } = p.pack, full = item.count !== 0;
    if (!bottle && p.pack.room('water')) return { verb: full ? 'Take water bottle' : 'Take empty bottle', act: () => { p.pack.add('water'); p.pack.bottle.full = full; this.explain('water', `Bottle: ${ITEMS.water.about}`); } };
    if (!full) return { full: true };
    if (bottle && !bottle.full) return { verb: 'Refill your bottle from this one', act: () => { bottle.full = true; } };
    if (p.thirst < 95) return { verb: 'Drink water bottle', act: () => this.drinkBottle(p) };
    return { full: true };
  },
  arrowsWith(item) { return item.kind === 'bow' ? item.count ?? ARROWS_WITH_BOW : 0; },

  // Puts something you made or found in your pack; what doesn't fit lands at your feet.
  give(kind, n = 1) {
    const left = this.player.pack.add(kind, n);
    if (left) { this.dropItem(kind, left); this.log(`Your pack is full, so the ${labelOf(kind).toLowerCase()} is at your feet.`); }
    return left === 0;
  },
  // Weapons, and bottles, keep what matters about them in `count`: arrows with a bow, 0 for an empty bottle.
  dropItem(kind, n = 1) {
    const p = this.player, back = p.rotation + Math.PI;
    const item = this.addItem(kind, p.x + Math.cos(back) * 18, p.y + Math.sin(back) * 18);
    item.count = kind === 'bow' ? 0 : n;
    item.from = p;
    return item;
  },
  dropping() { return this.keys.G.isDown; },
  dropSlot(i) {
    const p = this.player, { pack } = p, slot = pack.slots[i];
    if (!slot || !p.alive) return;
    const count = slot.kind === 'water' && !slot.full ? 0 : slot.n;
    if (!this.putBy(slot.kind, count)) this.dropItem(slot.kind, count);
    pack.slots[i] = null;
    if (p.action && p.action.uses === slot.kind && !pack.count(slot.kind)) p.action = null; // it was in your hands
    SFX.click();
  },
  dropHeld() {
    const p = this.player;
    if (!p.weapon || !p.alive) return;
    this.dropWindup(p);
    this.wield(p, null);
    SFX.click();
  },

  // ----- using things -----
  eat(t, kind) { t.hunger = Math.min(100, t.hunger + CFG.FOOD_VALUE[kind]); if (t.isPlayer) this.log(`You eat the ${labelOf(kind).toLowerCase()}.`); },
  drinkBottle(t) { t.thirst = Math.min(100, t.thirst + CFG.BOTTLE_VALUE); if (t.isPlayer) this.log('You drink a bottle of water.'); },

  // Nothing is spent if it would do no good.
  useItem(i) {
    const p = this.player, { pack } = p, slot = pack.slots[i];
    if (!slot || !p.alive) return;
    const { kind } = slot, holding = p.action && p.action.uses;
    if (holding) return; // one thing at a time
    const use = (label, act) => this.startAction(label, CFG.USE_SECONDS, () => { pack.remove(kind); act(); }, { uses: kind, walks: true });
    if (WEAPONS[kind]) {
      [slot.kind, p.weapon] = [p.weapon, kind];
      if (!slot.kind || slot.kind === 'branch') pack.slots[i] = null; // swapped for something else, it goes out
      p.lastAttack = this.time.now;
      SFX.click();
    } else if (THROWN[kind]) this.startThrow(p, kind);
    else if (FOODS.includes(kind)) {
      if (p.hunger >= 99) return this.log("You aren't hungry.");
      use('Eating', () => this.eat(p, kind));
    } else if (kind === 'water') {
      if (!slot.full) return this.log('Your bottle is empty. Hold E by water to fill it.');
      if (p.thirst >= 99) return this.log("You aren't thirsty.");
      this.startAction('Drinking', CFG.USE_SECONDS, () => { pack.bottle.full = false; this.drinkBottle(p); }, { uses: kind, walks: true });
      SFX.gulp();
    } else if (kind === 'herbs') {
      if (!this.isBleeding(p)) return this.log('Herbs bind a cut, and you have none open.');
      use('Pressing herbs into the cut', () => { this.bindWound(p); this.log('You press herbs into the cut. The bleeding slows.'); });
    } else if (kind === 'bandage') {
      if (p.hp >= 100 && !this.isWounded(p)) return this.log("You aren't hurt.");
      this.startAction('Bandaging', CFG.BANDAGE_SECONDS, () => {
        pack.remove('bandage');
        this.healWounds(p);
        p.hp = Math.min(100, p.hp + CFG.BANDAGE_HEAL * (this.knows(p, 'healing') ? 2 : 1));
        this.log('You bandage your wounds.');
      }, { uses: kind, kneels: true });
    } else if (kind === 'salve') {
      if (p.hp >= 100 && !this.isWounded(p)) return this.log("You aren't hurt.");
      use('Rubbing in salve', () => {
        this.healWounds(p);
        p.mending = CFG.SALVE_HEAL * (this.knows(p, 'healing') ? 2 : 1);
        this.log('The salve closes your wounds and begins to work.');
      });
    } else if (kind === 'paint') {
      const no = this.whyNotPaint(p);
      if (no) return this.log(no);
      this.startAction('Painting yourself', CFG.PAINT_SECONDS, () => { pack.remove('paint'); this.putOnPaint(p); }, { uses: kind, kneels: true });
    } else if (kind === 'snare') this.startSnare();
    else if (kind === 'mine') this.startBurying();
    else this.log(`${ITEMS[kind].label}: ${ITEMS[kind].about}`);
  },

  // Something that takes a moment. Moving, attacking or being hit stops it, and costs nothing. `how` says more about it:
  // uses (what is in their hands), walks (only running stops it), swims (it can be done in the water), kneels, held (the key to keep down), site (what is being built).
  startAction(label, seconds, done, how = {}) {
    if (!how.walks && !how.swims && this.isWading(this.player)) return this.log("You can't do that in the water.");
    this.player.action = { label, seconds, time: 0, done, ...how };
  },
  // Rivals use what they carry in the same time, and lose nothing if they're stopped.
  startUse(t, kind, seconds, act) {
    t.action = { uses: kind, seconds, time: 0, walks: seconds === CFG.USE_SECONDS, kneels: seconds !== CFG.USE_SECONDS, done: () => { if (!t.bag.count(kind)) return; if (kind !== 'water') t.bag.remove(kind); act(); } };
  },
  updateUse(t, dt) {
    const { action } = t;
    if (!action || !action.uses) return;
    if (t.running || this.isDodging(t) || t.windupUntil) { t.action = null; return; }
    if (!action.walks) t.setVelocity(0, 0);
    action.time += dt;
    if (action.time < action.seconds) return;
    t.action = null;
    action.done();
  },
  // What someone has in their hands to eat, drink, patch themselves up with or look through.
  usingNow(t) { return (t.action && t.action.uses) || (t.load && t.load.kind) || (t.glassing ? 'binoculars' : null); },
  updateAction(dt) {
    const p = this.player, { action } = p;
    if (!action) return;
    const moved = action.walks ? p.running || this.isDodging(p) : this.steering !== null || this.isDodging(p), released = action.held && !this.keys[action.held].isDown;
    if (moved || released || p.wounds.binding > 0) { this.slipOff(p); p.action = null; return; }
    action.time += dt;
    if (action.site) action.site.progress = action.time / action.seconds;
    if (action.time < action.seconds) return;
    p.action = null;
    action.done();
    SFX.pickup();
  },
  actionHint() {
    const { action } = this.player;
    return action && `${action.label}… ${Math.round((action.time / action.seconds) * 100)}%`;
  },

  // ----- recipes -----
  // Why you can't make this right now, or null if you can.
  craftBlock(recipe) {
    const p = this.player;
    if (recipe.id === 'cloak' && p.cloak) return 'You are already wearing a cloak.';
    if (recipe.needsBow && p.weapon !== 'bow' && !p.pack.count('bow')) return 'You have no bow to shoot them with.';
    if (recipe.atFire && !this.nearFire(p, CFG.FIRE_WARMTH)) return `${recipe.label}: you need to be beside a campfire.`;
    if (!p.pack.has(recipe.cost)) return `${recipe.label} needs ${this.costText(recipe)}.`;
    return null;
  },
  costText({ cost }) { return Object.entries(cost).map(([kind, n]) => `${n} ${labelOf(kind).toLowerCase()}`).join(' and '); },

  craft(recipe) {
    const p = this.player;
    if (!p.alive) return;
    const no = this.craftBlock(recipe) || (recipe.id === 'campfire' && this.atHoard(p) && this.isHolder(p) && 'You would burn your own supplies.') || (recipe.id === 'campfire' && !this.atHoard(p) && !this.canPlace(this.ahead(), CFG.CORNUCOPIA_CLEAR) && "You can't light a fire here.") || (recipe.id === 'campfire' && this.isStorming() && !this.inCave(this.ahead()) && 'No fire will burn in this rain. Only the cave is dry.');
    if (no) return this.log(no);
    this.startAction(`Making: ${recipe.label.toLowerCase()}`, this.craftSeconds(p, recipe), () => {
      if (this.craftBlock(recipe)) return;
      p.pack.pay(recipe.cost);
      if (recipe.id === 'campfire') return this.atHoard(p) ? this.ruinHoard(p) : this.lightFire(this.ahead());
      if (recipe.id === 'branch') this.lightBranch(p);
      else if (recipe.id === 'arrows') p.arrows += recipe.count;
      else if (recipe.id === 'cloak') p.cloak = true;
      else if (WEAPONS[recipe.id] && !p.weapon) p.weapon = recipe.id;
      else if (!this.give(recipe.id, recipe.count)) return;
      this.log(recipe.id === 'cloak' ? 'You wrap yourself in a hide cloak. Cold nights will hurt less.' : `You make: ${recipe.label.toLowerCase()}.`);
    });
  },

  // The spot just in front of you, where snares and fires go.
  ahead(reach = 24) { const p = this.player; return { x: p.x + Math.cos(p.rotation) * reach, y: p.y + Math.sin(p.rotation) * reach }; },
  canPlace(spot, clear = 0) { return !this.hazardAt(spot) && !this.onRock(spot) && !this.inPond(spot.x, spot.y, 1.2) && dist(spot, { x: CENTER, y: CENTER }) >= clear; },

  // ----- snares -----
  startSnare() {
    const p = this.player, spot = this.ahead();
    const near = this.nearest(this.snares, spot, CFG.SNARE_RADIUS * 2), most = this.snareLimit(p);
    if (this.snares.filter((s) => s.owner === p).length >= most) return this.log(`You can keep ${most} snares set. Take one back first.`);
    if (near || !this.canPlace(spot)) return this.log("You can't set a snare here.");
    this.startAction('Setting a snare', this.snareSeconds(p), () => {
      p.pack.remove('snare');
      this.placeSnare(spot.x, spot.y, this.aliveTributes().filter((t) => !t.isPlayer && t.notice[p.index] >= 1).map((t) => t.index));
      this.log('The snare is set.');
    }, { uses: 'snare' });
  },
  // seenBy: whoever watched it being set, and won't step in it.
  placeSnare(x, y, seenBy, owner = this.player) {
    this.snares.push({ x, y, seenBy, owner });
  },
  removeSnare(snare) { this.snares = this.snares.filter((s) => s !== snare); },
  takeSnare(snare) {
    if (!this.player.pack.room('snare')) return this.log('Your pack is full.');
    this.removeSnare(snare);
    this.player.pack.add('snare');
    SFX.pickup();
  },
  updateSnares() {
    const now = this.time.now;
    for (const snare of this.snares) {
      if (this.hazardAt(snare)) { this.removeSnare(snare); continue; }
      const { owner } = snare, prey = [...this.aliveTributes(), ...this.aliveAnimals()];
      const caught = prey.find((t) => t !== owner && !t.up && !t.leap && dist(t, snare) < CFG.SNARE_RADIUS && !this.packmates(t, owner) && !snare.seenBy.includes(t.index) && !(now < t.snareImmuneUntil));
      if (caught) this.springSnare(snare, caught);
    }
  },
  springSnare(snare, t) {
    const now = this.time.now, p = this.player, { owner } = snare, near = dist(snare, p) < 500, hold = this.snareHold(owner);
    this.removeSnare(snare);
    this.view.snareSprung(snare);
    this.soundAt(snare, SFX.chop);
    if (t.kind === 'rabbit') {
      if (owner.isPlayer) this.log(near ? 'Your snare catches a rabbit.' : 'Somewhere, one of your snares has sprung.');
      this.killAnimal(t);
      if (!owner.isPlayer && dist(owner, snare) < CFG.CHORE_RANGE) owner.gift = this.items.at(-1); // they come back for it
      return;
    }
    this.hold(t, 'snare', hold);
    t.snareImmuneUntil = now + hold + CFG.SNARE_IMMUNE_MS;
    if (t.isPlayer) this.noteCause('snare', 5, 'You were caught in a snare.');
    if (!owner.isPlayer) {
      if (t.isPlayer) this.log("A snare closes on your leg! Someone set it, and they won't be far.");
      if (!t.isAnimal && owner.alive && dist(owner, t) < CFG.SNARE_ALERT) { owner.notice[t.index] = 1; owner.lastSeen[t.index] = { x: t.x, y: t.y }; }
      return;
    }
    this.log(near ? `${t.isAnimal ? `A ${t.def.label.toLowerCase()}` : 'Someone'} is caught in your snare!` : 'Somewhere, one of your snares has sprung.');
    // caught, they look around: no free ambush
    if (!t.isAnimal && dist(t, p) < CFG.SNARE_ALERT) { t.notice[p.index] = 1; t.lastSeen[p.index] = { x: p.x, y: p.y }; }
  },
  // Something keeps them where they stand, until it lets go or a blow frees them. `by` is what: a snare, an arrow, a net.
  hold(t, by, ms) {
    Object.assign(t, { action: null, heldBy: by, heldUntil: this.time.now + ms });
    if (this.isNetted(t) && !t.isAnimal) { this.dropWindup(t); this.lowerGuard(t); }
  },
  isHeld(t) { return this.time.now < t.heldUntil; },
  freeFromSnare(t) {
    if (this.isHeld(t)) Object.assign(t, { heldUntil: 0, snareImmuneUntil: this.time.now + CFG.SNARE_IMMUNE_MS });
  },

  // ----- your campfire -----
  lightFire(spot) {
    this.fire = { ...spot, lit: this.elapsed, smoking: false, hidden: this.inCave(spot) };
    this.explain('campfire', 'Craft beside the fire for cooked meat, salve and more. Its smoke will be seen before long.');
  },
  nearOwnFire(t, range) { return !!this.fire && dist(t, this.fire) < range; },
  fires() { return [this.fire, this.campfire, this.hoard.fire, ...this.camps.map((c) => c.fire)].filter(Boolean); }, // yours, the Careers' and other rivals'
  nearFire(t, range) { return this.fires().some((f) => dist(t, f) < range); },
  stampOutFire() { this.fire = null; },
  updateFire() {
    const { fire } = this;
    if (!fire) return;
    const age = this.elapsed - fire.lit;
    if (age > CFG.FIRE_SECONDS || this.hazardAt(fire)) { this.stampOutFire(); return; }
    if (fire.smoking || fire.hidden || age < this.smokeAfter(this.player)) return;
    fire.smoking = true;
    this.disturb(fire, CFG.SMOKE_RANGE);
    this.log(this.isNight() ? 'Your fire can be seen for miles in the dark. Hunters will come.' : 'Smoke rises from your fire. Hunters will see it.');
  },

  // ----- smoke and noise -----
  // Hunters come to look at a disturbance: the first to notice claims it, so only one party goes.
  // `by` made it, and won't be curious.
  disturb({ x, y }, range, by = []) { this.disturbances.push({ x, y, range, by, until: this.elapsed + CFG.FIRE_SECONDS, party: [], checkedAt: 0 }); },
  updateDisturbances() {
    this.disturbances = this.disturbances.filter((d) => this.elapsed < d.until && !(d.checkedAt && this.time.now > d.checkedAt));
  },
  // The disturbance this hunter should be looking into, if any.
  disturbanceFor(t) {
    const mine = this.disturbances.find((d) => d.party.includes(t));
    if (mine) return this.doomedAt(mine) ? null : mine;
    if (this.isGuard(t)) return this.guardLure(t);
    const open = this.disturbances.filter((d) => !d.party.some((o) => o.alive) && dist(t, d) < d.range && !d.by.includes(t) && !this.doomedAt(d));
    const found = this.nearest(open, t);
    if (found) found.party = this.packOf(t) ? this.squad(t) : [t];
    return found;
  },
  investigate(t, d) {
    if (!d.checkedAt && dist(t, d) < 60) d.checkedAt = this.time.now + CFG.INVESTIGATE_MS;
    this.setMode(t, 'investigate', null, { x: d.x, y: d.y });
  },

  // ----- each frame -----
  updateCrafting(dt) {
    const p = this.player;
    if (p.weapon) this.explain(`trick-${p.weapon}`, `${labelOf(p.weapon)}: ${WEAPONS[p.weapon].trick.toLowerCase().replace(/^q/, 'Q')}.`);
    this.updateAction(dt);
    this.updateSnares();
    this.updateFire();
    this.updateDisturbances();
    if (p.mending > 0) {
      const heal = Math.min(p.mending, (CFG.SALVE_HEAL / CFG.SALVE_SECONDS) * (this.knows(p, 'healing') ? 2 : 1) * dt);
      p.mending -= heal;
      p.hp = Math.min(100, p.hp + heal);
    }
  },

  // ----- the night -----
  // Before dawn's snapshot: fires die, raw meat spoils, a salve finishes its work.
  craftingNight() {
    const p = this.player;
    this.stampOutFire();
    this.disturbances = [];
    Object.assign(p, { action: null, glassing: false });
    p.hp = Math.min(100, p.hp + p.mending);
    p.mending = 0;
    if (p.pack.count('meat')) this.log('The raw meat in your pack has spoiled.');
    p.pack.remove('meat', Infinity);
    this.items.filter((i) => i.kind === 'meat').forEach((i) => this.removeItem(i));
  },

  // ----- allies -----
  // Hands your ally whatever they need most from your pack. False if you have nothing to give.
  giveFromPack(ally) {
    const { pack } = this.player, i = pack.find(...['cooked', 'food', 'meat'].filter((k) => pack.count(k)));
    const food = i >= 0, water = pack.bottle && pack.bottle.full;
    if (!food && !water) return false;
    if (food && (!water || ally.hunger <= ally.thirst)) { this.eat(ally, pack.slots[i].kind); pack.removeAt(i); }
    else { this.drinkBottle(ally); pack.bottle.full = false; }
    SFX.pickup();
    return true;
  },
};
