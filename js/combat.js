// Fighting back and defending: slashes and thrusts, each weapon's heavy move, guard, parry, riposte and dodge. The same rules bind you and every rival.
// A blow is judged in js/wounds.js first; `defend` then says what a raised guard makes of it.
// Mixed into GameScene, like the animals.
const CombatMixin = {
  freshStance: () => ({ guarding: false, guardDownAt: -Infinity, parryUntil: 0, riposteUntil: 0, openUntil: 0, dodgeReadyAt: 0, risenAt: 0, readBlow: 0, parryBlow: 0, throwThinkAt: 0, guardsNext: false, coverUntil: 0, rolledAt: -Infinity, rolledFrom: null, facedAt: -Infinity, move: null, feints: false, charging: false, mark: null, moveReadyAt: 0, moveThinkAt: 0 }),

  // ----- what they fight with -----
  skill(t) { return SKILLS[t.info.pack ? 'careers' : t.info.type === 'hunter' ? 'loner' : 'hider']; },
  cooldown(a) { return this.stats(a).cooldown * (a.isPlayer ? 1 : this.skill(a).cooldown); },
  // what the tribute actually fights with: nothing to shoot, and it might as well be their fists
  stats(t) { return this.shotsLeft(t) > 0 ? WEAPONS[t.weapon || 'fists'] : WEAPONS.fists; },
  // How often they could shoot this. A blade never runs out.
  shotsLeft(t, kind = t.weapon) {
    const { ammo } = WEAPONS[kind || 'fists'];
    return !ammo ? Infinity : ammo === 'arrows' ? t.arrows : this.bagOf(t).count(ammo);
  },
  spendShot(t) { if (WEAPONS[t.weapon].ammo === 'arrows') t.arrows -= 1; else this.bagOf(t).remove(WEAPONS[t.weapon].ammo); },
  rank(t) { return this.stats(t).rank; },
  // What something on the ground, or in someone else's hand, would be worth in theirs: an empty bow is no use without arrows, and a branch goes out.
  rankFor(t, item) { return !WEAPONS[item.kind] || item.kind === 'branch' || this.shotsLeft(t, item.kind) + Pack.contents(item).arrows <= 0 ? 0 : WEAPONS[item.kind].rank; },

  // mid-swing, getting up from a roll, or knocked open by a guard: no guarding, dodging or striking until it's over
  isCommitted(t) { return !!t.windupUntil || this.time.now < Math.max(t.attackingUntil, t.openUntil, t.risenAt); },
  isDodging(t) { return this.time.now < t.dodgeUntil; },
  canDefend(t) { return !this.isCommitted(t) && !this.isNetted(t) && !this.isDodging(t) && !this.isStaggered(t) && !t.winded && !t.up && !t.down && !t.climbing && !t.leap && this.isOnFeet(t) && !this.isWading(t); },
  // share of full speed; part of moveScale. A rival's lunge has its own pace.
  stancePace(t) { return t.move && t.move.rooted ? 0 : t.guarding ? CFG.GUARD_PACE : this.time.now < t.risenAt ? CFG.DODGE_PACE : this.isCommitted(t) && (t.isPlayer || !t.windupUntil) ? CFG.SWING_PACE : 1; },

  // ----- striking -----
  // Your click: a slash, or a thrust from behind your guard. A short wind-up, then `attack` lands it. Rivals wind up in fightMove.
  startSwing(p) { if (this.canStrike(p)) this.windUp(p, this.wantsGuard() ? this.stats(p).thrust : null); },
  canStrike(t) { return !t.windupUntil && !this.isNetted(t) && !this.isDodging(t) && this.time.now >= Math.max(t.openUntil, this.stats(t).slips ? 0 : t.risenAt) && this.recovered(t) && !this.isStaggered(t) && !t.up && !t.down && !t.climbing && !t.leap && this.isOnFeet(t); },
  windUp(t, move = null) {
    if (!this.keepsGuard(t, move)) this.lowerGuard(t);
    Object.assign(t, { move, action: null, feints: !t.isPlayer && !move && this.wantsFeint(t) });
    t.windupUntil = this.time.now + this.windupMs(t);
  },
  keepsGuard: (t, move = t.move) => t.guarding && !!move && !!move.keeps,
  // t.move is what they're winding up: null for a slash, or the weapon's thrust or heavy move.
  isHeavy(t) { return !!t.move && t.move !== this.stats(t).thrust; },
  // what the blow being wound up will do
  blowOf(t) {
    const w = this.stats(t);
    return t.charging ? this.charged(t, w) : !t.move ? w : t.move.item ? t.move : { ...w, ...t.move };
  },
  // how far through their wind-up they are, from 0 to 1
  windupDone(t) { return clamp(1 - (t.windupUntil - this.time.now) / this.windupMs(t), 0, 1); },
  // the wind-up is over
  landBlow(t, foe = null) {
    const w = this.blowOf(t), heavy = this.isHeavy(t);
    if (w.mark) t.setRotation(this.angleToMark(t));
    this.dropWindup(t);
    if (w.item) return this.throwFromPack(t, w);
    if (!heavy) return this.attack(t, foe, w);
    t.moveReadyAt = this.time.now + w.rest;
    if (w.dash) this.rush(t, t.rotation, w.dash, w.dashMs);
    return w.thrown ? this.throwWeapon(t, w) : this.attack(t, foe, w);
  },
  dropWindup(t) { Object.assign(t, { windupUntil: 0, move: null, feints: false, charging: false, mark: null }); },

  // ----- blows and arrows (animals share damage and arrowHit) -----
  attack(a, wantTarget = null, w = this.stats(a)) {
    const now = this.time.now;
    if (now - a.lastAttack < this.cooldown(a) || this.isStaggered(a) || a.up || a.down) return false;
    a.wounds.binding = 0;
    if (!w.keeps) this.lowerGuard(a);
    if (!a.isPlayer) this.planGuard(a);
    if (this.isWading(a)) {
      if (a.isPlayer) this.log("You can't fight in the water.");
      a.lastAttack = now;
      return false;
    }
    if (a.isPlayer) a.action = null;
    a.lastAttack = now;
    a.revealedUntil = now + CFG.REVEAL_MS;
    a.attackingUntil = now + (w.ranged ? 300 : 230);
    this.view.swung(a, w);
    if (w.ranged) return this.shoot(a, w);
    if (a.isPlayer && this.shotsLeft(a) <= 0) this.log(a.weapon === 'bow' ? 'Out of arrows. Find a bundle, or swap the bow for a blade.' : 'Out of stones. Break some from a rock, or swap the sling for a blade.');

    this.soundAt(a, SFX.swish);

    const riposte = !w.rest && now < a.riposteUntil;
    a.riposteUntil = 0;
    const reached = [];
    let hit = null, best = Infinity, above = null, marked = null;
    for (const t of [...this.aliveTributes(), ...this.aliveAnimals()]) {
      if (t === a || this.packmates(a, t)) continue;
      // Someone in the tree right above is within reach whichever way you face, but anyone in front of you takes the blow first.
      const overhead = this.isOverhead(a, t), d = overhead ? Math.min(dist(a, t), w.range) : dist(a, t);
      if (d > w.range + SWING_RIM || (!w.ranged && this.beyondReach(a, t)) || this.wallBetween(a, t)) continue;
      const ang = Phaser.Math.Angle.Between(a.x, a.y, t.x, t.y);
      const ahead = Math.abs(Phaser.Math.Angle.Wrap(ang - a.rotation)) <= w.arc + 0.15;
      if (!ahead && overhead && !above) above = [t, d];
      if (!ahead) continue;
      if (w.sweeps) reached.push([t, d]);
      if (t === w.mark) marked = [t, d];
      if (wantTarget && t !== wantTarget && d > best) continue;
      if (d < best) { best = d; hit = t; }
    }
    const inFront = w.sweeps ? reached : marked ? [marked] : hit ? [[hit, best]] : [];
    if (a.isPlayer && !inFront.length && !above) this.sayTooHigh(a);
    const struck = (inFront.length || !above ? inFront : [above]).filter(([t]) => !this.pullsUp(t));
    struck.forEach(([t, reach]) => this.damage(t, w.damage * this.ability(a, 'strength', CFG.STRENGTH_DAMAGE), a, w.knock, { def: w, riposte, reach, angle: Phaser.Math.Angle.Between(a.x, a.y, t.x, t.y) }));
    this.aliveTributes().forEach((t) => { if (t !== a && !struck.some(([o]) => o === t)) this.slipPast(t, a, w); });
    return struck.length > 0;
  },
  // A knife turns a clean dodge into a riposte: they rolled out of a blow that would have hit them where they were.
  slipPast(t, a, w) {
    const now = this.time.now;
    if (!this.stats(t).slips || now - t.rolledAt > CFG.SLIP_MS || this.packmates(a, t) || dist(a, t.rolledFrom) > w.range + SWING_RIM || !this.faces(a, t.rolledFrom, w.arc + 0.15)) return;
    Object.assign(t, { lastAttack: -Infinity, rolledAt: -Infinity, riposteUntil: now + CFG.RIPOSTE_MS });
    if (t.isPlayer) this.view.word(t, 'Slipped', UI.gold);
  },

  // Why nothing happened when you swung at someone up a tree.
  sayTooHigh(p) {
    const t = this.aliveTributes().find((o) => this.isOverhead(p, o) && !this.packmates(p, o));
    if (!t || this.reachesUp(p)) return;
    this.view.word(t, 'Too high', '#d5d5d5');
    this.log(`${t.info.name} is too high up. It takes strength ${CFG.REACH_UP_STRENGTH}, the climbing skill or an arrow.`);
  },

  shoot(a, w) {
    if (!w.thrown) this.spendShot(a);
    const moving = a.body.velocity.length() > 60;
    const spread = w.mark ? 0 : w.aim ?? (a.isPlayer ? (moving ? 0.14 : 0.03) : 0.09); // stand still to shoot straight
    const ang = a.rotation + this.rnd.realInRange(-spread, spread);
    const from = this.aliveTributes().some((t) => this.isOverhead(a, t)) ? 0 : 20; // it mustn't start out past someone right above
    const x = a.x + Math.cos(ang) * from, y = a.y + Math.sin(ang) * from;
    const arrow = this.addBody(this.arrowGroup, x, y, w.girth || 3).setRotation(ang);
    arrow.body.setVelocity(Math.cos(ang) * w.speed, Math.sin(ang) * w.speed);
    Object.assign(arrow, { owner: a, born: this.time.now, life: (w.range / w.speed) * 1000, def: w, thrown: w.thrown ? w.item || a.weapon : null, looks: w.looks || (w.thrown ? a.weapon : 'arrow'), from: { x, y } });
    this.blowOff(arrow);
    this.soundAt(a, w.thrown || w.looks ? SFX.swish : SFX.bow);
    if (a.isPlayer && !w.thrown && this.shotsLeft(a) === 0) this.log(`That was your last ${w.looks ? 'stone' : 'arrow'}.`);
    return true;
  },

  arrowHit(arrow, t) {
    if (!arrow.active || t === arrow.owner || !t.alive || (!t.isAnimal && this.packmates(arrow.owner, t))) return;
    const { def } = arrow;
    this.damage(t, def.damage, arrow.owner, def.knock, { def, reach: dist(arrow.from, arrow), angle: arrow.rotation });
    if (!def.holds || !arrow.thrown) this.dropThrown(arrow); // a net that caught someone is torn
    arrow.destroy();
  },

  arrowStuck(arrow) {
    if (!arrow.active) return;
    this.missed(arrow);
    this.soundAt(arrow, SFX.stuck);
    const nest = this.nearest(this.nests.filter((n) => n.hanging), arrow, CFG.CLIMB_REACH);
    if (nest) this.stirNest(nest, arrow.owner);
    arrow.destroy();
  },

  // It hit nobody, and lies where it came down.
  missed(arrow) {
    this.view.arrowLanded(arrow);
    this.dropThrown(arrow);
    if (arrow.def.lures) this.lure(arrow);
  },
  // A stone that hit nobody rattles where it lands. Hunters and the Careers' guards come to look, as they would at smoke.
  lure({ x, y, owner, def }) {
    if (!this.disturbances.some((d) => dist(d, { x, y }) < CFG.LURE_APART)) this.disturb({ x, y }, def.lures, this.mySide(owner));
  },

  // ----- heavy moves: one for each weapon, in WEAPONS -----
  // Slow, plain to see, and no guard stops them.
  canMove(t) { return this.time.now >= t.moveReadyAt && this.canStrike(t) && !this.isWading(t); },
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
  // It never lies out of reach: see footing.
  dropThrown(missile) {
    if (!missile.thrown) return;
    const { x, y } = this.footing(missile, this.cragAt(missile.from));
    this.layDown({ kind: missile.thrown }, x, y);
  },

  // When a rival thinks a heavy move is worth it. They think it over now and then, not every frame.
  wantsMove(t, foe, d) {
    const now = this.time.now, w = this.stats(t), move = w.move;
    if (foe.isAnimal || now < t.moveThinkAt || !this.canMove(t) || (!move.ranged && !w.ranged && this.beyondReach(t, foe))) return false;
    if (this.tributes.some((o) => o !== t && o.alive && this.isHeavy(o) && o.target === foe)) return false; // one heavy blow at a time, so you can dodge it
    const reach = move.range, crowd = this.aliveTributes().filter((o) => o !== t && !this.packmates(t, o) && dist(o, t) < reach).length;
    const chance = {
      shove: d < reach ? 0.4 : 0,
      lunge: d > w.range && d < reach - 10 ? 0.5 : foe.guarding && d < reach ? 0.6 : 0,
      throw: d > 100 && d < 230 && (foe.hp < 35 || foe.running) ? (this.isBloodbath() ? 1 : 0.5) : 0, // only to finish it: it leaves them with their fists
      fell: d < reach - 8 ? (foe.guarding ? 0.6 : 0.3) : 0,
      scorch: d < reach - 8 ? 0.4 : 0,
      cleave: d < reach - 8 ? (crowd > 1 || foe.guarding ? 0.7 : 0.2) : 0,
      hurl: d > 140 && d < 330 && foe.body.velocity.length() < CFG.QUIET_SPEED ? 0.4 : 0,
      draw: d > 180 && d < 400 && foe.body.velocity.length() < CFG.QUIET_SPEED ? 0.5 : 0,
    }[move.id];
    if (!chance) return false;
    t.moveThinkAt = now + CFG.MOVE_THINK_MS;
    return this.rnd.frac() < chance;
  },
  // Whether a rival's next blow is a thrust: seldom, unless they've seen a guard to get past.
  wantsThrust(t, foe) {
    const { thrust } = this.stats(t);
    if (foe.isAnimal || !thrust) return false;
    const guards = this.time.now - foe.guardDownAt < CFG.GUARDER_MS;
    return this.rnd.frac() < (foe.guarding ? CFG.THRUST_AT_GUARD : guards ? CFG.THRUST_AT_GUARDER : thrust.hooks ? 0 : thrust.keeps ? CFG.POINT_THRUST : CFG.THRUST_SHARE);
  },
  windupMs(t) {
    if (t.charging) return CFG.CHARGE_MS;
    if (!t.isPlayer) return Math.max(this.blowOf(t).windup, t.feints ? CFG.FEINT_MS : 0);
    if (this.isHeavy(t)) return t.move.yours || t.move.windup;
    return t.move && this.time.now >= t.riposteUntil ? t.move.yours || CFG.PLAYER_THRUST : CFG.PLAYER_WINDUP; // a riposte is always quick
  },
  // A hunter's slash may be bait: held back a little, and turned into what gets past a guard if you raise one. Not at the last moment, so a
  // well-timed guard still parries.
  wantsFeint(t) { return !!t.target && !t.target.isAnimal && !!this.stats(t).thrust && this.rnd.frac() < this.skill(t).feint; },
  updateFeint(t, foe) {
    const now = this.time.now;
    if (!t.feints || t.move || t.windupUntil - now < this.parryMs(foe) || !foe.guarding || !this.faces(foe, t, CFG.GUARD_ARC)) return;
    Object.assign(t, { move: this.stats(t).thrust, feints: false, windupUntil: now + CFG.FEINT_TURN_MS });
  },
  recovered(t) { return this.time.now - t.lastAttack >= this.cooldown(t); },

  // ----- guard -----
  parryMs(t) { return this.stats(t).parry || CFG.PARRY_MS; },
  riposteScale(t) { return this.stats(t).riposte || CFG.RIPOSTE_DAMAGE; },
  setGuard(t, up) {
    if (up && t.guarding && (this.keepsGuard(t) || this.time.now < t.attackingUntil) && !this.isStaggered(t)) return; // a spear's stays up as it thrusts
    if (!up || !this.canDefend(t)) return this.lowerGuard(t);
    if (t.guarding) return;
    const now = this.time.now;
    t.guarding = true;
    t.parryUntil = now - t.guardDownAt > CFG.GUARD_REST_MS ? now + this.parryMs(t) : 0; // flapping it up and down parries nothing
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
      Object.assign(t, { lastAttack: -Infinity, coverUntil: 0, riposteUntil: now + CFG.RIPOSTE_MS });
      if (this.stats(t).disarms && src.weapon) this.disarm(src, t);
      if (this.stats(t).traps) this.hold(src, t.weapon, this.holdMs(src, t.weapon));
      return { parried: true, scale: 0 };
    }
    if (def.hooks) {
      src.lastAttack = -Infinity; // free to follow it up
      return { ...this.breakGuard(t, hit, CFG.BROKEN_DAMAGE, CFG.HOOKED_MS), hooked: true };
    }
    if (def.pierces) return { ...hit, pierced: true };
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
  breakGuard(t, hit, share, ms) {
    this.lowerGuard(t);
    t.wounds.steadyUntil = 0;
    this.stagger(t, ms);
    return { broken: true, scale: hit.scale * share };
  },
  // Bare hands caught the blow: the weapon flies past whoever caught it, for anyone to pick up.
  disarm(t, by) {
    const { weapon } = t, a = Phaser.Math.Angle.Between(t.x, t.y, by.x, by.y) + Math.PI * 0.6;
    const at = this.footing({ x: t.x + Math.cos(a) * CFG.CATCH_THROW, y: t.y + Math.sin(a) * CFG.CATCH_THROW }, this.cragAt(t));
    this.dropWeapon(t, at);
    if (t.isPlayer) this.log(`${by.info.name} catches your ${this.weaponName(weapon)} and wrenches it from your hand!`);
    else if (by.isPlayer) this.log(`You wrench the ${this.weaponName(weapon)} out of ${t.info.name}'s hand.`);
  },
  faces(t, o, arc) { return Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(t.x, t.y, o.x, o.y) - t.rotation)) < arc; },

  // ----- dodge -----
  // A roll, and a moment to get up from it. You're safe because you've left the spot, not because blows pass through you.
  dodge(t, angle) {
    const now = this.time.now;
    if (!this.canDefend(t) || this.isHeld(t) || now < t.dodgeReadyAt || t.stamina < CFG.DODGE_STAMINA) return false;
    this.lowerGuard(t);
    this.rush(t, angle, CFG.DODGE_REACH, CFG.DODGE_MS);
    Object.assign(t, { rolledAt: now, rolledFrom: { x: t.x, y: t.y }, risenAt: t.dodgeUntil + CFG.DODGE_UP_MS, dodgeReadyAt: now + CFG.DODGE_REST_MS, stamina: t.stamina - CFG.DODGE_STAMINA, ranAt: now, action: null });
    t.wounds.binding = 0;
    this.view.dodged(t);
    this.soundAt(t, SFX.dash);
    return true;
  },
  rush(t, angle, px, ms) { Object.assign(t, { dodgeAngle: angle, dodgeMs: ms, dodgePace: (px / ms) * 1000, dodgeUntil: this.time.now + ms }); },
  dodgeProgress(t) { return clamp(1 - (t.dodgeUntil - this.time.now) / t.dodgeMs, 0, 1); },
  isRolling(t) { return this.isDodging(t) && t.risenAt > t.dodgeUntil; }, // not lunging
  // fast at first, slower as it ends
  dodgeVelocity(t) {
    const speed = t.dodgePace * (1.5 - this.dodgeProgress(t));
    t.setVelocity(Math.cos(t.dodgeAngle) * speed, Math.sin(t.dodgeAngle) * speed);
  },

  // Yours: Space rolls the way you're moving, or back from where you aim; keep holding it to run on.
  updateStance(p) {
    const k = this.keys, dash = this.wantsRoll(p), heavy = k.Q.isDown && !this.moveHeld && !this.dropping();
    this.moveHeld = k.Q.isDown;
    if (p.charging ? !this.holdsBlow() || this.time.now > p.windupUntil + CFG.CHARGE_KEEPS_MS : p.windupUntil && this.time.now >= p.windupUntil && !this.startCharging(p)) this.landBlow(p);
    if (heavy) this.startMove(p);
    if (dash && !p.sneaking) this.dodge(p, this.steering ?? p.rotation + Math.PI);
    this.setGuard(p, !p.action && this.wantsGuard());
  },
  // In a fight Space rolls at once. Otherwise only a tap does, so that holding it starts a run.
  wantsRoll(p) {
    const now = this.time.now, down = this.keys.SPACE.isDown, since = this.spaceSince || 0;
    this.spaceSince = down ? since || now : 0;
    if (down === !!since) return false;
    if (down) { this.spaceSpent = this.isPressed(p); return this.spaceSpent; }
    return !this.spaceSpent && now - since < CFG.TAP_MS;
  },
  isPressed(p) { return this.attackers(p).length > 0; },
  // Everyone and everything close by that is after them.
  attackers(p) {
    return [...this.aliveTributes().filter((t) => t.mode === 'fight' && t.target === p), ...this.aliveAnimals().filter((a) => a.aggro === p)].filter((o) => dist(o, p) < CFG.PRESSED_RANGE);
  },
  wantsGuard() { return this.keys.X.isDown || !!(this.input.activePointer.buttons & 2); },

  // ----- how rivals defend -----
  // What they answer a blow with. A knife makes rolling worth more than a guard or a parry, and a sword parries.
  defence(t) {
    const skill = this.skill(t), less = (chance) => Math.max(0, chance - CFG.SLIP_DODGE);
    if (this.stats(t).parry) return { ...skill, parry: Math.max(skill.parry, CFG.SWORD_PARRY), dodge: skill.dodge + CFG.SWORD_DODGE, guard: skill.guard - CFG.SWORD_DODGE };
    return this.stats(t).slips ? { ...skill, guard: less(skill.guard), parry: less(skill.parry), dodge: skill.dodge + CFG.SLIP_DODGE } : skill;
  },
  // Called each frame of a fight, before they choose their footwork.
  updateRivalStance(t, foe) {
    const now = this.time.now, skill = this.defence(t), d = dist(t, foe);
    if (foe.isAnimal) {
      if (foe.crouchUntil && t.readBlow !== foe.crouchUntil && now > foe.crouchUntil - foe.def.pounce.crouch + CFG.REACT_MS) {
        t.readBlow = foe.crouchUntil;
        if (this.rnd.frac() < skill.guard + skill.dodge - CFG.HEAVY_MISREAD) this.dodge(t, foe.rotation + (Math.PI / 2) * t.strafe);
      }
      return this.setGuard(t, false);
    }
    const w = this.blowOf(foe), threatened = d < w.range + CFG.GUARD_NEAR && !w.ranged && !foe.up;
    if (threatened && now - t.facedAt > CFG.SIZE_UP_MS) this.planGuard(t); // a new fight
    if (threatened) t.facedAt = now;
    // a slow blow is read, a beat late, and met once: with a guard, a step aside, or not at all
    // Someone holding a blow back is met like anyone striking at first, and again once it's clear that no guard will stop it: they get out of
    // the way, and strike while there's no defence against them.
    const full = this.isCharging(foe), blow = foe.windupUntil + (full ? 0.5 : 0);
    if (full) t.coverUntil = 0;
    const coming = threatened && !!foe.windupUntil && this.faces(foe, t, w.arc + 0.3) && now > foe.windupUntil + CFG.REACT_MS - this.windupMs(foe);
    if (coming && t.readBlow !== blow) {
      t.readBlow = blow;
      const roll = this.rnd.frac();
      if (w.pierces) { // time a parry, or step aside. A guard already up can't parry.
        const sidestep = roll < skill.parry + skill.dodge && (t.guarding || roll >= skill.parry);
        if (sidestep) this.dodge(t, foe.rotation + (Math.PI / 2) * t.strafe);
        else if (roll < skill.parry) t.parryBlow = foe.windupUntil;
      } else if (foe.move || full) { // no guard will hold: get out of the way
        t.guardsNext = false;
        if (roll < skill.guard + skill.dodge - CFG.HEAVY_MISREAD) this.dodge(t, foe.rotation + (w.arc > 1 ? 0 : (Math.PI / 2) * t.strafe));
      } else if (roll < skill.guard) t.guardsNext = true;
      else if (roll < skill.guard + skill.dodge) this.dodge(t, foe.rotation + (Math.PI / 2) * t.strafe);
    }
    const between = (t.guarding || now > t.attackingUntil + skill.raiseMs) && (skill.steady || now < t.coverUntil);
    const parrying = coming && t.parryBlow === foe.windupUntil && now > foe.windupUntil - this.parryMs(t) * 0.8;
    this.setGuard(t, parrying || (threatened && t.guardsNext && (between || (coming && !w.pierces))));
  },
  // After each swing they decide whether to cover up or trust their feet. Behind a guard they wait a moment for you to
  // strike it, which opens you up, and then swing whether you did or not.
  planGuard(t) {
    t.guardsNext = this.rnd.frac() < this.skill(t).guard;
    t.coverUntil = t.guardsNext ? Math.max(this.time.now, t.lastAttack + this.cooldown(t)) + this.rnd.between(...CFG.GUARD_WAIT_MS) : 0;
  },

  // ----- what you see and hear -----
  // Parried, blocked or broken through.
  showDefence(t, hit, src) {
    this.soundAt(t, hit.parried ? SFX.parry : SFX.block);
    this.view.defended(t, hit);
    if (t.isPlayer || src.isPlayer) this.view.word(t, hit.parried ? (this.stats(t).disarms && !src.isAnimal ? 'Caught' : 'Parried') : hit.hooked ? 'Hooked' : hit.broken ? 'Guard broken' : 'Blocked', hit.parried ? UI.gold : hit.broken ? '#ff7a6b' : '#d5d5d5');
  },
};
