// The supplies at the Cornucopia: once the bloodbath is over the Careers pile up whatever is left there and live off it. By day one of them stays to guard it.
// When they fall apart somebody else can take it over, and does the same (js/holding.js). Anyone can steal from the pile, set fire to it, or bury a landmine in it, you and rivals alike. Mixed into GameScene.
const HoardMixin = {
  // goods are items like those on the ground. tally is how many its holders think are there, waryUntil how long they stay on their guard after missing some,
  // and guard whoever last stood watch. holder is who took it over from the Careers (an index), drawsAt when it next draws a hunter, and toldOf who you think holds it. fire is set while it burns, and ruined says there will never be another.
  setupHoard(saved) {
    this.hoard = { ...this.ashore(PACK_CAMP.x - 95, PACK_CAMP.y - 20), goods: [], tally: 0, waryUntil: 0, guard: null, fire: null, ruined: false, blamed: false, known: false, holder: null, drawsAt: 0, toldOf: null, ...saved };
    this.hoardGuards = [];
    this.hoardCheckAt = 0;
  },
  hoardSnapshot() {
    const { goods, tally, waryUntil, guard, ruined, blamed, known, holder, drawsAt, toldOf } = this.hoard;
    return { goods, tally, waryUntil, guard, ruined, blamed, known, holder, drawsAt, toldOf };
  },
  careers() { const pack = this.packs.careers; return pack && !pack.broken ? this.membersOf('careers') : []; },
  // What to call it: theirs, yours or nobody's in particular.
  hoardName() { return this.careers().length ? "the Careers' supplies" : this.isHolder(this.player) ? 'your supplies' : 'the supplies at the Cornucopia'; },
  // close enough to the pile to take something, or to put a flame to it
  atHoard(t) { return this.hoard.goods.length > 0 && !this.hoard.fire && this.canTouch(t, this.hoard, CFG.HOARD_REACH); },

  updateHoard() {
    const { hoard } = this, now = this.time.now;
    if (hoard.fire) this.burnDown();
    if (now < this.hoardCheckAt || this.isBloodbath()) return;
    this.hoardCheckAt = now + 300;
    this.updateHolding();
    const careers = this.careers(), holders = this.holders();
    this.hoardGuards = this.guardsFrom(holders);
    if (this.hoardGuards.length) hoard.guard = this.hoardGuards[0].index;
    if (hoard.goods.length && dist(this.player, hoard) < CFG.NAME_RANGE) {
      hoard.known = true;
      if (careers.length) this.explain('hoard', 'The Careers have piled up what was left at the Cornucopia. By day, one of them guards it.');
    }
    if (!holders.includes(this.player)) this.countHoard(holders);
    this.blameGuard(careers);
  },

  // ----- theirs: piling it up and living off it -----
  // Whatever lies near the Cornucopia goes on the pile, except a better weapon than they have.
  isForPile(t, item) { return !this.hoard.ruined && dist(item, { x: CENTER, y: CENTER }) < CFG.HOARD_GROUND && !(this.rankFor(t, item) > this.rank(t)); },
  // One thing at a time, in their arms.
  thinkStack(t) {
    const { hoard } = this;
    if (t.load) {
      return this.startJob(t, 'stack', hoard, CFG.STACK_SECONDS, () => {
        if (hoard.ruined || this.touchHoard(t) || !t.load) return this.dropLoad(t);
        hoard.goods.push(t.load);
        hoard.tally += 1;
        t.load = null;
      }, CFG.HOARD_REACH);
    }
    if (hoard.ruined || dist(t, hoard) > CFG.HOARD_STACKERS) return false;
    const taken = (item) => this.tributes.some((o) => o !== t && o.job && o.job.key === item);
    const item = this.nearest(this.items.filter((i) => this.isForPile(t, i) && !this.doomedAt(i) && !taken(i)), t);
    return !!item && this.startJob(t, item, item, CFG.STACK_SECONDS, () => {
      if (!this.items.includes(item)) return;
      this.removeItem(item);
      t.load = { kind: item.kind, count: item.count };
    }, 30);
  },
  // called away, or killed, with something in their arms
  dropLoad(t) {
    if (!t.load) return;
    this.addItem(t.load.kind, t.x, t.y).count = t.load.count;
    t.load = null;
  },
  // Every morning there is a little more: what they brought home, and what sponsors sent to whoever holds the Cornucopia. Only if they're there.
  restockHoard() {
    const { hoard } = this, careers = this.careers(), holders = this.holders();
    this.raidedOvernight();
    holders.forEach((t) => { if (t.load) hoard.goods.push(t.load); t.load = null; });
    hoard.fire = null;
    hoard.goods = hoard.ruined ? [] : hoard.goods.filter(({ kind }) => kind !== 'meat');
    if (careers.length ? hoard.goods.length && careers.length > 1 : !hoard.ruined && holders.some((t) => dist(t, hoard) < CFG.HOLD_NEAR)) hoard.goods.push(...CFG.HOARD_DAILY.map((kind) => ({ kind })));
    hoard.tally = hoard.goods.length;
  },

  // What someone would take next: whatever they need most. Null if nothing there is any use to them.
  pickFromHoard(t) {
    const hurt = t.hp < 60 || this.isWounded(t), { bottle } = t.isPlayer ? t.pack : t.bag;
    const worth = (item) => {
      const { kind } = item;
      if (WEAPONS[kind]) return this.rankFor(t, item) > this.rank(t) ? 100 : 0;
      if (kind === 'arrows') return t.weapon === 'bow' ? 75 : t.isPlayer ? 5 : 0;
      if (t.isPlayer ? this.itemAction(item).full : !this.hasRoomFor(t, kind)) return 0;
      if (kind === 'bandage' || kind === 'salve') return hurt ? 90 : 50;
      if (kind === 'water') return bottle ? 10 : 80;
      return FOODS.includes(kind) ? 60 + (t.hunger < 50 ? 25 : 0) : 30;
    };
    const best = this.bestOf(this.hoard.goods, worth);
    return best && best.one;
  },
  takeFromHoard(t, item) {
    const { hoard } = this;
    if (this.touchHoard(t) || !hoard.goods.includes(item)) return false;
    hoard.goods = hoard.goods.filter((i) => i !== item);
    this.pickUp(t, item);
    return true;
  },
  // Whoever lives off it helps themselves when they're hungry, thirsty, hurt or badly armed, and carries one of each: { score, act }, or null
  larder(t) {
    const { hoard } = this, { bag } = t;
    const need = (item) => {
      const { kind } = item;
      if (WEAPONS[kind]) return this.rankFor(t, item) > this.rank(t) ? 0.9 : 0;
      if (kind === 'arrows') return t.weapon === 'bow' && t.arrows < 4 ? 0.9 : 0;
      if (bag.count(kind) && !(kind === 'water' && !bag.bottle.full)) return 0;
      return FOODS.includes(kind) ? this.needFor(t.hunger) : kind === 'water' ? this.needFor(t.thirst) : ['bandage', 'salve'].includes(kind) && (t.hp < 60 || this.isWounded(t)) ? 0.9 : 0;
    };
    const best = !hoard.fire && this.bestOf(hoard.goods, need);
    return best && {
      score: best.score - dist(t, hoard) / 3000,
      act: () => this.startJob(t, best.one, hoard, CFG.STACK_SECONDS, () => { if (this.takeFromHoard(t, best.one)) hoard.tally -= 1; }, CFG.HOARD_REACH),
    };
  },

  // ----- standing guard -----
  // By day whoever is nearest stays behind, but never the leader, and a second if things have gone missing. With only two left, both hunt.
  // Of those who took it over from them, one always does, even alone.
  guardsFrom(holders) {
    if (this.isDusk() || this.isFinale() || !this.hoard.goods.length || this.hoard.fire) return [];
    const careers = this.careers(), was = (t) => (this.hoardGuards.includes(t) ? 1 : 0);
    const nearest = (list, n) => list.sort((a, b) => was(b) - was(a) || dist(a, this.hoard) - dist(b, this.hoard)).slice(0, n);
    if (!careers.length) return nearest(holders.filter((t) => !t.isPlayer && !this.isAlly(t) && !t.down), 1);
    return careers.length < 3 ? [] : nearest(careers.slice(1), this.isWary() && careers.length > 3 ? 2 : 1);
  },
  isGuard(t) { return this.hoardGuards.includes(t) && (!!this.packOf(t) || this.isHolder(t)); },
  isWary() { return this.clock() < this.hoard.waryUntil; },
  // Round the pile from post to post, looking outward from each: there is always a side they aren't watching.
  thinkGuard(t) {
    const { hoard } = this, turn = Math.floor(this.elapsed / CFG.GUARD_POST_SECONDS) + this.hoardGuards.indexOf(t) * 2, a = (turn % 4) * (Math.PI / 2) + Math.PI / 4;
    this.setMode(t, 'guard', null, this.ashore(hoard.x + Math.cos(a) * CFG.GUARD_ROUND, hoard.y + Math.sin(a) * CFG.GUARD_ROUND));
    t.guardLooks = a;
  },
  // Smoke or noise not too far off draws them away, unless they have been robbed today.
  guardLure(t) {
    if (this.isWary()) return null;
    return this.nearest(this.disturbances.filter((d) => dist(d, this.hoard) < CFG.GUARD_LURE && !d.by.includes(t) && !this.doomedAt(d)), t) || null;
  },
  // Anyone who comes near it, they go for. But they won't be led far away.
  guardsAgainst(t, foe) { return this.isGuard(t) && dist(foe, this.hoard) < CFG.GUARD_LEASH; },
  leadsAway(t, foe) { return this.isGuard(t) && dist(foe, this.hoard) > CFG.GUARD_LEASH && (dist(t, foe) > 110 || dist(t, this.hoard) > CFG.GUARD_LEASH * 1.4); },

  // Any of them back at the pile sees how much is there. A thing or two they put down to each other.
  countHoard(holders) {
    const { hoard } = this;
    if (!hoard.goods.length && !hoard.tally) return;
    if (hoard.ruined || !holders.some((t) => !t.asleep && !t.aggro && t.mode !== 'investigate' && dist(t, hoard) < CFG.HOARD_COUNTED)) return;
    const missing = hoard.tally - hoard.goods.length;
    hoard.tally = hoard.goods.length;
    if (missing < CFG.HOARD_MISSED) return;
    hoard.waryUntil = this.clock() + CFG.DAY_SECONDS;
    this.disturb(hoard, CFG.HOARD_SHOUT, this.hoardGuards);
    if (dist(hoard, this.player) < CFG.SHOUTS_RANGE) this.log(`Shouting at the Cornucopia. ${this.careers().length ? 'The Careers know they have' : 'Whoever holds it knows they have'} been robbed.`);
  },

  // ----- losing it all -----
  // Fire or a mine. Everyone for miles sees it.
  ruinHoard(by) {
    const { hoard } = this;
    if (hoard.ruined) return;
    const name = this.hoardName(), theirs = !!this.careers().length;
    Object.assign(hoard, { ruined: true, fire: { x: hoard.x, y: hoard.y, lit: this.elapsed, smoking: true, spread: 22 } });
    this.disturb(hoard, CFG.HOARD_SMOKE);
    this.log(by && by.isPlayer && theirs ? "The Careers' supplies are burning. They will all come running." : `Thick smoke, to the ${this.bearing(hoard)}. ${name[0].toUpperCase()}${name.slice(1)} are burning.`);
    if (!by || !by.alive) return;
    this.pleaseCrowd(by, 'ruined');
    if (!by.isPlayer || !theirs) return; // the interview is about robbing the Careers
    this.story.ruined = true;
    this.keepStill('hoard', 900); // well alight
  },
  burnDown() {
    const { hoard } = this, age = this.elapsed - hoard.fire.lit;
    if (age > CFG.HOARD_BURNS) { hoard.fire = null; hoard.goods = []; hoard.tally = 0; }
  },
  // A mine buried in the pile goes off under the first hand to reach in, unless they know it's there. True if it did.
  touchHoard(t) {
    const mine = this.mines.find((m) => dist(m, this.hoard) < CFG.HOARD_REACH && this.isArmed(m) && !this.knowsMine(t, m));
    if (mine) this.setOff(mine, t);
    return !!mine;
  },
  // Somebody has to answer for it: whoever was on guard.
  blameGuard(careers) {
    const { hoard } = this, guard = careers.find((t) => t.index === hoard.guard);
    if (!hoard.ruined || hoard.blamed || !guard) return;
    const accuser = careers.find((t) => t !== guard && !t.down && !t.aggro && dist(t, hoard) < CFG.HOARD_COUNTED && dist(t, guard) < CFG.PACK_CALL);
    if (!accuser) return;
    hoard.blamed = true;
    this.joinPack(guard, null);
    guard.mind.wrongs[accuser.index] = accuser.mind.wrongs[guard.index] = 60;
    [guard, accuser].forEach((t) => Object.assign(t, { restUntil: 0, thinkAt: 0 }));
    this.provoke(accuser, guard);
    this.provoke(guard, accuser);
    if (dist(guard, this.player) < CFG.SHOUTS_RANGE) this.log(`Shouting and steel, to the ${this.bearing(guard)}. The Careers have turned on their guard.`);
    this.updatePacks();
  },

  // ----- yours -----
  hoardHint(p, item) {
    const mine = this.isHolder(p), burn = !mine && p.pack.has(RECIPES.find((r) => r.id === 'campfire').cost) ? '   ·   C  Light a campfire here to burn it all' : '';
    const hold = this.canTakeOver(p) ? '   ·   Hold B  Take over the Cornucopia' : '';
    return `Hold E  Take from ${this.hoardName()}: ${labelOf(item.kind, item).toLowerCase()}${hold || burn}${mine ? '   ·   G and a number  Put something by' : ''}`;
  },
  // Goes on for as long as E is held.
  startTaking(item) {
    const p = this.player;
    this.startAction(`Taking ${labelOf(item.kind).toLowerCase()}`, CFG.HOARD_TAKE_SECONDS * (this.knows(p, 'hands') ? 0.5 : 1), () => {
      if (!this.takeFromHoard(p, item)) return;
      if (this.isHolder(p)) this.hoard.tally -= 1;
      else if (this.holders().length) {
        this.noteRaid(p);
        if (this.careers().length) {
          this.story.raided += 1;
          if (!this.story.ruined) this.keepStill('hoard', 0);
        }
      }
      const next = this.keys.E.isDown && this.atHoard(p) && this.pickFromHoard(p);
      if (next) this.startTaking(next);
    }, { kneels: true });
  },
  // The crowd loves it, once a day.
  noteRaid(t) {
    if (t.raidedOn === this.day) return;
    t.raidedOn = this.day;
    this.pleaseCrowd(t, 'robbed');
  },

  // ----- rivals who try it -----
  // The greedy, the starving, and the bold with a mine to spend. They watch the pile from a distance first, and creep in only if nobody seems to be there.
  wantsRaid(t) {
    const { hoard } = this;
    if (t.raidedOn === this.day || !hoard.goods.length || hoard.fire || t.hp < 60 || this.isBloodbath() || this.isDusk() || this.isFinale() || dist(t, hoard) > CFG.RAID_RANGE || this.isHolder(t)) return false;
    return (this.carries(t, 'mine') && t.nature.bold >= CFG.RAID_NERVE) || (!!this.pickFromHoard(t) && (t.nature.greedy >= this.raidGreed() || this.needFor(t.hunger) >= 1));
  },
  seesGuard(t) {
    const now = this.clock();
    return this.holders().some((o) => { const seen = t.mind.people[o.index]; return seen && now - seen.at < 6 && dist(seen, this.hoard) < CFG.GUARD_LEASH; });
  },
  // Where to look on from, or null once they're about there or closer: the shore if there is a lake, for nobody watches from a beam.
  raidLookout(t) {
    if (this.lake) return this.bankOf(t) === 'shore' && this.lakeGap(t) > 60 ? this.nearestBank(t, 24) : null;
    const { hoard } = this, a = Math.atan2(t.y - hoard.y, t.x - hoard.x);
    return dist(t, hoard) > CFG.RAID_WATCH + 40 ? { x: hoard.x + Math.cos(a) * CFG.RAID_WATCH, y: hoard.y + Math.sin(a) * CFG.RAID_WATCH } : null;
  },
  thinkRaid(t) {
    const { hoard } = this, giveUp = () => { t.raidedOn = this.day; return false; };
    if (t.choice !== 'raid') t.casingSince = null;
    const lookout = this.raidLookout(t);
    if (lookout) { this.setMode(t, 'goto', null, lookout); return true; }
    if (this.seesGuard(t)) {
      t.casingSince = t.casingSince ?? this.elapsed;
      if (this.elapsed - t.casingSince > CFG.RAID_PATIENCE) return giveUp();
      this.setMode(t, 'investigate', null, { x: t.x, y: t.y });
      return true;
    }
    if (this.carries(t, 'mine') && t.nature.bold >= CFG.RAID_NERVE) {
      return this.startJob(t, 'raid', hoard, CFG.MINE_BURY_SECONDS, () => { giveUp(); t.bag.remove('mine'); this.buryMine({ x: hoard.x + 18, y: hoard.y + 14 }, t); }, CFG.HOARD_REACH);
    }
    return this.startJob(t, 'raid', hoard, CFG.HOARD_TAKE_SECONDS * CFG.RAID_TAKES, () => {
      for (let i = 0; i < CFG.RAID_TAKES; i++) { const item = this.pickFromHoard(t); if (!item || !this.takeFromHoard(t, item)) break; this.noteRaid(t); }
      giveUp();
    }, CFG.HOARD_REACH);
  },
};
