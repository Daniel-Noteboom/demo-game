// What the player has seen of the arena. The map shows only this.
// The arena is a grid of small squares: UNSEEN, SEEN, or CLOSED if there was fire or poison on it when last in view.
// Mixed into GameScene.
const UNSEEN = 0, SEEN = 1, CLOSED = 2;
const EXPLORE_COLS = Math.ceil(CFG.WORLD / CFG.EXPLORE_CELL);

const ExploreMixin = {
  setupExploring(saved) {
    this.explored = saved ? Uint8Array.from(saved) : new Uint8Array(EXPLORE_COLS * EXPLORE_COLS);
    this.exploreCount = 0; // goes up whenever the map changes
    this.exploredAt = null; // where the player last looked around
    if (!saved) this.lookAround({ x: CENTER, y: CENTER }, CFG.START_RADIUS + 100); // the clearing, from the plates
  },

  exploringSnapshot() { return [...this.explored]; },

  updateExploring() {
    const { player: p, exploredAt } = this;
    const closing = this.zones.some((z) => z.stage === 'sweeping');
    if (!closing && exploredAt && dist(p, exploredAt) < CFG.EXPLORE_CELL / 2) return;
    this.exploredAt = { x: p.x, y: p.y };
    this.lookAround(p, this.isIn(p, 'hills') ? CFG.EXPLORE_RANGE * BIOMES.hills.sight : CFG.EXPLORE_RANGE);
  },

  lookAround(from, range) {
    const size = CFG.EXPLORE_CELL, first = (v) => Math.max(0, Math.floor((v - range) / size)), last = (v) => Math.min(EXPLORE_COLS - 1, Math.floor((v + range) / size));
    for (let row = first(from.y); row <= last(from.y); row++) {
      for (let col = first(from.x); col <= last(from.x); col++) {
        const at = { x: (col + 0.5) * size, y: (row + 0.5) * size };
        if (dist(at, from) > range) continue;
        const i = row * EXPLORE_COLS + col, state = this.zones && this.hazardAt(at) ? CLOSED : SEEN;
        if (this.explored[i] !== state) { this.explored[i] = state; this.exploreCount += 1; }
      }
    }
  },

  hasSeen({ x, y }) { return this.explored[Math.floor(y / CFG.EXPLORE_CELL) * EXPLORE_COLS + Math.floor(x / CFG.EXPLORE_CELL)] !== UNSEEN; },
};
