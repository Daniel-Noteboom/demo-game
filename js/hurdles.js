// Hurdles: logs, low walls and the like, solid to whoever doesn't jump. Sight and arrows pass over them. The long ones, a broken wall or a
// great fallen tree, take seconds to go round, so in a chase it matters who can jump: people and wolves do, but not other animals, the lame or the winded.
// Each is a row { art, name, x, y, turn, half, long }, half being half its length, made of pieces in arena.trees. Mixed into GameScene.
const HURDLE_STEP = 34; // from one piece to the next, in px

const HurdleMixin = {
  // They come last, so everything else stays where it was, but for what a long one pushes aside.
  buildHurdles() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-hurdles`]);
    this.hurdles = [];
    this.site.hurdles.forEach(({ art, biome, count, pieces: [fewest, most] }) => {
      for (let built = 0; built < count; built++) {
        let best = null, least = Infinity;
        for (let tries = 0; tries < 600 && least > 0; tries++) {
          const n = Math.max(fewest, rnd.between(fewest, most) - Math.floor(tries / 200)), long = n > 3, at = this.somewhereIn(biome, tries % 2 === 0, rnd);
          // the long ones lie across the way out from the centre
          const turn = long ? Math.atan2(at.y - CENTER, at.x - CENTER) + Math.PI / 2 + rnd.realInRange(-0.5, 0.5) : rnd.realInRange(0, Math.PI);
          const row = { ...at, art, name: HURDLE_NAMES[art], turn, half: (n * HURDLE_STEP) / 2, long, n };
          if (!this.piecesOf(row).every((spot) => this.hurdleFits(spot)) || !this.hasRoomRound(row)) continue;
          const crowd = this.inWayOf(row, this.trees).length;
          if (crowd < least && (long || !crowd)) { best = row; least = crowd; }
        }
        if (best) this.layHurdle(best);
      }
    });
  },
  piecesOf({ x, y, turn, n }) { return Array.from({ length: n }, (_, i) => { const along = (i - (n - 1) / 2) * HURDLE_STEP; return { x: x + Math.cos(turn) * along, y: y + Math.sin(turn) * along }; }); },
  hurdleFits(at) {
    return Math.min(at.x, at.y) > 90 && Math.max(at.x, at.y) < CFG.WORLD - 90 && dist(at, { x: CENTER, y: CENTER }) > CFG.CLOSE_CORE && !this.inPond(at.x, at.y, 1.6) && this.riseAt(at) === 0
      && !this.crags.some((c) => this.edgeOf(c, at).gap < CFG.CRAG_CLEAR) && dist(this.cave, at) > CFG.CAVE_WALL.r + 90 && dist(this.cache, at) > 80
      && !this.trees.some((o) => (o.hurdle || o.wall) && dist(o, at) < 90);
  },
  // Dry, level ground at both ends and along both sides, to walk round on and to land on.
  hasRoomRound(row) {
    const { x, y, turn, half } = row, ends = [-1, 1].map((side) => ({ x: x + Math.cos(turn) * side * (half + 40), y: y + Math.sin(turn) * side * (half + 40) }));
    const sides = this.piecesOf(row).flatMap((at) => [-1, 1].map((side) => ({ x: at.x - Math.sin(turn) * side * CFG.HURDLE_CLEAR, y: at.y + Math.cos(turn) * side * CFG.HURDLE_CLEAR })));
    return [...ends, ...sides].every((at) => !this.inPond(at.x, at.y, 1.3) && !this.crags.some((c) => this.edgeOf(c, at).gap < CFG.CRAG_STEP));
  },
  // Whatever stands too close to a row for people to get by or land.
  inWayOf(row, things) { return things.filter((o) => { const { along, off } = this.besideHurdle(row, o); return Math.abs(along) < row.half + CFG.HURDLE_CLEAR && Math.abs(off) < CFG.HURDLE_CLEAR; }); },
  layHurdle(row) {
    this.inWayOf(row, [...this.trees, ...this.bushes, ...this.herbs]).forEach((o) => {
      const { off } = this.besideHurdle(row, o), push = (off < 0 ? -1 : 1) * CFG.HURDLE_CLEAR - off;
      this.moveTo(o, { x: o.x - Math.sin(row.turn) * push, y: o.y + Math.cos(row.turn) * push });
    });
    this.hurdles.push(row);
    const { art, turn, n } = row, thick = art === 'trunk' ? 22 : 17;
    this.piecesOf(row).forEach(({ x, y }, i) => { // the ends look alike
      const last = i === n - 1;
      this.trees.push({ x, y, canopy: false, hurdle: row, left: 0, art: `${art}${i && !last ? 1 + (i % 3 === 2 ? 1 : 0) : 0}`, turn: last ? turn + Math.PI : turn, solid: Object.assign(this.addObstacle(x, y, thick), { low: true, hurdle: true }) });
    });
  },

  // Where a spot lies from a row's middle: how far along it, and how far off to its side.
  besideHurdle({ x, y, turn }, at) {
    const dx = at.x - x, dy = at.y - y;
    return { along: dx * Math.cos(turn) + dy * Math.sin(turn), off: dy * Math.cos(turn) - dx * Math.sin(turn) };
  },
  // The long one in the way from here to there, or undefined.
  hurdleBetween(from, to) {
    return this.hurdles.find((row) => {
      if (!row.long) return false;
      const a = this.besideHurdle(row, from), b = this.besideHurdle(row, to);
      return a.off * b.off < 0 && Math.abs(a.along + ((b.along - a.along) * a.off) / (a.off - b.off)) < row.half + 14;
    });
  },
  // Where to head first to get round a long one: past whichever end is the shorter way. `extra` is how much farther that is.
  roundHurdle(row, from, to) {
    return [-1, 1].map((side) => {
      const out = side * (row.half + 34), end = { x: row.x + Math.cos(row.turn) * out, y: row.y + Math.sin(row.turn) * out };
      return { ...end, extra: dist(from, end) + dist(end, to) - dist(from, to) };
    }).sort((a, b) => a.extra - b.extra)[0];
  },
  // How a tribute gets to a spot: `over` is the long one they'd jump, and { x, y } where to head.
  wayPast(t, to) {
    const row = this.hurdleBetween(t, to);
    if (!row) return { ...to, over: null };
    const round = this.roundHurdle(row, t, to);
    return round.extra < CFG.HURDLE_DETOUR || this.isLame(t) || t.stamina < CFG.JUMP_STAMINA ? { ...round, over: null } : { ...to, over: row };
  },
  // Whoever jumps at one from a slant goes over it more squarely, or they'd come down on it.
  squareTo(t, angle) {
    const piece = this.nearest(this.trees.filter((o) => o.hurdle), t, 60);
    if (!piece) return angle;
    const across = piece.hurdle.turn + (this.besideHurdle(piece.hurdle, t).off < 0 ? 1 : -1) * (Math.PI / 2), slant = Phaser.Math.Angle.Wrap(angle - across);
    return Math.abs(slant) < 1.35 ? across + clamp(slant, -0.6, 0.6) : angle; // past that, they're going along it
  },
  // A runner clears a rock, a log or a low wall in their way instead of going round it, and anyone jumps the long one they mean to.
  vaults(t, angle, over = null) {
    if (!t.running && !over) return false;
    return this.justAhead(t, angle, (r) => !(r.hurdle ? r.hurdle.long && r.hurdle !== over : !t.running)) && this.jump(t, angle);
  },
  // Is there something low to jump right in front of them, of the kind that counts?
  justAhead(t, angle, counts) {
    return this.trees.some((r) => {
      if (r.canopy || r.wall || !counts(r)) return false;
      const dx = r.x - t.x, dy = r.y - t.y, along = dx * Math.cos(angle) + dy * Math.sin(angle);
      return along > 24 && along < 50 && Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) < 22;
    });
  },

  // ----- wolves -----
  // Over whatever is in its way, unless there is no good ground to come down on. It's slow off the mark again, so a jump still gains you a step.
  wolfJumps(a, angle, over) {
    if (!a.def.jumps || this.isLame(a) || this.isHeld(a) || this.isStaggered(a) || this.time.now < (a.jumpReadyAt || 0)) return false;
    if (!this.justAhead(a, angle, (r) => r.hurdle && (!r.hurdle.long || r.hurdle === over))) return false;
    const way = this.squareTo(a, angle), land = Array.from({ length: 8 }, (_, i) => CFG.JUMP_RUN + i * 6).map((px) => ({ x: a.x + Math.cos(way) * px, y: a.y + Math.sin(way) * px }))
      .find((at) => this.canLand(at) && !this.onRock(at) && !this.inPond(at.x, at.y) && !this.doomedAt(at));
    if (!land) return false;
    Object.assign(a, { leap: { kind: 'jump', to: land, from: { x: a.x, y: a.y }, at: this.time.now, ms: CFG.LEAP_MS.jump }, jumpReadyAt: this.time.now + CFG.LEAP_MS.jump + CFG.JUMP_REST_MS });
    a.setRotation(way);
    this.view.leapt(a);
    this.soundAt(a, SFX.dash);
    return true;
  },
  // Once a frame. True while it's in the air, or finding its feet.
  wolfInAir(a) {
    const { leap } = a, now = this.time.now;
    if (!leap) return false;
    if (now < leap.at + leap.ms) this.leapVelocity(a);
    else {
      if (!leap.down) { leap.down = true; this.view.landed(a); }
      a.setVelocity(0, 0);
      if (now >= leap.at + leap.ms + CFG.WOLF_LANDS_MS) a.leap = null;
    }
    return true;
  },
};
