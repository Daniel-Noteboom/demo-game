// Alliances: one pact at a time with a tribute outside the Careers. Loyalty starts modest, drains faster
// as the field shrinks, and is earned back by sharing supplies and winning fights together. At zero they turn on you.
// Mixed into GameScene, like the animals.
const AllyMixin = {
  setupAllies(saved) {
    this.pact = saved ? { ally: this.tributes[saved.ally], loyalty: saved.loyalty, warned: saved.warned } : null;
    this.talkHeld = 0; // seconds T has been held; -1 once that hold has done its job
    this.spotAt = 0;
  },
  pactSnapshot() { return this.pact && { ally: this.pact.ally.index, loyalty: this.pact.loyalty, warned: this.pact.warned }; },
  isAlly(t) { return !!this.pact && this.pact.ally === t; },

  // ----- making a pact -----
  // Someone who might hear you out: not in the Careers, not wronged by you, not already attacking you. In the bloodbath, only your partner.
  // Someone on the ground will listen to anyone.
  approachable(t) {
    if (this.isBloodbath() && !this.isPartner(t, this.player)) return false;
    return t.alive && !t.isPlayer && !t.info.pack && !this.packOf(t) && !t.asleep && (!!t.down || (!t.grudge && t.aggro !== this.player && this.time.now > t.truceUntil));
  },

  // From the same district, or sworn to each other in the Training Centre. Partners leave each other be until one draws blood or too few are left.
  isPartner(a, b) {
    return a !== b && !a.isAnimal && !b.isAnimal && (a.info.district === b.info.district || this.isSworn(a, b)) && this.fieldLeft() > CFG.PARTNER_UNTIL
      && !(b.isPlayer && a.grudge) && !(a.isPlayer && b.grudge);
  },

  // Come slowly (or having saved them) and a tribute hesitates for a few seconds instead of running or attacking.
  hearsOut(t, near) {
    const p = this.player, now = this.time.now;
    const partner = this.isPartner(t, p);
    if (this.pact || !this.approachable(t) || dist(t, p) > CFG.PARLEY_RANGE) return false;
    if (partner) return this.talkHeld > 0 || (!near && dist(t, p) < CFG.TALK_RANGE * 1.5);
    if (this.owes(t, p)) return this.talkHeld > 0 || dist(t, p) < CFG.TALK_RANGE * 1.5;
    if (near !== p) return false;
    if (now < p.revealedUntil) return false; // you're in a fight
    if (!p.sneaking && !this.talkHeld) return false;
    if (now > t.parleyUntil + CFG.PARLEY_REST_MS) t.parleyUntil = now + CFG.PARLEY_MS;
    return now < t.parleyUntil;
  },

  // Why they would say no, as { words, said } (see js/voices.js), or null if they'd accept.
  refusal(t) {
    const name = t.info.name;
    if (this.fieldLeft() <= CFG.PACT_MIN_FIELD) return { words: `${name} shakes their head. Too few are left to trust anyone.` };
    if (this.isPartner(t, this.player)) return null;
    if (t.info.type === 'hunter' && this.rank(this.player) === 0) return { words: `${name} looks at your empty hands. "Come back with a weapon."`, said: 'weapon' };
    if (!this.owes(t, this.player) && !this.canShare()) return { words: `You are too hungry or thirsty to share with ${name}.` };
    return null;
  },
  canShare() { return Math.min(this.player.hunger, this.player.thirst) > CFG.SHARE_COST + 10; },
  giveSupplies(t) {
    const p = this.player;
    p.hunger -= CFG.SHARE_COST;
    p.thirst -= CFG.SHARE_COST;
    t.hunger = Math.min(100, t.hunger + CFG.SHARE_COST);
    t.thirst = Math.min(100, t.thirst + CFG.SHARE_COST);
    SFX.pickup();
  },

  offerPact(t) {
    const no = this.refusal(t);
    if (no) {
      this.log(no.words);
      if (no.said) this.speak(t, no.said);
      t.parleyUntil = Math.min(t.parleyUntil, this.time.now + 1500); // time to back away
      return;
    }
    const partner = this.isPartner(t, this.player);
    if (partner) {
      this.log(`${t.info.name} grins. "I hoped I'd find you." You are allies.`);
      this.speak(t, 'found');
    } else if (this.owes(t, this.player)) this.log(`${t.info.name} hasn't forgotten what you did for them. You are allies.`);
    else { this.giveSupplies(t); this.log(`You share your supplies with ${t.info.name}. You are allies, for now.`); }
    if (t.down) this.getUp(t);
    this.breakCamp([t]);
    this.pact = { ally: t, loyalty: (partner ? CFG.PARTNER_LOYALTY : CFG.LOYALTY_START[t.info.type]) + (this.owes(t, this.player) ? CFG.LOYALTY_RESCUE : 0), warned: false };
    Object.assign(t, { debt: null, grudge: false, truceUntil: 0, notice: {}, thinkAt: 0 });
    this.story.allies.push({ name: t.info.name, end: null });
    this.keepStill('ally');
  },

  // T near a stranger: hold to offer a pact. T near your ally: tap to share supplies, hold to part ways.
  // Returns the hint to show; `pressing` hints outrank the everyday ones.
  updateTalk(dt) {
    const p = this.player, down = this.keys.T.isDown, held = this.talkHeld;
    const ally = this.pact && this.pact.ally;
    const who = ally || this.nearest(this.tributes.filter((t) => this.approachable(t)), p, CFG.TALK_RANGE);
    if (held < 0) { // wait for the key to come up
      if (!down) this.talkHeld = 0;
      return null;
    }
    if (!who || dist(who, p) > CFG.TALK_RANGE) {
      this.talkHeld = 0;
      const far = !ally && this.nearest(this.tributes.filter((t) => this.approachable(t) && !t.concealed && this.isLit(t)), p, 300);
      const band = !ally && !far && this.nearest(this.tributes.filter((t) => t.alive && !t.concealed && !t.info.pack && this.packOf(t) && this.isLit(t)), p, 200);
      if (band) return { text: 'They have each other, and want no one else' };
      return far ? { text: this.isPartner(far, p) ? `${far.info.name}, ${far.sworn ? 'who promised to join you' : 'from your district'}. Get close to talk` : 'Sneak (Shift) up to them to talk' } : null;
    }
    const name = who.info.name;
    const done = down && held + dt >= CFG.TALK_SECONDS;
    const percent = Math.round((held / CFG.TALK_SECONDS) * 100);
    this.talkHeld = done ? -1 : down ? held + dt : 0;

    if (!ally) {
      if (down) who.notice[p.index] = 1; // they hear you
      if (done) { this.offerPact(who); return null; }
      const partner = this.isPartner(who, p), owes = this.owes(who, p);
      if (!down && held > 0 && held < 0.4 && !who.down && !partner && !owes) { this.feed(who); return null; }
      const price = owes || partner ? '' : ` (gives ${CFG.SHARE_COST} food and water)`;
      return { pressing: true, text: held > 0 ? `Talking to ${name}… ${percent}%` : who.down ? `Hold T  Help ${name} up, and take them with you${price}` : `${partner || owes ? '' : `T  Feed ${name}, and they'll owe you   ·   `}Hold T  Offer an alliance${price}` };
    }
    if (done) {
      this.log(`You and ${name} part ways. They'll keep their distance for a while.`);
      this.allyEnds('parted');
      this.endPact();
      return null;
    }
    if (!down && held > 0 && held < 0.4) this.shareWithAlly();
    if (held > 0.4) return { pressing: true, text: `Parting ways with ${name}… ${percent}%` };
    return this.loyaltyMood() === 'loyal' ? null : { text: `T  Share supplies with ${name}   ·   Hold T  Part ways` };
  },

  shareWithAlly() {
    const { ally } = this.pact;
    if (!this.giveFromPack(ally)) {
      if (!this.canShare()) { this.log('You are too hungry or thirsty to share.'); return; }
      this.giveSupplies(ally);
    }
    this.addLoyalty(CFG.LOYALTY_SHARE);
    this.log(`You share your supplies with ${ally.info.name}.`);
  },

  // ----- keeping it -----
  addLoyalty(n) {
    const pact = this.pact;
    pact.loyalty = clamp(pact.loyalty + n, 0, Math.min(100, CFG.LOYALTY_CAP * this.fieldLeft()));
    if (pact.loyalty >= CFG.LOYALTY_WARN) pact.warned = false;
  },
  loyaltyMood() {
    const l = this.pact.loyalty;
    return l >= CFG.LOYALTY_UNEASY ? 'loyal' : l >= CFG.LOYALTY_WARN ? 'uneasy' : 'watching you';
  },

  updatePact(dt) {
    if (!this.pact) return;
    const pact = this.pact, { ally } = pact, p = this.player, name = ally.info.name;
    const field = this.fieldLeft();
    if (field === 2) {
      this.log(`Only you and ${name} are left. The alliance is over.`);
      this.allyEnds('last');
      this.endPact(CFG.LAST_TWO_TRUCE_MS);
      return;
    }
    const starving = Math.min(ally.hunger, ally.thirst) < 20;
    const perMin = CFG.LOYALTY_DRAIN + CFG.LOYALTY_DRAIN_FIELD * Math.max(0, CFG.LOYALTY_FIELD - field) + (starving ? CFG.LOYALTY_DRAIN_STARVING : 0);
    this.addLoyalty((-perMin / 60) * dt);
    if (pact.loyalty < CFG.LOYALTY_WARN && !pact.warned) {
      pact.warned = true;
      this.log(`${name} has gone quiet, and keeps watching you.`);
    }
    const opening = pact.loyalty < CFG.LOYALTY_WARN && p.hp < CFG.BETRAY_HP && dist(ally, p) < 150;
    if (pact.loyalty <= 0 || opening) this.betray();
  },

  // They strike if they like their chances, and slip away if they don't.
  betray() {
    const { ally } = this.pact, p = this.player;
    this.endPact();
    ally.grudge = true;
    if (this.rank(ally) === 0 || this.outmatched(ally, p)) {
      this.log(`${ally.info.name} no longer trusts you, and slips away.`);
      this.allyEnds('left');
      return;
    }
    this.log(`${ally.info.name} turns on you!`);
    this.allyEnds('betrayed');
    ally.truceUntil = 0;
    this.provoke(ally, p);
  },

  endPact(truceMs = CFG.PART_TRUCE_MS) {
    const { ally } = this.pact;
    this.pact = null;
    Object.assign(ally, { truceUntil: this.time.now + truceMs, aggro: null, mode: 'wander', target: null, dest: null, thinkAt: 0 });
  },

  // An ally on the edge doesn't wait for morning: they leave in the night, with your weapon if it beats theirs.
  allyNight(sheltered) {
    if (!this.pact) return;
    const { ally, loyalty } = this.pact, p = this.player;
    if (loyalty >= CFG.LOYALTY_WARN) {
      if (sheltered && dist(ally, p) < 200) ally.hp = Math.min(100, ally.hp + CFG.NIGHT_SHELTER_HEAL);
      return;
    }
    const loot = this.rank(p) > this.rank(ally) ? p.weapon : null;
    this.log(`${ally.info.name} is gone${loot ? `, and so is your ${labelOf(loot).toLowerCase()}` : ''}.`);
    if (loot) {
      Object.assign(ally, { weapon: loot, arrows: ally.arrows + p.arrows });
      Object.assign(p, { weapon: null, arrows: 0 });
    }
    this.allyEnds('left');
    this.endPact(0);
    ally.grudge = true;
    const far = this.wildSpot();
    ally.body.reset(far.x, far.y);
  },

  // ----- what everyone's deeds mean for a pact -----
  noteBlow(t, src) {
    if (!src || src.isAnimal) return;
    if (!t.isAnimal) { this.breakDebts(t, src); this.breakTruce(t, src); }
    if (!src.isPlayer) return;
    Object.assign(src, { foe: t, foeUntil: this.time.now + 6000 });
    if (t.isAnimal) return;
    t.grudge = true;
    this.noteRescue(t, src);
  },
  noteDeath(t, src) {
    if (!this.pact) return;
    if (this.isAlly(t)) {
      this.log(`Your ally ${t.info.name} has fallen.`);
      this.allyEnds(src && src.isPlayer ? 'killed' : 'died');
      this.pact = null;
    } else if (src && (src.isPlayer || this.isAlly(src))) this.addLoyalty(CFG.LOYALTY_KILL);
  },

  // ----- ally AI -----
  // Who the two of you should be fighting: whoever is on the ally, on you, or that you just struck.
  allyThreat(t) {
    const p = this.player, now = this.time.now;
    if (t.aggro && (!t.aggro.alive || dist(t, t.aggro) > 400 || now > t.chaseUntil)) t.aggro = null;
    if (t.aggro) return t.aggro;
    const onUs = [...this.aliveTributes(), ...this.aliveAnimals()]
      .filter((o) => (o.target === p || o.target === t) && ['fight', 'chase', 'charge'].includes(o.mode));
    const close = this.nearest(onUs, t, 300);
    if (close) return close;
    const foe = p.foe;
    return foe && foe.alive && !this.isHarmless(foe) && now < p.foeUntil && dist(t, foe) < 300 ? foe : null;
  },

  thinkAlly(t) {
    const p = this.player, apart = dist(t, p);
    this.callOut(t, this.look(t));

    const threat = this.allyThreat(t);
    if (threat && apart < 450) {
      if (this.rank(t) > 0 && t.hp > 30) return this.setMode(t, 'fight', threat);
      if (dist(t, threat) < 200) return this.flee(t, threat);
    }
    this.useBag(t, threat);
    if (!threat && this.canBind(t)) return this.setMode(t, 'bind', null, { x: t.x, y: t.y });
    if (this.fetchGift(t)) return;
    if (t.thirst < 45 || (t.mode === 'drink' && t.thirst < 95)) return this.setMode(t, 'drink', null, this.nearestPondPoint(t));
    if (apart < 350) {
      const food = t.hunger < 45 && this.nearest([...this.items.filter((i) => FOODS.includes(i.kind)), ...this.ripeFor(t)].filter((o) => !this.doomedAt(o)), t, 350);
      if (food) return this.setMode(t, 'goto', null, food);
      const mine = this.rank(t);
      const better = this.nearest(this.items.filter((i) => !this.doomedAt(i) && this.rankFor(t, i) > mine), t, 220);
      if (better) return this.setMode(t, 'goto', null, better);
    }
    if (!threat && apart < CFG.BAND_RANGE && !p.hidden && this.thinkChores(t, { only: (chore) => chore.quick, range: CFG.BAND_RANGE })) return;
    // walk at your shoulder, or tuck in beside you when you're hiding
    const gap = p.hidden || p.sheltered ? 24 : 50;
    const side = Phaser.Math.Angle.Between(p.x, p.y, t.x, t.y);
    this.setMode(t, 'follow', null, { x: p.x + Math.cos(side) * gap, y: p.y + Math.sin(side) * gap });
  },

  // A second pair of eyes: allies see farther and warn you about hunters.
  callOut(t, seen) {
    const now = this.time.now;
    const hunter = now > this.spotAt && this.nearest(seen.filter((o) => o.info.type === 'hunter'), t);
    if (!hunter) return;
    this.spotAt = now + 20000;
    const { words, said } = this.sighting(hunter);
    this.log(`${t.info.name} whispers: "${words}."`);
    this.speak(t, ...said);
  },
};
