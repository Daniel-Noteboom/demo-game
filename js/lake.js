// The lake: in some Games the Cornucopia stands on an island, and beams are the quick way over the water.
// Where you stand says whether you're on a beam, as with crags (docs/adr/0007-where-you-stand-is-how-high-you-are.md), unless you're swimming under it (js/river.js).
// On one you go along it, not off its side. What you press across it goes into your balance: `lean`, from -1 to 1, and at either end you fall in.
// Whoever fell in can climb back on from the water, with R for you. The same rules bind you and every rival. Mixed into GameScene.

// Which Games have one follows from the seed, so retries and saved runs keep it. ?start=lake or ?start=field decides it for this visit.
const startsOnLake = (seed) => {
  const start = params.get('start');
  return ['lake', 'field'].includes(start) ? start === 'lake' : new Phaser.Math.RandomDataGenerator([`${seed}-start`]).frac() < CFG.LAKE_CHANCE;
};
// Where new Games start, picked in training.
const ChosenStart = new Choice('Start', { param: 'start', key: 'arena-start', options: { chance: { label: 'Chance' }, field: { label: 'Open ground' }, lake: { label: 'Lake' } }, usual: 'chance' });
// A seed for new Games that start there.
const newSeed = () => {
  const arena = drawArena(), marks = `${drawPlot(ARENAS[arena])}${arena === 'wilds' ? '' : `~${arena}`}`;
  let at = Date.now();
  while (ChosenStart.id !== 'chance' && startsOnLake(`${at}${marks}`) !== (ChosenStart.id === 'lake')) at += 1;
  return `${at}${marks}`;
};
const wrapAngle = (angle) => Phaser.Math.Angle.Wrap(angle);

