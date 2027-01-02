// Crags: slabs of bare rock standing above the land. Anyone can climb one with R; those who know climbing do it in half the time.
// Where you stand is how high you are: inside a crag's oval you're on top of it, so nothing else needs to keep track (docs/adr/0007-where-you-stand-is-how-high-you-are.md).
// Its edge is solid to everyone, except while they climb it, leap off, or are knocked off. Also here: jumping, over rocks and snares as well as off a crag.
// Leaps are { kind, from, to, at, ms }: jump, mantle (the last heave onto the top, or onto a beam), lower (climbing back down) and fall.
// Mixed into GameScene.
const CragMixin = {
  // ----- the land -----
  // Put down after everything has grown, where the least is in the way, so what grew elsewhere stays as it was.
  buildCrags() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-crags`]);
    this.crags = [];
    this.rims = this.physics.add.staticGroup();
    const fromWater = (crag) => Math.min(...this.ponds.map((p) => dist(p, crag)));
    this.site.crags.forEach(({ biome, holds, double = false, byWater = false, wedge = null }) => {
      const [long, short] = double ? [CFG.DOUBLE_LONG, CFG.DOUBLE_SHORT] : [CFG.CRAG_LONG, CFG.CRAG_SHORT];
      let best = null, least = Infinity;
      for (let tries = 0; tries < (wedge === null ? 240 : 1200); tries++) {
        const crag = { ...this.somewhereIn(biome, tries % 2 === 0, rnd), rx: rnd.between(...long), ry: rnd.between(...short), tier: 1, base: null, tint: this.site.look.tint.rock };
        if ((wedge !== null && wedgeOf(crag) !== wedge) || !this.cragFits(crag)) continue;
        const inTheWay = byWater ? fromWater(crag) : this.trees.filter((tr) => this.pondValue({ ...crag, rx: crag.rx + CFG.CRAG_CLEAR, ry: crag.ry + CFG.CRAG_CLEAR }, tr.x, tr.y) < 1).length;
        if (inTheWay < least) { best = crag; least = inTheWay; }
      }
      if (!best) return;
      this.raiseCrag(best);
      const top = double ? { ...best, rx: best.rx - CFG.DOUBLE_LEDGE, ry: best.ry - CFG.DOUBLE_LEDGE, tier: 2, base: best } : best;
      if (double) this.raiseCrag(top);
      this.addItem(holds, top.x, top.y);
    });
  },
  // The colours of the earth on top, before the rock's own is laid over it.
  soilOn(crag) { return crag.tint ? ['#a8a390', '#979281'] : BIOMES[this.biomeAt(crag)].ground; },
  cragFits(crag) {
    const reach = crag.rx + CFG.CRAG_CLEAR, inland = reach + 60;
    if (Math.min(crag.x, crag.y) < inland || Math.max(crag.x, crag.y) > CFG.WORLD - inland || dist(crag, { x: CENTER, y: CENTER }) < CFG.CLOSE_CORE + reach) return false;
    if (this.crags.some((o) => dist(o, crag) < reach + o.rx + CFG.CRAG_CLEAR) || [this.cave, this.cache, ...this.walls].some((o) => dist(o, crag) < reach + 60)) return false;
    return this.riverGap(crag) > reach && ![...this.ponds, ...this.mud].some((p) => dist(p, crag) < reach + p.rx);
  },
  raiseCrag(crag) {
    const bare = crag.rx > CFG.CRAG_LONG[1];
    this.crags.push(crag);
    // nothing solid may stand where people climb, nor anything on a double crag's walkway: it goes to the foot of the rock
    const clear = (things, room) => things.forEach((o) => { const { gap, at } = this.edgeOf(crag, o); if (gap < room && (bare || gap > -room)) this.moveTo(o, at(room)); });
    clear(this.trees, CFG.CRAG_CLEAR);
    clear([...this.bushes, ...this.herbs, ...this.grass], CFG.CRAG_STEP);
    const n = Math.ceil((Math.PI * (crag.rx + crag.ry)) / CFG.RIM_GAP);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, zone = this.add.zone(crag.x + Math.cos(a) * crag.rx, crag.y + Math.sin(a) * crag.ry, CFG.RIM * 2, CFG.RIM * 2);
      this.physics.add.existing(zone, true);
      zone.body.setCircle(CFG.RIM);
      zone.crag = crag;
      this.rims.add(zone);
    }
  },
  moveTo(thing, { x, y }) {
    Object.assign(thing, { x, y });
    if (thing.solid) { thing.solid.setPosition(x, y); thing.solid.body.updateFromGameObject(); }
  },
  setupRims() {
    this.physics.add.collider(this.tributeGroup, this.rims, null, (t, rim) => !(t.leap && t.leap.crag === rim.crag));
    this.physics.add.collider(this.animalGroup, this.rims);
    // Arrows clear the edge, but one shot up from below stops at the far side of the top.
    this.physics.add.overlap(this.arrowGroup, this.rims, (arrow) => this.arrowStuck(arrow), (arrow, { crag }) => {
      if (this.isOver(crag, arrow.from)) return false;
      const { gap, out } = this.edgeOf(crag, arrow);
      return Math.abs(gap) < 10 && Math.cos(arrow.rotation) * out.x + Math.sin(arrow.rotation) * out.y > 0;
    });
  },

  // ----- how high -----
  // The rock under their feet: on a double crag, the upper half where they're on it, and otherwise the lower. Null on the ground.
  cragAt(point) { return this.crags.filter((c) => this.isOver(c, point)).at(-1) || null; }, // an upper half always comes after its base
  isOver(crag, { x, y }) { return this.pondValue(crag, x, y) < 1; },
  tierAt(point) { const crag = this.cragAt(point); return crag ? crag.tier : 0; },
  // One on a crag and the other not, or on different ones. Blades, teeth and hands don't reach.
  apart(a, b) { return this.cragAt(a) !== this.cragAt(b); },
  canTouch(t, thing, reach) { return dist(t, thing) <= reach && !this.apart(t, thing); },
  // Out of reach of anything but arrows: on another level, or up a tree. Only the strong and those who climb reach into the
  // branches, and they must first be close enough to see who is there. Someone on their way up a crag can be hit from both levels.
  beyondReach(a, t) {
    if (t.up && (a.isAnimal || !this.reachesUp(a) || (t.concealed && !this.isBeneath(a, t)))) return true;
    const climb = this.climbOf(t);
    return this.apart(a, t) && !(climb && climb.crag && climb.crag === this.cragAt(a));
  },
  // Bare rock, and the ground right beneath it: nothing can be built or set there.
  onRock(spot) { return this.crags.some((c) => this.edgeOf(c, spot).gap < CFG.CRAG_STEP); },
  // A crag higher than either of them stands between two people. From a height you see over the lower ones.
  cragBetween(a, b) {
    const eyes = Math.max(this.tierAt(a), this.tierAt(b));
    return this.crags.some((c) => {
      if (c.tier <= eyes) return false;
      const ax = (a.x - c.x) / c.rx, ay = (a.y - c.y) / c.ry, dx = (b.x - a.x) / c.rx, dy = (b.y - a.y) / c.ry;
      const k = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1);
      return Math.hypot(ax + dx * k, ay + dy * k) < 0.9;
    });
  },
  // The nearest bit of a crag's edge: { gap, out, at(px) }. gap is how far outside it someone is (below 0 on top), out points
  // away from the rock, and at(px) is the spot that far outside.
  edgeOf(crag, { x, y }) {
    const a = Math.atan2((y - crag.y) / crag.ry, (x - crag.x) / crag.rx), edge = { x: crag.x + Math.cos(a) * crag.rx, y: crag.y + Math.sin(a) * crag.ry };
    const nx = Math.cos(a) / crag.rx, ny = Math.sin(a) / crag.ry, n = Math.hypot(nx, ny), out = { x: nx / n, y: ny / n };
    return { out, gap: (x - edge.x) * out.x + (y - edge.y) * out.y, at: (px) => ({ x: edge.x + out.x * px, y: edge.y + out.y * px }) };
  },
  // The crag whose edge is close enough to climb, from either side.
  cragInReach(t) {
    const near = (c) => Math.abs(this.edgeOf(c, t).gap), inReach = this.crags.filter((c) => near(c) < CFG.CRAG_REACH);
    return inReach.sort((a, b) => near(a) - near(b))[0] || null;
  },

  // ----- climbing -----
  cragSeconds(t) { return CFG.CRAG_SECONDS * (this.knows(t, 'climbing') ? 0.5 : 1); },
  // Down is a matter of letting yourself over the edge, which anyone can do. Up takes both legs.
  climbDown(t, crag) { this.leap(t, 'lower', this.edgeOf(crag, t).at(CFG.CRAG_STEP), crag); },
  mantle(t, crag) {
    this.leap(t, 'mantle', this.edgeOf(crag, t).at(-CFG.CRAG_STEP), crag);
    if (t.isPlayer) this.explain('crag', 'A crag. You see farther from up here, and are seen from farther. H lies flat, to be harder to spot. Wolves can\'t follow, but people can.');
  },
  // R at a crag, for you. True if there was one.
  tryCrag(p) {
    const crag = this.cragInReach(p);
    if (!crag) return false;
    if (this.cragAt(p) === crag) this.climbDown(p, crag);
    else if (this.isLame(p)) this.log("You can't climb on a hurt leg.");
    else {
      this.startAction('Climbing', this.cragSeconds(p), () => this.mantle(p, crag));
      if (p.action) p.action.crag = crag;
    }
    return true;
  },

  // ----- jumping -----
  canJump(t) { return this.canDefend(t) && !this.isLame(t) && !this.isHeld(t) && !t.asleep && t.stamina >= CFG.JUMP_STAMINA && this.time.now >= (t.jumpReadyAt || 0); },
  // The way they're going, as far as their pace carries them, or a little farther if they'd land on something.
  jump(t, angle) {
    if (!this.canJump(t)) return false;
    angle = this.squareTo(t, angle);
    const speed = t.body.velocity.length(), base = speed > CFG.QUIET_SPEED * 2 ? CFG.JUMP_RUN : CFG.JUMP_WALK, crag = this.cragAt(t), under = crag && crag.base;
    const to = (px) => ({ x: clamp(t.x + Math.cos(angle) * px, CFG.EDGE_ROOM, CFG.WORLD - CFG.EDGE_ROOM), y: clamp(t.y + Math.sin(angle) * px, CFG.EDGE_ROOM, CFG.WORLD - CFG.EDGE_ROOM) });
    const clear = (at) => this.canLand(at) && !this.crags.some((c) => { const { gap } = this.edgeOf(c, at); return c === crag || c === under ? Math.abs(gap) < CFG.CRAG_STEP : gap < CFG.CRAG_STEP; }) && !(under && !this.isOver(under, at)); // from the upper half, no farther than the ledge
    const far = Array.from({ length: 11 }, (_, i) => base + i * 6).find((px) => clear(to(px))), blocked = !far && crag && this.isOver(crag, to(base)), land = far ? to(far) : crag ? this.edgeOf(crag, to(base)).at(CFG.CRAG_STEP) : to(base);
    if (blocked) return false; // straight into the upper half of a double crag
    this.leap(t, 'jump', land, crag && this.cragAt(land) !== crag ? crag : null);
    Object.assign(t, { stamina: t.stamina - CFG.JUMP_STAMINA, ranAt: this.time.now, jumpReadyAt: this.time.now + CFG.JUMP_REST_MS });
    return true;
  },
  // No trunk, rock or hurdle to come down on.
  canLand(at) { return !this.trees.some((tr) => dist(tr, at) < (tr.canopy ? 22 : tr.hurdle ? tr.solid.body.halfWidth + 12 : 29)); },
  tryJump(p) {
    if (this.over || this.frozen || !p.alive || this.handsFull() || p.leap) return;
    if (this.isLame(p)) return this.log("You can't jump on a hurt leg.");
    this.jump(p, this.steering ?? p.rotation);
  },
  // `crag` is the one whose edge they cross on the way, if any.
  leap(t, kind, to, crag = null) {
    this.lowerGuard(t);
    this.dropWindup(t);
    t.wounds.binding = 0;
    Object.assign(t, { leap: { kind, to, crag, from: { x: t.x, y: t.y, swims: t.swims }, at: this.time.now, ms: CFG.LEAP_MS[kind] }, action: null, climbing: null });
    this.view.leapt(t);
    this.soundAt(t, SFX.dash);
  },
  leapVelocity(t) { const { from, to, ms } = t.leap; t.setVelocity(((to.x - from.x) / ms) * 1000, ((to.y - from.y) / ms) * 1000); },
  // Coming down hard: off balance for a moment, and heard. Those who climb know how to land.
  land(t) {
    const { kind, to, crag } = t.leap;
    t.leap = null;
    t.setVelocity(0, 0);
    if (crag && dist(t, to) > 4) t.setPosition(to.x, to.y); // someone was in the way: never left standing in the rock
    if (!crag || kind === 'mantle' || kind === 'lower') return;
    t.landedAt = this.time.now;
    this.view.landed(t);
    this.soundAt(t, SFX.thud);
    if (kind === 'fall' || !this.knows(t, 'climbing')) this.stagger(t);
    if (kind === 'fall') this.harm(t, CFG.FALL_DAMAGE, 'fall', 'fell from a crag', t.pushedBy);
  },
  // A blow that throws them outward near the edge sends them over it.
  knockOff(t, src, angle, knock) {
    const crag = this.cragAt(t);
    if (!crag || t.leap || knock < CFG.CRAG_KNOCK) return;
    const { gap, out, at } = this.edgeOf(crag, t);
    if (gap < -CFG.CRAG_REACH || Math.cos(angle) * out.x + Math.sin(angle) * out.y < 0.3) return;
    t.pushedBy = src.isAnimal ? null : src;
    this.leap(t, 'fall', at(CFG.CRAG_STEP + 14), crag);
    if (t.isPlayer) this.log('You are knocked off the crag.');
  },

  // Once a frame, for you and every rival.
  updateHeights(t, dt) {
    if (t.leap && this.time.now >= t.leap.at + t.leap.ms) this.land(t);
    const { climbing } = t;
    if (!climbing || climbing.tree) return; // trees are in updatePerch
    climbing.time += dt;
    if (climbing.time < climbing.seconds) return;
    if (climbing.beam) this.mountBeam(t, climbing.beam); else this.mantle(t, climbing.crag);
  },

  // ----- how rivals get about on them -----
  // Whether getting to a point means changing level first. If so, takes the next step of that: returns where to walk, as [x, y],
  // or true once they're climbing or leaping. Null if they can simply walk.
  crossLevels(t, to) {
    const mine = this.cragAt(t), theirs = this.cragAt(to), up = this.cragToClimb(mine, theirs);
    if (mine === theirs || !this.meansToCross(t, mine, theirs, up)) return null;
    if (!up) {
      const edge = this.edgeOf(mine, to).at(-CFG.CRAG_STEP);
      if (dist(t, edge) > 16) return [edge.x, edge.y];
      const { out } = this.edgeOf(mine, t), hurry = t.running || this.isHardPressed(t);
      if (!hurry || !this.jump(t, Math.atan2(out.y, out.x))) this.climbDown(t, mine);
      return true;
    }
    const foot = this.footOf(t, up);
    if (dist(t, foot) > 14) return [foot.x, foot.y];
    t.climbing = { crag: up, time: 0, seconds: this.cragSeconds(t) };
    return true;
  },
  // The next crag to climb on the way from one rock to another, or null if the way there starts by going down.
  cragToClimb(mine, theirs) {
    if (!theirs || mine === theirs) return null;
    return theirs.base === mine ? theirs : mine ? null : theirs.base;
  },
  // Circling in a fight or bolting from one, people don't go up or down a rock face by accident.
  meansToCross(t, mine, theirs, up) {
    if (up && this.isLame(t)) return false;
    if (t.mode === 'fight') return this.apart(t, t.target) && this.cragAt(t.target) === theirs;
    return !!mine || t.mode !== 'flee' || !!(t.refuge && t.refuge.high);
  },
  // Which way to go round the crag ahead of someone below it, or null if none is in the way. `ahead` is where they'd be.
  roundCrag(t, ang, ahead) {
    const crag = this.crags.find((c) => !this.isOver(c, t) && this.edgeOf(c, ahead).gap < CFG.CRAG_STEP - 4);
    if (!crag) return null;
    const { out } = this.edgeOf(crag, t), away = Math.atan2(out.y, out.x), off = Phaser.Math.Angle.Wrap(ang - away);
    if (Math.abs(off) < Math.PI / 2) return null; // already leaving it
    if (!t.steerSide || Math.abs(off) < 2.4) t.steerSide = off >= 0 ? 1 : -1;
    return away + t.steerSide * 1.45;
  },
  // Where to climb: the near side, unless someone they're after is standing over it.
  footOf(t, crag) {
    const foe = t.target, near = this.edgeOf(crag, t);
    if (!foe || this.cragAt(foe) !== crag || dist(near.at(0), foe) > CFG.CRAG_WATCHED) return near.at(CFG.CRAG_STEP);
    return this.edgeOf(crag, { x: crag.x * 2 - foe.x, y: crag.y * 2 - foe.y }).at(CFG.CRAG_STEP);
  },
  // The top of a crag near enough to climb before an animal is on them, or null.
  highRefuge(t, beast) {
    if (this.isLame(t)) return null;
    const crag = this.nearest(this.crags.filter((c) => {
      if (c.base) return false;
      const foot = this.edgeOf(c, t).at(CFG.CRAG_STEP);
      return !this.doomedAt(c) && dist(foot, t) < CFG.CRAG_REFUGE && dist(foot, t) / CFG.AI_SPEED + this.cragSeconds(t) < dist(foot, beast) / (beast.def.chase || beast.def.charge);
    }), t);
    return crag && { x: crag.x, y: crag.y, high: true };
  },
};
