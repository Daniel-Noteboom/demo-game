// The arena: the Games, day after day, until one contender is left.
const dist = (a, b) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
const clamp = Phaser.Math.Clamp;
const PACK_CAMP = { x: CENTER, y: CENTER + 110 };
const SWING_RIM = 12; // a swing reaches this far past its range, but only grazes there
const K = CFG.WORLD / 2000; // layout distances were tuned for a 2000px arena

const PLATE_STEP = 7; // shares no factor with the number of contenders, so everyone gets their own plate

class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  init(data) {
    this.seed = (data && data.seed) || 'arena-1';
    this.snapshot = (data && data.snapshot) || null; // the dawn a retry goes back to; null means the very start
    this.saved = structuredClone(this.snapshot); // our own copy, so this attempt can't change that dawn
    this.retries = (data && data.retries) || 0;
    this.rnd = new Phaser.Math.RandomDataGenerator([this.seed]);
    castGames(this.seed);
    this.over = false;
    this.frozen = !this.saved && CFG.COUNTDOWN > 0;
    this.day = 1;
    this.elapsed = 0;
    this.fallen = [];
    this.items = [];
    this.bushes = [];
    this.ponds = [];
    this.trees = [];
    this.grass = [];
    this.aiKills = 0; // rivals killed by rivals today
    this.contenders = [];
    this.logLines = [];
    this.waveSprites = [];
    this.shelter = null;
    this.campfire = null;
    this.packs = {};
    this.result = null;
    this.duskWarned = false;
    this.openingOver = !!this.saved;
    this.awake = false; // up during the night
  }

  create() {
    const W = CFG.WORLD;
    this.physics.world.setBounds(0, 0, W, W);

    this.layoutPonds();
    this.setupBiomes();
    generateGround(this);
    this.add.image(0, 0, 'ground').setOrigin(0).setDepth(0);
    this.buildWater();
    this.buildArena();
    this.buildEffects();
    this.setupWounds();
    this.setupTracks();
    this.setupWeather();
    this.spawnContenders();
    this.setupClosing(this.saved && this.saved.zones);
    this.setupExploring(this.saved && this.saved.explored);
    this.setupAnimals(this.saved && this.saved.animals);
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,F,B,G,T,Q,R,X,Z,SHIFT,SPACE,UP,DOWN,LEFT,RIGHT');
    this.setupHearing();
    this.setupJackers(this.saved && this.saved.nests);
    this.setupMinds(this.saved && this.saved.minds);
    this.setupMockingjays(this.saved && this.saved.jays);
    this.setupNightlock();
    this.setupCamps(this.saved && this.saved.camps);
    this.setupCrafting(this.saved && this.saved.crafting);
    if (this.saved) this.restore(this.saved);
    this.setupAllies(this.saved && this.saved.pact);
    this.setupShow(this.saved && this.saved.show);
    this.player.tired = !!(this.saved && this.saved.tired);
    this.setupStory(this.saved && this.saved.story);
    Run.save(this);
    this.underway = false; // far enough into the day that going back to dawn is a retry

    this.cameras.main.setBounds(0, 0, W, W);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setZoom(CFG.ZOOM);
    this.cameras.main.fadeIn(600, 0, 0, 0);

    this.input.keyboard.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard.on('keydown-P', () => this.pauseGame());
    this.input.keyboard.on('keydown-B', () => this.buildShelter());
    this.input.keyboard.on('keydown-Z', () => this.trySleep());
    this.input.on('pointerdown', (p) => {
      initAudio();
      if (p.leftButtonDown() && !this.over && !this.frozen) this.startSwing(this.player);
    });
    this.input.mouse.disableContextMenu(); // the right button guards
    this.onBlur = () => this.pauseGame();
    this.game.events.on('blur', this.onBlur);
    this.events.on('resume', () => this.input.keyboard.resetKeys());
    this.events.once('shutdown', () => this.game.events.off('blur', this.onBlur));

    this.hintText = '';
    this.centerText = '';
    this.centerSub = '';
    this.scene.launch('hud');
    this.events.once('shutdown', () => this.scene.stop('hud'));
    if (this.frozen) this.runCountdown();
    else if (this.saved) this.announceDawn();
    else this.log('The Games begin. Rush the Cornucopia, or run.');

    window.__arena = this; // handy for debugging in the console
  }

  pauseGame() {
    if (this.over || !this.scene.isActive()) return;
    this.scene.pause();
    this.scene.launch('pause', { seed: this.seed });
    this.scene.bringToTop('pause');
  }

  buildEffects() {
    this.dustFx = this.add.particles(0, 0, 'dust', {
      speed: { min: 8, max: 30 }, lifespan: { min: 350, max: 600 }, scale: { start: 0.55, end: 0.1 },
      alpha: { start: 0.45, end: 0 }, emitting: false,
    }).setDepth(8);
    this.breathFx = this.add.particles(0, 0, 'splash', {
      speed: { min: 6, max: 20 }, lifespan: { min: 400, max: 700 }, scale: { start: 0.5, end: 1.1 }, alpha: { start: 0.55, end: 0 }, tint: 0xffffff, emitting: false,
    }).setDepth(26);
    this.splashFx = this.add.particles(0, 0, 'splash', {
      speed: { min: 20, max: 60 }, lifespan: 400, scale: { start: 0.8, end: 0 }, alpha: { start: 0.8, end: 0 }, emitting: false,
    }).setDepth(9);
    this.hitFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 180 }, lifespan: { min: 150, max: 320 }, scale: { start: 0.9, end: 0 },
      tint: [0xffffff, 0xffe08a, 0xff9a7a], emitting: false,
    }).setDepth(26);
    this.grazeFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 110 }, lifespan: { min: 100, max: 220 }, scale: { start: 0.6, end: 0 }, tint: 0xb8b8b8, emitting: false,
    }).setDepth(26);
    this.puffFx = this.add.particles(0, 0, 'dust', {
      speed: { min: 20, max: 90 }, lifespan: { min: 600, max: 1100 }, scale: { start: 1.4, end: 0.2 },
      alpha: { start: 0.7, end: 0 }, emitting: false,
    }).setDepth(26);
    this.chipFx = this.add.particles(0, 0, 'chip', {
      speed: { min: 40, max: 110 }, lifespan: { min: 300, max: 600 }, rotate: { min: 0, max: 360 }, gravityY: 0,
      scale: { start: 1, end: 0.4 }, alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(22);
  }
  isDusk() { return this.elapsed > CFG.DAY_SECONDS * CFG.DUSK; }
  // Standing in a pond chills you: first it slows you, then it hurts.
  updateChill(t, dt) {
    const wet = this.inPond(t.x, t.y);
    t.chill = clamp(t.chill + (wet ? dt : -dt * 0.7), 0, CFG.CHILL_MAX);
    if (!wet || t.chill < CFG.CHILL_GRACE) return;
    this.harm(t, CFG.CHILL_DPS * dt, 'water', 'froze in the water');
  }
  moveScale(t) { return this.ability(t, 'speed', CFG.SPEED_PACE) * this.woundPace(t) * this.stancePace(t) * this.groundScale(t.x, t.y) * (t.winded ? CFG.WINDED_SPEED : 1) * (1 - CFG.CHILL_SLOW * (t.chill / CFG.CHILL_MAX)); }

  // ----- contenders -----
  spawnContenders() {
    this.contenderGroup = this.physics.add.group();
    const bands = this.formBands();
    const offset = this.rnd.realInRange(0, Math.PI * 2);
    ALL_CONTENDERS.forEach((info, i) => {
      const a = offset + (Math.PI * 2 * i * PLATE_STEP) / ALL_CONTENDERS.length; // partners and packs don't start side by side
      const x = CENTER + Math.cos(a) * CFG.START_RADIUS, y = CENTER + Math.sin(a) * CFG.START_RADIUS;
      // a metal launch plate under each starting spot
      this.add.circle(x, y, 20, 0x8f979c).setDepth(3).setStrokeStyle(3, 0x5b6266).setAlpha(0.95);
      this.add.circle(x, y, 13, 0xa9b1b5).setDepth(3);

      const shadow = this.add.image(x, y + 3, 'shadow').setDepth(9);
      const s = this.physics.add.sprite(x, y, `${info.key}_fists`, 'w0').setDepth(10);
      this.contenderGroup.add(s);
      s.setOrigin(FRAME.CX / FRAME.W, FRAME.CY / FRAME.H).setScale(1 / RES);
      s.body.setCircle(11 * RES, (FRAME.CX - 11) * RES, (FRAME.CY - 11) * RES);
      s.setCollideWorldBounds(true);
      s.setRotation(a + Math.PI); // face the Stockpile
      Object.assign(s, {
        info, index: i, isPlayer: info.type === 'player', alive: true, shadow,
        hp: 100, hunger: 100, thirst: 100, weapon: null, arrows: 0, lastAttack: -9999, attackingUntil: 0,
        mode: 'wander', dest: null, target: null, aggro: null, thinkAt: 0, dustAt: 0,
        wounds: this.freshWounds(), windupUntil: 0, stuckCheckAt: 0, lastPos: { x, y }, detourUntil: 0, detourAngle: 0, restUntil: 0,
        bag: null, cloak: false, job: null, asleep: false, wokenUntil: 0, up: null, climbing: null, hidden: false, concealed: false, sheltered: false, sneaking: false, revealedUntil: 0, chill: 0, fumes: 0,
        notice: {}, lastSeen: {}, chaseUntil: 0, prowlUntil: 0, strafe: i % 2 ? 1 : -1, hideUntil: 0, dodgeUntil: 0, heldUntil: 0, snareImmuneUntil: 0,
        stamina: 100, winded: false, running: false, ranAt: -Infinity, lost: null, searchSpots: [], lookedAt: 0,
        ...this.freshStance(), down: null, track: null, grudge: false, owes: false, parleyUntil: -Infinity, truceUntil: 0,
      });
      this.joinPack(s, info.pack || bands[info.key] || null);
      if (!s.isPlayer) {
        s.label = this.add.text(x, y - 30, info.name, { fontFamily: UI.sans, fontSize: '12px', color: '#ffffff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(30);
        s.blowG = this.add.graphics().setDepth(30); // the reach of a blow they're winding up
        // The pack and the bold rush the Stockpile; everyone else runs for the trees.
        s.rushes = !!info.pack || !!info.bold;
        if (s.rushes) s.dest = { x: CENTER + this.rnd.between(-100, 100), y: CENTER + this.rnd.between(-100, 100) };
        else s.dest = { x: CENTER + Math.cos(a) * 760 * K, y: CENTER + Math.sin(a) * 760 * K };
        s.mode = 'goto';
      } else {
        this.player = s;
        this.playerRing = this.add.circle(x, y, 17).setStrokeStyle(2, 0xffd166, 0.7).setDepth(9);
        this.staminaArc = this.add.graphics().setDepth(9);
        s.guardG = this.add.graphics().setDepth(30);
      }
      this.contenders.push(s);
    });
    this.arrowGroup = this.physics.add.group();
    this.physics.add.overlap(this.arrowGroup, this.contenderGroup, (arrow, t) => this.arrowHit(arrow, t));
    this.physics.add.collider(this.arrowGroup, this.obstacles, (arrow) => this.arrowStuck(arrow));
    this.physics.add.collider(this.contenderGroup, this.obstacles);
    this.physics.add.collider(this.contenderGroup, this.contenderGroup);
  }

  get partner() { return this.contenders.find((t) => !t.isPlayer && t.info.region === this.player.info.region); }
  aliveContenders() { return this.contenders.filter((t) => t.alive); }

  // crafted weapons share the character art of the real thing
  sheet(t) { return `${t.info.key}_${(t.weapon && WEAPONS[t.weapon].art) || t.weapon || 'fists'}`; }
  animKey(t, action) { return `${this.sheet(t)}_${action}`; }
  // what the contender actually fights with (a bow with no arrows is just a club)
  stats(t) { return t.weapon === 'bow' && t.arrows <= 0 ? WEAPONS.fists : WEAPONS[t.weapon || 'fists']; }
  rank(t) { return this.stats(t).rank; }
  // What something on the ground would be worth in their hands: an empty bow is no use without arrows.
  rankFor(t, item) { return !WEAPONS[item.kind] || (item.kind === 'bow' && t.arrows + this.arrowsWith(item) <= 0) ? 0 : WEAPONS[item.kind].rank; }

  animate(t) {
    const now = this.time.now;
    t.shadow.setPosition(t.x + 2, t.y + 4);
    if (now < t.attackingUntil) return;
    const speed = t.body.velocity.length();
    if (speed > 15) {
      t.anims.play(this.animKey(t, 'walk'), true);
      const limp = this.isLame(t) || t.hp < CFG.HURT_LOOK ? 0.7 + 0.5 * Math.sin(now / 90) : 1; // an uneven stride
      t.anims.timeScale = clamp(speed / 120, 0.5, 1.6) * limp;
      if (now > t.dustAt && dist(t, this.player) < 600) {
        t.dustAt = now + 280;
        if (this.inPond(t.x, t.y, 1.05)) this.splashFx.explode(3, t.x, t.y);
        else this.dustFx.explode(1, t.x - Math.cos(t.rotation) * 6, t.y - Math.sin(t.rotation) * 6);
      }
    } else {
      t.anims.stop();
      t.setTexture(this.sheet(t), 'w0');
      if (!t.isPlayer && t.hp < CFG.HURT_LOOK && t.mode !== 'fight') t.rotation += Math.sin(now / 260 + t.index) * 0.012; // unsteady on their feet
    }
  }

  // ----- times of day -----
  isOpening() { return this.day === 1 && this.elapsed < CFG.OPENING_SECONDS; }
  isScouting() { return this.elapsed > CFG.DAY_SECONDS * CFG.SCOUT_FROM && (!this.isDusk() || this.isNight()) && !this.isFinale(); }

  // ----- fires -----
  makeFire(x, y, smoking = true) {
    const glow = this.add.image(x, y, 'spark').setDepth(3).setScale(16).setTint(0xff9a3c).setAlpha(0.4);
    this.tweens.add({ targets: glow, scale: 19, alpha: 0.28, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const flames = this.add.particles(x, y, 'spark', {
      speedY: { min: -46, max: -18 }, speedX: { min: -9, max: 9 }, lifespan: { min: 300, max: 650 }, scale: { start: 1.8, end: 0.2 }, tint: [0xffd166, 0xff8a3c, 0xe5484d], frequency: 45,
    }).setDepth(7);
    return smoking ? [glow, flames, this.makeSmoke(x, y)] : [glow, flames];
  }
  makeSmoke(x, y) {
    return this.add.particles(x, y - 14, 'dust', {
      speedY: { min: -60, max: -35 }, speedX: { min: -4, max: 14 }, lifespan: 3200, scale: { start: 1, end: 4 }, alpha: { start: 0.35, end: 0 }, tint: 0x9a9a9a, frequency: 160,
    }).setDepth(27);
  }
  douse(parts) { parts.forEach((o) => { this.tweens.killTweensOf(o); o.destroy(); }); }

  // ----- HUD state (drawn by HudScene) -----
  // compass direction from the player, for log messages
  bearing(to) {
    const names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    return names[(Math.round(Phaser.Math.Angle.Between(this.player.x, this.player.y, to.x, to.y) / (Math.PI / 4)) + 8) % 8];
  }
  log(msg) {
    this.logLines.push(msg);
    if (this.logLines.length > 4) this.logLines.shift();
  }
  setHint(text) { this.hintText = text; }
  // how exposed the player is right now, for the HUD. Whether anyone has noticed is for them to judge.
  stealth() {
    const p = this.player;
    return p.concealed ? 'hidden' : p.sneaking ? 'sneaking' : 'exposed';
  }

  runCountdown() {
    let n = CFG.COUNTDOWN;
    this.centerText = String(n);
    this.centerSub = `Every weapon is at the Cornucopia. Rush it, or run.\n${this.partner.info.name}, from your own district, is out here too.`;
    this.time.addEvent({
      delay: 1000, repeat: n, callback: () => {
        n -= 1;
        if (n > 0) this.centerText = String(n);
        else if (n === 0) {
          this.centerText = 'GO';
          this.centerSub = '';
          this.frozen = false;
          SFX.cannon();
          this.log('The gong sounds. The Games begin.');
        } else this.centerText = '';
      },
    });
  }

  announceDawn() {
    this.announce(`Day ${this.day}`, `${this.aliveContenders().length} tributes remain`);
    this.log(`Dawn breaks on day ${this.day}.`);
  }
  // Big words across the middle of the screen, for a moment.
  announce(title, sub) {
    Object.assign(this, { centerText: title, centerSub: sub });
    this.time.delayedCall(2600, () => { if (this.centerText === title) Object.assign(this, { centerText: '', centerSub: '' }); });
  }

  // ----- combat (contenders and animals share this) -----
  skill(t) { return SKILLS[t.info.pack ? 'vanguard' : t.info.type === 'hunter' ? 'loner' : 'hider']; }
  cooldown(a) { return this.stats(a).cooldown * (a.isPlayer ? 1 : this.skill(a).cooldown); }

  attack(a, wantTarget = null, w = this.stats(a)) {
    const now = this.time.now;
    if (now - a.lastAttack < this.cooldown(a) || this.isStaggered(a) || a.up || a.down) return false;
    a.wounds.binding = 0;
    this.lowerGuard(a);
    if (!a.isPlayer) this.planGuard(a);
    if (this.inPond(a.x, a.y)) {
      if (a.isPlayer) this.log("You can't fight in the water.");
      a.lastAttack = now;
      return false;
    }
    if (a.isPlayer) a.action = null;
    a.lastAttack = now;
    a.revealedUntil = now + CFG.REVEAL_MS;
    a.attackingUntil = now + (w.ranged ? 300 : 230);
    a.anims.play(this.animKey(a, 'attack'));
    if (w.ranged) return this.shoot(a, w);
    if (a.isPlayer && a.weapon === 'bow') this.log('Out of arrows. Find a bundle, or swap the bow for a blade.');

    const g = this.add.graphics().setDepth(25);
    if (w.arc < 0.5) { // a thrust, not a swing
      g.lineStyle(3, 0xffffff, 0.5);
      g.lineBetween(a.x + Math.cos(a.rotation) * 30, a.y + Math.sin(a.rotation) * 30, a.x + Math.cos(a.rotation) * (w.range + 4), a.y + Math.sin(a.rotation) * (w.range + 4));
    } else {
      g.lineStyle(a.weapon === 'axe' ? 5 : a.weapon ? 3 : 2, 0xffffff, a.weapon === 'axe' ? 0.6 : 0.5);
      g.beginPath();
      g.arc(a.x, a.y, w.range - 6, a.rotation - w.arc * 0.75, a.rotation + w.arc * 0.75);
      g.strokePath();
    }
    this.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
    if (a.isPlayer || dist(a, this.player) < 450) SFX.swish();

    const reached = [];
    let hit = null, best = Infinity;
    for (const t of [...this.aliveContenders(), ...this.aliveAnimals()]) {
      if (t === a || this.packmates(a, t)) continue;
      const d = dist(a, t);
      if (d > w.range + SWING_RIM || (t.up && !w.ranged)) continue; // up a tree, out of reach
      const ang = Phaser.Math.Angle.Between(a.x, a.y, t.x, t.y);
      if (Math.abs(Phaser.Math.Angle.Wrap(ang - a.rotation)) > w.arc + 0.15) continue;
      if (w.sweeps) reached.push([t, d]);
      if (wantTarget && t !== wantTarget && d > best) continue;
      if (d < best) { best = d; hit = t; }
    }
    const struck = (w.sweeps ? reached : hit ? [[hit, best]] : []).filter(([t]) => !this.pullsUp(t));
    struck.forEach(([t, reach]) => this.damage(t, w.damage * this.ability(a, 'strength', CFG.STRENGTH_DAMAGE), a, w.knock, { def: w, reach, angle: Phaser.Math.Angle.Between(a.x, a.y, t.x, t.y) }));
    return struck.length > 0;
  }

  shoot(a, w) {
    if (!w.thrown) a.arrows -= 1;
    const moving = a.body.velocity.length() > 60;
    const spread = a.isPlayer ? (moving ? 0.14 : 0.03) : 0.09; // stand still to shoot straight
    const ang = a.rotation + this.rnd.realInRange(-spread, spread);
    const x = a.x + Math.cos(ang) * 20, y = a.y + Math.sin(ang) * 20;
    const arrow = this.arrowGroup.create(x, y, w.thrown ? 'spear' : 'arrow').setDepth(24).setRotation(ang);
    arrow.body.setCircle(3, w.thrown ? 48 : 11, w.thrown ? 4 : 1);
    arrow.body.setVelocity(Math.cos(ang) * w.speed, Math.sin(ang) * w.speed);
    Object.assign(arrow, { owner: a, born: this.time.now, life: (w.range / w.speed) * 1000, def: w, thrown: w.thrown ? a.weapon : null, from: { x, y } });
    if (a.isPlayer || dist(a, this.player) < 500) SFX.bow();
    if (a.isPlayer && !w.thrown && a.arrows === 0) this.log('That was your last arrow.');
    return true;
  }

  arrowHit(arrow, t) {
    if (!arrow.active || t === arrow.owner || !t.alive || (!t.isAnimal && this.packmates(arrow.owner, t))) return;
    const { def } = arrow;
    this.damage(t, def.damage, arrow.owner, def.knock, { def, reach: dist(arrow.from, arrow), angle: arrow.rotation });
    this.dropThrown(arrow);
    arrow.destroy();
  }

  arrowStuck(arrow) {
    if (!arrow.active) return;
    this.dustFx.explode(3, arrow.x, arrow.y);
    this.dropThrown(arrow);
    const nest = this.nearest(this.nests.filter((n) => n.hanging), arrow, CFG.CLIMB_REACH);
    if (nest) this.stirNest(nest, arrow.owner);
    arrow.destroy();
  }

  // blow says how the hit landed (see judgeHit); leave it out for harm that isn't a weapon or an animal
  damage(t, amount, src, knock = 200, blow = null) {
    if (!t.alive) return;
    let hit = blow ? this.judgeHit(t, src, blow) : { scale: 1 };
    if (blow && !t.isAnimal) hit = this.defend(t, hit, src, blow);
    const stopped = hit.parried || hit.blocked || hit.broken;
    if (stopped) knock *= CFG.BLOCKED_KNOCK;
    this.noteBlow(t, src);
    const severity = !src || t.isAnimal || t.isPlayer || src.isPlayer ? 1 : src.isAnimal ? CFG.ANIMAL_VS_AI_DAMAGE : this.isOpening() ? CFG.OPENING_DAMAGE : CFG.AI_VS_AI_DAMAGE;
    const duel = blow && !hit.ambush && src && !src.isAnimal && !t.isAnimal && !blow.def.ranged && (src.isPlayer || t.isPlayer);
    amount *= hit.scale * severity * (duel ? CFG.DUEL_DAMAGE : 1);
    if (stopped) this.showDefence(t, hit, src);
    else if (blow) this.applyHit(t, hit, src, severity);
    if (t.isAnimal) return this.damageAnimal(t, amount, src, knock);
    if (hit.ambush) this.log(`Ambush! ${t.info.name} never saw you coming.`);
    this.noteHarm(t, src, amount);
    t.wounds.binding = 0;
    if (t.down && blow) amount = t.hp; // one blow is enough
    t.hp -= amount;
    this.loseGrip(t);
    t.action = null;
    if (t.asleep) this.wake(t);
    this.freeFromSnare(t);
    t.revealedUntil = this.time.now + CFG.REVEAL_MS;
    if (!stopped) {
      t.setTint(0xff8080);
      this.time.delayedCall(130, () => t.active && t.clearTint());
    }
    if (src) {
      t.hurtBy = src.isAnimal ? src.kind : src.info.name;
      const ang = Phaser.Math.Angle.Between(src.x, src.y, t.x, t.y);
      if (!t.up) { // nobody is knocked out of a tree
        t.body.velocity.x += Math.cos(ang) * knock;
        t.body.velocity.y += Math.sin(ang) * knock;
        t.knockUntil = this.time.now + 120;
      }
      if (!stopped) (hit.graze ? this.grazeFx : this.hitFx).explode(8, (t.x + src.x) / 2, (t.y + src.y) / 2);
      if (!stopped && (src.isPlayer || t.isPlayer || dist(t, this.player) < 450)) (hit.graze ? SFX.graze : SFX.hit)();
      if (!t.isPlayer) {
        this.provoke(t, src);
        // the pack rallies around a member who is attacked
        const pack = this.packOf(t);
        if (pack && !src.isAnimal) Object.assign(pack, { target: src, until: this.time.now + 15000 });
      }
      t.lull = 0;
      if (!src.isAnimal && !stopped) this.pleaseCrowd(src, CFG.FAVOR.hit);
      if (!src.isPlayer && !src.isAnimal) src.chaseUntil = this.time.now + CFG.CHASE_MS; // landing a hit keeps the chase alive
      if (t.isPlayer && !hit.parried) this.cameras.main.shake(90, 0.004);
    }
    if (t.hp <= 0 && blow && this.goesDown(t, src)) return this.putDown(t, src);
    if (t.hp <= 0) {
      const cause = !src ? 'starved' : src.isAnimal ? `mauled by a ${src.def.label.toLowerCase()}` : `killed by ${src.isPlayer ? 'you' : src.info.name}`;
      this.kill(t, cause, src);
    }
  }

  // Health lost to anything but a blow. `by` is what hurt them (see js/interview.js), `cause` how it reads if it kills them, and src whoever is to blame.
  harm(t, amount, by, cause, src = null) {
    t.hp -= amount;
    t.hurtBy = by;
    if (t.hp <= 0) this.kill(t, cause, src);
  }

  kill(t, cause, src = null, quiet = false) {
    t.alive = false;
    t.hp = 0;
    t.body.enable = false;
    t.anims.stop();
    if (t.label) t.label.destroy();
    if (t.blowG) t.blowG.destroy();
    if (quiet) { t.setVisible(false); t.shadow.setVisible(false); return; }
    this.puffFx.explode(18, t.x, t.y);
    this.tweens.add({ targets: t, alpha: 0, scale: t.scale * 0.7, duration: 700 });
    this.tweens.add({ targets: t.shadow, alpha: 0, duration: 700, onComplete: () => { t.setVisible(false); t.shadow.setVisible(false); } });
    if (t.weapon) this.dropWeapon(t);
    if (t.bag) t.bag.slots.forEach((slot, i) => { if (slot) this.addItem(slot.kind, t.x - 10 + i * 9, t.y + 10 + (i % 2) * 9).count = slot.kind === 'water' && !slot.full ? 0 : slot.n; });
    if (t.arrows > 0) this.addItem('arrows', t.x - 8, t.y - 6).count = t.arrows;
    this.fallen.push({ info: t.info, cause, day: this.day + (this.isNight() ? 1 : 0), time: this.elapsed, witnessed: this.isAlly(t) || (!!src && src.isPlayer) });
    this.quiet = 0;
    if (src && !src.isAnimal && src.alive) this.pleaseCrowd(src, CFG.FAVOR.kill);
    if (!this.isOpening()) this.fireCannon();
    if (src && !src.isPlayer && !src.isAnimal && !this.isOpening()) {
      if (!t.isPlayer) this.aiKills += 1;
      src.restUntil = this.time.now + CFG.KILL_REST_MS;
      const theirs = this.packOf(src);
      if (theirs) Object.assign(theirs, { restUntil: this.time.now + CFG.KILL_REST_MS * 0.6, target: null });
    }
    if (src && src.isPlayer) { this.story.kills.push(t.info.name); this.log(`You killed ${t.info.name}.`); }
    else if (!t.isPlayer && !this.isOpening()) this.log('BOOM. A cannon sounds.');
    const pack = this.packOf(t);
    this.noteLoss(t, src);
    if (pack && !this.isOpening()) this.shakePack(pack, src);
    this.noteDeath(t, src);
    this.updatePacks();
  }

  dropWeapon(t) {
    this.addItem(t.weapon, t.x + 10, t.y + 6).count = t.weapon === 'bow' ? 0 : 1; // the arrows drop beside it
    t.weapon = null;
  }

  fireCannon() {
    SFX.cannon();
    this.cameras.main.shake(250, 0.006);
  }
  // Nobody can count the dead while the fighting lasts. Once it's over, a shot for each.
  endOpening() {
    this.openingOver = true;
    this.story.armed = !!this.player.weapon && !WEAPONS[this.player.weapon].art; // a real one, not one they made
    const shots = this.fallen.length;
    if (!shots) return;
    this.log(`The fighting at the Cornucopia is over. ${shots === 1 ? 'One cannon sounds' : `${shots} cannons sound, one after another`}.`);
    this.time.addEvent({ delay: CFG.CANNON_GAP_MS, repeat: shots - 1, callback: () => this.fireCannon() });
  }

  // Takes up a weapon, leaving the old one on the ground.
  wield(t, kind) {
    if (t.weapon) this.addItem(t.weapon, t.x - Math.cos(t.rotation) * 18, t.y - Math.sin(t.rotation) * 18).count = t.weapon === 'bow' ? 0 : 1;
    t.weapon = kind;
  }

  // You pack what you find; rivals eat, drink and arm themselves on the spot.
  pickUp(t, item) {
    if (t.isPlayer) {
      const { act, full } = this.itemAction(item);
      if (full) { this.log('Your pack is full.'); return; }
      this.removeItem(item);
      act();
      SFX.pickup();
      return;
    }
    const k = item.kind;
    if (WEAPONS[k]) {
      this.wield(t, k);
      t.arrows += this.arrowsWith(item);
    } else if (k === 'arrows') t.arrows += item.count ?? ARROWS_PER_BUNDLE;
    else if (FOODS.includes(k)) (t.hunger > 60 && this.stow(t, k)) || this.eat(t, k);
    else if (k === 'water') (t.thirst > 60 && this.stow(t, k)) || this.drinkBottle(t);
    else this.stow(t, k);
    this.removeItem(item);
  }

  eatBush(t, b) {
    b.berries -= 1;
    this.showBush(b);
    this.tweens.add({ targets: b.sprite, scale: { from: 1.15, to: 1 }, duration: 250 });
    if (t.isPlayer) SFX.pickup();
    if (b.nightlock) return this.swallowNightlock(t);
    t.hunger = Math.min(100, t.hunger + CFG.FOOD_VALUE.berries);
    if (t.isPlayer) this.log('You eat a handful of berries.');
  }

  nearest(list, from, maxD = Infinity) {
    let best = null, bd = maxD;
    for (const o of list) {
      const d = dist(o, from);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  isFinale() { return this.day > 1 && !this.isDusk() && this.aliveContenders().length <= CFG.FINALE_AT; }

  // The first minute. Fighters arm themselves and turn on whoever is near; the bold snatch something and get out; the rest are already running.
  thinkOpening(t, seen, pack) {
    const now = this.time.now, armed = this.rank(t) > 0, out = Math.hypot(t.x - CENTER, t.y - CENTER);
    const fighter = t.info.type === 'hunter', prey = this.nearest(seen, t, CFG.OPENING_SIGHT);
    if (t.hp < 30 && prey) return this.flee(t, prey);
    if (t.rushes && !armed) {
      const weapon = this.nearest(this.items.filter((i) => this.rankFor(t, i) > 0 && Math.hypot(i.x - CENTER, i.y - CENTER) < CFG.OPENING_GROUND), t);
      if (weapon) return this.setMode(t, 'goto', null, weapon);
    }
    if (fighter && armed && prey && out < CFG.OPENING_GROUND) {
      this.provoke(t, prey);
      return this.setMode(t, 'fight', prey);
    }
    if (pack && pack.vanguard) return this.setMode(t, 'wander', null, PACK_CAMP);
    const grab = t.rushes && t.bag.slots.filter(Boolean).length < 2 && !(prey && dist(prey, t) < 110) && this.spareSupply(t, this.items, 200);
    if (grab) return this.setMode(t, 'goto', null, grab);
    if (prey && dist(prey, t) < 160) return this.flee(t, prey);
    if (t.mode === 'goto' && t.dest && !t.dest.kind && dist(t, t.dest) > 40) return;
    const lead = pack ? this.squad(t)[0] : t; // a band runs the same way
    const a = Math.atan2(lead.y - CENTER, lead.x - CENTER) + ((lead.index * 0.7) % 0.8) - 0.4;
    if (out < 800) return this.setMode(t, 'goto', null, { x: CENTER + Math.cos(a) * 1000, y: CENTER + Math.sin(a) * 1000 });
    this.hide(t);
  }

  // ----- main loop -----
  update(time, delta) {
    const dt = Math.min(delta, 100) / 1000;
    this.waveSprites.forEach((w, i) => { w.tilePositionX += dt * (i % 2 ? -5 : 7); w.tilePositionY += dt * (i % 2 ? 3 : -2); });
    if (this.over) return;
    this.contenders.forEach((t) => t.alive && this.animate(t));
    if (this.frozen) {
      this.contenders.forEach((t) => t.body && t.setVelocity(0, 0));
      const pointer = this.input.activePointer;
      pointer.updateWorldPoint(this.cameras.main);
      this.player.setRotation(Phaser.Math.Angle.Between(this.player.x, this.player.y, pointer.worldX, pointer.worldY));
      this.playerRing.setPosition(this.player.x, this.player.y);
      return;
    }

    this.elapsed += dt;
    if (!this.openingOver && !this.isOpening()) this.endOpening();
    this.updateWeather();
    this.updateBlood();
    this.updateTracks();
    this.updatePact(dt);
    this.updateTrust(dt);
    this.updateClosing();
    this.updateShow(dt);
    for (const t of this.aliveContenders()) this.updateCover(t);
    this.updatePlayer(dt);
    this.updateCrafting(dt);
    this.updateCamps();
    this.updateBiomes();
    this.updateHearing();
    this.updateMockingjays();
    this.updateJackers(dt);
    this.updateExploring();
    this.arrowGroup.getChildren().slice().forEach((ar) => { this.dodgeArrow(ar); if (time - ar.born > ar.life) { this.dustFx.explode(2, ar.x, ar.y); this.dropThrown(ar); ar.destroy(); } });

    for (const t of this.aliveContenders()) {
      const appetite = t.isPlayer ? 1 : CFG.AI_APPETITE;
      t.hunger = Math.max(0, t.hunger - (CFG.HUNGER_PER_MIN / 60) * appetite * dt);
      t.thirst = Math.max(0, t.thirst - (CFG.THIRST_PER_MIN / 60) * appetite * dt);
      if (t.hunger <= 0 || t.thirst <= 0) {
        if (t.thirst <= 0) this.harm(t, CFG.STARVE_DPS * dt, 'thirst', 'died of thirst');
        else this.harm(t, CFG.STARVE_DPS * dt, 'hunger', 'starved');
      } else if (t.hunger > 50 && t.thirst > 50 && t.hp < 100 && !this.isFreezing(t)) {
        t.hp = Math.min(100, t.hp + CFG.HP_REGEN_PER_SEC * (t.sheltered ? 3 : 1) * (this.knows(t, 'healing') ? 1.5 : 1) * this.healPace(t) * dt);
      }
      if (t.alive) this.updateChill(t, dt);
      if (t.alive) this.updateHazard(t, dt);
      if (t.alive) this.updateWounds(t, dt);
      if (t.alive) this.updatePoison(t, dt);
      if (t.alive && t.down) this.updateDowned(t);
      else if (t.alive && !t.isPlayer) this.updateAI(t, dt);
      this.drawPose(t);
      if (t.alive) this.updateStamina(t, dt);
    }
    this.aliveAnimals().forEach((a) => {
      this.updateAnimal(a);
      this.hurtAnimal(a, dt);
    });

    this.drawPounces();

    for (const b of this.bushes) {
      if (b.berries >= CFG.BERRIES_PER_BUSH) continue;
      b.regen += dt;
      if (b.regen > CFG.BERRY_REGROW_SECONDS) { b.regen = 0; b.berries += 1; this.showBush(b); }
    }

    this.updateStory();
    if (!this.underway && this.elapsed > 10) { this.underway = true; Run.markUnderway(); }
    if (!this.duskWarned && this.isDusk()) {
      this.duskWarned = true;
      this.lightCampfire();
      this.log(this.shelter ? 'Dusk. Get back to your shelter before nightfall.' : `Dusk. Without a shelter the night will cost you ${this.player.cloak ? CFG.CLOAK_COLD_DAMAGE : CFG.NIGHT_COLD_DAMAGE} health.`);
    }

    this.updateNight(dt);
    if (this.over) return; // dawn came
    if (!this.player.alive) return this.endDay('dead');
    if (this.aliveContenders().length === 1) return this.endDay('victory');
    if (this.isNight() && !this.awake) return this.endDay('nightfall');
  }
}

// Each file above adds its part of the arena. They share one scene, so a name used twice would silently replace the first.
function mixInto(scene, ...mixins) {
  mixins.forEach((mixin) => Object.keys(mixin).forEach((name) => {
    if (name in scene.prototype) throw new Error(`Two parts of the arena are called ${name}`);
    scene.prototype[name] = mixin[name];
  }));
}
mixInto(GameScene, AnimalMixin, AllyMixin, ClosingMixin, ExploreMixin, WoundMixin, StaminaMixin, CombatMixin, BiomeMixin, CraftingMixin, AbilityMixin, PackMixin, CampMixin, ChoreMixin, MindMixin, ForesightMixin, ChoiceMixin, PlanMixin, TacticMixin, NightMixin, ShowMixin, StoryMixin, HearingMixin, JackerMixin, WeatherMixin, TrackMixin, NightlockMixin, MockingjayMixin, DownedMixin, PlayerMixin, WorldMixin, RivalMixin, FootworkMixin, DayMixin);
