// What a rival does when nothing is forcing their hand. Every option gets a score, and the best one wins.
// Scores are about 1 for something that matters now and 0 for something that can wait. Reflexes come first, in think (js/rivals.js).
// Mixed into GameScene.

// How much each thing counts. Set by hand. Self-play (test/tune.mjs) has found nothing reliably better, so test a change there before keeping it.
const WEIGHTS = {
  flee: 2.4, trap: 2.6, meet: 2.5, move: 1.3, settle: 1.15, gift: 1.9, feast: 1.8, drink: 1.5, eat: 1.4, arm: 1.25, urgent: 1.2, steal: 1.1, camp: 1.1, await: 1.1, hunt: 1, feud: 1, hunch: 0.85,
  spare: 0.95, dare: 0.95, search: 0.95, look: 1.05, cache: 0.8, mine: 0.8, larder: 1.6, driven: 1.5, stack: 1.1, guard: 0.6, raid: 1.1, hold: 1.15, stay: 0.5, snare: 0.75, chores: 0.7, follow: 0.45, plan: 0.7, hide: 0.35, prowl: 0.35,
  stick: 0.12, // extra for carrying on with what they're doing
  danger: 0.35, // taken off for each person they think is near where they'd have to go
  caution: 0.5, // how much a possible bad ending puts them off a fight
  foresight: 1, // 0 judges a fight by strength alone
  grudge: 0.5, // how much more they want someone who has hurt them
};

