// What goes on in a rival's head: who they are, what they remember, and what they make of the people they've seen.
// Rivals judge others only by what can be seen: a limp, blood, a weapon in hand, who was with them.
// Mixed into GameScene.

// From 0 to 1. Dealt out afresh each Games (js/cast.js), so you learn who you're up against by watching them. These are for scripted tests.
// bold: takes risks. patient: waits for the right moment. greedy: wants more than they need. loyal: slow to turn on someone.
const NATURES = {
  Rowan: { bold: 0.8, patient: 0.6, greedy: 0.4, loyal: 0.8 },
  Brynn: { bold: 0.5, patient: 0.9, greedy: 0.5, loyal: 0.4 },
  Cole: { bold: 0.95, patient: 0.1, greedy: 0.5, loyal: 0.6 },
  Dax: { bold: 0.6, patient: 0.8, greedy: 0.6, loyal: 0.5 },
  Vera: { bold: 0.7, patient: 0.7, greedy: 0.8, loyal: 0.2 },
  Marlo: { bold: 0.6, patient: 0.4, greedy: 0.4, loyal: 0.7 },
  Sable: { bold: 0.5, patient: 0.95, greedy: 0.3, loyal: 0.3 },
  Thorne: { bold: 0.95, patient: 0.2, greedy: 0.7, loyal: 0.3 },
  Bram: { bold: 0.6, patient: 0.8, greedy: 0.4, loyal: 0.6 },
  Hollis: { bold: 0.5, patient: 0.6, greedy: 0.6, loyal: 0.7 },
  Linnet: { bold: 0.4, patient: 0.6, greedy: 0.2, loyal: 0.95 },
  Tobin: { bold: 0.4, patient: 0.6, greedy: 0.2, loyal: 0.95 }, // your partner if you play as a girl, in Linnet's place
  Mira: { bold: 0.3, patient: 0.6, greedy: 0.3, loyal: 0.7 },
  Orin: { bold: 0.7, patient: 0.3, greedy: 0.7, loyal: 0.5 },
  Ash: { bold: 0.2, patient: 0.95, greedy: 0.2, loyal: 0.6 },
  Cade: { bold: 0.8, patient: 0.4, greedy: 0.4, loyal: 0.9 },
  Wren: { bold: 0.3, patient: 0.5, greedy: 0.2, loyal: 0.9 },
  Odell: { bold: 0.7, patient: 0.2, greedy: 0.8, loyal: 0.3 },
  Lio: { bold: 0.2, patient: 0.7, greedy: 0.4, loyal: 0.6 },
  Nell: { bold: 0.5, patient: 0.8, greedy: 0.6, loyal: 0.4 },
  Juno: { bold: 0.7, patient: 0.4, greedy: 0.5, loyal: 0.6 },
  Kit: { bold: 0.6, patient: 0.3, greedy: 0.9, loyal: 0.2 },
  Tamsin: { bold: 0.4, patient: 0.5, greedy: 0.3, loyal: 0.8 },
  Pia: { bold: 0.3, patient: 0.7, greedy: 0.5, loyal: 0.7 },
};

const MindMixin = {
  setupMinds(saved) {
    this.whim = new Phaser.Math.RandomDataGenerator([`${this.seed}-minds-${this.day}`]); // its own dice, so thinking harder doesn't change the arena
    this.tributes.forEach((t, i) => {
      t.nature = t.info.nature || NATURES[t.info.name];
      t.weights = WEIGHTS;
      t.mind = saved ? saved[i] : { people: {}, wrongs: {} };
    });
  },
  mindSnapshot() { return this.tributes.map((t) => t.mind); },

  // ----- memory -----
  // What t could tell about o by looking.
  impressionOf(o) {
    const health = o.hp < CFG.HURT_LOOK ? 25 : this.isBleeding(o) ? 55 : this.isLame(o) ? 65 : 85;
    return { health, rank: this.rank(o), ranged: !!this.stats(o).ranged, x: o.x, y: o.y, at: this.clock() };
  },
  remember(t, o) {
    const before = t.mind.people[o.index];
    t.mind.people[o.index] = { ...this.impressionOf(o), hurt: before ? before.hurt : 0 };
  },
  // What t believes about o. Someone never seen properly is assumed healthy and armed with a blade.
  belief(t, o) {
    const seen = t.mind.people[o.index];
    if (!seen) return { health: 85, rank: 1, ranged: false, at: -Infinity };
    return { ...seen, health: Math.max(15, Math.min(seen.health, 100 - seen.hurt)) };
  },
  // t knows what their own blows did, and holds a grudge for the ones they took
  noteHarm(t, src, amount) {
    if (!src || src.isAnimal || t.isAnimal) return;
    t.mind.wrongs[src.index] = (t.mind.wrongs[src.index] || 0) + amount;
    if (!src.mind.people[t.index]) this.remember(src, t);
    src.mind.people[t.index].hurt += amount;
  },
  // Friends of the dead remember who did it.
  noteLoss(t, src) {
    if (!src || src.isAnimal) return;
    this.tributes.forEach((o) => { if (o.alive && !o.isPlayer && o !== src && this.packmates(o, t)) o.mind.wrongs[src.index] = (o.mind.wrongs[src.index] || 0) + 60 * o.nature.loyal; });
  },
  // 0 to 1
  grudge(t, o) { return Math.min(1, (t.mind.wrongs[o.index] || 0) / 60); },

  // Where t last saw each person who might hurt them, if it was recent enough to matter.
  dangersNear(t, at, range = 260) {
    const now = this.clock();
    return Object.entries(t.mind.people).filter(([i, seen]) => {
      const o = this.tributes[i];
      return o.alive && !this.packmates(t, o) && now - seen.at < CFG.MEMORY_SECONDS && dist(seen, at) < range && this.belief(t, o).rank >= this.rank(t);
    }).length;
  },

  // ----- weighing someone up -----
  // Everyone on o's side whom t can see or saw moments ago, o included.
  sideOf(t, o) {
    return this.tributes.filter((x) => x === o || (x.alive && !x.down && x !== t && this.packmates(x, o) && t.mind.people[x.index] && this.clock() - t.mind.people[x.index].at < 5 && dist(x, o) < 260));
  },
  mySide(t) { return this.aliveTributes().filter((o) => o === t || (!o.down && this.packmates(o, t) && dist(o, t) < 260)); },
  outmatched(t, foe) {
    const worth = (health, rank) => health * (1 + rank * 0.35);
    const mine = this.mySide(t).reduce((sum, o) => sum + worth(o.hp, this.rank(o)), 0);
    const theirs = this.sideOf(t, foe).reduce((sum, o) => { const b = this.belief(t, o); return sum + worth(b.health, b.rank); }, 0);
    return mine < theirs * (0.95 - 0.4 * t.nature.bold);
  },
};
