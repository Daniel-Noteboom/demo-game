// How rivals move: carrying out what they decided, round whatever is in the way.
// Mixed into GameScene.

const lookAround = (s, t) => { t.rotation += Math.sin(s.time.now / 700 + t.index) * 0.03; };
// What a rival can be doing (t.mode, see setMode). Each is carried out until they next think.
//   pace    share of their normal speed on the way, or a function of the distance left
//   stop    how close is close enough, in px, or a function of the rival
//   during  done every frame, wherever they are
//   there   done every frame once they've arrived
//   pressed they have no attention to spare for sounds or stealth
// js/stamina.js decides when they run instead.
const MODES = {
  wander: { pace: 0.65 }, // stroll, don't sprint
  goto: { during: (s, t, dt) => s.collect(t, dt) },
  drink: { stop: 2, during: (s, t, dt) => s.drinkUp(t, dt) },
  follow: { pace: (left) => (left > 120 ? 1.1 : 0.72), stop: 18 },
  meet: { pace: 0.8 },
  hide: { pace: (left) => (left < 90 ? 0.6 : 0.85), there: lookAround },
  search: { pace: 0.8, there: lookAround },
  trail: { pace: 0.8 },
  backoff: { pace: 0.6 },
  investigate: { there: lookAround },
  guard: { pace: 0.45, there: (s, t) => t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, t.guardLooks, 0.08)) }, // round the Careers' supplies
  watch: { pace: 0.8 }, // from the top of a crag
  camp: { there(s, t, dt) { if (!t.asleep) t.rotation += dt * 1.1; } }, // on watch, all the way round
  work: { stop: (t) => t.job.reach - 10 },
  bind: {},
  parley: { during(s, t) { t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, Phaser.Math.Angle.Between(t.x, t.y, s.player.x, s.player.y), 0.15)); } },
  fight: { pressed: true },
  flee: { pressed: true },
  evacuate: { pace: 1.14, pressed: true },
  down: {},
};

