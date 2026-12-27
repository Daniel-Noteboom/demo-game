// Plans: things worth doing that take more than one step, like making a knife so as to wait by a pond with it.
// A goal names what has to be true. The planner chains together the cheapest steps that make it so.
// Mixed into GameScene.

// needs: what must be true first. gives: what is true afterwards. cost: how long it takes, roughly in seconds, or null if it can't be done.
// act carries it on for one thought, and returns 'done', 'failed', or how much doing it is worth right now (1 is ordinary).
const STEPS = {
  grab: {
    needs: [], gives: 'armed',
    cost(s, t) { const w = s.weaponFor(t); return w && dist(t, w) / 100; },
    act(s, t) { const w = s.weaponFor(t); if (!w) return 'failed'; s.setMode(t, 'goto', null, w); return 1; },
  },
  knap: {
    needs: [], gives: 'armed',
    cost(s, t) { const rock = s.sourceFor(t, 'stone', CFG.CHORE_RANGE); return rock && dist(t, rock) / 100 + 12; },
    act: (s, t) => (s.thinkChores(t, { only: (chore) => chore.id === 'stoneknife' }) ? 1 : 'failed'),
  },
  lieInWait: {
    needs: ['armed'], gives: 'ambushed',
    cost: (s, t, plan) => dist(t, plan.spot) / 100,
    act: (s, t, plan, c) => s.lieInWait(t, plan, c),
  },
  shadow: {
    needs: ['armed'], gives: 'struck',
    cost: (s, t, plan) => dist(t, plan.quarry) / 100,
    act: (s, t, plan, c) => s.shadow(t, plan, c),
  },
};

