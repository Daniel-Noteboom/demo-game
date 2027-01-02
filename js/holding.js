// Who holds the Cornucopia. The Careers do until they fall apart. From then on it goes to whoever takes it over, a rival, a band or you,
// and passes on once its holders are dead or out of sight of it. Holding it brings the pile to live off and keep things in, and more
// every morning. The price is that everybody knows where you are, and the more there is, the more of them come. The pile itself is in js/hoard.js.
// Mixed into GameScene.
const HoldingMixin = {
  // Everyone it belongs to now: the Careers, or whoever took it over last and those who travel with them.
  holders() {
    const careers = this.careers();
    if (careers.length) return careers;
    const first = this.hoard.holder === null ? null : this.tributes[this.hoard.holder];
    return first && first.alive ? [first, ...this.aliveTributes().filter((t) => t !== first && this.packmates(t, first))] : [];
  },
  isHolder(t) { return this.holders().includes(t); },
  // Once the Careers are gone, anyone can have it while whoever holds it is away.
  isOpenToAll() { return !this.hoard.ruined && !this.isBloodbath() && !this.careers().length && !this.holders().some((t) => dist(t, this.hoard) < CFG.HOLD_NEAR); },
  takeOver(t) {
    const { hoard } = this;
    Object.assign(hoard, { holder: t.index, tally: hoard.goods.length, waryUntil: 0, drawsAt: this.clock() + CFG.HOLD_DRAWS });
    if (t.isPlayer) { hoard.toldOf = t.index; this.log('The Cornucopia is yours, and everyone will know it. G and a number puts things by.'); return; }
    this.breakCamp(this.holders());
    if (this.isDusk()) this.lightCampfire();
  },
  giveUpHold() { Object.assign(this.hoard, { holder: null, tally: this.hoard.goods.length }); this.douseCampfire(); },

  updateHolding() {
    const { hoard } = this, p = this.player, holders = this.holders();
    if (hoard.holder === null) return;
    if (!holders.length) {
      // the last of a band leaves it to those who are left
      const heir = this.aliveTributes().find((t) => t.pack && t.pack === this.tributes[hoard.holder].pack && dist(t, hoard) < CFG.HOLD_NEAR);
      if (heir) hoard.holder = heir.index; else this.giveUpHold();
      return;
    }
    this.drawEyes(holders);
    if (hoard.toldOf !== hoard.holder && dist(p, hoard) < CFG.NAME_RANGE) { // you see for yourself who has it, once you come by
      this.log(`${hoard.toldOf === p.index ? 'You have lost the Cornucopia. ' : ''}${this.tributes[hoard.holder].info.name} holds ${hoard.toldOf === p.index ? 'it' : 'the Cornucopia'} now.`);
      hoard.toldOf = hoard.holder;
    }
    if (holders.includes(p) && dist(p, hoard) < CFG.HOARD_COUNTED) {
      const missing = hoard.tally - hoard.goods.length;
      if (missing > 0) this.log(`Somebody has been at your supplies. ${missing > 1 ? `${missing} things are` : 'One thing is'} gone.`);
      hoard.tally = hoard.goods.length;
    }
  },
  // Every so often by day it draws a hunter to come and look, from farther off the more there is.
  drawEyes(holders) {
    const { hoard } = this;
    if (this.clock() < hoard.drawsAt || this.isDusk()) return;
    hoard.drawsAt = this.clock() + CFG.HOLD_DRAWS;
    this.disturb(hoard, CFG.HOLD_SEEN + CFG.HOLD_SEEN_EACH * hoard.goods.length, holders);
  },

  // ----- yours -----
  canTakeOver(p) { return !this.isHolder(p) && !p.up && this.canTouch(p, this.hoard, CFG.HOARD_REACH) && this.isOpenToAll(); },
  startTakingOver() { this.startAction('Taking over the Cornucopia', CFG.HOLD_SECONDS, () => { if (this.canTakeOver(this.player)) this.takeOver(this.player); }, { held: 'B' }); },
  // What you drop beside your own pile goes on it. True if it did.
  putBy(slot) {
    const { hoard } = this, p = this.player;
    if (!this.isHolder(p) || hoard.ruined || !this.canTouch(p, hoard, CFG.HOARD_REACH)) return false;
    hoard.goods.push({ kind: slot.kind, count: Pack.countOf(slot) });
    hoard.tally += 1;
    return true;
  },
  // Out of the wind, in the mouth of the horn.
  isInHorn(t) { return dist(t, this.hoard) < CFG.HOLD_WARM && this.isHolder(t); },

  // ----- rivals -----
  // The bold, the hunters and the bands go for it, if they're in shape to keep it.
  wantsHold(t) {
    return this.rank(t) >= 1 && t.hp > CFG.HOLD_HEALTH && !this.isFinale() && !this.isCampTime(t) && !this.isDusk() && dist(t, this.hoard) < CFG.HOLD_RANGE
      && (t.info.type === 'hunter' || t.nature.bold >= CFG.HOLD_NERVE || !!this.packOf(t)) && !this.isHolder(t) && this.isOpenToAll();
  },
  thinkTakeOver(t) { return this.startJob(t, 'take over', this.hoard, CFG.HOLD_SECONDS, () => { if (this.isOpenToAll()) this.takeOver(t); }, CFG.HOARD_REACH); },
  // Nobody holds it from afar: they drift back to it between errands.
  stayBy(t) {
    const { hoard } = this;
    if (dist(t, hoard) < CFG.HOLD_STRAYS) return false;
    const a = this.whim.realInRange(0, Math.PI * 2), r = CFG.HOLD_STRAYS * 0.5;
    this.setMode(t, 'wander', null, this.ashore(hoard.x + Math.cos(a) * r, hoard.y + Math.sin(a) * r));
    return true;
  },
  // Around the fire, with one of them on watch if there's more than one.
  sleepByPile(t, sleepers) {
    const i = sleepers.indexOf(t);
    this.setMode(t, 'camp', null, { x: PACK_CAMP.x + [-44, 44, 0][i % 3], y: PACK_CAMP.y + [10, 14, 46][i % 3] });
    const watch = sleepers.length > 1 && Math.floor(this.elapsed / CFG.WATCH_SECONDS) % sleepers.length === i;
    t.asleep = dist(t, t.dest) < 22 && !watch && this.time.now > t.wokenUntil;
  },
  // How greedy it takes to rob it: less, the more there is, except that nobody thinks lightly of the Careers.
  raidGreed() { return this.careers().length ? CFG.RAID_GREED : CFG.RAID_GREED - CFG.RAID_TEMPTS * this.hoard.goods.length; },
  // While you sleep beside it, those who live by stealing come for some of it.
  raidedOvernight() {
    const { hoard } = this, p = this.player, holders = this.holders();
    if (!hoard.goods.length || this.careers().length || !holders.length) return;
    const thieves = this.aliveTributes().filter((t) => !t.isPlayer && !holders.includes(t) && t.nature.greedy >= this.raidGreed() && dist(t, hoard) < CFG.HOLD_RANGE).slice(0, 1 + Math.floor(hoard.goods.length / CFG.HOLD_THIEF_PER)), before = hoard.goods.length;
    thieves.forEach((t) => { for (let i = 0; i < CFG.RAID_TAKES && t.alive; i++) { const item = this.pickFromHoard(t); if (!item || !this.takeFromHoard(t, item)) break; } });
    if (holders.includes(p) && hoard.goods.length < before) this.log('Somebody was at your supplies in the night.');
    hoard.tally = hoard.goods.length;
  },
};
