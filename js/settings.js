// Something chosen in the menus and remembered in this browser: one of a few steps, as a share of the usual.
class Setting {
  constructor(name, key, steps) { Object.assign(this, { name, key, steps, chosen: 1 }); }
  get level() { try { return Number(localStorage.getItem(this.key) ?? 1); } catch (e) { return this.chosen; } }
  get value() { return this.level ? `${Math.round(this.level * 100)}%` : 'off'; }
  get label() { return `${this.name}: ${this.value}`; }
  next() {
    const level = this.steps[(this.steps.indexOf(this.level) + 1) % this.steps.length];
    this.chosen = level;
    try { localStorage.setItem(this.key, level); } catch (e) { /* private window: it lasts until you leave */ }
  }
}
// One of a few named options, chosen in the menu and remembered in this browser, or by ?param= for one visit. options: { id: { label } }
class Choice {
  constructor(name, { param, key, options, usual }) { Object.assign(this, { name, param, key, options, usual }); }
  get id() {
    let id = params.get(this.param);
    try { id = id || localStorage.getItem(this.key); } catch (e) { /* private window */ }
    return Object.hasOwn(this.options, id) ? id : this.usual;
  }
  get chosen() { return this.options[this.id]; }
  get label() { return `${this.name}: ${this.chosen.label}`; }
  next() {
    const ids = Object.keys(this.options);
    this.choose(ids[(ids.indexOf(this.id) + 1) % ids.length]);
  }
  choose(id) {
    params.delete(this.param);
    try { localStorage.setItem(this.key, id); } catch (e) { /* private window: it lasts until you leave */ params.set(this.param, id); }
  }
}
