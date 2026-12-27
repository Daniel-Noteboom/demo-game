// Fighting back and defending: the wind-up on your blows, each weapon's heavy move, guard, parry and dodge. The same rules bind you and every rival.
// A blow is judged in js/wounds.js first; `defend` then says what a raised guard makes of it.
// Mixed into GameScene, like the animals.
const CombatMixin = {
  freshStance: () => ({ guarding: false, guardDownAt: -Infinity, parryUntil: 0, openUntil: 0, dodgeReadyAt: 0, readBlow: 0, guardsNext: false, coverUntil: 0, facedAt: -Infinity, move: null, moveReadyAt: 0, moveThinkAt: 0 }),

  // mid-swing, or knocked open by a guard: no guarding, dodging or striking until it's over
  isCommitted(t) { return !!t.windupUntil || this.time.now < Math.max(t.attackingUntil, t.openUntil); },
  isDodging(t) { return this.time.now < t.dodgeUntil; },
  canDefend(t) { return !this.isCommitted(t) && !this.isDodging(t) && !this.isStaggered(t) && !t.winded && !t.up && !t.down && !t.climbing && !this.inPond(t.x, t.y); },
  // share of full speed; part of moveScale. A rival's lunge has its own pace.
  stancePace(t) { return t.move && t.move.rooted ? 0 : t.guarding ? CFG.GUARD_PACE : this.isCommitted(t) && (t.isPlayer || !t.windupUntil) ? CFG.SWING_PACE : 1; },

  // ----- striking -----
  // Your click: a short wind-up, then `attack` lands it. Rivals wind up in fightMove.
  startSwing(p) { if (this.canStrike(p)) this.windUp(p); },
  canStrike(t) { return !t.windupUntil && !this.isDodging(t) && this.time.now >= t.openUntil && this.recovered(t) && !this.isStaggered(t) && !t.up && !t.down && !t.climbing; },
  windUp(t, move = null) {
    this.lowerGuard(t);
    Object.assign(t, { move, action: null });
    t.windupUntil = this.time.now + this.windupMs(t);
  },
  // what the blow being wound up will do: the weapon's own, or its heavy move's
  blowOf(t) { return t.move ? { ...this.stats(t), ...t.move } : this.stats(t); },
  // the wind-up is over
  landBlow(t, foe = null) {
    const w = this.blowOf(t), heavy = !!t.move;
    this.dropWindup(t);
    if (!heavy) return this.attack(t, foe);
    t.moveReadyAt = this.time.now + w.rest;
    if (w.dash) this.rush(t, t.rotation, w.dash);
    return w.thrown ? this.throwWeapon(t, w) : this.attack(t, foe, w);
  },
  dropWindup(t) { Object.assign(t, { windupUntil: 0, move: null }); },

  // ----- heavy moves: one for each weapon, in WEAPONS -----
  // Slow, plain to see, and no guard stops them.
  canMove(t) { return this.time.now >= t.moveReadyAt && this.canStrike(t) && !this.inPond(t.x, t.y); },
  startMove(t) { if (this.canMove(t)) this.windUp(t, this.stats(t).move); },
  // The weapon leaves their hand and lies where it lands (see dropThrown).
  throwWeapon(t, w) {
    const { weapon } = t;
    if (!this.attack(t, null, w)) return false;
    t.weapon = null;
    if (t.isPlayer) this.log(`You throw your ${this.weaponName(weapon)}. Fetch it back, or swap to another weapon.`);
    return true;
  },
  weaponName: (kind) => WEAPONS[kind].label.toLowerCase(),
  dropThrown(missile) { if (missile.thrown) this.addItem(missile.thrown, missile.x, missile.y).count = 1; },

  // When a rival thinks a heavy move is worth it. They think it over now and then, not every frame.
  wantsMove(t, foe, d) {
    const now = this.time.now, w = this.stats(t), move = w.move;
    if (foe.isAnimal || now < t.moveThinkAt || !this.canMove(t)) return false;
    if (this.contenders.some((o) => o !== t && o.alive && o.move && o.target === foe)) return false; // one heavy blow at a time, so you can dodge it
    const reach = move.range, crowd = this.aliveContenders().filter((o) => o !== t && !this.packmates(t, o) && dist(o, t) < reach).length;
    const chance = {
      shove: d < reach ? 0.4 : 0,
      lunge: d > w.range && d < reach - 10 ? 0.5 : foe.guarding && d < reach ? 0.6 : 0,
      throw: d > 100 && d < 230 && (foe.hp < 35 || foe.running) ? 0.5 : 0, // only to finish it: it leaves them with their fists
      cleave: d < reach - 8 ? (crowd > 1 || foe.guarding ? 0.7 : 0.2) : 0,
      draw: d > 180 && d < 400 && foe.body.velocity.length() < CFG.QUIET_SPEED ? 0.5 : 0,
    }[move.id];
    if (!chance) return false;
    t.moveThinkAt = now + CFG.MOVE_THINK_MS;
    return this.rnd.frac() < chance;
  },
  windupMs(t) { return t.move ? t.move.windup : t.isPlayer ? CFG.PLAYER_WINDUP : this.stats(t).windup; },
  recovered(t) { return this.time.now - t.lastAttack >= this.cooldown(t); },

  // ----- guard -----
  setGuard(t, up) {
    if (!up || !this.canDefend(t)) return this.lowerGuard(t);
    if (t.guarding) return;
    const now = this.time.now;
    t.guarding = true;
    t.parryUntil = now - t.guardDownAt > CFG.GUARD_REST_MS ? now + CFG.PARRY_MS : 0; // flapping it up and down parries nothing
  },
  lowerGuard(t) {
    if (!t.guarding) return;
    t.guarding = false;
    t.guardDownAt = this.time.now;
  },
  // What becomes of a judged hit. Arrows, blows from the side and harm that isn't a blow go straight through.
  defend(t, hit, src, { def }) {
    if (!t.guarding || def.ranged || !this.faces(t, src, CFG.GUARD_ARC)) return hit;
    const now = this.time.now;
    if (def.breaks) return this.breakGuard(t, hit, CFG.BROKEN_DAMAGE);
    if (now < t.parryUntil) {
      src.wounds.steadyUntil = 0; // a parry always tells
      this.stagger(src);
      Object.assign(t, { lastAttack: -Infinity, coverUntil: 0 });
      return { parried: true, scale: 0 };
    }
    t.stamina -= def.damage * CFG.BLOCK_STAMINA;
    t.ranAt = now;
    if (t.stamina <= 0) { // beaten down
      Object.assign(t, { stamina: 0, winded: true });
      return this.breakGuard(t, hit, CFG.BLOCKED_DAMAGE);
    }
    if (!src.isAnimal) src.openUntil = now + CFG.BLOCKED_OPEN_MS;
    Object.assign(t, { lastAttack: -Infinity, coverUntil: 0 }); // a block leaves you free to strike back at once
    return { blocked: true, scale: hit.scale * (this.stats(t).guard || CFG.BLOCKED_DAMAGE) };
  },
  breakGuard(t, hit, share) {
    this.lowerGuard(t);
    t.wounds.steadyUntil = 0;
    this.stagger(t);
    return { broken: true, scale: hit.scale * share };
  },
  faces(t, o, arc) { return Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(t.x, t.y, o.x, o.y) - t.rotation)) < arc; },

  // ----- dodge -----
  // A short dash. You're safe because you've left the spot, not because blows pass through you.
  dodge(t, angle) {
    const now = this.time.now;
    if (!this.canDefend(t) || this.isHeld(t) || now < t.dodgeReadyAt || t.stamina < CFG.DODGE_STAMINA) return false;
    this.lowerGuard(t);
    this.rush(t, angle, CFG.DODGE_SPEED * CFG.DODGE_MS / 1000);
    Object.assign(t, { dodgeReadyAt: now + CFG.DODGE_REST_MS, stamina: t.stamina - CFG.DODGE_STAMINA, ranAt: now, action: null });
    t.wounds.binding = 0;
    this.dustFx.explode(5, t.x, t.y);
    if (dist(t, this.player) < 450) SFX.dash();
    return true;
  },
  rush(t, angle, px) { Object.assign(t, { dodgeAngle: angle, dodgeUntil: this.time.now + px / CFG.DODGE_SPEED * 1000 }); },
  dodgeVelocity(t) { t.setVelocity(Math.cos(t.dodgeAngle) * CFG.DODGE_SPEED, Math.sin(t.dodgeAngle) * CFG.DODGE_SPEED); },

  // Yours: Space dashes the way you're moving, or back from where you aim; keep holding it to run on.
  updateStance(p, vx, vy) {
    const k = this.keys, dash = k.SPACE.isDown && !this.spaceHeld, heavy = k.Q.isDown && !this.moveHeld;
    Object.assign(this, { spaceHeld: k.SPACE.isDown, moveHeld: k.Q.isDown });
    if (p.windupUntil && this.time.now >= p.windupUntil) this.landBlow(p);
    if (heavy) this.startMove(p);
    if (dash && !p.sneaking) this.dodge(p, vx || vy ? Math.atan2(vy, vx) : p.rotation + Math.PI);
    this.setGuard(p, !p.action && (k.X.isDown || !!(this.input.activePointer.buttons & 2)));
  },

  // ----- how rivals defend -----
  // Called each frame of a fight, before they choose their footwork.
  updateRivalStance(t, foe) {
    const now = this.time.now, skill = this.skill(t), d = dist(t, foe);
    if (foe.isAnimal) {
      if (foe.crouchUntil && t.readBlow !== foe.crouchUntil && now > foe.crouchUntil - foe.def.pounce.crouch + CFG.REACT_MS) {
        t.readBlow = foe.crouchUntil;
        if (this.rnd.frac() < skill.guard + skill.dodge - CFG.HEAVY_MISREAD) this.dodge(t, foe.rotation + (Math.PI / 2) * t.strafe);
      }
      return this.setGuard(t, false);
    }
    const w = this.blowOf(foe), threatened = d < w.range + CFG.GUARD_NEAR && !w.ranged;
    if (threatened && now - t.facedAt > CFG.SIZE_UP_MS) this.planGuard(t); // a new fight
    if (threatened) t.facedAt = now;
    // a slow blow is read, a beat late, and met once: with a guard, a step aside, or not at all
    const coming = threatened && foe.windupUntil && this.faces(foe, t, w.arc + 0.3) && now > foe.windupUntil - this.windupMs(foe) + CFG.REACT_MS;
    if (coming && t.readBlow !== foe.windupUntil) {
      t.readBlow = foe.windupUntil;
      const roll = this.rnd.frac();
      if (foe.move) { // no guard will hold: get out of the way
        t.guardsNext = false;
        if (roll < skill.guard + skill.dodge - CFG.HEAVY_MISREAD) this.dodge(t, foe.rotation + (w.arc > 1 ? 0 : (Math.PI / 2) * t.strafe));
      } else if (roll < skill.guard) t.guardsNext = true;
      else if (roll < skill.guard + skill.dodge) this.dodge(t, foe.rotation + (Math.PI / 2) * t.strafe);
    }
    const between = now > t.attackingUntil + skill.raiseMs && now < t.coverUntil;
    this.setGuard(t, threatened && t.guardsNext && (between || !!coming));
  },
  // After each swing they decide whether to cover up or trust their feet. Behind a guard they wait a moment for you to
  // strike it, which opens you up, and then swing whether you did or not.
  planGuard(t) {
    t.guardsNext = this.rnd.frac() < this.skill(t).guard;
    t.coverUntil = t.guardsNext ? Math.max(this.time.now, t.lastAttack + this.cooldown(t)) + this.rnd.between(...CFG.GUARD_WAIT_MS) : 0;
  },

  // ----- what you see and hear -----
  showDefence(t, hit, src) {
    const near = t.isPlayer || src.isPlayer || dist(t, this.player) < 450;
    if (near) (hit.parried ? SFX.parry : SFX.block)();
    this.grazeFx.explode(hit.parried ? 14 : 6, t.x + Math.cos(t.rotation) * 18, t.y + Math.sin(t.rotation) * 18);
    if (t.isPlayer || src.isPlayer) this.floatWord(t, hit.parried ? 'Parried' : hit.broken ? 'Guard broken' : 'Blocked', hit.parried ? UI.gold : hit.broken ? '#ff7a6b' : '#d5d5d5');
  },
  // a raised guard is a pale arc on the side it covers, bright while it would parry
  drawGuard(t, g) {
    if (!t.guarding) return;
    const parrying = t.isPlayer && this.time.now < t.parryUntil;
    g.lineStyle(parrying ? 5 : 3.5, parrying ? 0xffd166 : 0xdfe8ee, 0.85).beginPath().arc(t.x, t.y, 22, t.rotation - CFG.GUARD_ARC, t.rotation + CFG.GUARD_ARC).strokePath();
  },

  // The warning before a blow: the area it will hit fills in, red for a quick one and orange for a heavy one. The faint part only grazes.
  drawWindup(t, g, color) {
    const w = this.blowOf(t);
    const progress = clamp(1 - (t.windupUntil - this.time.now) / this.windupMs(t), 0, 1);
    if (w.ranged) {
      g.lineStyle(1 + progress * 2, color, 0.2 + progress * 0.5);
      g.lineBetween(t.x + Math.cos(t.rotation) * 24, t.y + Math.sin(t.rotation) * 24, t.x + Math.cos(t.rotation) * Math.min(w.range, 420), t.y + Math.sin(t.rotation) * Math.min(w.range, 420));
      return;
    }
    const from = t.rotation - w.arc, to = t.rotation + w.arc, near = w.tooClose || 0;
    const band = (r0, r1, alpha) => g.fillStyle(color, alpha).beginPath().arc(t.x, t.y, r1, from, to).arc(t.x, t.y, r0, to, from, true).closePath().fillPath();
    band(0, w.range + SWING_RIM, 0.14);
    band(near, near + (w.range - near) * progress, 0.28);
  },
};
