// Brindles: striped beasts the Gamemakers let into some of the far zones, in place of fire or poison. The ground is theirs from then on.
// A collar turns them back at its edge, so it can be entered: quietly, for what lies there, or fast, with someone behind you who hasn't
// noticed whose ground it is. Mixed into GameScene, on top of the animals.
const BRINDLE_LAND = ['forest', 'hills', 'ruins']; // where they may be let in
const BRINDLE_PRIZES = ['spear', 'axe', 'bow']; // one of these lies on their ground, dropped there to tempt people in

const BrindleMixin = {
  brindles() { return this.aliveAnimals().filter((a) => a.keeps); },
  brindlesOf(zone) { return this.brindles().filter((a) => a.keeps === zone); },

  // ----- coming and going -----
  updateBrindles() {
    for (const z of this.zones) {
      if (z.kind !== 'brindles' || this.zoneAge(z) < 0 || z.postedOn === this.day) continue;
      z.postedOn = this.day; // and again each dawn, for those killed
      z.prizeDue = z.at >= (this.day - 1) * CFG.DAY_SECONDS; // only once
      this.postBrindles(z);
    }
    this.zones.filter((z) => z.prizeDue && z.stage === 'closed').forEach((z) => this.dropPrize(z));
    // once fire or poison is sent for their ground, they are called off
    this.brindles().filter((a) => a.keeps.kind !== 'brindles').forEach((a) => { a.alive = false; a.body.enable = false; this.view.died(a); });
    this.hearBrindles();
  },
  // From the rim, as far from you as it goes.
  postBrindles(z) {
    const rim = Array.from({ length: 9 }, (_, i) => { const a = (z.wedge + (i / 8 - 0.5) * 0.8) * WEDGE_ANGLE; return this.insideOf(z, { x: CENTER + Math.cos(a) * CFG.WORLD, y: CENTER + Math.sin(a) * CFG.WORLD }, 0); });
    const from = rim.filter((at) => !this.onRock(at) && !this.inPond(at.x, at.y, 1.4)).sort((a, b) => dist(b, this.player) - dist(a, this.player));
    for (let i = this.brindlesOf(z).length; i < CFG.BRINDLE_PACK; i++) {
      const at = from[i % from.length] || rim[i];
      Object.assign(this.spawnAnimal('brindle', at.x, at.y), { keeps: z });
    }
  },
  dropPrize(z) {
    const deep = (at) => dist(at, { x: CENTER, y: CENTER }), at = Array.from({ length: 3 }, () => this.spotOn(z, 90)).reduce((a, b) => (deep(b) > deep(a) ? b : a)), kind = this.rnd.pick(BRINDLE_PRIZES);
    z.prizeDue = false;
    this.gifts.push({ to: {}, kind, x: at.x, y: at.y, lands: this.elapsed + CFG.GIFT_FALL, chimeAt: 0 });
    if (dist(at, this.player) < CFG.GIFT_CHIME) this.log('A chime, not far off. The Gamemakers have left bait on dangerous ground.');
  },
  // Somewhere on their ground, at least this far in.
  spotOn(z, depth) {
    for (let i = 0; i < 80; i++) {
      const a = (z.wedge + this.rnd.realInRange(-0.5, 0.5)) * WEDGE_ANGLE, r = this.rnd.realInRange(z.inner, CFG.WORLD * Math.SQRT1_2);
      const at = this.insideOf(z, { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }, depth);
      if (!this.onRock(at) && !this.inPond(at.x, at.y, 1.3) && !this.trees.some((tr) => dist(tr, at) < 30)) return at;
    }
    return this.insideOf(z, { x: CENTER, y: CENTER }, depth);
  },

  // ----- what goes on in their heads -----
  thinkBrindle(a) {
    const now = this.time.now, z = a.keeps, strayed = this.outsideBy(z, a), roused = a.aggro && a.aggro.alive && now < a.aggroUntil;
    if (strayed > (roused ? CFG.BRINDLE_ENRAGED : a.quarry ? a.leash : CFG.BRINDLE_LEASH[0]) && a.mode !== 'evacuate') this.heel(a);
    if (now < a.heeledUntil) return this.setMode(a, 'evacuate', null, this.insideOf(z, a, 90));

    const foe = this.quarry(a, roused);
    if (foe) return this.setMode(a, 'chase', foe);
    if (roused) return this.setMode(a, 'evacuate', null, this.insideOf(z, a, 320)); // shot at from out of reach: farther in
    Object.assign(a, { aggro: null, quarry: null });

    const meat = this.nearest(this.items.filter((i) => i.kind === 'meat' && this.outsideBy(z, i) === 0), a, CFG.BRINDLE_BAIT);
    if (meat) return this.goForMeat(a, meat);
    a.chewing = 0;

    const near = this.nearest(this.aliveTributes().filter((t) => this.outsideBy(z, t) === 0 && this.brindleSees(a, t)), a);
    if (near && !this.beyondReach(a, near)) return this.giveTongue(a, near);
    // up a tree or on a crag, where they can't follow: round and round beneath
    if (near) { const turn = now / 1400 + this.animals.indexOf(a) * 1.6; return this.setMode(a, 'pace', null, this.insideOf(z, { x: near.x + Math.cos(turn) * 80, y: near.y + Math.sin(turn) * 80 }, 20)); }

    const passing = this.nearest(this.aliveTributes().filter((t) => this.outsideBy(z, t) < CFG.BRINDLE_PACE && this.brindleSees(a, t)), a);
    if (passing) { // side by side, not on top of each other
      const along = Math.atan2(passing.y - CENTER, passing.x - CENTER) + Math.PI / 2, off = (this.brindlesOf(z).indexOf(a) - 1) * 46;
      return this.setMode(a, 'pace', null, this.insideOf(z, { x: passing.x + Math.cos(along) * off, y: passing.y + Math.sin(along) * off }, 24));
    }
    this.rove(a);
  },
  brindleSees(a, t) {
    const sight = (this.isDusk() ? a.def.duskSight : a.def.sight) * (this.loudness(t) >= CFG.NOISE.run ? CFG.BRINDLE_ALERT : 1);
    return !this.wallBetween(a, t) && dist(a, t) <= sight * this.showing(t) * (t.sneaking && !t.hidden ? CFG.BRINDLE_SNEAK : 1);
  },
  // Whoever they're after already, as long as it makes sense to go on. Whoever drew blood comes first.
  quarry(a, roused) {
    const t = roused ? a.aggro : a.quarry, far = roused ? CFG.BRINDLE_ENRAGED : a.leash;
    return t && t.alive && !this.beyondReach(a, t) && this.outsideBy(a.keeps, t) <= far && (roused || dist(a, t) < a.def.sight * 1.7) ? t : null;
  },
  // One has seen somebody. The others near it come too.
  giveTongue(a, t) {
    this.brindlesOf(a.keeps).filter((o) => o === a || (!o.quarry && !o.aggro && dist(o, a) < CFG.BRINDLE_CALL)).forEach((o) => { o.quarry = t; o.leash = this.rnd.between(...CFG.BRINDLE_LEASH); });
    this.laughFrom(a);
    this.setMode(a, 'chase', t);
  },
  // The collar bites. It drops whoever it was after and goes back in.
  heel(a) {
    const now = this.time.now;
    Object.assign(a, { heeledUntil: now + CFG.BRINDLE_HEEL_MS, flaredAt: now, aggro: null, quarry: null, crouchUntil: 0 });
    a.setVelocity(0, 0);
    this.soundAt(a, SFX.collar);
  },
  goForMeat(a, meat) {
    const now = this.time.now;
    if (dist(a, meat) > 22) { a.chewing = 0; return this.setMode(a, 'follow', null, { x: meat.x, y: meat.y }); }
    a.chewing = a.chewing || now + CFG.BRINDLE_CHEW_MS;
    if (now >= a.chewing) { a.chewing = 0; this.removeItem(meat); }
    this.setMode(a, 'chew', null, { x: a.x, y: a.y });
  },
  // Round their ground, half the time along its edge, which is where the path comes from.
  rove(a) {
    const now = this.time.now;
    if (a.mode === 'wander' && a.dest && dist(a, a.dest) >= 24 && now < a.roveUntil) return;
    const at = this.spotOn(a.keeps, 24), edge = this.rnd.frac() < 0.5;
    this.setMode(a, 'wander', null, edge ? this.insideOf(a.keeps, this.towards(at, { x: CENTER, y: CENTER }, 0.6), 24) : at);
    Object.assign(a, { idleUntil: now + this.rnd.between(300, 2200), roveUntil: now + 12000 });
  },
  towards(from, to, share) { return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }; },

  // ----- what gives them away -----
  laughFrom(at) {
    if (dist(at, this.player) < CFG.BRINDLE_LAUGH * this.muffled()) this.hearFrom(at, CFG.BRINDLE_LAUGH * this.muffled(), SFX.laugh, CFG.HEARING_ERROR);
  },
  // Now and then one laughs at nothing. The timing is yours alone, so it never changes how a seed plays out.
  hearBrindles() {
    const now = this.time.now, near = this.nearest(this.brindles(), this.player, CFG.BRINDLE_LAUGH);
    if (!near) return;
    if (this.view.shows(near) && this.isLit(near)) this.explain('brindles', 'Brindles. The Gamemakers have given them this ground, and their collars turn them back at its edge. Sneak and they may miss you.');
    if (now < (this.laughAt || 0)) return;
    this.laughAt = now + this.luck.between(...CFG.BRINDLE_LAUGH_MS);
    this.laughFrom(near);
  },
  // The red light on a collar, which shows in the dark: flare is 1 as it bites and 0 at rest.
  collarOf(a) { return { x: a.x + Math.cos(a.rotation) * 8, y: a.y + Math.sin(a.rotation) * 8, flare: a.flaredAt ? clamp(1 - (this.time.now - a.flaredAt) / 700, 0, 1) : 0 }; },
  // Bones along the edge of their ground, just inside it: { x, y, turn }.
  bones() {
    return this.zones.filter((z) => z.kind === 'brindles' && z.stage === 'closed').flatMap((z) => (z.bones = z.bones || this.scatterBones(z)));
  },
  scatterBones(z) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-bones-${z.wedge}`]);
    return Array.from({ length: 13 }, (_, i) => {
      const a = (z.wedge + ((i + rnd.realInRange(0.2, 0.8)) / 13 - 0.5)) * WEDGE_ANGLE, r = z.inner + rnd.between(18, 70);
      return { ...this.insideOf(z, { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }, 18), turn: rnd.realInRange(0, 6) };
    }).filter((at) => !this.onRock(at) && !this.inPond(at.x, at.y, 1.2));
  },

  // ----- rivals -----
  // What on their ground is worth the risk to t, or null.
  prizeFor(t) {
    const need = this.needFor(t.hunger), wants = (i) => (WEAPONS[i.kind] ? this.rankFor(t, i) > this.rank(t) : FOODS.includes(i.kind) ? need > 0 && this.hasRoomFor(t, i.kind) : ['salve', 'bandage'].includes(i.kind) && this.hasRoomFor(t, i.kind));
    const seen = (i) => this.brindles().some((a) => dist(a, i) < CFG.BRINDLE_PACE && dist(a, t) < CFG.SIGHT); // not while one is standing over it
    return this.nearest(this.items.filter((i) => { const z = this.takenAt(i); return z && z.kind === 'brindles' && wants(i) && !seen(i); }), t, CFG.BRINDLE_REACH);
  },
};
