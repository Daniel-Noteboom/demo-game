// Where a tutorial's lessons are held, in the real arena: finds room for a step, puts out what it needs, and clears everything away again.
const PRACTICE_SEED = 'practice';
const AWAY = 40; // px from the corner where whoever isn't needed waits

class PracticeGround {
  constructor(arena) {
    Object.assign(this, { arena, sources: arena.sources().map((source) => [source, source.left]) });
    const { partner, player } = arena;
    // Besides your partner, one rival who owes you nothing and runs with nobody.
    this.stranger = arena.tributes.find((t) => t.info.type === 'hider' && t !== partner && !arena.packOf(t));
    this.others = [partner, this.stranger];
    this.ground = arena.zones.map((zone) => [zone, { kind: zone.kind, scenery: zone.scenery }]);
    this.favor = player.favor || 0;
    arena.aliveTributes().filter((t) => t !== player && !this.others.includes(t)).forEach((t) => arena.kill(t, '', null, true));
    arena.bloodbathOver = true;
    this.clear();
  }

  // ----- clearing up -----
  // As if nobody had ever been here. What people hold and carry is the tutorial's to say.
  clear() {
    const { arena } = this;
    arena.aliveAnimals().forEach((a) => { a.alive = false; a.destroy(); });
    arena.arrowGroup.clear(true, true);
    Object.assign(arena, {
      animals: [], wolfPacks: [], items: [], snares: [], mines: [], swarms: [], gifts: [], blood: [], tracks: [], disturbances: [], logLines: [], camps: [], bodies: [], pact: null, talkHeld: 0, praise: null,
      fire: null, shelter: null, craftOpen: false, elapsed: CFG.BLOODBATH_SECONDS + 1,
    });
    this.weather();
    Object.assign(arena.hoard, { goods: [], fire: null, tally: 0 });
    Object.assign(arena.story, { allies: [] });
    Object.assign(arena.player, { favor: this.favor, giftDay: 0 });
    arena.foundUntil.clear();
    arena.sightings.clear();
    arena.bushes.forEach((bush) => { bush.berries = CFG.BERRIES_PER_BUSH; });
    this.sources.forEach(([source, left]) => { source.left = left; });
    arena.plates.forEach((plate) => { plate.mine = false; });
    arena.nests.forEach((nest) => { nest.hanging = true; nest.tree.nest = nest; });
    arena.jays.forEach((jay) => Object.assign(jay, { echo: null, restUntil: 0 }));
    arena.settleRoosts();
    this.ground.forEach(([zone, was]) => Object.assign(zone, { ...was, at: null, stage: 'open', frozen: false }));
    [arena.player, ...this.others].forEach((t) => this.refresh(t));
  }
  refresh(t) {
    this.arena.dropWindup(t);
    this.arena.lowerGuard(t);
    Object.assign(t, {
      hp: 100, hunger: 100, thirst: 100, stamina: 100, winded: false, wounds: this.arena.freshWounds(), mending: 0, chill: 0, paint: 0, cloak: false, goggled: false, dazzledUntil: 0, glassing: false,
      action: null, gather: 0, lying: 0, liesDown: false, up: null, climbing: null, leap: null, heldUntil: 0, snareImmuneUntil: 0, dodgeUntil: 0, arrows: 0,
      down: null, asleep: false, debt: null, grudge: false, truceUntil: 0, aggro: null, notice: {}, lastSeen: {}, fumes: 0, swims: false, track: null, revealedUntil: 0,
    });
    if (!t.isPlayer) t.bag = new Pack();
  }
  put(t, { x, y }, facing = t.rotation) {
    t.body.reset(x, y);
    t.setPosition(x, y).setRotation(facing);
    t.effort.at = -Infinity; // standing still
  }
  sendAway(t) {
    const { player } = this.arena, corner = (v) => (v < CENTER ? CFG.WORLD - AWAY : AWAY), spot = { x: corner(player.x), y: corner(player.y) + this.others.indexOf(t) * (player.y < CENTER ? -AWAY : AWAY) }; // not on top of each other
    if (dist(t, spot) > 1) this.put(t, spot);
    t.setVelocity(0, 0);
  }

