// Debts: spare, feed or save someone, and they owe you once. The loyal pay it back in their own way, and the rest forget.
// It works the same between any two tributes, and you can owe too. Mixed into GameScene.
const DebtMixin = {
  // Everyone owes one person at most: t.debt is { to, life }. life is for being saved or spared, which takes more to repay than a meal.
  owes(t, o) { return !!t.debt && t.debt.to === o.index; },
  // Whether t means to pay o back, as the loyal do and whoever said so to your face in the Training Centre (`sworn`), and so leaves them alone until then. Near the end nobody does.
  honours(t, o) { return this.owes(t, o) && !t.isPlayer && (t.debt.sworn || t.nature.loyal >= CFG.HONOUR) && !this.isFinale(); },

  // ----- running one up -----
  // o did something for t: one of DEEDS. The Careers think it's no more than their due.
  owe(t, o, deed) {
    if (!t.alive || t.info.pack || t.debt || this.isAlly(t) || this.packmates(t, o)) return false;
    if (!t.isPlayer) { t.grudge = false; t.mind.wrongs[o.index] = 0; }
    if (this.owes(o, t)) { this.squareUp(o); return false; } // one good turn for another
    t.debt = { to: o.index, life: deed !== 'fed' };
    if (t.aggro === o) t.aggro = null;
    this.pleaseCrowd(o, deed);
    if (o.isPlayer) this.log(`${t.info.name} owes you ${deed === 'fed' ? 'for the food' : 'their life'}. The loyal pay it back.`);
    else if (t.isPlayer) this.log(`You owe ${o.info.name} your life. Feed them, save them or spare them, and the crowd will love it.`);
    return true;
  },
  // They're even.
  squareUp(t) {
    const o = this.tributes[t.debt.to];
    t.debt = null;
    if (!t.isPlayer) return;
    this.pleaseCrowd(t, 'repaid');
    this.log(`You have paid ${o.info.name} back. You're even.`);
  },
  // Drawing blood ends it, whoever does it.
  breakDebts(t, src) {
    if (this.owes(t, src)) t.debt = null;
    if (!this.owes(src, t)) return;
    src.debt = null;
    if (src.isPlayer) { this.log(`You owed ${t.info.name} your life. The crowd won't forget that.`); this.pleaseCrowd(src, 'ungrateful'); }
    else if (t.isPlayer) this.log(`${src.info.name} owed you. It didn't matter to them.`);
  },
  // Hitting whoever is after someone is how you save them. In the bloodbath nobody can tell.
  noteRescue(t, src) {
    const saved = t.mode === 'fight' && t.target;
    if (saved && saved !== src && !saved.isAnimal && !saved.grudge && !this.isBloodbath()) this.owe(saved, src, 'saved');
  },

  // ----- feeding a stranger -----
  // T, tapped beside someone who will hear you out.
  feed(t) {
    if (t.debt) return this.log(`${t.info.name} already owes ${this.owes(t, this.player) ? 'you' : 'somebody'}.`);
    if (!this.giveFromPack(t)) {
      if (!this.canShare()) return this.log('You are too hungry or thirsty to share.');
      this.giveSupplies(t);
    }
    this.view.word(t, '"Why would you do that?"', UI.cream);
    this.speak(t, 'why');
    this.owe(t, this.player, 'fed');
    if (!this.honours(t, this.player)) t.truceUntil = this.time.now + CFG.PART_TRUCE_MS; // long enough to walk away
  },

  // ----- paying it back -----
  // What a rival who owes somebody does about it, before anything else. True if it takes all their attention.
  paysBack(t) {
    const now = this.time.now;
    if (now < t.standsUntil && t.aggro && t.aggro.alive && t.hp > CFG.DEBT_HP) { this.pursue(t, t.aggro); return true; }
    const o = t.debt && this.tributes[t.debt.to];
    if (!o || t.aggro) return false;
    if (!o.alive) { t.debt = null; return false; }
    if (!this.honours(t, o) || o.down || this.isBloodbath() || dist(t, o) > CFG.DEBT_SIGHT) return false;
    if (this.stepIn(t, o)) return true;
    this.warnOf(t, o);
    return false;
  },
  // Into the fight, on their side.
  stepIn(t, o) {
    const foe = this.nearest([...this.aliveTributes(), ...this.aliveAnimals()].filter((a) => a.target === o && ['fight', 'charge', 'chase'].includes(a.mode) && !this.packmates(a, t)), o, CFG.DEBT_FIGHT);
    if (!foe || !this.rank(t) || t.hp <= CFG.DEBT_HP) return false;
    t.standsUntil = this.time.now + CFG.DEBT_STANDS_MS;
    this.provoke(t, foe);
    this.pursue(t, foe);
    if (o.isPlayer) this.speak(t, 'even');
    this.payDebt(t, o, `${t.info.name} steps in beside you. "Now we're even."`, `Someone steps into a fight, to the ${this.bearing(t)}. A debt, paid.`);
    return true;
  },
  // They call out about a hunter you may not have seen, which is all a meal is worth.
  warnOf(t, o) {
    if (!o.isPlayer || t.debt.warned) return;
    const hunter = this.nearest(this.aliveTributes().filter((a) => a.info.type === 'hunter' && a !== t && t.notice[a.index] >= 1 && dist(a, o) > CFG.DEBT_WARNS && !this.packmates(a, o)), o, CFG.DEBT_SIGHT * 1.5);
    if (!hunter) return;
    const { words, said } = this.sighting(hunter), who = `${words}!`;
    this.view.word(t, `"${who}"`, UI.gold);
    this.speak(t, ...said, ...(t.debt.life ? [] : ['even']));
    if (t.debt.life) { t.debt.warned = true; this.log(`${t.info.name} calls to you: "${who}"`); }
    else this.payDebt(t, o, `${t.info.name} calls to you: "${who} Now we're even."`);
  },
  payDebt(t, o, yours, others = null) {
    t.debt = null;
    if (o.isPlayer) { this.log(yours); this.story.repaid = (this.story.repaid || 0) + 1; }
    else if (others && dist(t, this.player) < CFG.SHOUTS_RANGE) this.log(others);
    this.pleaseCrowd(t, 'repaid');
  },
  // Overnight, whoever still owes you leaves something where you sleep. For your life, two things.
  debtNight() {
    const p = this.player, at = this.shelter || p;
    this.aliveTributes().filter((t) => this.honours(t, p) && !this.isAlly(t) && dist(t, at) < CFG.DEBT_WALK).forEach((t) => {
      const wanted = t.debt.life ? [['salve', 'bandage'], FOODS] : [FOODS], left = wanted.map((kinds) => this.takeFromBag(t, ...kinds)).filter(Boolean);
      if (!left.length) return;
      left.forEach((kind, i) => this.addItem(kind, at.x + 30 + i * 16, at.y + 26));
      const what = left.map((kind) => labelOf(kind).toLowerCase()).join(' and ');
      this.payDebt(t, p, `${what[0].toUpperCase()}${what.slice(1)} beside ${this.shelter ? 'your shelter' : 'you'}. ${t.info.name} was here in the night. You're even.`);
    });
  },
};
