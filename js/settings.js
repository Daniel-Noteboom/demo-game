// Something chosen in the menus and remembered in this browser: one of a few steps, as a share of the usual.
class Setting {
  constructor(name, key, steps) { Object.assign(this, { name, key, steps, chosen: 1 }); }
  get level() { try { return Number(localStorage.getItem(this.key) ?? 1); } catch (e) { return this.chosen; } }
  get label() { return `${this.name}: ${this.level ? `${Math.round(this.level * 100)}%` : 'off'}`; }
  next() {
    const level = this.steps[(this.steps.indexOf(this.level) + 1) % this.steps.length];
    this.chosen = level;
    try { localStorage.setItem(this.key, level); } catch (e) { /* private window: it lasts until you leave */ }
  }
}
