// What rivals see, and what they do about it. Reflexes come first, in think.
// When nothing is forcing their hand, js/choices.js weighs up the rest.
// Mixed into GameScene.
const RivalMixin = {
  // Senses: each rival builds up notice of what it sees (0 to 1) and only acts once sure.
  spotRange(t, other) {
    const chasing = t.mode === 'fight' && t.target === other;
    let range = other.running ? CFG.SIGHT_RUNNING
      : chasing ? (other.hidden || other.sheltered ? CFG.SIGHT_CHASE_COVER : CFG.SIGHT_CHASE)
        : other.sheltered ? CFG.SIGHT_SHELTER
          : other.concealed ? CFG.SIGHT_COVER_STILL
            : other.hidden ? CFG.SIGHT_COVER_MOVING
              : other.sneaking ? CFG.SIGHT_SNEAKING : CFG.SIGHT;
    if (other.up) range = CFG.SIGHT_CLIMBED;
    else if (!chasing) range *= 2 - this.ability(other, 'stealth', CFG.STEALTH_SIGHT);
    if (this.isNight()) range *= this.nearFire(other, CFG.FIRE_WARMTH) || this.hasFlame(other) ? 1 : this.darkShare(t); // firelight shows you up like day
    else if (this.isDusk()) range *= CFG.SIGHT_DUSK;
    if (!other.hidden && !other.sheltered) range *= this.exposure(other) * (chasing ? 1 : this.lowness(other, t)); // whoever is after you saw you go down
    if (this.isAlly(t)) range *= CFG.ALLY_SIGHT;
    range *= this.clearness() * (t.up ? CFG.LOOKOUT_SIGHT[1] : this.byHeight(CFG.LOOKOUT_SIGHT, t));
    const bearing = Phaser.Math.Angle.Between(t.x, t.y, other.x, other.y), watchful = t.mode === 'drink' && this.isWise(t, 'water');
    if (!watchful && Math.abs(Phaser.Math.Angle.Wrap(bearing - t.rotation)) > CFG.FIELD_OF_VIEW) range *= CFG.SIGHT_BEHIND;
    return this.wallBetween(t, other) ? 0 : other.isPlayer ? Math.max(range, this.probeRange(t, other)) : range;
  },

  // Returns the rivals t can see right now and has noticed.
  look(t) {
    return this.aliveTributes().filter((o) => {
      if (o === t || this.packmates(t, o)) return false;
      if (t.asleep) {
        if (!this.hears(t, o) && !(o.isPlayer && this.stirs(t, o))) return false;
        this.wake(t);
        t.notice[o.index] = 1; // and they know where from
      }
      const was = t.notice[o.index] || 0;
      const range = this.spotRange(t, o), d = dist(t, o);
      if (d > range && !this.isBloodbath() && !this.hazardAt(o) && this.hears(t, o)) { this.notices(t, o); return false; }
      if (d > range || this.hazardAt(o)) {
        if (t.lost !== o) t.notice[o.index] = Math.max(0, was - 0.07); // searchers don't forget
        if (t.staringAt === o) t.staringAt = null; // whoever it was, they're gone
        return false;
      }
      const notice = this.isBloodbath() ? 1 : Math.min(1, was + 0.3 / (0.2 + 1.2 * (d / range))); // in the bloodbath everyone is on edge
      t.notice[o.index] = this.secondLook(t, o, was, notice);
      t.lastSeen[o.index] = { x: o.x, y: o.y, at: this.time.now };
      if (o.isPlayer && was < 1 && t.notice[o.index] >= 1) this.noteSeen(t);
      if (t.notice[o.index] >= 1) this.remember(t, o);
      return t.notice[o.index] >= 1;
    });
  },

  // The double take: half sure they've seen someone, they stop and stare, which is your sign that they have. It gives whoever they
  // glimpsed a moment to freeze in cover, run or strike. If they can still see them when it passes, they're sure.
  // Returns how sure they are of someone in sight, given how sure they were and would otherwise be now.
  secondLook(t, o, was, notice) {
    const now = this.time.now;
    if (t.staringAt === o && !this.isStaring(t)) { t.staringAt = null; return 1; }
    if (was < CFG.STARE_FROM && notice >= CFG.STARE_FROM && now > t.stareUntil + CFG.STARE_REST_MS && dist(t, o) > CFG.STARE_CLEARANCE
      && t.lost !== o && !t.up && !this.isAlly(t) && !this.isPartner(t, o) && !this.isBloodbath() && !this.isHardPressed(t)) Object.assign(t, { staringAt: o, stareUntil: now + CFG.STARE_MS });
    return this.isStaring(t) && t.staringAt === o ? Math.min(notice, CFG.ALMOST_SURE) : notice;
  },
  isStaring(t) { return !!t.staringAt && this.time.now < t.stareUntil; },

  provoke(t, src) {
    if (this.isStaring(t)) Object.assign(t, { stareUntil: this.time.now, staringAt: null, thinkAt: 0 });
    if (t.aggro !== src) t.chaseUntil = this.time.now + CFG.CHASE_MS;
    t.aggro = src;
    if (src.isAnimal) return;
    t.notice[src.index] = 1;
    t.lastSeen[src.index] = { x: src.x, y: src.y, at: this.time.now };
  },

  // Is this fight worth starting? Hunters weigh health, weapons and who else is around.
  wantsFight(t, foe) {
    if (this.isBloodbath()) return true;
    if (this.wontFollow(t, foe)) return false;
    if (!foe.isPlayer && this.aiKills >= this.killsDue()) return false;
    if (!t.weights.foresight) return !this.outmatched(t, foe);
    const odds = this.foresee(t, foe), fight = this.worth(t, odds.fight) + 0.25 * this.grudge(t, foe);
    // hidden, and patient enough to let them come closer
    if (odds.wait && t.nature.patient > 0.5 && dist(t, foe) > CFG.AMBUSH_REACH && this.worth(t, odds.wait) > fight) return false;
    return fight > 0 && fight > this.worth(t, odds.flee);
  },

  // How many rivals may have been killed by rivals by now, today
  killsDue() { return Math.ceil((this.elapsed / CFG.DAY_SECONDS) * CFG.AI_KILLS_PER_DAY); },
  // Attacked: fight back, or run?
  standsGround(t, foe) {
    if (!t.weights.foresight) return t.hp > this.belief(t, foe).health - 20;
    const { fight, flee } = this.foresee(t, foe);
    return this.worth(t, fight) > this.worth(t, flee);
  },

  // The best nearby cover, away from any threat.
  findCover(t, threat = null) {
    const boars = threat ? [] : this.aliveAnimals().filter((a) => a.kind === 'boar' && dist(a, t) < CFG.SIGHT); // not back to one they've just left
    const spots = this.coverSpots().filter((s) => !this.doomedAt(s) && !this.nearest(boars, s, ANIMALS.boar.warns));
    let best = null, score = Infinity;
    for (const s of spots) {
      const d = dist(s, t);
      if (d > 700 || (!threat && d < 60) || this.shuns(t, s)) continue;
      if (threat && dist(s, threat) < d + 60) continue; // they'd get there first
      const taken = this.tributes.some((o) => o !== t && o.alive && !o.isPlayer && dist(o, s) < 50);
      const cost = d + (taken ? 400 : 0) + (threat ? 0 : this.rnd.between(0, 350));
      if (cost < score) { score = cost; best = s; }
    }
    return best && this.standIn(best);
  },

  backAway(t, beast) {
    const a = Phaser.Math.Angle.Between(beast.x, beast.y, t.x, t.y);
    this.setMode(t, 'backoff', beast, { x: t.x + Math.cos(a) * 160, y: t.y + Math.sin(a) * 160 });
  },
  flee(t, threat) {
    const now = this.time.now;
    if (t.mode !== 'flee' || now > (t.coverUntil || 0)) { t.refuge = (threat.isAnimal && this.highRefuge(t, threat)) || this.findCover(t, threat); t.coverUntil = now + 2500; }
    this.setMode(t, 'flee', threat);
  },

  hide(t) {
    const now = this.time.now;
    if (t.mode === 'hide' && now < t.hideUntil && t.dest) return;
    const home = this.homeOf(t), indoors = !!home && this.rnd.frac() < CFG.HOME_CHANCE;
    this.setMode(t, 'hide', null, indoors ? { x: home.x, y: home.y } : this.findCover(t) || { x: t.x, y: t.y });
    t.hideUntil = now + this.rnd.between(20000, 45000);
  },

  think(t) {
    const exit = this.escapeFrom(t), swarm = !exit && this.swarmNear(t);
    if (swarm) return this.flee(t, swarm);
    if (this.isAlly(t)) return exit ? this.setMode(t, 'evacuate', null, exit) : this.thinkAlly(t);
    const now = this.time.now;
    const pack = this.packOf(t), careers = !!pack && pack.careers;
    const hunter = t.info.type === 'hunter' || this.isFinale();
    const seen = this.look(t).filter((o) => !this.isPartner(t, o) && !this.honours(t, o));
    const near = this.prey(t, seen);
    const nd = near ? dist(near, t) : Infinity;
    if (near && t.mode === 'camp') this.wake(t); // whoever is on watch rouses the others

    // drop a quarrel once it's dead, far off or forgotten, or once they're beaten: outrun, or out of places to look
    if (t.aggro) {
      const d = dist(t, t.aggro);
      const forgotten = !t.aggro.isAnimal && !t.notice[t.aggro.index];
      if (t.aggro.alive && this.beaten(t, t.aggro)) this.callOff(t, t.aggro);
      else if (!t.aggro.alive || this.hazardAt(t.aggro) || d > CFG.SIGHT_CHASE || forgotten) Object.assign(t, { aggro: null, lost: null });
    }

    // nothing matters more than getting out of a closing zone
    if (exit) return this.setMode(t, 'evacuate', null, exit);
    if (t.aggro && !t.aggro.isAnimal && this.wontFollow(t, t.aggro)) return this.flee(t, t.aggro);

    if (this.isBloodbath() && t.aggro && this.gotClear(t.aggro)) Object.assign(t, { aggro: null, lost: null });
    if (this.isBloodbath() && !t.aggro) return this.thinkBloodbath(t, seen, pack);

    // one of their own just fell: the pack backs away from the killer
    if (pack && now < pack.shakenUntil && pack.killer && pack.killer.alive && dist(t, pack.killer) < 420) {
      t.aggro = null;
      return this.flee(t, pack.killer);
    }

    if (this.paysBack(t)) return;

    // animals: keep clear of them, and fight only when armed and healthy
    const beast = this.nearest(this.aliveAnimals().filter((a) => !this.isHarmless(a)), t, t.mode === 'backoff' ? 175 : 130);
    if (t.aggro && t.aggro.isAnimal) return this.rank(t) > 0 && t.hp > 45 ? this.setMode(t, 'fight', t.aggro) : this.flee(t, t.aggro);
    if (beast && !t.aggro && !careers) return beast.kind === 'boar' && t.nature.bold >= CFG.BOAR_NERVE ? this.backAway(t, beast) : this.flee(t, beast);

    // bleeding, with nobody close: stop and bind it
    if (this.canBind(t) && Math.min(nd, t.aggro ? dist(t, t.aggro) : Infinity) > CFG.BIND_CLEARANCE) return this.setMode(t, 'bind', null, { x: t.x, y: t.y });

    // you, coming slowly: hear you out. A former ally keeps their distance for a while.
    if (this.hearsOut(t, near)) return this.setMode(t, 'parley', this.player, { x: t.x, y: t.y });
    if (near === this.player && now < t.truceUntil && !t.aggro) return this.flee(t, near);

    // cornered: anyone will fight back at arm's length
    if (t.aggro && !hunter && this.rank(t) > 0 && dist(t, t.aggro) < 70) return this.setMode(t, 'fight', t.aggro);

    // hurt: break off and recover, unless one more blow might settle it
    const evenly = hunter && t.mode === 'fight' && t.aggro && t.aggro.hp <= t.hp + 10;
    if (!evenly && t.hp < CFG.RETREAT[hunter ? 'hunter' : 'hider'] + (this.isBleeding(t) ? CFG.BLEED_RETREAT : 0) && (t.aggro || (near && nd < 320))) return this.flee(t, t.aggro || near);

    if (t.aggro) {
      const pinned = this.stats(t.aggro).ranged && !this.stats(t).ranged && dist(t, t.aggro) > 200;
      if (pinned && t.hp < 70) return this.flee(t, t.aggro); // don't run at a bow
      if (hunter || (this.rank(t) > 0 && this.standsGround(t, t.aggro))) return this.pursue(t, t.aggro);
      return this.flee(t, t.aggro);
    }
    const call = this.isScouting() ? CFG.PACK_CALL_SCOUTING : CFG.PACK_CALL;
    if (pack && (hunter || this.rank(t) > 0) && pack.target && pack.target.alive && !this.honours(t, pack.target) && !this.wontFollow(t, pack.target) && now < pack.until && dist(t, pack.target) < call) {
      if (now > t.chaseUntil && t.mode !== 'fight' && t.mode !== 'search') t.chaseUntil = now + CFG.CHASE_MS;
      if (!this.beaten(t, pack.target)) return this.pursue(t, pack.target);
      this.callOff(t, pack.target);
    }
    t.lost = null; // not after anyone

    if (!near && this.careersSleep(t)) return;
    this.useBag(t, near);
    const resting = now < t.restUntil || (this.isStorming() && !careers && t.nature.bold < CFG.STORM_NERVE) || (!!pack && now < pack.restUntil), leads = !pack || this.squad(t)[0] === t;
    const daring = hunter || !!t.feud || (t.nature.bold >= CFG.DARING && this.rank(t) > 0 && t.hp > 60);
    this.choose(t, {
      seen, near, nd, hunter, daring, pack, careers, holds: this.isHolder(t), leads, resting, quiet: !near && (!hunter || resting) && !this.isFinale() && !this.isGuard(t), range: leads && !careers ? CFG.CHORE_RANGE : CFG.BAND_RANGE,
      items: this.items.filter((i) => !this.doomedAt(i)), bushes: this.ripeFor(t), // supplies in a closing zone aren't worth dying for
    });
  },

  // Go after someone; if they slip out of sight, search where they were last seen.
  pursue(t, foe) {
    const visible = foe.isAnimal || dist(t, foe) <= this.spotRange(t, foe) || dist(t, foe) < 60;
    if (visible || !t.lastSeen[foe.index]) {
      if (t.lost) Object.assign(t, { lost: null, chaseUntil: foe.up && !this.reachesUp(t) ? t.chaseUntil : this.time.now + CFG.CHASE_MS }); // found them, which is no use if they're too high up
      return this.setMode(t, 'fight', foe);
    }
    if (t.lost !== foe || this.heardAgain(t, foe) || this.followTrail(t, foe)) this.startSearch(t, foe); // a sound or fresh blood starts it over
    this.setMode(t, 'search', foe, this.searchSpot(t));
  },

  // Hunters patrol the places people need: water, supplies, cover. At dusk, and in a storm, the pack camps at the Cornucopia.
  prowl(t) {
    if (t.mode === 'wander' && t.dest && dist(t, t.dest) >= 40 && this.time.now < t.prowlUntil) return;
    t.prowlUntil = this.time.now + 25000;
    const pack = this.packOf(t), camp = pack && pack.careers && ((this.isDusk() && !this.isNight()) || this.isStorming());
    const roll = this.rnd.frac();
    let spot;
    if (this.isFinale()) spot = { x: CENTER + this.rnd.between(-420, 420), y: CENTER + this.rnd.between(-420, 420) };
    else if (camp) spot = { x: PACK_CAMP.x + this.rnd.between(-80, 80), y: PACK_CAMP.y + this.rnd.between(-25, 45) };
    else if (roll < 0.3 && !this.isParched()) spot = this.nearestPondPoint({ x: this.rnd.between(0, CFG.WORLD), y: this.rnd.between(0, CFG.WORLD) });
    else if (roll < 0.55) spot = this.rnd.pick(this.standingGrass());
    else if (roll < 0.75) spot = this.rnd.pick([...[false, true].map((far) => this.somewhereIn(this.lands().find((biome) => BIOMES[biome].covert), far)), this.cave, this.cache, ...this.crags]);
    else spot = { x: this.rnd.between(300, CFG.WORLD - 300), y: this.rnd.between(300, CFG.WORLD - 300) };
    if (this.doomedAt(spot)) spot = this.nearestPondPoint(t);
    this.setMode(t, 'wander', null, { x: spot.x, y: spot.y });
  },
};