const PlanMixin = {
  // The next thing to do for t's plan, as { score, act }, making a new plan if they have none. Null if nothing is worth planning.
  nextStep(t, c) {
    const now = this.time.now;
    if (!c.leads || c.resting || t.hp < 50 || this.isFinale()) { t.plan = null; return null; }
    if (!t.plan && now > (t.planAt || 0)) {
      t.planAt = now + 6000;
      t.plan = this.makePlan(t);
    }
    const { plan } = t;
    if (!plan) return null;
    // the first step whose result isn't there yet
    while (plan.steps.length && this.holds(t, STEPS[plan.steps[0]].gives)) plan.steps.shift();
    if (!plan.steps.length || this.elapsed > plan.until || (plan.spot && this.doomedAt(plan.spot))) return this.dropPlan(t);
    const eager = plan.worth, step = STEPS[plan.steps[0]];
    const worth = this.stepWorth(t, plan, c);
    return { score: eager * worth, act: () => { if (typeof step.act(this, t, plan, c) === 'string') this.dropPlan(t); } };
  },
  // Nobody abandons an ambush because someone walked into it.
  stepWorth(t, plan, c) {
    if (!c.near) return 1;
    if (plan.steps[0] === 'lieInWait' && t.concealed && c.near.target !== t && dist(t, plan.spot) < 24) return 4;
    if (plan.steps[0] === 'shadow' && c.near === plan.quarry && c.near.target !== t) return 3.5;
    return 1;
  },
  dropPlan(t) { t.plan = null; t.planAt = this.time.now + 15000; return null; },
  holds(t, fact) { return fact === 'armed' && this.rank(t) > 0; },

  // The best goal t can see a way to, with its steps.
  makePlan(t) {
    let best = null;
    for (const goal of this.goalsFor(t)) {
      const steps = this.findSteps(t, goal, goal.wants);
      if (steps && (!best || goal.worth - steps.cost / 100 > best.worth - best.cost / 100)) best = { ...goal, cost: steps.cost, steps: steps.names };
    }
    return best;
  },
  // Works backwards from what is wanted to what is already so.
  findSteps(t, plan, wanted) {
    if (this.holds(t, wanted)) return { names: [], cost: 0 };
    let best = null;
    Object.entries(STEPS).filter(([, step]) => step.gives === wanted).forEach(([name, step]) => {
      const own = step.cost(this, t, plan), before = step.needs.map((need) => this.findSteps(t, plan, need));
      if (own === null || before.includes(null)) return;
      const cost = own + before.reduce((sum, b) => sum + b.cost, 0);
      if (!best || cost < best.cost) best = { names: [...before.flatMap((b) => b.names), name], cost };
    });
    return best;
  },

  goalsFor(t) {
    const goals = [], { patient, bold } = t.nature;
    const spot = !t.info.pack && patient > 0.5 && bold > 0.25 && this.ambushSpot(t); // the Vanguard go looking for people
    if (spot) goals.push({ kind: 'ambush', wants: 'ambushed', spot, worth: 0.7 + 0.6 * patient, until: this.elapsed + CFG.AMBUSH_SECONDS + 25 });
    const quarry = this.weakQuarry(t);
    if (quarry) goals.push({ kind: 'trail', wants: 'struck', quarry, worth: 0.7 + 0.5 * patient + 0.3 * this.grudge(t, quarry), until: this.elapsed + CFG.TRAIL_SECONDS });
    return goals;
  },
  weaponFor(t) { return this.nearest(this.items.filter((i) => !this.doomedAt(i) && this.rankFor(t, i) > 0), t, 500); },

  // ----- lying in wait -----
  // Cover beside a pond, where everyone has to come sooner or later.
  ambushSpot(t) {
    const spots = this.coverSpots().filter((s) => !this.doomedAt(s) && this.ponds.some((p) => { const v = dist(p, s); return v > 60 && v < 260; }));
    const near = spots.filter((s) => dist(s, t) < 900 && !this.contenders.some((o) => o !== t && o.plan && o.plan.spot && dist(o.plan.spot, s) < 120));
    return near.length ? this.standIn(this.whim.pick(near)) : null;
  },
  lieInWait(t, plan, { near, nd }) {
    if (near && nd < CFG.AMBUSH_REACH && t.concealed && this.wantsFight(t, near)) {
      this.startFight(t, near);
      return 'done';
    }
    this.setMode(t, 'hide', null, plan.spot);
    // the grass stirs now and then: the sign that someone is in there
    const now = this.time.now;
    if (dist(t, plan.spot) < 24 && now > (t.rustleAt || 0) && dist(t, this.player) < 320) {
      t.rustleAt = now + 4000;
      this.view.rustled({ x: t.x + this.whim.between(-14, 14), y: t.y + this.whim.between(-14, 14) });
    }
    return 1;
  },

  // ----- trailing someone hurt -----
  weakQuarry(t) {
    const now = this.clock();
    if (!(t.info.type === 'hunter' || t.nature.bold > 0.55)) return null;
    return this.nearest(this.aliveContenders().filter((o) => {
      const seen = t.mind.people[o.index];
      return o !== t && seen && now - seen.at < 25 && this.belief(t, o).health <= 60 && !this.packmates(t, o) && !this.isPartner(t, o) && !(this.packOf(o) && !this.packOf(t));
    }), t, 600);
  },
  // Keep them in sight without being seen, until they're asleep, nearly done for, busy with someone else, or it's dark.
  shadow(t, plan, { near }) {
    const q = plan.quarry, seen = t.lastSeen[q.index];
    if (!q.alive || !seen || this.hazardAt(q)) return 'failed';
    const sees = t.notice[q.index] >= 1 && dist(t, q) <= this.spotRange(t, q);
    if (sees) {
      const ripe = q.asleep || this.belief(t, q).health <= 25 || this.isNight() || (q.target && q.target !== t && q.mode === 'fight');
      if (ripe && dist(t, q) < 300 && this.wantsFight(t, q)) { this.startFight(t, q); return 'done'; }
      const back = Phaser.Math.Angle.Between(q.x, q.y, t.x, t.y);
      this.setMode(t, 'trail', null, { x: q.x + Math.cos(back) * CFG.TRAIL_GAP, y: q.y + Math.sin(back) * CFG.TRAIL_GAP });
      return 1;
    }
    if (near && near !== q) return 'failed';
    if (dist(t, seen) < 24 && !this.followTrail(t, q)) return 'failed'; // lost them, and no blood to follow
    this.setMode(t, 'trail', null, { x: t.lastSeen[q.index].x, y: t.lastSeen[q.index].y });
    return 1;
  },
};
