// Looking ahead. Before a fight, a rival plays it forward a few dozen times in a small model of the arena,
// guessing at what they can't see, and learns how fighting, fleeing and lying in wait tend to turn out.
// Plain data in, plain data out: nothing here touches the scene, so it can be tested on its own.
const Foresight = {
  RUNS: 30,
  STEP: 0.5, // seconds
  LIMIT: 24, // seconds played forward
  TURNING: 0.4, // seconds lost turning your back and getting up to speed

  // me and foe: { health, damage, every, reach, speed, wind, stops, ranged, friends }. damage is per hit, every is seconds between
  // blows, wind is seconds of running left, and stops is the share of blades they guard against or dodge. scene: { gap, cover, hidden, fierce }. gap and cover are distances in px, cover is null if there is none,
  // and fierce is how likely the foe is to fight rather than run.
  // Returns { fight, flee, wait }, each { mean, spread }: about 1 for a clean kill, 0 for nothing gained or lost, -1 for dying.
  consider(me, foe, scene, random) {
    const plans = scene.hidden ? ['fight', 'flee', 'wait'] : ['fight', 'flee'];
    return Object.fromEntries(plans.map((plan) => {
      const results = Array.from({ length: this.RUNS }, () => this.playOut(plan, me, this.guess(foe, random), scene, random));
      const mean = results.reduce((a, b) => a + b) / results.length;
      return [plan, { mean, spread: Math.sqrt(results.reduce((sum, r) => sum + (r - mean) ** 2, 0) / results.length) }];
    }));
  },

  // One version of the foe that fits what was seen: healthier or weaker, handier or clumsier, alone or not.
  guess(foe, random) {
    return {
      ...foe,
      health: Math.max(5, foe.health + (random() - 0.5) * 40),
      aim: 0.5 + random() * 0.45,
      stops: Math.min(0.9, foe.stops * (0.5 + random())),
      friends: foe.friends + (random() < 0.12 ? 1 : 0),
    };
  },

  // the share of a landed blow that gets past a guard. Arrows go straight through.
  through: (by, at, random) => (by.ranged || random() >= at.stops ? 1 : 0.15),

  playOut(plan, me, foe, { gap, cover, fierce }, random) {
    const start = me.health;
    let mine = me.health, theirs = foe.health, wind = me.wind, theirWind = foe.wind, ran = 0;
    let myNext = 0, theirNext = me.every * 0.5, waiting = plan === 'wait', fleeing = false;
    const stands = random() < fierce, passes = random(); // someone who isn't looking for you may walk by
    const turnTail = () => { fleeing = true; gap = Math.max(20, gap - foe.speed * this.TURNING); };
    if (plan === 'flee') turnTail();
    if (waiting) {
      if (passes < 0.45) return 0;
      if (passes < 0.8) { gap = me.reach; theirs -= me.damage; theirNext = foe.every; } // they came to you, and you struck first
      waiting = false;
    }
    for (let time = 0; time < this.LIMIT; time += this.STEP) {
      const chased = fleeing && stands, chasing = !fleeing && (!stands || theirs < 20);
      if (fleeing && !stands) return 0;
      if (fleeing || chasing) { // a race: whoever still has breath is faster
        const runner = fleeing ? me.speed * (wind > 0 ? 1.4 : 0.8) : foe.speed * (theirWind > 0 ? 1.4 : 0.8);
        const hunter = fleeing ? foe.speed * (theirWind > 0 ? 1.4 : 0.8) : me.speed * (wind > 0 ? 1.4 : 0.8);
        gap = Math.max(20, gap + (runner - hunter) * this.STEP);
        ran += runner * this.STEP;
        wind -= this.STEP;
        theirWind -= this.STEP;
        if (chasing && gap > 260) return (mine - start) / 100 + 0.05;
        if (fleeing && (gap > 330 || (cover !== null && ran > cover && gap > 140))) return (mine - start) / 100;
      } else gap = Math.max(Math.min(me.reach, foe.reach) * 0.8, gap - (me.speed + foe.speed) * 0.6 * this.STEP);

      if (!fleeing && gap <= me.reach && time >= myNext) {
        myNext = time + me.every;
        if (random() < me.aim) theirs -= me.damage * this.through(me, foe, random) * (1 + 0.7 * me.friends);
      }
      if ((stands || chased) && theirs > 0 && gap <= foe.reach && time >= theirNext) {
        theirNext = time + foe.every;
        if (random() < foe.aim * (fleeing ? 0.7 : 1)) mine -= foe.damage * (fleeing ? 1 : this.through(foe, me, random)) * (1 + 0.7 * foe.friends) / (1 + 0.5 * me.friends); // friends share the blows
      }
      if (mine <= 0) return -1;
      if (theirs <= 0) return 1 + (mine - start) / 100;
      if (!fleeing && mine < 25 && mine < theirs) turnTail(); // nobody fights to the death if they can help it
    }
    return (mine - start) / 100;
  },
};

// The rival's side of it: builds the model from what they know, and remembers the answer for a moment.
// Mixed into GameScene.
const ForesightMixin = {
  fighter(t, health, weapon, friends, versusYou) {
    const w = WEAPONS[weapon], skill = this.skill(t);
    return {
      health, damage: w.damage * (versusYou ? 1 : CFG.AI_VS_AI_DAMAGE), every: (w.cooldown * skill.cooldown + w.windup) / 1000 + skill.guard * 0.5, // they wait behind a guard
      reach: w.ranged ? CFG.ARCHER_RANGE : w.range * CFG.STRIKE_FROM, speed: CFG.AI_SPEED * skill.speed, wind: skill.runSeconds, aim: 0.8, stops: skill.guard * 0.6 * (1 - CFG.THRUST_AT_GUARDER) + skill.dodge * 0.4, ranged: !!w.ranged, friends,
    };
  },
  // How fighting, fleeing or waiting for foe would probably go for t.
  foresee(t, foe) {
    const now = this.time.now, last = t.foresaw;
    if (last && last.foe === foe && now < last.until) return last.odds;
    const seen = this.belief(t, foe), cover = this.findCover(t, foe);
    const ordinary = Object.keys(WEAPONS).find((kind) => WEAPONS[kind].rank === seen.rank && !!WEAPONS[kind].ranged === seen.ranged) || 'knife';
    const me = this.fighter(t, t.hp, this.stats(t) === WEAPONS.fists ? 'fists' : t.weapon, this.mySide(t).length - 1, foe.isPlayer);
    me.wind *= t.stamina / 100;
    me.damage *= this.ability(t, 'strength', CFG.STRENGTH_DAMAGE);
    const them = this.fighter(foe.isPlayer ? t : foe, seen.health, ordinary, this.sideOf(t, foe).length - 1, foe.isPlayer);
    if (foe.isPlayer) Object.assign(them, { every: WEAPONS[ordinary].cooldown / 1000 + 0.6, stops: 0.4 }); // you're quicker than they are, and they can't know how good you are
    const scene = { gap: dist(t, foe), cover: cover && dist(t, cover), hidden: t.concealed, fierce: foe.target === t || foe === t.aggro ? 0.9 : 0.6 };
    const odds = Foresight.consider(me, them, scene, () => this.whim.frac());
    t.foresaw = { foe, odds, until: now + CFG.FORESIGHT_MS };
    return odds;
  },
  // What a plan is worth to t: the bold go by how it usually ends, the careful by how badly it might.
  worth(t, { mean, spread }) { return mean - (1 - t.nature.bold) * spread * t.weights.caution; },
};
