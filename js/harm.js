// Getting hurt and dying: what a blow does once it lands, health lost to anything else, and what a death leaves behind.
// Mixed into GameScene.
const HarmMixin = {
  // blow says how the hit landed (see judgeHit); leave it out for harm that isn't a weapon or an animal
  damage(t, amount, src, knock = 200, blow = null) {
    if (!t.alive) return;
    let hit = blow ? this.judgeHit(t, src, blow) : { scale: 1 };
    if (blow && !t.isAnimal) hit = this.armorTakes(t, this.defend(t, hit, src, blow));
    if (blow && this.tutorial) this.tutorial.saw(t, src, hit, blow);
    const stopped = hit.parried || hit.blocked || hit.broken;
    if (stopped) knock *= CFG.BLOCKED_KNOCK;
    this.noteBlow(t, src);
    if (src && (t.isPlayer || (src.isPlayer && !t.isAnimal))) this.stir('battle');
    if (t.isPlayer && src) { this.noteStruck(src, hit); this.sense(src); }
    const severity = !src || t.isAnimal || t.isPlayer || src.isPlayer ? 1 : src.isAnimal ? src.def.vsRivals ?? CFG.ANIMAL_VS_AI_DAMAGE : this.isBloodbath() ? 1 : CFG.AI_VS_AI_DAMAGE;
    amount *= hit.scale * severity * (blow ? this.highGround(src, t) * (t.isPlayer ? CFG.BLOWS : 1) : 1);
    if (stopped) this.showDefence(t, hit, src);
    else if (blow) this.applyHit(t, hit, src, severity);
    if (t.isAnimal) { this.damageAnimal(t, amount, src, knock); if (hit.holds) this.hold(t, hit.holds, this.holdMs(t, hit.holds)); return; }
    if (hit.ambush) this.log(`Ambush! ${t.info.name} never saw you coming.`);
    this.noteHarm(t, src, amount);
    if (blow && src.isPlayer) this.pullOff(this.ruseIn(t), t);
    if (t.down && blow && blow.def.damage) amount = t.hp; // one blow is enough
    this.hurt(t, amount);
    if (t.isPlayer && t.action) this.slipOff(t);
    if (t.charging) { this.dropWindup(t); this.log('The blow spoils your aim.'); }
    this.interrupt(t);
    if (hit.holds) this.hold(t, hit.holds, this.holdMs(t, hit.holds));
    t.revealedUntil = this.time.now + CFG.REVEAL_MS;
    if (amount || stopped) this.view.struck(t, src, hit);
    if (src) {
      t.hurtBy = src.isAnimal ? src.kind : src.info.name;
      const ang = Phaser.Math.Angle.Between(src.x, src.y, t.x, t.y);
      if (this.throwBack(t, ang, knock)) this.knockOff(t, src, ang, knock);
      if (!stopped) this.soundAt(t, hit.graze ? SFX.graze : blow && blow.def.blunt ? SFX.thud : SFX.hit, src.isPlayer ? CFG.WORLD : undefined); // your own arrow's hit, however far
      if (!t.isPlayer) {
        this.provoke(t, src);
        // the pack rallies around a member who is attacked
        const pack = this.packOf(t);
        if (pack && !src.isAnimal) Object.assign(pack, { target: src, until: this.time.now + 15000 });
      }
      t.lull = 0;
      if (!src.isAnimal && !stopped) this.pleaseCrowd(src, 'hit');
      if (!src.isPlayer && !src.isAnimal) src.chaseUntil = this.time.now + CFG.CHASE_MS; // landing a hit keeps the chase alive
    }
    if (t.hp <= 0 && blow && this.goesDown(t, src)) return this.putDown(t, src);
    if (t.hp <= 0) {
      const cause = !src ? 'starved' : src.isAnimal ? `mauled by a ${src.def.label.toLowerCase()}` : `killed by ${src.isPlayer ? 'you' : src.info.name}`;
      this.kill(t, cause, src);
    }
  },

  // Whatever someone was busy with is over: a climb, a job, sleep, binding a wound, looking through binoculars, or being held in a snare or a net.
  // `spares` names what lasts through it. Anything new that keeps people busy ends here.
  interrupt(t, spares = {}) {
    this.loseGrip(t);
    t.action = null;
    if (!spares.binding) t.wounds.binding = 0;
    if (!spares.glasses) t.glassing = false;
    if (!spares.hold) this.freeFromSnare(t);
    if (t.asleep) this.wake(t);
  },
  // Sends someone off their feet in a direction, or returns false if they are braced.
  throwBack(t, angle, force) {
    if (this.isBraced(t)) return false;
    t.body.velocity.x += Math.cos(angle) * force;
    t.body.velocity.y += Math.sin(angle) * force;
    t.knockUntil = this.time.now + 120;
    this.rock(t, force);
    return true;
  },

  hurt(t, amount) { t.hp = this.tutorial ? Math.max(1, t.hp - amount) : t.hp - amount; }, // nobody dies in a tutorial

  // Health lost to anything but a blow. `by` is what hurt them (see CLOSE_CALLS in js/interview-script.js), `cause` how it reads if it kills them, and src whoever is to blame.
  harm(t, amount, by, cause, src = null) {
    this.hurt(t, amount);
    t.hurtBy = by;
    if (t.hp <= 0) this.kill(t, cause, src);
  },

  kill(t, cause, src = null, quiet = false) {
    t.alive = false;
    t.hp = 0;
    t.body.enable = false;
    if (quiet) return;
    this.layOut(t);
    this.view.died(t);
    if (t.weapon) this.dropWeapon(t);
    this.dropLoad(t);
    if (t.arrows > 0) this.layDown({ kind: 'arrows', n: t.arrows }, t.x - 8, t.y - 6);
    if (t.isPlayer) this.how = this.howItHappened(src);
    this.fallen.push({ info: t.info, cause, day: this.day + (this.isNight() ? 1 : 0), time: this.elapsed, witnessed: this.isAlly(t) || (!!src && src.isPlayer) });
    this.quiet = 0;
    if (src && !src.isAnimal && src.alive) this.pleaseCrowd(src, 'kill');
    if (!this.isBloodbath()) this.fireCannon();
    if (src && !src.isPlayer && !src.isAnimal && !this.isBloodbath()) {
      if (!t.isPlayer) this.aiKills += 1;
      src.restUntil = this.time.now + CFG.KILL_REST_MS;
      const theirs = this.packOf(src);
      if (theirs) Object.assign(theirs, { restUntil: this.time.now + CFG.KILL_REST_MS * 0.6, target: null });
    }
    if (src && src.isPlayer) { this.story.kills.push(t.info.name); this.keepStill('kill'); this.log(`You killed ${t.info.name}.`); }
    else if (!t.isPlayer && !this.isBloodbath()) this.log('BOOM. A cannon sounds.');
    const pack = this.packOf(t);
    this.noteLoss(t, src);
    if (pack && !this.isBloodbath()) this.shakePack(pack, src);
    this.noteDeath(t, src);
    this.updatePacks();
  },

  // Their weapon ends up on the ground, for anyone to take. Arrows lie beside a bow, not with it, and a burning branch goes out.
  dropWeapon(t, { x, y } = { x: t.x + 10, y: t.y + 6 }) {
    if (!this.hasFlame(t)) this.layDown({ kind: t.weapon }, x, y).from = t;
    t.weapon = null;
  },

  // A shot for each of the dead, one at a time: whoever falls while one still echoes waits their turn.
  fireCannon() {
    const now = this.time.now, wait = this.nextCannonAt - now;
    this.nextCannonAt = Math.max(now, this.nextCannonAt) + CFG.CANNON_GAP_MS;
    if (wait > 0) this.time.delayedCall(wait, () => this.soundCannon());
    else this.soundCannon(); // at once, because your own death stops the clock
  },
  soundCannon() {
    SFX.cannon();
    Music.duck(2.5);
    this.view.cannonFired();
  },
};
