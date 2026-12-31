// How the ground looks where something takes a zone, for every view: scorched or stained, fading out over a ragged edge that glows,
// or untouched but for the path its new owners wear along the edge.
// It starts to show a little before the line where it hurts, so the soft edge never makes the ground look safer than it is.
const HAZARD_DOT = 8; // px of the arena to a dot of the picture, which is then drawn smoothly
const HAZARD_FADE = { from: -44, to: 40, ragged: 22, glow: 17 }; // px inside the line where it starts to show and where it shows in full; how far the edge wanders, and how wide it glows

// Slow, smooth unevenness from -1 to 1, the same in every arena.
function unevenness(x, y) {
  const at = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }, ease = (v) => v * v * (3 - 2 * v);
  const layer = (size) => {
    const i = Math.floor(x / size), j = Math.floor(y / size), u = ease(x / size - i), v = ease(y / size - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  return (layer(90) * 0.65 + layer(34) * 0.35) * 2 - 1;
}

// One zone's picture: `data` holds its dots as red, green, blue and alpha, `width` by `height` of them, with the near corner at x, y in the arena.
class HazardPicture {
  constructor(arena, zone) {
    const outline = arena.zoneOutline(zone), side = (key, pick) => pick(...outline.map((at) => at[key])), margin = HAZARD_DOT - HAZARD_FADE.from + HAZARD_FADE.ragged;
    const x = side('x', Math.min) - margin, y = side('y', Math.min) - margin, dots = (length) => Math.ceil((length + margin) / HAZARD_DOT);
    Object.assign(this, { arena, zone, x, y, width: dots(side('x', Math.max) - x), height: dots(side('y', Math.max) - y) });
    this.data = new Uint8ClampedArray(this.width * this.height * 4);
    this.covers = new Float32Array(this.width * this.height);
    this.places = Array.from({ length: this.width * this.height }, (_, i) => this.placeOf({ x: x + ((i % this.width) + 0.5) * HAZARD_DOT, y: y + (Math.floor(i / this.width) + 0.5) * HAZARD_DOT }));
  }
  // Where a spot lies in the zone: how far from the centre of the arena, how far within the zone's nearer side, and how the edge wanders there.
  placeOf({ x, y }) {
    const r = Math.hypot(x - CENTER, y - CENTER), off = Phaser.Math.Angle.Wrap(Math.atan2(y - CENTER, x - CENTER) - this.zone.wedge * WEDGE_ANGLE);
    return { r, within: (WEDGE_ANGLE / 2 - Math.abs(off)) * r, side: off < 0 ? 0 : 1, wander: unevenness(x, y) * HAZARD_FADE.ragged };
  }
  // How much of the ground there is taken, from 0 to 1, and how brightly it glows.
  shadeOf({ r, within, side, wander }) {
    const { zone, front, joined } = this, { from, to, glow } = HAZARD_FADE, rim = zone.outer ? Infinity : zone.rim - r;
    const inside = Math.min(r - front, within, rim) + wander, open = Math.min(r - front, joined[side] ? Infinity : within) + wander; // it doesn't glow along ground that's already taken
    const k = clamp((inside - from) / (to - from), 0, 1);
    return { cover: k * k * (3 - 2 * k), glow: Math.exp(-(((open - 6) / glow) ** 2)) * clamp(1 + rim / 40, 0, 1) * clamp(1 + within / 40, 0, 1) };
  }
  // How much of the ground at a spot is taken. Cheap enough to ask for every tuft of grass.
  coverAt({ x, y }) {
    const column = Math.floor((x - this.x) / HAZARD_DOT), row = Math.floor((y - this.y) / HAZARD_DOT);
    return column < 0 || row < 0 || column >= this.width || row >= this.height ? 0 : this.covers[row * this.width + column];
  }

  // Follows the zone, and says whether the picture changed.
  update() {
    const { arena, zone, data } = this, { trodden } = HAZARDS[zone.kind], front = arena.groundFrom(zone), worn = trodden ? clamp(arena.zoneAge(zone) / CFG.CLOSE_SWEEP, 0, 1) : 1, beside = (step) => arena.zones.find((z) => z.outer === zone.outer && z.wedge === (zone.wedge + step + WEDGES.length) % WEDGES.length);
    const joined = [beside(-1), beside(1)].map((z) => z.stage === 'closed' && (z.kind === zone.kind || (HAZARDS[z.kind].deadly && HAZARDS[zone.kind].deadly))), done = front === zone.inner;
    if (this.front !== undefined && joined.join() === this.joined.join() && (worn === this.worn || worn - this.worn < 0.1 && worn < 1) && Math.abs(front - this.front) < (done ? 0.001 : HAZARD_DOT / 4)) return false;
    Object.assign(this, { front, joined, worn });
    const { ground, groundAlpha, edge } = HAZARDS[zone.kind], parts = (color) => [color >> 16, (color >> 8) & 255, color & 255], [dull, bright] = [parts(ground), parts(edge)];
    this.places.forEach((place, i) => {
      const { cover, glow } = this.shadeOf(place);
      this.covers[i] = cover;
      const alpha = Math.max(cover * groundAlpha, glow * (trodden ? 0.6 * worn : 0.45)), hot = glow * 0.85;
      for (let c = 0; c < 3; c++) data[i * 4 + c] = dull[c] + (bright[c] - dull[c]) * hot;
      data[i * 4 + 3] = alpha * 255;
    });
    return true;
  }
}
