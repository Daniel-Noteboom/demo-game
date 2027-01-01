// The burning branch: lit at a campfire, it lasts a minute in the hand. Beasts keep back from it, and it lights up the night, and whoever holds it.
// Mixed into GameScene, for you and for rivals.
const BranchMixin = {
  hasFlame(t) { return t.weapon === 'branch'; },
  branches() { return this.aliveTributes().filter((t) => this.hasFlame(t)); }, // whoever holds one
  // Takes the place of what's in their hand. Yours goes in your pack, if there is room.
  lightBranch(t) {
    if (this.hasFlame(t)) t.weapon = null; // a fresh one for the old
    if (t.isPlayer && t.weapon && t.pack.room(t.weapon)) t.pack.add(t.weapon);
    else if (t.weapon) this.dropWeapon(t);
    Object.assign(t, { weapon: 'branch', flame: CFG.BRANCH_SECONDS });
  },
  updateBranches(dt) {
    this.branches().forEach((t) => {
      const wet = t.swims || this.isWading(t);
      t.flame = wet ? 0 : t.flame - dt * (this.weather('rain') && !this.isOutOfRain(t) ? CFG.BRANCH_RAIN : 1);
      if (t.flame > 0) return;
      t.weapon = null;
      if (!t.isPlayer) return;
      const i = t.pack.slots.findIndex((slot) => slot && WEAPONS[slot.kind]);
      this.log(`${wet ? 'The water puts your branch out.' : 'Your branch burns out.'}${i < 0 ? '' : ` You take up your ${this.weaponName(t.pack.slots[i].kind)}.`}`);
      if (i >= 0) { t.weapon = t.pack.slots[i].kind; t.pack.slots[i] = null; }
    });
  },
  branchNight() { this.branches().forEach((t) => { t.flame = 0; }); }, // none lasts till morning

  // ----- what beasts make of it -----
  // Whoever is holding fire too close to this beast.
  flameBy(a) { return a.kind === 'rabbit' ? null : this.nearest(this.branches(), a, CFG.BRANCH_WARD); },
  // They back off, facing it, and go round at a distance.
  keepBack(a, t) {
    const away = Phaser.Math.Angle.Between(t.x, t.y, a.x, a.y), close = dist(a, t) < CFG.BRANCH_WARD * 0.8, turn = away + (close ? 0 : 0.5);
    a.crouchUntil = 0;
    return { x: t.x + Math.cos(turn) * CFG.BRANCH_WARD, y: t.y + Math.sin(turn) * CFG.BRANCH_WARD, speed: a.def.speed * (close ? 2 : 1) };
  },
};
