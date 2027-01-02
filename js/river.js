// The river: it winds in from the edge of the arena to the pond in the forest, too deep to stand in. There is no bridge: swim, or go round by the pond.
// Also here: swimming, in the river and the lake alike. It goes with your speed, it's cold, your hands are full, and arrows have only your head to hit.
// The same rules bind you and every rival. Animals after someone stay out of it. Mixed into GameScene.

// A winding way from one spot to another, as points. It sets out straight.
const winding = (from, to, bends, steps) => {
  const dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps, aside = (Math.sin(k * bends * Math.PI * 2) * CFG.RIVER_BEND * Math.min(1, k * 4)) / long;
    return { x: from.x + dx * k - dy * aside, y: from.y + dy * k + dx * aside };
  });
};
// { pond, arms, points, half }: its arms, each the middle of the water from the pond outwards, and how far it is from there to either bank.
// `points` is all of it in one line: from the pond to the rim, or from rim to rim if it cuts the arena in two (js/flood.js).
const riverOf = (pond, arms, half) => ({ pond, arms, half, points: arms.length > 1 ? [...arms[1].slice(1).reverse(), ...arms[0]] : arms[0] });
// Does a line of points run between two spots? Crossing it twice, round a bend, comes to the same side.
const runsBetween = (points, a, b) => {
  const side = (p, q, o) => (q.x - p.x) * (o.y - p.y) - (q.y - p.y) * (o.x - p.x) > 0;
  let across = false;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1], q = points[i];
    if (side(a, b, p) !== side(a, b, q) && side(p, q, a) !== side(p, q, b)) across = !across;
  }
  return across;
};
// The nearest bit of a line of points: { x, y, off, along }. `off` is how far a spot is from it, below 0 on one side, and `along` the way it runs.
const nearestOn = (points, { x, y }) => {
  let best = null, least = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
    const px = x - a.x - dx * k, py = y - a.y - dy * k, d = px * px + py * py;
    if (d < least) { least = d; best = { x: a.x + dx * k, y: a.y + dy * k, off: Math.sqrt(d) * (dx * py - dy * px < 0 ? -1 : 1), along: Math.atan2(dy, dx) }; }
  }
  return best;
};
const RiverMixin = {
  // It leaves for the far side of its area, so there is plenty of it, and runs on into the forest round the arena.
  // Dug after everything has grown, so what grew elsewhere stays as it was. What stood in its way moves to the banks.
  digRiver() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-river`]), wedge = this.biomes.indexOf('forest'), pond = this.ponds.find((p) => this.isIn(p, 'forest')), middle = wedge * WEDGE_ANGLE;
    Object.assign(pond, { rx: Math.max(pond.rx, 120), ry: Math.max(pond.ry, 90) }); // wider than the river
    const slant = wrapAngle(Math.atan2(pond.y - CENTER, pond.x - CENTER) - middle), exit = middle - (Math.sign(slant) || 1) * CFG.RIVER_SLANT, far = (LAND.size / 2) / Math.max(Math.abs(Math.cos(exit)), Math.abs(Math.sin(exit)));
    const bends = rnd.realInRange(1.2, 1.8) * (rnd.frac() < 0.5 ? -1 : 1);
    this.river = riverOf(pond, [winding(pond, { x: CENTER + Math.cos(exit) * far, y: CENTER + Math.sin(exit) * far }, bends, CFG.RIVER_POINTS)], CFG.RIVER_WIDTH / 2);
    const wet = (o) => this.riverGap(o) < 30 || this.pondValue(pond, o.x, o.y) < 1.4;
    [this.trees, this.bushes, this.herbs, this.grass].forEach((plants) => plants.filter(wet).forEach((plant) => {
      const from = { x: plant.x, y: plant.y }, crowded = () => wet(plant) || plants.some((o) => o !== plant && dist(o, plant) < 45);
      for (let px = 34; px < 400 && crowded(); px += 22) this.moveTo(plant, this.riverBank(from, 1, px));
    }));
  },

  // ----- where things are -----
  // The nearest bit of its middle. `along` is the way upstream.
  riverAt(spot) { return nearestOn(this.river.points, spot); },
  // Does it run right through the arena, so that there is no way round?
  isCut() { return !!this.river && this.river.arms.length > 1; },
  // How far a spot is from the water, in px. Below 0 it's in it, or in the pond it runs into.
  riverGap(spot) { return !this.river ? Infinity : Math.abs(this.riverAt(spot).off) - this.river.half; },
  inRiver(t) { return this.riverGap(t) < 0 && this.pastPond(t); },
  // Out of the pond it runs into, by this margin. Where the river runs on through that pond, it counts as river.
  pastPond({ x, y }, margin = 1) { return this.isCut() || this.pondValue(this.river.pond, x, y) >= margin; },
  // The dry spot this many px from the water, on the side they're on (1) or the other (-1).
  riverBank(spot, side, px) {
    const { x, y, off, along } = this.riverAt(spot), way = along + (Math.PI / 2) * (off < 0 ? -1 : 1) * side;
    let out = this.river.half + px;
    while (this.inPond(x + Math.cos(way) * out, y + Math.sin(way) * out)) out += 10; // by its mouth, clear of the pond as well
    const inside = (v) => clamp(v, 14, CFG.WORLD - 14);
    return { x: inside(x + Math.cos(way) * out), y: inside(y + Math.sin(way) * out) };
  },
  riverBetween(a, b) { return !!this.river && runsBetween(this.river.points, a, b); },

  // ----- swimming -----
  isAbove(t) { return !!t.up || !!this.cragAt(t); }, // high water comes up round trees and rock
  isDeep(t) { return !this.isAbove(t) && (this.lakeGap(t) < 0 || this.inRiver(t)); },
  // Share of their speed on land. Those who are fast on their feet are faster still in the water.
  swimPace(t) { return CFG.SWIM_PACE * this.ability(t, 'speed', CFG.SPEED_SWIM); },
  // Once a frame. Whoever is in deep water swims, under the beams too, until they reach a bank or climb onto one.
  updateSwim(t) {
    if (t.leap) return;
    const beam = this.onBeam(t);
    if (!this.isDeep(t)) t.swims = false;
    else if (!beam && !t.swims) this.fallIn(t);
    if (!this.onBeam(t)) t.lean = 0;
    else if (t.isPlayer) this.explain('beam', 'Keep your balance. Press against the way you lean. Running makes you sway, sneaking keeps you steady.');
  },
  fallIn(t) {
    t.swims = true;
    this.dropWindup(t);
    this.lowerGuard(t);
    this.view.splashed(t);
    if (t.isPlayer) this.log('You are swimming. It is cold and you can\'t fight, but arrows can only hit your head.');
  },
  // The river carries whoever swims in it towards the pond, or on through it.
  drift(t) {
    if (!t.swims || !this.inRiver(t)) return;
    const { along } = this.riverAt(t);
    t.body.velocity.x -= Math.cos(along) * CFG.RIVER_FLOW;
    t.body.velocity.y -= Math.sin(along) * CFG.RIVER_FLOW;
  },
  // Only a swimmer's head is above water, so an arrow has to pass right over the middle of them.
  arrowMeets(arrow, t) {
    if (!t.swims) return true;
    const { x, y } = arrow.body.velocity;
    return Math.abs((t.x - arrow.x) * y - (t.y - arrow.y) * x) / Math.hypot(x, y) < CFG.HEAD;
  },

  // ----- how rivals get across -----
  // Any deep water: where to walk first, and which way to turn along a bank.
  crossWater(t, to) { return this.crossLake(t, to) || this.crossRiver(t, to); },
  skirtWater(t, ang, left) { const round = this.skirtLake(t, ang); return t.fords ? round : this.skirtRiver(t, round, Math.min(40, left)); },
  // Where to walk first when the river, or the pond it runs into, is between them and a point, as [x, y], or null if neither is. Sets whether they mean to swim (t.fords).
  crossRiver(t, to) {
    if (!this.river) { t.fords = false; return null; } // it has run dry
    const { pond } = this.river, outside = (o) => this.pondValue(pond, o.x, o.y) >= 1, point = ({ x, y }) => [x, y], over = this.riverBetween(t, to);
    t.fords = this.inRiver(t);
    if (t.fords) {
      const banks = [1, -1].map((side) => this.riverBank(t, side, 16)), bank = banks[over && !this.inRiver(to) ? 1 : 0];
      return point(this.doomedAt(bank) ? banks.find((o) => !this.doomedAt(o)) || bank : bank); // not out into fire or poison
    }
    if (this.inRiver(to)) return point(this.riverBank(to, over ? -1 : 1, 22)); // nobody goes in after a swimmer: they wait on the bank
    t.fords = over && this.wouldSwim(t, to);
    if (t.fords) return this.riverGap(t) < 60 ? point(this.riverBank(t, -1, 16)) : null;
    if (this.isCut()) return over ? point(this.riverBank(t, 1, 22)) : null; // as far as they'll come
    return over || (outside(t) && outside(to) && this.pondBetween(t, to)) ? point(this.roundRiver(t, to)) : null;
  },
  pondBetween(a, b) {
    const { x, y, rx, ry } = this.river.pond, ax = (a.x - x) / rx, ay = (a.y - y) / ry, dx = (b.x - a.x) / rx, dy = (b.y - a.y) / ry, k = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(ax + dx * k, ay + dy * k) < 1;
  },
  // The way round, a step at a time: down the bank to the pond, then along its edge, never past the river's mouth.
  roundRiver(t, to) {
    const { pond, points } = this.river, r = pond.rx + 40, full = Math.PI * 2, bearing = ({ x, y }) => Math.atan2(y - pond.y, x - pond.x), mouth = bearing(points.find((p) => dist(p, pond) > r));
    const at = (turn) => ({ x: pond.x + Math.cos(mouth + turn) * r, y: pond.y + Math.sin(mouth + turn) * r });
    // how far round from the mouth someone is, clockwise. The river winds, so by it the bank they're on decides.
    const turned = (o) => { const turn = Phaser.Math.Angle.Normalize(bearing(o) - mouth), { off } = this.riverAt(o); return off > 0 && turn > 4.6 ? 0 : off < 0 && turn < 1.7 ? full : turn; };
    const dry = (turn, step) => { while (this.riverGap(at(turn)) < 25 && turn > 0 && turn < full) turn += step; return turn; };
    const mine = turned(t);
    return at(clamp(mine + (turned(to) > mine ? 0.6 : -0.6), dry(0.6, 0.1), dry(full - 0.6, -0.1)));
  },
  // Anyone swims for their life or after a friend. Hunters follow you in only if they swim well, and run round otherwise. The rest weigh a cold swim against the walk.
  wouldSwim(t, to) {
    if (['flee', 'evacuate', 'follow'].includes(t.mode)) return true;
    if (['fight', 'search', 'trail'].includes(t.mode)) return t.info.stats.speed >= CFG.SWIMS_AFTER;
    if (this.isCut()) return true;
    const { pond } = this.river;
    return dist(t, to) + CFG.RIVER_WIDTH / this.swimPace(t) + CFG.SWIM_DREAD < dist(t, pond) + dist(pond, to) + pond.rx;
  },
  // Along the bank instead of into the water ahead, the way that leads on.
  skirtRiver(t, ang, reach = 40) {
    const ahead = { x: t.x + Math.cos(ang) * reach, y: t.y + Math.sin(ang) * reach }, gap = this.riverGap(t);
    if (gap >= CFG.BANK_EDGE && (this.riverGap(ahead) >= 4 || !this.pastPond(ahead, 1.1))) return ang;
    if (this.inRiver(t)) { const bank = this.riverBank(t, 1, 16); return Math.atan2(bank.y - t.y, bank.x - t.x); }
    const { off, along } = this.riverAt(t), side = Math.sign(off);
    if (Math.sin(ang - along) * side > 0.3) return ang; // already turning away from it
    const on = Math.cos(ang - along) >= 0 ? 1 : -1, out = gap < CFG.BANK_EDGE ? 1 : gap < 14 ? 0.3 : 0; // on the very edge, mostly back from it
    return (on > 0 ? along : along + Math.PI) + out * on * side;
  },
};
