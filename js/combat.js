// Fighting back and defending: the wind-up on your blows, guard, parry and dodge. The same rules bind you and every rival.
// A blow is judged in js/wounds.js first; `defend` then says what a raised guard makes of it.
// Mixed into GameScene, like the animals.
const CombatMixin = {
  freshStance: () => ({ guarding: false, guardDownAt: -Infinity, parryUntil: 0, openUntil: 0, dodgeReadyAt: 0, readBlow: 0, guardsNext: false, coverUntil: 0, facedAt: -Infinity }),

  // mid-swing, or knocked open by a guard: no guarding, dodging or striking until it's over
  isCommitted(t) { return !!t.windupUntil || this.time.now < Math.max(t.attackingUntil, t.openUntil); },
  isDodging(t) { return this.time.now < t.dodgeUntil; },
  canDefend(t) { return !this.isCommitted(t) && !this.isDodging(t) && !this.isStaggered(t) && !t.winded && !t.up && !t.climbing && !this.inPond(t.x, t.y); },
  // share of full speed; part of moveScale. A rival's lunge has its own pace.
  stancePace(t) { return t.guarding ? CFG.GUARD_PACE : this.isCommitted(t) && (t.isPlayer || !t.windupUntil) ? CFG.SWING_PACE : 1; },

  // ----- striking -----
  // Your click: a short wind-up, then `attack` lands it. Rivals wind up in fightMove.
  startSwing(p) {
    if (p.windupUntil || this.isDodging(p) || this.time.now < p.openUntil || !this.recovered(p) || this.isStaggered(p) || p.up) return;
    this.lowerGuard(p);
    p.action = null;
    p.windupUntil = this.time.now + CFG.PLAYER_WINDUP;
  },
  windupMs(t) { return t.isPlayer ? CFG.PLAYER_WINDUP : this.stats(t).windup; },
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
      this.lowerGuard(t);
      t.wounds.steadyUntil = 0;
      this.stagger(t);
      return { ...hit, broken: true, wound: null, stagger: false, scale: hit.scale * CFG.BLOCKED_DAMAGE };
    }
    if (!src.isAnimal) src.openUntil = now + CFG.BLOCKED_OPEN_MS;
    Object.assign(t, { lastAttack: -Infinity, coverUntil: 0 }); // a block leaves you free to strike back at once
    return { blocked: true, scale: hit.scale * (this.stats(t).guard || CFG.BLOCKED_DAMAGE) };
  },
  faces(t, o, arc) { return Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(t.x, t.y, o.x, o.y) - t.rotation)) < arc; },

  // ----- dodge -----
  // A short dash. You're safe because you've left the spot, not because blows pass through you.
  dodge(t, angle) {
    const now = this.time.now;
    if (!this.canDefend(t) || this.isHeld(t) || now < t.dodgeReadyAt || t.stamina < CFG.DODGE_STAMINA) return false;
    this.lowerGuard(t);
    Object.assign(t, { dodgeAngle: angle, dodgeUntil: now + CFG.DODGE_MS, dodgeReadyAt: now + CFG.DODGE_REST_MS, stamina: t.stamina - CFG.DODGE_STAMINA, ranAt: now, action: null });
    t.wounds.binding = 0;
    this.dustFx.explode(5, t.x, t.y);
    if (dist(t, this.player) < 450) SFX.dash();
    return true;
  },
  dodgeVelocity(t) { t.setVelocity(Math.cos(t.dodgeAngle) * CFG.DODGE_SPEED, Math.sin(t.dodgeAngle) * CFG.DODGE_SPEED); },

  // Yours: Space dashes the way you're moving, or back from where you aim; keep holding it to run on.
  updateStance(p, vx, vy) {
    const k = this.keys, pressed = k.SPACE.isDown && !this.spaceHeld;
    this.spaceHeld = k.SPACE.isDown;
    if (p.windupUntil && this.time.now >= p.windupUntil) { p.windupUntil = 0; this.attack(p); }
    if (pressed && !p.sneaking) this.dodge(p, vx || vy ? Math.atan2(vy, vx) : p.rotation + Math.PI);
    this.setGuard(p, !p.action && (k.X.isDown || !!(this.input.activePointer.buttons & 2)));
  },

  // ----- how rivals defend -----
  // Called each frame of a fight, before they choose their footwork.
  updateRivalStance(t, foe) {
    const now = this.time.now, skill = this.skill(t), d = dist(t, foe);
    if (foe.isAnimal) return this.setGuard(t, false);
    const w = this.stats(foe), threatened = d < w.range + CFG.GUARD_NEAR && !w.ranged;
    if (threatened && now - t.facedAt > CFG.SIZE_UP_MS) this.planGuard(t); // a new fight
    if (threatened) t.facedAt = now;
    // a slow blow is read, a beat late, and met once: with a guard, a step aside, or not at all
    const coming = threatened && foe.windupUntil && this.faces(foe, t, w.arc + 0.3) && now > foe.windupUntil - this.windupMs(foe) + CFG.REACT_MS;
    if (coming && t.readBlow !== foe.windupUntil) {
      t.readBlow = foe.windupUntil;
      const roll = this.rnd.frac();
      if (roll < skill.guard) t.guardsNext = true;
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
};