// Each option looks at the situation `c` and returns null, or { score, act }. If act returns false there was nothing to do after all,
// and the next best gets its turn. Order only breaks ties.
const OPTIONS = {
  flee(s, t, c) {
    if (!c.near || c.nd > 280) return null;
    const scared = !c.daring || (s.rank(t) > 0 && s.outmatched(t, c.near));
    return scared && { score: 1 - c.nd / 900, act: () => s.flee(t, c.near) };
  },
  trap: (s, t, c) => s.partInTrap(t, c),
  meet: (s, t, c) => s.meeting(t, c),
  // before the Gamemakers make them
  move: (s, t, c) => !c.near && !c.careers && c.leads && !s.isWaiting(t) && !s.isFinale() && !s.isNight() && s.hasOverstayed(t) && { score: 1, act: () => s.moveOut(t) },
  settle: (s, t, c) => !c.near && !s.isWaiting(t) && s.isCampTime(t) && s.campOf(t) && t.thirst > 25 && t.hunger > 15 && { score: 1, act: () => s.thinkCamp(t) },
  gift: (s, t) => t.gift && { score: 1, act: () => s.fetchGift(t) },
  // the Gamemakers want a fight near you (js/staged-fights.js)
  driven: (s, t) => s.drivenTo(t) && { score: 1, act: () => { const { x, y } = s.drivenTo(t); s.setMode(t, 'goto', null, { x, y }); } },
  feast: (s, t) => t.feasting && { score: 1, act: () => s.thinkFeast(t) },
  drink(s, t) {
    if (t.mode === 'drink' && t.thirst < 95 && s.atWater(t)) return { score: 1.2, act: () => {} };
    const need = s.needFor(t.thirst);
    if (!need) return null;
    const pond = s.nearestPondPoint(t);
    return { score: need - s.riskAt(t, pond), act: () => s.setMode(t, 'drink', null, pond) };
  },
  eat(s, t, c) {
    const need = s.needFor(t.hunger);
    if (!need) return null;
    const range = need >= 1 ? 900 : 350;
    const rabbits = s.rank(t) > 0 && need >= 1 ? s.aliveAnimals().filter((a) => a.kind === 'rabbit' && !s.doomedAt(a) && dist(a, t) < 300) : [];
    const best = s.bestOf([...c.items.filter((i) => FOODS.includes(i.kind)), ...c.bushes, ...rabbits], (o) => (dist(o, t) < range ? need - dist(o, t) / 3000 - s.riskAt(t, o) : -Infinity));
    return best && { score: best.score, act: () => (best.one.isAnimal ? s.setMode(t, 'fight', best.one) : s.setMode(t, 'goto', null, best.one)) };
  },
  // a better weapon: hunters search the whole arena, others only nearby and only if unarmed
  arm(s, t, c) {
    if (!c.hunter && t.weapon) return null;
    const mine = s.rank(t), range = c.hunter ? (mine === 0 ? 2600 : 700) : 420;
    const held = !c.holds && !s.isFinale() && s.careers().length > 0; // the Careers hold the Cornucopia
    const best = s.bestOf(c.items, (i) => {
      const gain = i.kind === 'arrows' ? (t.weapon === 'bow' && t.arrows < 4 ? 1 : 0) : s.rankFor(t, i) - mine;
      if (gain <= 0 || dist(i, t) > range || (held && Math.hypot(i.x - CENTER, i.y - CENTER) < CFG.CORNUCOPIA_AREA)) return -Infinity;
      return 0.75 + 0.1 * Math.min(gain, 3) + 0.1 * t.nature.greedy - dist(i, t) / 8000 - s.riskAt(t, i);
    });
    return best && { score: best.score, act: () => s.setMode(t, 'goto', null, best.one) };
  },
  // the supplies at the Cornucopia (js/hoard.js): their holders' to live off, add to and guard, and anyone's to rob
  larder: (s, t, c) => c.holds && !c.near && s.larder(t),
  stack: (s, t, c) => c.holds && !c.near && !s.isNight() && !s.isFinale() && { score: 1, act: () => s.thinkStack(t) },
  guard: (s, t, c) => s.isGuard(t) && !(c.near && s.guardsAgainst(t, c.near)) && { score: 1, act: () => s.thinkGuard(t) },
  raid: (s, t, c) => !c.holds && !c.near && s.wantsRaid(t) && { score: s.carries(t, 'mine') ? 1.2 : 0.7 + 0.5 * t.nature.greedy, act: () => s.thinkRaid(t) },
  // and once the Careers are gone, anyone's to take over and stay by (js/holding.js)
  hold: (s, t, c) => c.leads && !c.near && s.wantsHold(t) && { score: 0.7 + 0.3 * t.nature.bold + (c.pack ? 0.1 : 0), act: () => s.thinkTakeOver(t) },
  stay: (s, t, c) => c.holds && !c.careers && !c.near && !s.isFinale() && { score: 1, act: () => s.stayBy(t) },
  // work that won't wait, like making a knife
  urgent: (s, t, c) => !c.near && { score: 0.9, act: () => s.thinkChores(t, { only: (chore) => chore.urgent, range: c.careers ? CFG.BAND_RANGE : CFG.CHORE_RANGE }) },
  steal: (s, t, c) => !c.careers && !s.isFinale() && s.isDusk() && { score: 0.8 + 0.4 * t.nature.greedy, act: () => s.thinkTheft(t, c.seen) },
  camp: (s, t, c) => !c.near && s.isCampTime(t) && { score: 0.9, act: () => s.thinkCamp(t) },
  // your partner from home, at the pond you agreed on
  await: (s, t) => s.isWaiting(t) && { score: 1, act: () => s.waitForYou(t) },
  // pick a fight, if looking ahead says it's worth it
  hunt(s, t, c) {
    if (s.isGuard(t)) return c.near && s.rank(t) && s.guardsAgainst(t, c.near) ? { score: 1.2, act: () => s.startFight(t, c.near) } : null; // on guard, there's no choice
    if (!c.daring || !s.rank(t) || c.resting || !c.near) return null;
    const range = CFG.HUNT_RANGE * (1 + 0.2 * (s.day - 1)) * s.appeal(t, c.near) * (1 + t.weights.grudge * s.grudge(t, c.near)); // bolder every day
    if (c.nd > range || !s.wantsFight(t, c.near)) return null;
    return { score: 0.8 + 0.3 * t.nature.bold, act: () => s.startFight(t, c.near) };
  },
  // you made an enemy of them in the Training Centre
  feud: (s, t, c) => s.seeksFeud(t, c) && { score: 1, act: () => s.seekFeud(t) },
  // half noticed you, or heard someone: go and take a look
  hunch(s, t, c) {
    const hunch = c.hunter && s.rank(t) > 0 && !c.resting && s.hunch(t);
    return hunch && { score: 0.8 + 0.2 * t.nature.bold, act: () => s.setMode(t, 'search', hunch.who, hunch.at) };
  },
  spare(s, t, c) {
    const spare = !s.isGuard(t) && s.spareSupply(t, c.holds ? c.items.filter((i) => !s.isForPile(t, i)) : c.items, 260 + 200 * t.nature.greedy);
    return spare && { score: 0.7 + 0.5 * t.nature.greedy - s.riskAt(t, spare), act: () => s.setMode(t, 'goto', null, spare) };
  },
  // something worth having on ground that is only dangerous (js/bait.js), for the greedy and the starving
  dare(s, t, c) {
    const prize = !c.careers && !c.near && t.hp > CFG.DARE_HEALTH && (t.nature.greedy >= CFG.DARE_GREED || s.needFor(t.hunger) >= 1) && s.baitFor(t);
    return prize && { score: 0.7 + 0.5 * t.nature.greedy, act: () => s.setMode(t, 'goto', null, prize) };
  },
  // someone's body, with their pack still on
  search(s, t, c) {
    const body = !c.near && s.bodyFor(t);
    return body && { score: 0.7 + 0.5 * t.nature.greedy - s.riskAt(t, body), act: () => s.searchBody(t, body) };
  },
  // smoke or noise
  look: (s, t, c) => ((c.hunter && !c.resting && c.leads) || s.isGuard(t)) && s.disturbances.length > 0 && {
    score: 1,
    act() { const d = s.disturbanceFor(t); return d ? s.investigate(t, d) : false; }, // asking claims it, so only once they've decided to go
  },
  // a quiet moment: make something of it
  cache: (s, t, c) => c.quiet && !c.careers && c.leads && { score: 0.8 + 0.4 * t.nature.greedy, act: () => s.thinkCache(t) },
  // never past supplies in plain sight
  mine: (s, t, c) => c.quiet && !c.careers && !OPTIONS.spare(s, t, c) && { score: 0.8 + 0.4 * t.nature.patient - (s.minePlate(t) ? s.riskAt(t, s.minePlate(t)) : 0), act: () => s.thinkMine(t) },
  snare: (s, t, c) => c.quiet && !c.careers && { score: 0.8 + 0.4 * t.nature.patient, act: () => s.thinkSnare(t, c.range) },
  chores: (s, t, c) => c.quiet && { score: 1, act: () => s.thinkChores(t, { only: (chore) => !c.careers || chore.quick, range: c.range }) },
  follow(s, t, c) {
    if (c.leads) return null;
    const members = s.squad(t), i = members.indexOf(t), leader = members[0];
    return { score: 1, act: () => s.setMode(t, 'follow', null, { x: leader.x + Math.cos(i * 2.2 + 1) * 46, y: leader.y + Math.sin(i * 2.2 + 1) * 46 }) };
  },
  plan(s, t, c) {
    const step = s.nextStep(t, c);
    return step && { score: step.score, act: step.act };
  },
  hide: (s, t, c) => !c.careers && (!c.hunter || s.isDusk() || t.hp < 60 || s.time.now < t.restUntil || (s.isStorming() && c.resting)) && { score: 1, act: () => s.hide(t) },
  // up a crag for a look round, when there's nobody to go after
  watch(s, t, c) {
    const post = c.hunter && !c.careers && !c.near && !c.resting && s.watchpost(t);
    return post && { score: 1.2, act: () => { t.post = post; s.setMode(t, 'watch', null, { x: post.x, y: post.y }); } };
  },
  prowl: (s, t, c) => (c.careers || c.hunter) && { score: 0.9, act: () => s.prowl(t) },
};

