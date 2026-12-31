// The river: it winds in from the edge of the arena to the pond in the forest, too deep to stand in. There is no bridge: swim, or go round by the pond.
// Also here: swimming, in the river and the lake alike. It goes with your speed, it's cold, your hands are full, and arrows have only your head to hit.
// The same rules bind you and every rival. Animals after someone stay out of it. Mixed into GameScene.
const RiverMixin = {
  // { pond, points, half }: the middle of the river, from the pond outwards, and how far it is from there to either bank.
  // It leaves for the far side of its area, so there is plenty of it, and runs on into the forest round the arena.
  layoutRiver() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-river`]), wedge = this.biomes.indexOf('forest'), pond = this.ponds[wedge], middle = wedge * WEDGE_ANGLE;
    const bearing = Math.atan2(pond.y - CENTER, pond.x - CENTER), r = CFG.RIVER_POND;
    Object.assign(pond, { x: CENTER + Math.cos(bearing) * r, y: CENTER + Math.sin(bearing) * r, rx: Math.max(pond.rx, 120), ry: Math.max(pond.ry, 90) });
    const exit = middle - Math.sign(wrapAngle(bearing - middle) || 1) * CFG.RIVER_SLANT, far = (LAND.size / 2) / Math.max(Math.abs(Math.cos(exit)), Math.abs(Math.sin(exit)));
    const dx = CENTER + Math.cos(exit) * far - pond.x, dy = CENTER + Math.sin(exit) * far - pond.y, long = Math.hypot(dx, dy), bends = rnd.realInRange(1.2, 1.8) * (rnd.frac() < 0.5 ? -1 : 1);
    const points = Array.from({ length: CFG.RIVER_POINTS + 1 }, (_, i) => {
      const k = i / CFG.RIVER_POINTS, aside = (Math.sin(k * bends * Math.PI * 2) * CFG.RIVER_BEND * Math.min(1, k * 4)) / long;
      return { x: pond.x + dx * k - dy * aside, y: pond.y + dy * k + dx * aside };
    });
    this.river = { pond, points, half: CFG.RIVER_WIDTH / 2 };
  },

  // ----- where things are -----
  // The nearest bit of its middle: { x, y, off, along }. `off` is how far someone is from it, below 0 on one side, and `along` the way it runs, out from the pond.
  riverAt({ x, y }) {
    const { points } = this.river;
    let best = null, least = Infinity;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
      const px = x - a.x - dx * k, py = y - a.y - dy * k, d = px * px + py * py;
      if (d < least) { least = d; best = { x: a.x + dx * k, y: a.y + dy * k, off: Math.sqrt(d) * (dx * py - dy * px < 0 ? -1 : 1), along: Math.atan2(dy, dx) }; }
    }
    return best;
  },
  // How far a spot is from the water, in px. Below 0 it's in it, or in the pond it runs into.
  riverGap(spot) { return Math.abs(this.riverAt(spot).off) - this.river.half; },
  inRiver(t) { return this.riverGap(t) < 0 && this.pondValue(this.river.pond, t.x, t.y) >= 1; },
  // The dry spot this many px from the water, on the side they're on (1) or the other (-1).
  riverBank(spot, side, px) {
    const { x, y, off, along } = this.riverAt(spot), way = along + (Math.PI / 2) * (off < 0 ? -1 : 1) * side;
    let out = this.river.half + px;
    while (this.inPond(x + Math.cos(way) * out, y + Math.sin(way) * out)) out += 10; // by its mouth, clear of the pond as well
    const inside = (v) => clamp(v, 14, CFG.WORLD - 14);
    return { x: inside(x + Math.cos(way) * out), y: inside(y + Math.sin(way) * out) };
  },
  // Does it run between two spots? Crossing it twice, round a bend, comes to the same side.
  riverBetween(a, b) {
    const { points } = this.river, side = (p, q, o) => (q.x - p.x) * (o.y - p.y) - (q.y - p.y) * (o.x - p.x) > 0;
    let across = false;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i];
      if (side(a, b, p) !== side(a, b, q) && side(p, q, a) !== side(p, q, b)) across = !across;
    }
    return across;
  },

  // ----- swimming -----
  isDeep(t) { return this.lakeGap(t) < 0 || this.inRiver(t); },
  // Share of their speed on land. Those who are fast on their feet are faster still in the water.
  swimPace(t) { return CFG.SWIM_PACE * this.ability(t, 'speed', CFG.SPEED_SWIM); },
  // Once a frame. Whoever is in deep water swims, under the beams too, until they reach a bank.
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
  // The river carries whoever swims in it towards the pond.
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
  // Where to walk first when the river is between them and a point, as [x, y], or null if it isn't. Sets whether they mean to swim (t.fords).
  crossRiver(t, to) {
    const point = ({ x, y }) => [x, y], wet = this.inRiver(t), aim = this.riverGap(to) < 0 && this.pondValue(this.river.pond, to.x, to.y) >= 1;
    const over = this.riverBetween(t, to);
    t.fords = wet;
    if (wet) return point(this.riverBank(t, over && !aim ? -1 : 1, 16));
    if (aim) return point(this.riverBank(to, over ? -1 : 1, 14)); // nobody goes in after a swimmer: they wait on the bank
    if (!over) return null;
    t.fords = this.wouldSwim(t, to);
    if (!t.fords) return point(this.roundRiver(t, to));
    return this.riverGap(t) < 60 ? point(this.riverBank(t, -1, 16)) : null;
  },
  // The way round: past the near end of the pond, then along its far flank until nothing is left between them and the point.
  roundRiver(t, to) {
    const { pond } = this.river, a = Math.atan2(CENTER - pond.y, CENTER - pond.x), r = pond.rx + 45, at = (turn) => ({ x: pond.x + Math.cos(a + turn) * r, y: pond.y + Math.sin(a + turn) * r });
    const flank = [0, 0.8, -0.8, 1.5, -1.5].map(at).find((spot) => !this.riverBetween(spot, to));
    return flank && !this.riverBetween(t, flank) ? flank : at(0);
  },
  // Anyone swims for their life or after a friend. Hunters follow you in only if they swim well, and run round otherwise. The rest weigh a cold swim against the walk.
  wouldSwim(t, to) {
    if (['flee', 'evacuate', 'follow'].includes(t.mode)) return true;
    if (['fight', 'search', 'trail'].includes(t.mode)) return t.info.stats.speed >= CFG.SWIMS_AFTER;
    const round = this.roundRiver(t, to);
    return dist(t, to) + CFG.RIVER_WIDTH / this.swimPace(t) + CFG.SWIM_DREAD < dist(t, round) + dist(round, to);
  },
  // Along the bank instead of into the water ahead, the way that leads on.
  skirtRiver(t, ang, reach = 40) {
    const ahead = { x: t.x + Math.cos(ang) * reach, y: t.y + Math.sin(ang) * reach };
    if (this.riverGap(ahead) >= 4 || this.pondValue(this.river.pond, ahead.x, ahead.y) < 1.1) return ang;
    if (this.inRiver(t)) { const bank = this.riverBank(t, 1, 16); return Math.atan2(bank.y - t.y, bank.x - t.x); }
    const { off, along } = this.riverAt(t), on = Math.cos(ang - along) >= 0 ? 1 : -1, out = this.riverGap(t) < 14 ? 0.3 : 0;
    return (on > 0 ? along : along + Math.PI) + out * on * Math.sign(off);
  },
};
