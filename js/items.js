// What each thing you can carry does when it's used, by you or by a rival. What it is called and how it stacks is in ITEMS (js/config.js);
// when a rival reaches for one is up to them (js/camps.js). Mixed into GameScene.
const unhurt = (s, t) => t.hp >= 100 && !s.isWounded(t) && "You aren't hurt.";
const skillAt = (s, t) => (s.knows(t, 'healing') ? 2 : 1);

// label = what they are doing meanwhile, seconds = how long it takes if not CFG.USE_SECONDS, kneels = it can't be done at a walk, sound = as they begin.
// whyNot says what is against it, and nothing is spent then. done is what it does, once it is out of the pack, and said is what you're told.
// starts is for what needs more than time, such as a place to put it, and toggles for what you only put on or take off.
const MEAL = { label: 'Eating', whyNot: (s, t) => t.hunger >= 99 && "You aren't hungry.", done: (s, t, kind) => s.eat(t, kind) };
const USES = {
  food: MEAL, cooked: MEAL, meat: MEAL,
  water: {
    label: 'Drinking', sound: () => SFX.gulp(), done: (s, t) => s.drinkBottle(t),
    whyNot: (s, t) => (!s.bagOf(t).bottle.full ? 'Your bottle is empty. Hold E by water to fill it.' : t.thirst >= 99 && "You aren't thirsty."),
  },
  herbs: {
    label: 'Pressing herbs into the cut', said: 'You press herbs into the cut. The bleeding slows.', done: (s, t) => s.bindWound(t),
    whyNot: (s, t) => !s.isBleeding(t) && 'Herbs bind a cut, and you have none open.',
  },
  bandage: {
    label: 'Bandaging', seconds: CFG.BANDAGE_SECONDS, kneels: true, heals: CFG.BANDAGE_HEAL, said: 'You bandage your wounds.', whyNot: unhurt,
    done(s, t) { s.healWounds(t); t.hp = Math.min(100, t.hp + this.heals * skillAt(s, t)); },
  },
  salve: {
    label: 'Rubbing in salve', heals: CFG.SALVE_HEAL, said: 'The salve closes your wounds and begins to work.', whyNot: unhurt,
    done(s, t) { s.healWounds(t); t.mending = this.heals * skillAt(s, t); }, // see mend
  },
  paint: { label: 'Painting yourself', seconds: CFG.PAINT_SECONDS, kneels: true, whyNot: (s, t) => s.whyNotPaint(t), done: (s, t) => s.putOnPaint(t) },
  snare: { starts: (s) => s.startSnare() },
  mine: { starts: (s) => s.startBurying() },
  binoculars: { toggles: (s) => s.toggleBinoculars() },
  nightglasses: { toggles: (s) => s.toggleNightGlasses() },
};

const ItemMixin = {
  eat(t, kind) { t.hunger = Math.min(100, t.hunger + CFG.FOOD_VALUE[kind]); if (t.isPlayer) this.log(`You eat the ${labelOf(kind).toLowerCase()}.`); },
  drinkBottle(t) { t.thirst = Math.min(100, t.thirst + CFG.BOTTLE_VALUE); if (t.isPlayer) this.log('You drink a bottle of water.'); },

  // You press the key of a slot. Returns true if it holds something to put on or look through, which works even with your hands full.
  toggleItem(i) {
    const slot = this.player.pack.slots[i], { toggles } = (slot && USES[slot.kind]) || {};
    if (toggles) toggles(this);
    return !!toggles;
  },
  useItem(i) {
    const p = this.player, slot = p.pack.slots[i];
    if (!slot || !p.alive || (p.action && p.action.uses)) return; // one thing at a time
    const { kind } = slot, use = USES[kind];
    if (WEAPONS[kind]) return this.swapWeapon(i);
    if (THROWN[kind]) return this.startThrow(p, kind);
    if (use && use.starts) return use.starts(this);
    if (!use || !use.done) return this.log(`${ITEMS[kind].label}: ${ITEMS[kind].about}`);
    const no = use.whyNot(this, p);
    if (no) return this.log(no);
    this.startUse(p, kind);
    if (use.sound) use.sound();
  },
  swapWeapon(i) {
    const p = this.player, { slots } = p.pack, { kind } = slots[i];
    [slots[i].kind, p.weapon] = [p.weapon, kind];
    if (!slots[i].kind || slots[i].kind === 'branch') slots[i] = null; // swapped for something else, it goes out
    p.lastAttack = this.time.now;
    SFX.click();
  },
  // It takes a rival as long as it takes you, and whoever is stopped loses nothing.
  startUse(t, kind) {
    const use = USES[kind], { label, seconds = CFG.USE_SECONDS, kneels = false, said } = use, how = { uses: kind, kneels, walks: !kneels };
    const done = () => {
      const bag = this.bagOf(t);
      if (!bag.count(kind)) return;
      if (kind === 'water') bag.bottle.full = false; else bag.remove(kind);
      use.done(this, t, kind);
      if (said && t.isPlayer) this.log(said);
    };
    if (t.isPlayer) this.startAction(label, seconds, done, how);
    else t.action = { label, seconds, time: 0, done, ...how };
  },

  // A salve works over CFG.SALVE_SECONDS: t.mending is the health still to come. At night it finishes its work.
  mend(t, dt = Infinity) {
    const heal = Math.min(t.mending, (CFG.SALVE_HEAL / CFG.SALVE_SECONDS) * skillAt(this, t) * dt);
    t.mending -= heal;
    t.hp = Math.min(100, t.hp + heal);
  },

  // Someone has made what a recipe is for. Returns false if it didn't fit in your pack, and lies at your feet.
  receive(t, { id, count }) {
    if (id === 'branch') this.lightBranch(t);
    else if (id === 'arrows') t.arrows += count;
    else if (id === 'cloak') t.cloak = true;
    else if (WEAPONS[id] && !(t.isPlayer && t.weapon)) this.wield(t, id); // you keep what you hold, and pack the new one
    else if (t.isPlayer) return this.give(id, count);
    else if (ITEMS[id]) t.bag.add(id);
    return true;
  },
};