  // ----- finding room. A spot is { x, y }, and facing if there's something to look at -----
  // Level ground beside the Cornucopia, with room ahead.
  get open() { return { x: CENTER - 240, y: CENTER + 235, facing: 0 }; }
  isClear(at, room = 30) {
    const { arena } = this, inside = (v) => v > 60 && v < CFG.WORLD - 60;
    return inside(at.x) && inside(at.y) && !arena.inPond(at.x, at.y, 1.5) && !arena.onRock(at) && !arena.inMud(at.x, at.y) && dist(at, arena.cave) > CFG.CAVE_WALL.r + 40 && dist(at, { x: CENTER, y: CENTER }) > 80
      && !arena.trees.some((tr) => dist(tr, at) < room + (tr.solid ? tr.solid.body.halfWidth : 17));
  }
  // Nothing in the way between two spots, but for what stands at the far end.
  isOpenWay(from, to) {
    const long = dist(from, to);
    for (let d = 0; d < long - 45; d += 15) if (!this.isClear({ x: from.x + ((to.x - from.x) * d) / long, y: from.y + ((to.y - from.y) * d) / long }, 16)) return false;
    return true;
  }
  // A clear spot this many px from a thing, as near as can be to the side with the middle of the arena, where there's the most room. Null if there is none.
  around(thing, px, suits = () => true) {
    const angle = Phaser.Math.Angle.Between(thing.x, thing.y, CENTER, CENTER);
    for (let i = 0; i < 24; i++) {
      const a = angle + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 12), at = { x: thing.x + Math.cos(a) * px, y: thing.y + Math.sin(a) * px };
      if (this.isClear(at) && suits(at)) return { ...at, facing: a + Math.PI };
    }
    return null;
  }
  // The same, with an open way to it.
  spotBy(thing, px, suits = () => true) { return this.around(thing, px, (at) => this.isOpenWay(at, thing) && suits(at)); }
  // The same for whichever of these things has room, the nearest to the middle first: { thing, spot }.
  besideOne(things, px, suits) {
    const middle = { x: CENTER, y: CENTER }, sorted = [...things].sort((a, b) => dist(a, middle) - dist(b, middle));
    for (const thing of sorted) { const spot = this.spotBy(thing, px, suits && ((at) => suits(at, thing))); if (spot) return { thing, spot }; }
    return { thing: sorted[0], spot: this.open };
  }
  beside(things, px, suits) { return this.besideOne(things, px, suits).spot; }
  // By something to gather, with nothing else to gather within reach.
  bySource(kind, px = 90) {
    const all = this.arena.sources();
    return this.beside(all.filter((s) => s.gives === kind && !all.some((o) => o !== s && o.gives && dist(o, s) < 75)), px);
  }
  // Beside a log or a low wall, this far off and square to its middle.
  byHurdle(px) { const { arena } = this; return this.besideOne(arena.hurdles.filter((row) => !row.long), px, (at, row) => Math.abs(arena.besideHurdle(row, at).along) < 25); }
  // At the foot of a crag, this far from its edge or a little nearer.
  byCrag(px) {
    const { arena } = this, spots = arena.crags.filter((crag) => !crag.base).flatMap((crag) => [px, px - 15, px - 30].map((gap) => ({ ...arena.edgeOf(crag, { x: CENTER, y: CENTER }).at(gap), crag })));
    const spot = spots.find((at) => this.isClear(at)) || spots[0];
    return { ...spot, facing: Phaser.Math.Angle.Between(spot.x, spot.y, spot.crag.x, spot.crag.y) };
  }
  // On the bank of the river, this far from the water, and `over` is as far from it on the other side.
  byRiver(px) {
    const { arena } = this, spots = arena.river.points.slice(4).map((point) => ({ ...arena.riverBank(point, 1, px), over: arena.riverBank(point, -1, px) }));
    const spot = spots.find((at) => this.isClear(at) && this.isClear(at.over)) || spots[0];
    return { ...spot, facing: Phaser.Math.Angle.Between(spot.x, spot.y, spot.over.x, spot.over.y) };
  }
  // On the bank of a pond, this far from the water.
  byWater(px) {
    const { arena } = this, spots = arena.ponds.flatMap((pond) => Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return { x: pond.x + Math.cos(a) * (pond.rx * 1.05 + px), y: pond.y + Math.sin(a) * (pond.ry * 1.05 + px), pond, facing: a + Math.PI }; }));
    return spots.find((at) => this.isClear(at) && arena.riverGap(at) > 150) || spots[0];
  }

  // ----- putting things out -----
  item(kind, { x, y }, count) { const item = this.arena.addItem(kind, x, y); if (count !== undefined) item.count = count; return item; }
  // So many of them, side by side. Hunting, they are after you already.
  animals(kind, { x, y }, { count = 1, hunting = false } = {}) {
    const { arena } = this, pack = kind === 'wolf' ? arena.wolfPacks.length : null;
    return Array.from({ length: count }, (_, i) => {
      const at = arena.footing({ x: x + ((i + 1) >> 1) * (i % 2 ? 36 : -36), y: y + (i ? 24 : 0) }), a = arena.spawnAnimal(kind, at.x, at.y, pack);
      if (hunting) this.rouse(a);
      return a;
    });
  }
  rouse(a) { Object.assign(a, { aggro: this.arena.player, aggroUntil: Infinity }); }
  // Rain or mist that lasts as long as the step does, or rain that has just passed. Fair weather without either.
  weather(kind, { over = false } = {}) {
    const { arena } = this, { elapsed } = arena;
    arena.forecast = { day: arena.day, spells: kind ? [{ kind, from: elapsed - 50, to: over ? elapsed - 1 : Infinity }] : [] };
  }
  nightfall() { this.arena.elapsed = CFG.DAY_SECONDS + 5; }
  // A zone with room at its edge: the zone, a spot this far outside, and the one straight opposite inside.
  edgeOfZone(px, outer = true) {
    const { arena } = this, options = arena.zones.filter((z) => z.outer === outer).flatMap((zone) => [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3].map((off) => {
      const a = (zone.wedge + off) * WEDGE_ANGLE, at = (r) => ({ x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r });
      return { zone, outside: { ...at(zone.inner - px), facing: a }, at: (deep) => at(zone.inner + deep) };
    }));
    return options.find(({ outside, at }) => this.isClear(outside) && this.isOpenWay(outside, at(140))) || options[0];
  }
  // Something takes a zone, that many seconds ago, or still to come if it's below 0. What grows there is spared, for the lessons after this one.
  take(zone, kind, ago = CFG.CLOSE_SWEEP * 2) { Object.assign(zone, { kind, at: this.arena.clock() - ago, postedOn: this.arena.day, scenery: [] }); }
}
