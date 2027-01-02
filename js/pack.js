// What a tribute carries, you or a rival: a few slots, each holding a stack of one kind of thing.
// A slot is { kind, n }; the bottle's slot also has `full`.
// On the ground an item has one number, `count`, and 0 means an empty bottle or a bow without arrows. Only countOf and contents know that.
class Pack {
  constructor(slots = Array(CFG.PACK_SLOTS).fill(null)) { this.slots = slots; }

  // Saves from before rivals had slots hold a plain list of kinds.
  static load(saved) {
    if (!saved.some((s) => typeof s === 'string')) return new Pack(saved.length ? saved : undefined);
    const pack = new Pack();
    saved.forEach((kind) => { pack.add(kind); if (kind === 'water') pack.bottle.full = true; });
    return pack;
  }

  // The `count` of an item on the ground that was this slot.
  static countOf({ kind, n = 1, full }) { return kind === 'bow' || (kind === 'water' && !full) ? 0 : n; }
  // What there is to an item on the ground: how many, whether a bottle is full, and the arrows that come with it. Without a count it is as the Gamemakers laid it out.
  static contents({ kind, count }) {
    const arrows = { bow: ARROWS_WITH_BOW, arrows: ARROWS_PER_BUNDLE }[kind];
    return { n: count ?? ITEMS[kind]?.comes ?? 1, full: count !== 0, arrows: arrows ? count ?? arrows : 0 };
  }

  static stack(kind) { return WEAPONS[kind] ? 1 : ITEMS[kind].stack; }

  count(kind) { return this.slots.reduce((n, s) => n + (s && s.kind === kind ? s.n : 0), 0); }
  find(...kinds) { return this.slots.findIndex((s) => s && kinds.includes(s.kind)); }
  get bottle() { return this.slots.find((s) => s && s.kind === 'water'); }

  // How many more of this kind would fit.
  room(kind) {
    const stack = Pack.stack(kind);
    return this.slots.reduce((n, s) => n + (!s ? stack : s.kind === kind ? stack - s.n : 0), 0);
  }

  // Tops up existing stacks, then fills empty slots. Returns how many didn't fit.
  add(kind, n = 1) {
    const stack = Pack.stack(kind);
    for (const s of this.slots) {
      if (!s || s.kind !== kind) continue;
      const moved = Math.min(n, stack - s.n);
      s.n += moved;
      n -= moved;
    }
    for (let i = 0; i < this.slots.length && n > 0; i++) {
      if (this.slots[i]) continue;
      this.slots[i] = { kind, n: Math.min(n, stack) };
      n -= this.slots[i].n;
    }
    return n;
  }

  removeAt(i, n = 1) {
    const s = this.slots[i];
    s.n -= n;
    if (s.n <= 0) this.slots[i] = null;
  }

  remove(kind, n = 1) {
    for (let i = this.slots.length - 1; i >= 0 && n > 0; i--) {
      const s = this.slots[i];
      if (!s || s.kind !== kind) continue;
      const taken = Math.min(n, s.n);
      this.removeAt(i, taken);
      n -= taken;
    }
  }

  has(cost) { return Object.entries(cost).every(([kind, n]) => this.count(kind) >= n); }
  pay(cost) { Object.entries(cost).forEach(([kind, n]) => this.remove(kind, n)); }
}