const FootworkMixin = {
  setMode(t, mode, target = null, dest = null) {
    t.mode = mode;
    t.target = target;
    if (dest) t.dest = this.inPond(dest.x, dest.y) ? { ...dest, ...this.ashore(dest.x, dest.y) } : dest;
  },

  updateAI(t, dt) {
    const now = this.time.now;
    if (now >= t.thinkAt) { this.think(t); t.slipping = this.slipsAway(t); t.thinkAt = this.isStaring(t) ? t.stareUntil : now + 300; }
    const { during } = MODES[t.mode];
    if (during) during(this, t, dt);

    this.updateJob(t, dt);
    t.sneaking = t.slipping || this.isCreeping(t);
    this.updateBinding(t, t.mode === 'bind' || t.slipping, dt);
    if (t.mode !== 'camp') t.asleep = false;
    this.updatePerch(t, dt);

    if (t.leap) return this.leapVelocity(t);
    if (t.climbing && !t.climbing.tree) return t.setVelocity(0, 0);
    t.liesDown = this.wantsToLie(t);
    if (this.settle(t, dt)) { this.dropWindup(t); this.lowerGuard(t); if (t.mode === 'watch') lookAround(this, t); return t.setVelocity(0, 0); }

    if (t.mode !== 'fight' || !t.target) { this.dropWindup(t); this.lowerGuard(t); }
    const [x, y, speed] = this.headingOf(t, dt);
    t.running = this.wantsToRun(t);
    if (this.isDodging(t)) this.dodgeVelocity(t);
    else if (t.knockUntil && now < t.knockUntil) { /* thrown back */ }
    else if (this.isStaring(t)) this.stareAt(t, t.staringAt);
    else if (this.isProbing(t) && !this.isHardPressed(t)) this.stareAt(t, t.probing);
    else this.walkTo(t, x, y, t.running ? this.runSpeed(t) : speed, dt);
    if (now < t.listenUntil && !this.isStaring(t) && t.mode !== 'fight' && !t.asleep) t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, t.listenAngle, 0.15)); // a look over the shoulder
    this.updateUse(t, dt);
    if (this.isHeld(t) || t.up || t.climbing) t.setVelocity(0, 0);
  },

  stareAt(t, o) { t.setVelocity(0, 0).setRotation(Phaser.Math.Angle.RotateTo(t.rotation, Phaser.Math.Angle.Between(t.x, t.y, o.x, o.y), 0.15)); },

  // Where they're making for right now, and how fast: [x, y, speed].
  headingOf(t, dt) {
    const speed = CFG.AI_SPEED * this.skill(t).speed, { pace = 1, there } = MODES[t.mode];
    if (t.mode === 'fight' && t.target) return this.fightMove(t, speed);
    if (t.mode === 'flee' && t.target) {
      if (t.target.isAnimal && this.apart(t, t.target)) return [t.x, t.y, speed]; // it can't get up here
      if (t.refuge && (t.refuge.high || dist(t, t.target) > 90)) return [t.refuge.x, t.refuge.y, speed];
      const a = Phaser.Math.Angle.Between(t.target.x, t.target.y, t.x, t.y);
      return [t.x + Math.cos(a) * 200, t.y + Math.sin(a) * 200, speed * (t.sneaking ? CFG.SNEAK : 1)];
    }
    if (!t.dest || (t.mode === 'drink' && this.atWater(t))) return [t.x, t.y, speed];
    const left = dist(t, t.dest);
    if (there && left < 16) there(this, t, dt);
    return [t.dest.x, t.dest.y, speed * (typeof pace === 'function' ? pace(left) : pace) * (t.sneaking ? CFG.SNEAK : 1)];
  },

  // ----- weight -----
  // Everyone moves through here. They pick up speed over a moment, brake faster than that, and run only the way they face,
  // so breaking away from a fight means turning your back first.
  propel(t, angle, speed, dt) {
    const beam = this.onBeam(t);
    if (beam) ({ angle, speed } = this.balance(t, beam, angle, speed, dt));
    if (t.leap) return this.leapVelocity(t); // off it
    if (t.running) speed *= this.runningPace(t, Math.abs(Phaser.Math.Angle.Wrap(angle - t.rotation)));
    const now = this.time.now;
    // Their own effort carries on when something is in the way, or they'd stick to every tree they brush against.
    let v = now - t.effort.at < 100 ? t.effort : t.body.velocity;
    if (t.knockUntil) { t.knockUntil = 0; v = { x: 0, y: 0 }; } // a blow threw them this far, and no farther
    const dx = Math.cos(angle) * speed - v.x, dy = Math.sin(angle) * speed - v.y, change = Math.hypot(dx, dy);
    const most = (v.x * dx + v.y * dy < 0 ? CFG.BRAKING : CFG.ACCELERATION) * dt;
    const share = change > most ? most / change : 1;
    t.effort = { x: v.x + dx * share, y: v.y + dy * share, at: now };
    t.setVelocity(t.effort.x, t.effort.y);
    this.drift(t);
  },
  // The share of their speed they run at, going this far off the way they face. They have to turn first, unless they're keeping their eyes on someone.
  runningPace(t, off) {
    if (!t.locked) return off > CFG.RUN_FACING ? CFG.TURNING_PACE : 1;
    const side = Math.PI / 2, { Linear } = Phaser.Math;
    return off < side ? Linear(1, CFG.SIDEWAYS_PACE, off / side) : Linear(CFG.SIDEWAYS_PACE, CFG.BACKWARD_PACE, off / side - 1);
  },
  turnTo(t, angle, dt) { t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, angle, (t.running ? CFG.RUN_TURN_RATE : CFG.TURN_RATE) * dt)); },

  // One step toward a point, round whatever is in the way.
  walkTo(t, x, y, speed, dt) {
    const goal = { x, y }, step = this.crossWater(t, goal) || this.crossLevels(t, goal), beam = this.onBeam(t);
    if (step === true) return;
    if (step) [x, y] = step;
    if (t.swims && this.climbsBack(t, Math.hypot(x - t.x, y - t.y))) return;
    const now = this.time.now, left = Math.hypot(x - t.x, y - t.y), { stop = 10 } = MODES[t.mode];
    const waits = !!step && !t.fords && this.inRiver(goal); // on the bank, for someone to come out
    const want = (!!step && !waits) || left > (typeof stop === 'function' ? stop(t) : stop);
    if (now >= t.stuckCheckAt) {
      if (want && dist(t, t.lastPos) < 10) { t.detourUntil = now + 700; t.detourAngle = (this.rnd.frac() < 0.5 ? 1 : -1) * Math.PI / 2; }
      t.lastPos = { x: t.x, y: t.y };
      t.stuckCheckAt = now + 600;
    }
    const past = this.wayPast(t, { x, y }), next = this.roundCave(t, past);
    let ang = Phaser.Math.Angle.Between(t.x, t.y, next.x, next.y);
    if (now < t.detourUntil) ang += t.detourAngle;
    else if (!(t.mode === 'drink' && dist(t, t.dest) < 70)) ang = this.steerClear(t, ang, Math.min(50, dist(t, next)), past.over); // drinkers go right up to the bank
    ang = this.skirtHazard(t, this.skirtWater(t, ang, Math.hypot(x - t.x, y - t.y)));
    ang = this.skirtGrass(t, ang, { x, y });
    if (beam) ({ angle: ang, speed } = this.treadBeam(t, beam, Phaser.Math.Angle.Between(t.x, t.y, x, y), speed));
    if (!want) return this.propel(t, ang, 0, dt);
    if (this.vaults(t, ang, past.over)) return;
    this.propel(t, ang, speed * this.moveScale(t), dt);
    if (t.mode !== 'fight' && now >= t.listenUntil) this.turnTo(t, ang, dt);
  },
  atWater(t) { return !!this.drinkAt(t); },
  // too busy to listen out or creep
  isHardPressed(t) { return !!MODES[t.mode].pressed; },

  // They've reached what they came for, or someone else took it.
  collect(t, dt) {
    if (!t.dest) return;
    if (this.canTouch(t, t.dest, 30)) {
      if (this.items.includes(t.dest)) {
        if (!this.pullFree(t, t.dest, dt)) return;
        this.pickUp(t, t.dest);
        if (this.isBloodbath()) t.thinkAt = 0; // no time to stand about
      } else if (this.bushes.includes(t.dest) && t.dest.berries > 0) this.eatBush(t, t.dest);
    } else if (!t.dest.kind || this.items.includes(t.dest)) return;
    Object.assign(t, { dest: null, mode: 'wander' });
  },
  drinkUp(t, dt) {
    if (!this.atWater(t)) return;
    if (this.swallow(t, dt) && t.bag.bottle) t.bag.bottle.full = true;
    if (t.thirst > 95) t.mode = 'wander';
  },

  // Footwork: step in to swing, back out while recovering, and circle. Archers kite.
  fightMove(t, speed) {
    const foe = t.target, w = this.stats(t), d = dist(t, foe);
    const now = this.time.now;
    if (t.windupUntil) { // committed: the aim is locked, so stepping aside works. Someone who ran in keeps running.
      this.updateFeint(t, foe);
      if (now >= t.windupUntil) this.landBlow(t, foe);
      const lunge = this.blowOf(t).ranged || foe.up || this.tutorial ? 0 : 60; // nor do they run on beneath someone in a tree, or past you while you're learning
      return [t.x + Math.cos(t.rotation) * lunge, t.y + Math.sin(t.rotation) * lunge, speed * CFG.WINDUP_LUNGE];
    }
    if (this.tutorial && !this.isAlly(t)) return this.tutorial.footwork(t, speed);
    this.updateRivalStance(t, foe);
    const point = t.guarding && w.thrust && w.thrust.keeps; // they can strike from behind their guard
    const windUp = () => { if (this.recovered(t) && (!t.guarding || point || (this.skill(t).steady && now >= t.coverUntil)) && !this.isDodging(t) && now > t.openUntil && !this.isStaggered(t) && !this.isWading(t)) this.windUp(t, point || this.wantsThrust(t, foe) ? w.thrust : null); };
    const thrown = this.wantsThrow(t, foe, d);
    if (thrown) { t.setRotation(this.leadOn(t, foe, THROWN[thrown])); this.startThrow(t, thrown); return [t.x, t.y, speed]; }
    if (this.wantsMove(t, foe, d) && this.faces(t, foe, 0.2)) { this.startMove(t); return [t.x, t.y, speed]; }
    const facing = Phaser.Math.Angle.Between(t.x, t.y, foe.x, foe.y);
    t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, facing, 0.15));
    const at = (angle, r) => [t.x + Math.cos(angle) * r, t.y + Math.sin(angle) * r];
    const side = facing + (Math.PI / 2) * t.strafe;
    const uphill = this.uphillFrom(t);
    if (this.rnd.frac() < 0.006) t.strafe *= -1;
    if (uphill !== null) t.strafe = Math.sin(uphill - facing) < 0 ? -1 : 1; // circling, they work their way up

    if (!w.ranged && this.apart(t, foe)) return [foe.x, foe.y, speed * 1.1]; // up or down after them
    if (w.ranged) {
      const near = Math.min(CFG.ARCHER_RANGE, w.range * 0.7);
      const aim = this.leadOn(t, foe, w);
      if (d < near + 80) {
        t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, aim, 0.15));
        if (Math.abs(Phaser.Math.Angle.Wrap(aim - t.rotation)) < 0.08) windUp();
      }
      if (foe.up || (this.apart(t, foe) && this.cragAt(t))) return [t.x, t.y, speed]; // no better place to shoot from
      if (d < 170) return [...at(facing + Math.PI, 100), speed];
      if (d > near) return [foe.x, foe.y, speed];
      return [...at(side, 60), speed * 0.6];
    }

    // only a couple press the attack at once; the rest circle and wait for an opening
    const ahead = this.tributes.filter((o) => o.alive && o !== t && !o.isPlayer && o.mode === 'fight' && o.target === foe && !this.stats(o).ranged && dist(o, foe) < d).length;
    const ready = now - t.lastAttack > this.cooldown(t) - 250 && ahead < CFG.MAX_ATTACKERS;
    const close = (point ? w.thrust.range : w.range) * CFG.STRIKE_FROM, reaches = !this.beyondReach(t, foe); // up a tree, they must be right beneath
    if (reaches && d < close && ahead < CFG.MAX_ATTACKERS && Math.abs(Phaser.Math.Angle.Wrap(facing - t.rotation)) < 0.3) windUp();
    const wary = this.isCharging(foe) && !this.stats(foe).ranged; // let them waste it
    if ((ready && !wary) || foe.up) { // nobody backs off from someone who can't strike back
      if (d <= (reaches ? close - 4 : CFG.CLIMB_REACH - 8)) return [t.x, t.y, speed];
      // weave while closing on an archer
      if (this.stats(foe).ranged && d > 110) return [...at(facing + Math.sin(this.time.now / 260 + t.index) * 0.8, 100), speed * 1.1];
      return [...this.approach(t, foe), speed * 1.1];
    }
    const hold = Math.max(ahead < CFG.MAX_ATTACKERS ? w.range + 28 : 130, wary ? this.stats(foe).range + 45 : 0);
    if (d < hold - 12) return [...at(facing + Math.PI - 0.7 * t.strafe, 80), speed];
    if (d > hold + 40) return [...this.approach(t, foe), speed * 1.1];
    return [...at(side, 60), speed * 0.7];
  },

  // Bend the path around ponds, trees and rocks, no farther ahead than `reach`. `over` is something long they mean to jump.
  // `steerSide` remembers which way they went round, so they don't dither in front of something.
  steerClear(t, ang, reach = 50, over = null) {
    const ahead = Math.min(45, reach), px = t.x + Math.cos(ang) * ahead, py = t.y + Math.sin(ang) * ahead;
    const pond = this.ponds.find((p) => this.pondValue(p, px, py) < 1.1 && !(t.fords && this.isCut() && p === this.river.pond)); // swimmers are in deep water there
    if (pond) {
      if (this.pondValue(pond, t.x, t.y) < 1) return Math.atan2(t.y - pond.y, t.x - pond.x); // fell in: climb out
      return this.goRound(t, ang, pond);
    }
    const round = this.roundCrag(t, ang, { x: px, y: py });
    if (round !== null) return round;
    const jumps = t.running && this.canJump(t); // straight at it, then (vaults, js/hurdles.js)
    const near = [...this.trees, ...this.cave.stones].filter((tr) => dist(tr, t) < 60 && !(tr.hurdle && (tr.hurdle === over || (jumps && !tr.hurdle.long))));
    const clear = (a) => near.every((tr) => {
      const dx = tr.x - t.x, dy = tr.y - t.y, along = dx * Math.cos(a) + dy * Math.sin(a);
      return along < 0 || along > reach || Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) >= 24;
    });
    if (clear(ang)) return ang;
    const side = t.steerSide || 1;
    const turn = [0.4, 0.8, 1.2, 1.6, 2].flatMap((off) => [off * side, -off * side]).find((off) => clear(ang + off));
    if (!turn) return ang;
    t.steerSide = Math.sign(turn);
    return ang + turn;
  },

  // Along the bank of the water ahead, the way that's shorter.
  goRound(t, ang, water, turn = 1.45) {
    const out = Math.atan2(t.y - water.y, t.x - water.x), off = Phaser.Math.Angle.Wrap(ang - out);
    if (!t.steerSide || Math.abs(off) < 2.4) t.steerSide = off >= 0 ? 1 : -1; // straight across, either way will do
    return out + t.steerSide * turn;
  },

  // Alert rivals may sidestep an arrow they can see coming.
  dodgeArrow(arrow) {
    const v = arrow.body.velocity;
    for (const t of this.aliveTributes()) {
      if (t.isPlayer || t === arrow.owner || (arrow.checked && arrow.checked.has(t)) || dist(t, arrow) > 170) continue;
      (arrow.checked = arrow.checked || new Set()).add(t);
      const heading = Phaser.Math.Angle.Between(arrow.x, arrow.y, t.x, t.y);
      const flight = Math.atan2(v.y, v.x);
      const off = Phaser.Math.Angle.Wrap(heading - flight);
      if (Math.abs(off) > 0.3 || !(t.notice[arrow.owner.index] >= 1) || this.rnd.frac() > 0.5) continue;
      this.dodge(t, flight + (off >= 0 ? 1 : -1) * Math.PI / 2);
    }
  },
};
