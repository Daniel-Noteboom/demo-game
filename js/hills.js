// Hills: broad rises that anyone walks up. How high you are follows from where you stand, as on a crag (docs/adr/0010-hills-slope.md).
// Heights are shares: 0 on level ground, 1 on a hilltop or a crag, 2 on a double crag, and in between on a hillside.
// Whoever strikes or shoots from higher up hits harder, and those going up go slower. What you see from high ground is js/lookout.js.
// Mixed into GameScene.
const HillMixin = {
  // Raised under whatever has grown there, clear of water and rock faces.
  buildHills() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-hills`]);
    this.hills = [];
    this.site.hills.forEach(({ biome, long, short }) => {
      for (let tries = 0; tries < 1500; tries++) {
        const shrink = 1 - 0.25 * (tries / 1500), hill = { ...this.somewhereIn(biome, tries % 2 === 0, rnd), rx: rnd.between(...long) * shrink, ry: rnd.between(...short) * shrink };
        if (this.hillFits(hill)) { this.hills.push(hill); return; }
      }
    });
  },
  hillFits(hill) {
    const { rx } = hill;
    if (Math.min(hill.x, hill.y) < rx || Math.max(hill.x, hill.y) > CFG.WORLD - rx || dist(hill, { x: CENTER, y: CENTER }) < CFG.CLOSE_CORE + rx * 0.5) return false;
    if (this.hills.some((o) => dist(o, hill) < rx + o.rx) || [this.cave, this.cache, ...this.walls].some((o) => this.hillEdge(hill, o) < 60) || this.crags.some((c) => this.hillEdge(hill, c) < c.rx + 20)) return false;
    return ![...this.ponds, ...this.mud].some((p) => this.hillEdge(hill, p) < p.rx + 20);
  },
  // Roughly how far outside a hill's foot a spot is, in px.
  hillEdge(hill, { x, y }) { return (Math.sqrt(this.pondValue(hill, x, y)) - 1) * hill.ry; },

  // ----- how high -----
  // Level on top and easing out at the foot, steepest halfway up.
  riseAt({ x, y }) {
    return this.hills.reduce((most, hill) => {
      const k = clamp((1 - Math.sqrt(this.pondValue(hill, x, y))) / (1 - CFG.HILL_FLAT), 0, 1);
      return Math.max(most, k * k * (3 - 2 * k));
    }, 0);
  },
  heightAt(point) { return this.tierAt(point) || this.riseAt(point); },
  isHigh(point) { return this.heightAt(point) >= CFG.HILL_TOP; },
  // What a table in config.js that gives one value each for level ground, a crag and a double crag comes to at someone's height.
  byHeight(table, point) {
    const height = this.heightAt(point), i = Math.min(Math.floor(height), table.length - 2);
    return Phaser.Math.Linear(table[i], table[i + 1], height - i);
  },
  // The way up from here, as an angle, or null on the level.
  uphillFrom({ x, y }) {
    const over = (dx, dy) => this.riseAt({ x: x + dx, y: y + dy }), dx = over(8, 0) - over(-8, 0), dy = over(0, 8) - over(0, -8);
    return Math.hypot(dx, dy) < 0.02 ? null : Math.atan2(dy, dx);
  },
  // A hill stands between two people who are both well below its top.
  hillBetween(a, b) {
    return this.hills.some((hill) => {
      const ax = (a.x - hill.x) / hill.rx, ay = (a.y - hill.y) / hill.ry, dx = (b.x - a.x) / hill.rx, dy = (b.y - a.y) / hill.ry;
      const k = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1), crest = this.riseAt({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
      return crest > CFG.HILL_HIDES && crest - Math.max(this.heightAt(a), this.heightAt(b)) > CFG.HILL_HIDES;
    });
  },

  // ----- what it does -----
  // From -1, struck at from well below, to 1, from well above.
  advantage(by, over) { return clamp((this.heightAt(by) - this.heightAt(over)) / CFG.HIGH_GROUND, -1, 1); },
  highGround(by, over) {
    const k = this.advantage(by, over);
    return 1 + k * (k > 0 ? CFG.DOWNHILL_DAMAGE - 1 : 1 - CFG.UPHILL_DAMAGE);
  },
  // Their pace on a slope: slower, the more steeply they're going up.
  slopePace({ x, y, body: { velocity: v } }) {
    const speed = v.length();
    if (speed < 5) return 1;
    const steep = this.riseAt({ x: x + (v.x / speed) * 20, y: y + (v.y / speed) * 20 }) - this.riseAt({ x, y });
    return 1 - (1 - CFG.UPHILL_PACE) * clamp(steep / 0.12, 0, 1);
  },
};
