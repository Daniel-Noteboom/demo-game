// What rivals do together: closing in from several sides, cutting off an escape, setting out bait,
// and finding or losing someone to trust. Who is in which pack is in js/packs.js.
// Mixed into GameScene.
const TacticMixin = {
  // ----- closing in -----
  // Where to go to get at foe. Alone, straight there. With friends, one goes straight in and the others come round the sides,
  // or make for where they're running to.
  approach(t, foe) {
    const straight = [foe.x, foe.y];
    if (foe.isAnimal || !this.packOf(t)) return straight;
    const mates = this.contenders.filter((o) => o.alive && o.mode === 'fight' && o.target === foe && (o === t || this.packmates(o, t))).sort((a, b) => dist(a, foe) - dist(b, foe));
    const place = mates.indexOf(t), d = dist(t, foe), dry = (x, y) => (this.inPond(x, y, 1.2) ? straight : [x, y]);
    if (place < 1 || d < 110) return straight;
    const v = foe.body.velocity, speed = v.length(), side = place % 2 ? 1 : -1;
    if (speed > CFG.RUNNING) { // get ahead of them
      const lead = Math.min(2.2, d / 130);
      return dry(foe.x + v.x * lead, foe.y + v.y * lead);
    }
    const from = Phaser.Math.Angle.Between(foe.x, foe.y, mates[0].x, mates[0].y) + side * (Math.PI / 2 + CFG.FLANK * 0.5);
    return dry(foe.x + Math.cos(from) * d * 0.6, foe.y + Math.sin(from) * d * 0.6);
  },

  // ----- bait -----
  // While a band lies in wait, its boldest waits in the open by the water. Whoever comes for them meets the rest.
  trapOf(t) {
    const pack = this.packOf(t), leader = pack && this.squad(t)[0];
    return leader && leader.plan && leader.plan.steps[0] === 'lieInWait' && dist(leader, leader.plan.spot) < 60 ? leader : null;
  },
  isBait(t) {
    const leader = this.trapOf(t);
    if (!leader || leader === t) return false;
    return this.squad(t).slice(1).reduce((a, b) => (b.nature.bold > a.nature.bold ? b : a)) === t;
  },
  // t's part in the trap: { score, act }, or null if there isn't one
  partInTrap(t, c) {
    const leader = this.trapOf(t);
    if (!leader || leader === t || !this.rank(t) || Math.min(t.thirst, t.hunger) < 30 || (c.near && c.near.target === t)) return null;
    if (c.near && c.nd < CFG.AMBUSH_REACH) return this.wantsFight(t, c.near) ? { score: 1, act: () => this.startFight(t, c.near) } : null;
    const { spot } = leader.plan;
    if (this.isBait(t)) return { score: 1, act: () => this.setMode(t, 'wander', null, this.nearestPondPoint(spot)) };
    return { score: 1, act: () => this.setMode(t, 'hide', null, { x: spot.x + 26, y: spot.y + 14 }) };
  },

  // ----- trust -----
  // Would these two rather have each other than fight? Both have to be alone, trusting enough, and owed nothing.
  couldTrust(a, b) {
    const open = (t, o) => !t.isPlayer && !t.info.pack && !this.packOf(t) && !this.isAlly(t) && !t.asleep && !t.down && !t.aggro && t.nature.loyal >= 0.5 && this.grudge(t, o) < 0.2;
    return !this.isOpening() && this.aliveContenders().length > CFG.BANDS_UNTIL + 2 && open(a, b) && open(b, a);
  },
  // Standing off with someone who might be a friend: { score, act }, or null
  meeting(t, c) {
    if (!c.near || c.near.isPlayer || !this.couldTrust(t, c.near)) return null;
    return { score: 1, act: () => this.meet(t, c.near) };
  },
  meet(t, o) {
    const now = this.time.now;
    if (!t.meeting || t.meeting.who !== o || now - t.meeting.last > 1500) t.meeting = { who: o, since: now, last: now };
    t.meeting.last = now;
    const gap = 90, a = Phaser.Math.Angle.Between(o.x, o.y, t.x, t.y);
    this.setMode(t, 'meet', null, { x: o.x + Math.cos(a) * gap, y: o.y + Math.sin(a) * gap });
    const both = o.meeting && o.meeting.who === t && now - o.meeting.last < 1500;
    if (both && now - t.meeting.since > CFG.TRUST_SECONDS * 1000 && dist(t, o) < 160) this.teamUp(t, o);
  },
  teamUp(a, b) {
    const name = `pact ${a.info.name} ${b.info.name}`;
    delete this.packs[name];
    [a, b].forEach((t) => { this.joinPack(t, name); Object.assign(t, { meeting: null, plan: null, choice: null }); });
    this.breakCamp([a, b]);
  },

  // The disloyal look for their moment: a partner who is weak or asleep, and a field that is thinning out.
  updateTrust(dt) {
    if (this.isOpening()) return;
    this.aliveContenders().forEach((t) => {
      const pack = this.packOf(t);
      if (!pack || pack.vanguard || t.isPlayer || t.nature.loyal >= 0.5 || t.aggro || t.down || !this.rank(t)) return;
      const mate = this.nearest(this.membersOf(t.pack).filter((o) => o !== t), t, 160);
      if (!mate || this.aiKills >= this.killsDue()) return;
      const temptation = (1 - t.nature.loyal) * (mate.asleep || mate.hp < 50 ? 4 : 1) * (12 / this.aliveContenders().length);
      if (this.whim.frac() < CFG.TREACHERY * temptation * dt) this.turnOn(t, mate, pack);
    });
  },
  turnOn(t, mate, pack) {
    pack.broken = true;
    this.breakCamp(this.membersOf(pack.name));
    t.restUntil = 0;
    mate.mind.wrongs[t.index] = 60;
    this.provoke(t, mate);
    if (dist(t, this.player) < CFG.SHOUTS_RANGE) this.log(`Shouting and steel, to the ${this.bearing(t)}. Someone's alliance is over.`);
  },
};