const LakeMixin = {
  // { x, y, inner, outer, beams }: the island ends at `inner`, the water at `outer`, and beams are the bearings they cross it on. Null in most Games.
  layoutLake() {
    const { LAKE_ISLAND: inner, LAKE_SHORE: outer, LAKE_BEAMS: n } = CFG;
    this.lake = !this.lesson && startsOnLake(this.seed) ? { x: CENTER, y: CENTER, inner, outer, beams: Array.from({ length: n }, (_, i) => (i * Math.PI * 2) / n) } : null;
    this.startRadius = this.lake ? CFG.LAKE_PLATES : CFG.START_RADIUS; // where the plates stand
  },

  // ----- where things are -----
  // How far a spot is from the water, in px. Below 0 it's in it.
  lakeGap({ x, y }) {
    if (!this.lake || this.lake.frozen) return Infinity;
    const r = dist({ x, y }, this.lake);
    return Math.max(this.lake.inner - r, r - this.lake.outer);
  },
  // Which bank a spot is on, or nearest to.
  bankOf(spot) { return dist(spot, this.lake) < (this.lake.inner + this.lake.outer) / 2 ? 'island' : 'shore'; },
  // The spot this many px from the water on one of the banks, at a bearing.
  bankAt(bank, bearing, px) {
    const { x, y, inner, outer } = this.lake, r = bank === 'island' ? inner - px : outer + px;
    return { x: x + Math.cos(bearing) * r, y: y + Math.sin(bearing) * r };
  },
  nearestBank(spot, px) { return this.bankAt(this.bankOf(spot), Math.atan2(spot.y - this.lake.y, spot.x - this.lake.x), px); },
  // The beam closest to this bit of water: { bearing, off }, with how far to the clockwise side of its middle. Null on land.
  nearestBeam(spot) {
    if (this.lakeGap(spot) >= 0) return null;
    const { x, y, beams } = this.lake, a = Math.atan2(spot.y - y, spot.x - x), r = dist(spot, this.lake);
    const bearing = beams.reduce((best, b) => (Math.abs(wrapAngle(a - b)) < Math.abs(wrapAngle(a - best)) ? b : best)), off = r * Math.sin(wrapAngle(a - bearing));
    return { bearing, off };
  },
  // The one right over it. It's wider at both ends.
  beamAt(spot) {
    const beam = this.nearestBeam(spot);
    return beam && Math.abs(beam.off) < CFG.BEAM_HALF + CFG.BEAM_FLARE * Math.max(0, 1 + this.lakeGap(spot) / CFG.BEAM_FLARE) ? beam : null;
  },
  onBeam(t) { return t.swims ? null : this.beamAt(t); },
  // Up to the waist or deeper, in a pond, the lake or the river.
  isWading(t) { return !this.isAbove(t) && this.inPond(t.x, t.y) && !this.onBeam(t); },

  // ----- balance -----
  // What someone's steps come to on a beam: { angle, speed } along it. Haste makes them sway, and once they lean they go on leaning.
  balance(t, beam, angle, speed, dt) {
    const now = this.time.now, off = wrapAngle(angle - beam.bearing), along = Math.cos(off) * speed, haste = Math.abs(along) / CFG.PLAYER_SPEED;
    if (now >= (t.swayAt || 0)) {
      t.sway = (this.rnd.frac() < 0.5 ? -1 : 1) * this.rnd.realInRange(0.5, 1);
      t.careless = this.rnd.frac() < CFG.BEAM_CARELESS;
      t.swayAt = now + this.rnd.between(...CFG.BEAM_SWAY_MS);
    }
    const unsteady = haste ** 2 * (this.knows(t, 'climbing') ? 0.5 : 1), bumped = now - (t.bumpedAt ?? -Infinity) < 60 ? CFG.BEAM_BUMP * Math.sign(t.lean || t.sway) : 0;
    const push = (t.lean * CFG.BEAM_TIP + t.sway * CFG.BEAM_SWAY) * unsteady + bumped;
    const settle = t.lean * CFG.BEAM_SETTLE * Math.max(0, 1 - haste / CFG.BEAM_STEADY);
    t.lean += (push - settle + (speed ? Math.sin(off) * CFG.BEAM_CORRECT : 0)) * dt;
    if (Math.abs(t.lean) >= 1) this.topple(t, beam);
    const x = Math.cos(beam.bearing) * along + Math.sin(beam.bearing) * beam.off * 7, y = Math.sin(beam.bearing) * along - Math.cos(beam.bearing) * beam.off * 7; // and back to the middle
    return { angle: Math.atan2(y, x), speed: Math.hypot(x, y) };
  },
  topple(t, { bearing }) {
    const side = bearing + (Math.PI / 2) * Math.sign(t.lean);
    this.leap(t, 'topple', { x: t.x + Math.cos(side) * CFG.BEAM_TOPPLE, y: t.y + Math.sin(side) * CFG.BEAM_TOPPLE });
  },

  // ----- climbing back on -----
  // The beam a swimmer could climb onto from here, or null.
  beamInReach(t) {
    const { bearing, off } = (t.swims && this.nearestBeam(t)) || {};
    return Math.abs(off) < CFG.BEAM_CLIMB_REACH ? { bearing, off } : null;
  },
  beamSeconds(t) { return CFG.BEAM_CLIMB_SECONDS * (this.knows(t, 'climbing') ? 0.5 : 1); },
  // The last heave, onto the middle of it.
  mountBeam(t, { bearing, off }) {
    this.leap(t, 'mantle', { x: t.x + Math.sin(bearing) * off, y: t.y - Math.cos(bearing) * off });
    t.swims = false;
  },
  // R in the water, for you.
  tryBeam(p) {
    const beam = this.beamInReach(p);
    if (!beam) return this.log('There is nothing to climb onto here. Swim to a beam or a bank.');
    this.startAction('Climbing onto the beam', this.beamSeconds(p), () => this.mountBeam(p, beam), { swims: true, beam });
  },
  // A rival with a fair swim left climbs back on, unless someone is standing there. True once they've started.
  climbsBack(t, left) {
    const beam = left > CFG.BEAM_CLIMB_WORTH && this.beamInReach(t);
    if (!beam || this.aliveTributes().some((o) => o !== t && this.onBeam(o) && dist(o, t) < CFG.BEAM_CLIMB_REACH * 1.5)) return false;
    t.climbing = { beam, time: 0, seconds: this.beamSeconds(t) };
    return true;
  },

  // ----- blows and bumps -----
  // A blow along the beam rocks them. One across it throws them off by itself.
  rock(t, knock) { if (this.onBeam(t)) t.lean = clamp(t.lean + (Math.sign(t.lean || t.sway) || 1) * knock * CFG.BEAM_ROCK, -0.99, 0.99); },
  // Two people meeting on a beam push each other off balance.
  bump(a, b) { if (this.lake && this.onBeam(a) && this.onBeam(b)) a.bumpedAt = b.bumpedAt = this.time.now; },

  // ----- how rivals get across -----
  // Where to walk first when the water is between them and a point, as [x, y], or null if it isn't.
  crossLake(t, to) {
    if (!this.lake || this.lake.frozen) return null;
    const point = ({ x, y }) => [x, y], bank = this.bankOf(t), bearing = Math.atan2(t.y - this.lake.y, t.x - this.lake.x);
    if (t.swims) {
      const near = this.nearestBank(t, 14), far = this.bankAt(bank === 'island' ? 'shore' : 'island', bearing, 14);
      return point(this.bankOf(to) !== bank && dist(t, far) < dist(t, near) * 1.6 ? far : near);
    }
    const mine = this.onBeam(t), wet = this.lakeGap(to) < 0, theirs = wet && t.mode === 'fight' && !(t.target && t.target.swims) && this.beamAt(to);
    if (theirs && mine && theirs.bearing === mine.bearing) return point(to);
    // nobody follows someone into the water, but whoever is running for their life leaves the island
    const there = wet && !theirs && !mine ? (t.mode === 'flee' ? 'shore' : bank) : theirs ? bank : this.bankOf(to);
    if (!mine && there === bank && !theirs) return wet ? point(this.nearestBank(to, 14)) : null;
    if (mine) return point(this.bankAt(theirs ? bank : there, mine.bearing, 20));
    t.beam = theirs ? theirs.bearing : this.pickBeam(t, bank, to);
    const foot = this.bankAt(bank, t.beam, 24), { x: vx, y: vy } = t.body.velocity, aside = (x, y) => y * Math.cos(t.beam) - x * Math.sin(t.beam);
    if (dist(t, foot) > 50 || Math.abs(aside(t.x - foot.x + vx * 0.15, t.y - foot.y + vy * 0.15)) > CFG.BEAM_HALF) return point(foot); // lined up first, however fast they come
    return point(theirs ? to : this.bankAt(there, t.beam, 20));
  },
  // Along the bank instead of into the water ahead.
  skirtLake(t, ang) {
    const ahead = { x: t.x + Math.cos(ang) * 40, y: t.y + Math.sin(ang) * 40 };
    return this.lakeGap(ahead) < 0 && this.lakeGap(t) >= 0 && !this.beamAt(ahead) ? this.goRound(t, ang, this.lake, this.bankOf(t) === 'shore' ? 1.45 : 1.8) : ang;
  },
  // The shortest way over, but not into someone's arms.
  pickBeam(t, bank, to) {
    const over = bank === 'island' ? 'shore' : 'island', foe = t.mode === 'flee' && t.target, others = this.aliveTributes().filter((o) => o !== t && this.onBeam(o));
    const cost = (b) => {
      const from = this.bankAt(bank, b, 12), coming = others.some((o) => this.beamAt(o).bearing === b && dist(o, from) > dist(o.body.velocity.clone().scale(0.2).add(o), from));
      return dist(t, from) + dist(this.bankAt(over, b, 12), to) + (coming ? 200 : 0) + (foe ? Math.max(0, 300 - dist(foe, from)) : 0) - (b === t.beam ? 40 : 0); // no dithering between two
    };
    return this.lake.beams.reduce((best, b) => (cost(b) < cost(best) ? b : best));
  },
  // A rival on a beam steps along it, or stands still, and leans back against a tilt they've noticed.
  treadBeam(t, beam, angle, speed) {
    const along = Math.cos(angle - beam.bearing), way = along > 0 ? 1 : -1, tilt = !t.careless && Math.abs(t.lean) > CFG.BEAM_NOTICED ? -Math.sign(t.lean) * 0.8 : 0;
    const calm = this.isBloodbath() || this.isHardPressed(t) ? 1 : CFG.BEAM_CALM; // no hurry, no risk
    return { angle: (way > 0 ? beam.bearing : beam.bearing + Math.PI) + way * tilt, speed: Math.abs(along) < 0.3 ? 0 : speed * calm };
  },
};
