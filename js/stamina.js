// Running, stamina, and losing whoever is after you. The same rules bind you, your ally and every rival.
// Mixed into GameScene, like the animals.
const StaminaMixin = {
  runSpeed(t) { return (t.isPlayer ? CFG.PLAYER_RUN : CFG.AI_SPEED * (!this.isRush() ? CFG.AI_RUN : t.sprints && t.mode === 'goto' ? CFG.SPRINT : CFG.BLOODBATH_RUN) * this.skill(t).speed) * this.armorRun(t); },
  // how fast running empties the bar, per second
  staminaDrain(t) { return 100 / ((t.isPlayer ? CFG.RUN_SECONDS : this.skill(t).runSeconds) * this.ability(t, 'speed', CFG.SPEED_WIND) * (t.tired ? CFG.TIRED_WIND : 1) * this.armorWind(t)); },

  // Run until empty and you're winded: slow, and unable to run until you've caught your breath.
  updateStamina(t, dt) {
    const now = this.time.now;
    if (t.running) {
      t.stamina -= this.staminaDrain(t) * dt;
      t.ranAt = now;
      if (t.isPlayer) t.thirst = Math.max(0, t.thirst - CFG.RUN_THIRST * dt);
      if (t.stamina <= 0) Object.assign(t, { stamina: 0, winded: true, running: false });
    } else if (!t.guarding && now > t.ranAt + CFG.STAMINA_DELAY_MS) {
      const resting = t.body.velocity.length() < CFG.QUIET_SPEED;
      t.stamina = Math.min(100, t.stamina + (resting ? CFG.STAMINA_REST : CFG.STAMINA_WALK) * dt);
      if (t.stamina >= CFG.WINDED_UNTIL) t.winded = false;
    }
  },

  // When a rival thinks it's worth running.
  wantsToRun(t) {
    if (t.winded) return false;
    if (t.mode === 'fight' && t.target && !t.target.isAnimal) return t.windupUntil ? t.running : this.losingGround(t, t.target) || (this.isBloodbath() && dist(t, t.target) > this.stats(t).range + CFG.CHASE_START_GAP);
    if (t.mode === 'flee' && t.target) return dist(t, t.target) < CFG.FLEE_RUN_GAP;
    if (t.mode === 'follow' && t.dest) return dist(t, t.dest) > CFG.FOLLOW_RUN_GAP;
    if (t.mode === 'goto') return this.isRush() && (!!t.info.pack || (!!t.dest && !!WEAPONS[t.dest.kind]));
    return false;
  },
  // A chaser breaks into a run when their quarry pulls away, and keeps it up until they can strike.
  losingGround(t, foe) {
    const w = this.stats(t), d = dist(t, foe), reach = w.ranged ? CFG.ARCHER_RANGE : w.range;
    if (t.running) return d > reach;
    const away = Phaser.Math.Angle.Between(t.x, t.y, foe.x, foe.y), v = foe.body.velocity;
    return d > reach + CFG.CHASE_START_GAP && v.x * Math.cos(away) + v.y * Math.sin(away) > 40;
  },

  // Out of breath, and too far behind to catch them.
  outrun(t, foe) { return t.winded && dist(t, foe) > CFG.CHASE_QUIT_GAP; },

  // time to give up: outrun, or the search or chase has gone on long enough
  beaten(t, foe) {
    return this.outrun(t, foe) || this.leadsAway(t, foe) || (this.time.now > t.chaseUntil && (t.lost === foe || foe.up || dist(t, foe) > 110));
  },

  callOff(t, foe) {
    const now = this.time.now, pack = this.packOf(t);
    t.restUntil = now + CFG.CHASE_REST_MS;
    if (!foe.isAnimal && foe.alive && now > (foe.escapedAt || -Infinity) + CFG.CHASE_REST_MS) { foe.escapedAt = now; this.pleaseCrowd(foe, 'escaped'); } // once, however many gave up
    if (pack && pack.target === foe) Object.assign(pack, { target: null, restUntil: t.restUntil }); // the pack calls it off together
    Object.assign(t, { aggro: null, lost: null, mode: 'wander', target: null, dest: null });
  },
  hunting(t) { return t.target === this.player && (t.mode === 'fight' || t.mode === 'search'); },

  // ----- searching -----
  // Lost them: check where they vanished, then the next cover along. A packmate goes straight to the second place.
  startSearch(t, foe) {
    const seen = t.lastSeen[foe.index];
    // the cover you ran into doesn't count as next, even if they last saw you a step outside it
    const next = this.nearest(this.coverSpots().filter((s) => dist(s, seen) > s.r + 65 && !this.doomedAt(s)), seen);
    const covered = this.tributes.some((o) => o !== t && o.alive && o.lost === foe && this.packmates(o, t));
    t.lost = foe;
    t.lookedAt = 0;
    t.searchSpots = [{ ...seen }, next && this.standIn(next)].filter(Boolean).slice(covered ? -1 : 0);
    if (!foe.up) t.chaseUntil = this.time.now + CFG.SEARCH_MS; // someone up a tree isn't worth a longer wait
  },
  // the place to look now: move on once this one has been looked over
  searchSpot(t) {
    // blood and footprints lead them on before anything else
    if (this.followTrail(t, t.lost)) { t.lookedAt = 0; t.searchSpots = [{ ...t.lastSeen[t.lost.index] }, ...t.searchSpots.slice(1)]; }
    const [spot, next] = t.searchSpots;
    if (next && dist(t, spot) < 24) {
      t.lookedAt = t.lookedAt || this.time.now;
      if (this.time.now > t.lookedAt + CFG.SEARCH_LOOK_MS) { t.searchSpots.shift(); t.lookedAt = 0; return next; }
    }
    return spot;
  },

  coverSpots() { return [...this.standingGrass(), this.cave, ...this.trees.filter((tr) => tr.canopy)]; },
  // where to stand in cover: the middle of the grass, or beside the trunk under a canopy
  standIn(s) { return s.canopy ? { x: s.x + 20, y: s.y + 8 } : { x: s.x, y: s.y }; },
};