const ChoiceMixin = {
  // Picks what t does next and does it. t.choice is the option they settled on.
  choose(t, c) {
    const options = [];
    for (const name of Object.keys(OPTIONS)) {
      const option = OPTIONS[name](this, t, c);
      if (option) options.push({ name, act: option.act, score: option.score * t.weights[name] + (t.choice === name ? t.weights.stick : 0) });
    }
    const chosen = options.sort((a, b) => b.score - a.score).find((option) => option.act() !== false);
    t.choice = chosen ? chosen.name : null;
  },

  // Food or water left, as how badly they need more: nothing above 70, urgent at 45, desperate at 0.
  needFor(left) { return left >= 70 ? 0 : left > 45 ? 0.5 * (70 - left) / 25 : 1 + (45 - left) / 45; },
  riskAt(t, at) { return Math.min(0.6, this.dangersNear(t, at) * t.weights.danger * (1.3 - 0.8 * t.nature.bold)); },
  // The highest scoring of a list, as { one, score }, or null if nothing scores above zero.
  bestOf(list, score) {
    let best = null;
    for (const one of list) { const n = score(one); if (n > 0 && (!best || n > best.score)) best = { one, score: n }; }
    return best;
  },

  startFight(t, foe) {
    const pack = this.packOf(t);
    if (pack) Object.assign(pack, { target: foe, until: this.time.now + CFG.CHASE_MS });
    this.provoke(t, foe);
    this.pursue(t, foe);
  },
};
