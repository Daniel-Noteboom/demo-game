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

  // ----- world generation -----
  layoutPonds() {
    const rnd = this.rnd;
    for (let i = 0; i < 5; i++) {
      const a = ((Math.PI * 2) / 5) * i + rnd.realInRange(-0.35, 0.35);
      const d = rnd.between(560, 820) * K;
      this.ponds.push({ x: CENTER + Math.cos(a) * d, y: CENTER + Math.sin(a) * d, rx: rnd.between(95, 150), ry: rnd.between(62, 100) });
    }
  }

  buildWater() {
    // Slowly drifting ripples, clipped to each pond
    this.ponds.forEach((p) => {
      const shape = this.make.graphics({ add: false });
      shape.fillStyle(0xffffff).fillEllipse(p.x, p.y, p.rx * 2 - 6, p.ry * 2 - 6);
      const mask = shape.createGeometryMask();
      const a = this.add.tileSprite(p.x, p.y, p.rx * 2, p.ry * 2, 'waves').setDepth(1).setAlpha(0.32).setMask(mask);
      const b = this.add.tileSprite(p.x, p.y, p.rx * 2, p.ry * 2, 'waves').setDepth(1).setAlpha(0.2).setMask(mask).setTileScale(1.4);
      this.waveSprites.push(a, b);
      const glint = this.add.ellipse(p.x - p.rx * 0.3, p.y - p.ry * 0.35, p.rx * 0.7, p.ry * 0.35, 0xffffff, 0.08).setDepth(1).setMask(mask);
      this.tweens.add({ targets: glint, alpha: 0.16, scaleX: 1.15, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
  }

  buildArena() {
    const rnd = this.rnd;
    this.obstacles = this.physics.add.staticGroup();

    this.add.image(CENTER + 14, CENTER + 22, 'stockShadow').setDepth(2);
    const stock = this.obstacles.create(CENTER, CENTER, 'stockpile').setDepth(6);
    stock.body.setCircle(48, 50, 22);

    const free = (x, y, minCenter, gap) => {
      if (Math.hypot(x - CENTER, y - CENTER) < minCenter) return false;
      if (this.ponds.some((p) => this.pondValue(p, x, y) < 1.7)) return false;
      if ([this.cave, this.cache].some((l) => Math.hypot(l.x - x, l.y - y) < 80)) return false;
      return !this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < gap);
    };

    this.buildLandmarks();
    this.buildWalls(free);
    this.grow('rocks', (at) => (free(at.x, at.y, 420, 72) ? this.plantRock(at) : false));
    this.grow('trees', (at, biome) => (free(at.x, at.y, 420, 66) ? this.plantTree(at, biome) : false));
    this.grow('bushes', (at) => (free(at.x, at.y, 320, 40) ? this.plantBush(at) : false));
    this.buildHerbs(free);
    this.buildGrass(free);

    // Stockpile supplies near the mouth, and a little food and water farther out
    const ring = (n, r0, r1, kind) => {
      for (let i = 0; i < n; i++) {
        const a = rnd.realInRange(0, Math.PI * 2), r = rnd.between(r0, r1);
        this.addItem(kind, CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r);
      }
    };
    // every real weapon in the arena starts here
    ring(5, 95, 150, 'knife');
    ring(4, 95, 150, 'spear');
    ring(2, 95, 135, 'axe');
    ring(2, 95, 135, 'bow');
    ring(3, 120, 170, 'arrows');
    ring(6, 100, 210, 'food');
    ring(6, 100, 240, 'water');
    ring(3, 150, 240, 'bandage');
    ring(1, 450 * K, 900 * K, 'food');
    ring(3, 450 * K, 900 * K, 'water');
    // the rest was left behind in the ruins
    ['bandage', 'food', 'snare', 'stone', 'water'].forEach((kind, i) => { const at = this.somewhereIn('ruins', i % 2 === 0); this.addItem(kind, at.x, at.y); });
  }

  plantRock({ x, y }) {
    const rnd = this.rnd;
    this.add.image(x + 5, y + 7, 'shadow').setDepth(2).setScale(1.3);
    const s = this.obstacles.create(x, y, `rock${rnd.between(0, 2)}`).setDepth(5).setRotation(rnd.realInRange(-0.5, 0.5));
    s.body.setCircle(17, 11, 11);
    this.trees.push({ x, y, canopy: false, sprite: s, gives: 'stone', left: CFG.SOURCE_YIELD.stone });
  }

  plantTree({ x, y }, biome) {
    const rnd = this.rnd;
    const pines = { forest: 0.5, hills: 0.9, marsh: 0, meadow: 0 }[biome] ?? 0.3;
    const key = rnd.frac() < pines ? `pine${rnd.between(0, 1)}` : `tree${rnd.between(0, 2)}`;
    const scale = rnd.realInRange(0.85, 1.2);
    this.add.image(x + 14, y + 16, 'treeShadow').setDepth(2).setScale(scale);
    const s = this.add.image(x, y, key).setDepth(20).setScale(scale).setRotation(rnd.realInRange(0, Math.PI * 2));
    // only the trunk blocks movement; the canopy is overhead
    const trunk = this.add.zone(x, y, 20, 20);
    this.physics.add.existing(trunk, true);
    trunk.body.setCircle(10);
    this.obstacles.add(trunk);
    this.tweens.add({ targets: s, angle: s.angle + rnd.realInRange(1.5, 3), scaleX: scale * 1.025, scaleY: scale * 1.025, duration: rnd.between(1800, 3400), yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: rnd.between(0, 2000) });
    this.trees.push({ x, y, canopy: true, sprite: s, r: 40 * scale, gives: 'wood', left: CFG.SOURCE_YIELD.wood });
  }

  plantBush({ x, y }) {
    this.add.image(x + 3, y + 5, 'shadow').setDepth(2).setScale(0.9);
    const s = this.add.image(x, y, 'bush').setDepth(4).setRotation(this.rnd.realInRange(0, 6));
    this.bushes.push({ x, y, sprite: s, berries: CFG.BERRIES_PER_BUSH, regen: 0 });
  }

  // Patches of tall grass: cover to hide in, for you and for them.
  buildGrass(free) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-grass`]);
    this.grow('grass', ({ x, y }) => {
      if (!free(x, y, 400, 46) || this.grass.some((g) => Math.hypot(g.x - x, g.y - y) < 120)) return false;
      const scale = rnd.realInRange(0.9, 1.25), texture = `grass${rnd.between(0, 2)}`;
      const sprite = this.add.image(x, y, texture).setDepth(12).setScale(scale).setFlipX(rnd.frac() < 0.5);
      this.grass.push({ x, y, sprite, texture, r: 48 * scale, gives: 'fibre', left: CFG.SOURCE_YIELD.fibre });
    }, rnd);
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

  pondValue(p, x, y) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    return dx * dx + dy * dy; // < 1 means inside
  }
  inPond(x, y, margin = 1) { return this.ponds.some((p) => this.pondValue(p, x, y) <= margin); }
  // The nearest dry ground: where things that fall in a pond wash up, and as close as a rival will go.
  ashore(x, y) {
    const pond = this.ponds.find((p) => this.pondValue(p, x, y) < 1.3);
    if (!pond) return { x, y };
    const a = Math.atan2((y - pond.y) / pond.ry, (x - pond.x) / pond.rx), out = Math.sqrt(1.3);
    return { x: pond.x + Math.cos(a) * pond.rx * out, y: pond.y + Math.sin(a) * pond.ry * out };
  }
  isDusk() { return this.elapsed > CFG.DAY_SECONDS * CFG.DUSK; }
  inCover(t) { return this.underCanopy(t) || this.inCave(t) || this.standingGrass().some((g) => Math.hypot(g.x - t.x, g.y - t.y) < g.r); }
  standingGrass() { return this.grass.filter((g) => g.left > 0); } // stripped clumps hide no one
  // hidden = in cover; concealed = in cover, keeping still or sneaking, and not just fought
  updateCover(t) {
    t.hidden = !!t.up || this.inCover(t);
    t.sheltered = this.inShelter(t) || this.atCamp(t);
    t.concealed = t.sheltered || (t.hidden && t.body.velocity.length() < CFG.QUIET_SPEED && this.time.now > t.revealedUntil);
  }
  // Standing in a pond chills you: first it slows you, then it hurts.
  updateChill(t, dt) {
    const wet = this.inPond(t.x, t.y);
    t.chill = clamp(t.chill + (wet ? dt : -dt * 0.7), 0, CFG.CHILL_MAX);
    if (!wet || t.chill < CFG.CHILL_GRACE) return;
    this.harm(t, CFG.CHILL_DPS * dt, 'water', 'froze in the water');
  }
  moveScale(t) { return this.ability(t, 'speed', CFG.SPEED_PACE) * this.woundPace(t) * this.stancePace(t) * this.groundScale(t.x, t.y) * (t.winded ? CFG.WINDED_SPEED : 1) * (1 - CFG.CHILL_SLOW * (t.chill / CFG.CHILL_MAX)); }
  underCanopy(t) { return this.trees.some((tr) => tr.canopy && Math.hypot(tr.x - t.x, tr.y - t.y) < tr.r * 0.75); }
  inShelter(t) { return !!this.shelter && (t.isPlayer || this.isAlly(t)) && Math.hypot(this.shelter.x - t.x, this.shelter.y - t.y) < 36; }

  addItem(kind, atX, atY) {
    const { x, y } = this.ashore(atX, atY);
    const sprite = this.add.image(x, y, kind).setDepth(3).setRotation(this.rnd.realInRange(-0.8, 0.8));
    this.tweens.add({ targets: sprite, scale: 1.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: this.rnd.between(0, 900) });
    const item = { kind, x, y, sprite };
    this.items.push(item);
    return item;
  }
  removeItem(item) {
    this.tweens.killTweensOf(item.sprite);
    item.sprite.destroy();
    this.items = this.items.filter((i) => i !== item);
  }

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

  // ----- player -----
  updatePlayer(dt) {
    const p = this.player, k = this.keys;
    const pointer = this.input.activePointer;
    pointer.updateWorldPoint(this.cameras.main);
    p.setRotation(Phaser.Math.Angle.Between(p.x, p.y, pointer.worldX, pointer.worldY));
    this.playerRing.setPosition(p.x, p.y);

    if (!(p.knockUntil && this.time.now < p.knockUntil)) {
      let vx = 0, vy = 0;
      if (k.A.isDown || k.LEFT.isDown) vx -= 1;
      if (k.D.isDown || k.RIGHT.isDown) vx += 1;
      if (k.W.isDown || k.UP.isDown) vy -= 1;
      if (k.S.isDown || k.DOWN.isDown) vy += 1;
      const len = Math.hypot(vx, vy) || 1;
      p.sneaking = k.SHIFT.isDown && !p.down;
      this.updateStance(p, vx, vy);
      p.running = k.SPACE.isDown && !p.guarding && !this.isCommitted(p) && (vx || vy) !== 0 && !p.sneaking && !p.winded && !p.down;
      this.updateClimbing(p, !!(vx || vy));
      const speed = this.isHeld(p) || p.up ? 0 : p.down ? CFG.CRAWL_SPEED : (p.running ? this.runSpeed(p) : CFG.PLAYER_SPEED * (p.sneaking ? CFG.SNEAK : 1)) * this.moveScale(p);
      if (this.isDodging(p)) this.dodgeVelocity(p);
      else p.setVelocity((vx / len) * speed, (vy / len) * speed);
    }
    this.drawGuard(p, p.guardG.clear());
    if (p.move) this.drawWindup(p, p.guardG, 0xffe9b0);

    this.drawStamina(p);

    // canopies and your shelter fade when you're under them, so you can still see yourself
    for (const tr of this.trees) {
      if (!tr.canopy) continue;
      const target = Math.hypot(tr.x - p.x, tr.y - p.y) < tr.r ? 0.45 : 1;
      tr.sprite.alpha += (target - tr.sprite.alpha) * 0.15;
    }
    for (const g of this.grass) {
      if (!g.left) { g.sprite.alpha = 1; continue; }
      const target = Math.hypot(g.x - p.x, g.y - p.y) < g.r ? 0.55 : 1;
      g.sprite.alpha += (target - g.sprite.alpha) * 0.15;
    }
    if (this.shelter) {
      const target = p.sheltered ? 0.5 : 1;
      this.shelter.sprite.alpha += (target - this.shelter.sprite.alpha) * 0.15;
    }

    const inReach = this.items.filter((i) => dist(i, p) < 38);
    const nearItem = this.nearest(inReach.filter((i) => !this.itemAction(i).full), p);
    const nearBush = this.nearest(this.bushes.filter((b) => b.berries > 0), p, 36), nightlock = !!nearBush && this.spotsNightlock(p, nearBush);
    const nearWater = this.inPond(p.x, p.y, 1.35);
    const nearCache = !this.cache.open && dist(p, this.cache) < 44;
    const nearSnare = this.nearest(this.snares, p, 34);
    const nearFire = this.nearOwnFire(p, 34), helpless = this.helplessInReach(p), emptyCamp = this.emptyCamp(p);
    const canClimb = this.knows(p, 'climbing') && !!this.treeInReach(p);
    const source = this.nearSource(p);
    const wood = p.pack.count('wood'), thirsty = p.thirst < 99 || (p.pack.bottle && !p.pack.bottle.full);
    const talk = p.up || p.down ? null : this.updateTalk(dt);
    this.updateBinding(p, k.F.isDown && !p.up, dt);
    let hint = '';
    if (p.up) hint = 'Up a tree. R or any step takes you down';
    else if (p.down) hint = 'You are down. Crawl for cover, or hold still and F to bind your wound';
    else if (this.isHeld(p)) hint = 'Caught in a snare! Hold on…';
    else if (this.inPond(p.x, p.y) && p.chill > CFG.CHILL_GRACE * 0.6) hint = 'The water is freezing. Get out!';
    else if (p.gather && source && !(this.talkHeld > 0)) hint = this.gatherHint(p, source);
    else if (talk && talk.pressing) hint = talk.text;
    else if (p.wounds.binding > 0) hint = `Binding your wound… ${Math.round((p.wounds.binding / this.bindSeconds(p)) * 100)}%`;
    else if (p.action) hint = this.actionHint();
    else if (helpless) hint = helpless.down ? `E  Take what ${helpless.info.name} has` : `E  Rob ${helpless.info.name} while they sleep`;
    else if (nearItem) hint = `E  ${this.itemAction(nearItem).verb}`;
    else if (nearCache) hint = `E  Force open the supply cache (${CFG.CACHE_SECONDS} seconds, and loud)`;
    else if (nearBush) hint = nightlock ? 'Nightlock. One handful could kill you' : 'E  Eat berries';
    else if (emptyCamp) hint = 'E  Take over this empty shelter';
    else if (nearSnare) hint = nearSnare.owner === p ? 'E  Take back your snare' : 'E  Take this snare. Someone set it for you';
    else if (nearWater && thirsty) hint = p.pack.bottle && !p.pack.bottle.full ? 'Hold E  Drink and fill your bottle' : 'Hold E  Drink (you can reach from the bank)';
    else if (this.isBleeding(p)) hint = 'Hold F  Stand still and bind your wound';
    else if (nearFire) hint = 'C  Craft at the fire   ·   E  Stamp it out';
    else if (source && !(wood >= CFG.WOOD_FOR_SHELTER && !this.shelter)) hint = `${this.gatherHint(p, source)}${canClimb ? '   ·   R  Climb' : ''}`;
    else if (inReach.length) hint = `Your pack is full. 1-${CFG.PACK_SLOTS} uses something, G and a number drops it.`;
    else if (wood >= CFG.WOOD_FOR_SHELTER && !this.shelter) hint = `B  Build a shelter (${CFG.WOOD_FOR_SHELTER} wood)`;
    else if (canClimb && !p.sheltered) hint = 'R  Climb out of reach';
    else if (wood >= CFG.WOOD_FOR_SHELTER) hint = `B  Move your shelter here (${CFG.WOOD_FOR_SHELTER} wood)`;
    else if (talk) hint = talk.text;
    else if (this.isNight()) hint = `Z  Sleep until dawn${this.isWarm(p) ? '' : '. You are getting cold'}`;
    else if (p.sheltered) hint = 'In your shelter: hidden, healing faster, safe tonight';
    else if (p.concealed) hint = 'Hidden. Stay still, or hold Shift to sneak.';
    else if (p.hidden) hint = 'Hold still or sneak (Shift) to hide here';
    this.setHint(hint);

    if (p.up || p.down) return; // nothing within reach
    const busy = !!helpless || !!emptyCamp || !!nearItem || nearCache || !!nearSnare || !!nearBush;
    if (Phaser.Input.Keyboard.JustDown(k.E) && !p.action) {
      if (helpless) this.startRobbing(helpless);
      else if (nearItem) this.pickUp(p, nearItem);
      else if (nearCache) this.startCache();
      else if (nearBush && !nightlock) this.eatBush(p, nearBush);
      else if (emptyCamp) this.claimCamp(emptyCamp);
      else if (nearSnare) this.takeSnare(nearSnare);
      else if (nearFire && !nearWater) this.stampOutFire();
    }
    const drinking = k.E.isDown && nearWater && thirsty && !busy && !p.action;
    if (drinking) {
      p.thirst = Math.min(100, p.thirst + 30 * dt);
      p.filling += dt;
      if (p.pack.bottle && !p.pack.bottle.full && p.filling >= CFG.BOTTLE_FILL_SECONDS) { p.pack.bottle.full = true; this.log('You fill your bottle.'); }
      if (this.time.now > (p.gulpAt || 0)) { p.gulpAt = this.time.now + 450; SFX.gulp(); this.splashFx.explode(2, p.x + Math.cos(p.rotation) * 10, p.y + Math.sin(p.rotation) * 10); }
    } else p.filling = 0;
    this.updateGather(p, k.E.isDown && !busy && !nearFire && !nearWater && !p.action ? source : null, dt);
  }

  // an arc around you while you're anything but fresh
  drawStamina(p) {
    const g = this.staminaArc.clear();
    if (p.stamina >= 100) return;
    const color = p.winded ? 0xe5484d : p.stamina < 35 ? 0xe8943a : 0x9fd68a;
    g.lineStyle(3.5, color, 0.95).beginPath().arc(p.x, p.y, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100)).strokePath();
  }

  buildShelter() {
    const p = this.player;
    if (this.over || this.frozen || !p.alive || this.handsFull()) return;
    const wood = p.pack.count('wood');
    if (wood < CFG.WOOD_FOR_SHELTER) { this.log(`A shelter needs ${CFG.WOOD_FOR_SHELTER} wood. You have ${wood}. Hold E at a tree.`); return; }
    const x = p.x + Math.cos(p.rotation) * 10, y = p.y + Math.sin(p.rotation) * 10;
    if (!this.canPlace({ x, y }, CFG.STOCKPILE_CLEAR)) { this.log("You can't build here."); return; }
    if (this.shelter) { this.removeShelter(); this.log('You take down your old shelter and build a new one here.'); }
    else this.log('You build a lean-to shelter. Sleep in it at nightfall.');
    p.pack.remove('wood', CFG.WOOD_FOR_SHELTER);
    this.placeShelter(x, y);
    this.puffFx.explode(10, x, y);
    SFX.pickup();
  }

  removeShelter() {
    this.shelter.sprite.destroy();
    this.shelter.shadow.destroy();
    this.shelter = null;
  }

  placeShelter(x, y) {
    const shadow = this.add.image(x + 6, y + 8, 'treeShadow').setDepth(2).setScale(0.9);
    const sprite = this.add.image(x, y, 'shelter').setDepth(21);
    sprite.setScale(0.2);
    this.tweens.add({ targets: sprite, scale: 1, duration: 450, ease: 'Back.out' });
    this.shelter = { x, y, sprite, shadow };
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

  nearestPondPoint(from) {
    const banks = this.ponds.flatMap((p) => {
      const facing = Math.atan2((from.y - p.y) / p.ry, (from.x - p.x) / p.rx);
      // the near bank, or another side if fire or poison has reached it
      return [0, 1, -1, 2, -2, 3].map((turn) => ({ x: p.x + Math.cos(facing + turn) * p.rx * 1.08, y: p.y + Math.sin(facing + turn) * p.ry * 1.08 }));
    });
    return this.nearest(banks.filter((b) => !this.doomedAt(b)), from) || this.nearest(banks, from);
  }

  // ----- contender AI -----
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
    if (this.isNight()) range *= this.nearFire(other, CFG.FIRE_WARMTH) ? 1 : CFG.SIGHT_NIGHT; // firelight shows you up like day
    else if (this.isDusk()) range *= CFG.SIGHT_DUSK;
    if (!other.hidden && !other.sheltered) range *= this.exposure(other);
    if (this.isAlly(t)) range *= CFG.ALLY_SIGHT;
    range *= this.clearness();
    const bearing = Phaser.Math.Angle.Between(t.x, t.y, other.x, other.y);
    if (Math.abs(Phaser.Math.Angle.Wrap(bearing - t.rotation)) > CFG.FIELD_OF_VIEW) range *= CFG.SIGHT_BEHIND;
    return this.wallBetween(t, other) ? 0 : range;
  }

  // Returns the rivals t can see right now and has noticed.
  look(t) {
    return this.aliveContenders().filter((o) => {
      if (o === t || this.packmates(t, o)) return false;
      if (t.asleep) {
        if (!this.hears(t, o)) return false;
        this.wake(t);
        t.notice[o.index] = 1; // and they know where from
      }
      const was = t.notice[o.index] || 0;
      const range = this.spotRange(t, o), d = dist(t, o);
      if (d > range && !this.isOpening() && !this.hazardAt(o) && this.hears(t, o)) { this.notices(t, o); return false; }
      if (d > range || this.hazardAt(o)) { if (t.lost !== o) t.notice[o.index] = Math.max(0, was - 0.07); return false; } // searchers don't forget
      t.notice[o.index] = Math.min(1, was + 0.3 / (0.2 + 1.2 * (d / range)));
      t.lastSeen[o.index] = { x: o.x, y: o.y, at: this.time.now };
      return t.notice[o.index] >= 1;
    });
  }

  provoke(t, src) {
    if (t.aggro !== src) t.chaseUntil = this.time.now + CFG.CHASE_MS;
    t.aggro = src;
    if (src.isAnimal) return;
    t.notice[src.index] = 1;
    t.lastSeen[src.index] = { x: src.x, y: src.y, at: this.time.now };
  }

  // Is this fight worth starting? Hunters weigh health, weapons and who else is around.
  wantsFight(t, foe) {
    if (this.isOpening()) return true;
    const due = Math.ceil((this.elapsed / CFG.DAY_SECONDS) * CFG.AI_KILLS_PER_DAY);
    if (!foe.isPlayer && this.aiKills >= due) return false;
    return !this.outmatched(t, foe);
  }
  outmatched(t, foe) {
    const strength = (who) => this.aliveContenders()
      .filter((o) => o === who || (this.packmates(o, who) && dist(o, who) < 260))
      .reduce((sum, o) => sum + o.hp * (1 + this.rank(o) * 0.35), 0);
    return strength(t) < strength(foe) * 0.75;
  }

  // The best nearby cover, away from any threat.
  findCover(t, threat = null) {
    const spots = this.coverSpots().filter((s) => !this.doomedAt(s));
    let best = null, score = Infinity;
    for (const s of spots) {
      const d = dist(s, t);
      if (d > 700 || (!threat && d < 60) || this.shuns(t, s)) continue;
      if (threat && dist(s, threat) < d + 60) continue; // they'd get there first
      const taken = this.contenders.some((o) => o !== t && o.alive && !o.isPlayer && dist(o, s) < 50);
      const cost = d + (taken ? 400 : 0) + (threat ? 0 : this.rnd.between(0, 350));
      if (cost < score) { score = cost; best = s; }
    }
    return best && this.standIn(best);
  }

  flee(t, threat) {
    const now = this.time.now;
    if (t.mode !== 'flee' || now > (t.coverUntil || 0)) { t.refuge = this.findCover(t, threat); t.coverUntil = now + 2500; }
    this.setMode(t, 'flee', threat);
  }

  hide(t) {
    const now = this.time.now;
    if (t.mode === 'hide' && now < t.hideUntil && t.dest) return;
    const home = this.homeOf(t), indoors = !!home && this.rnd.frac() < CFG.HOME_CHANCE;
    this.setMode(t, 'hide', null, indoors ? { x: home.x, y: home.y } : this.findCover(t) || { x: t.x, y: t.y });
    t.hideUntil = now + this.rnd.between(20000, 45000);
  }

  isFinale() { return this.day > 1 && !this.isDusk() && this.aliveContenders().length <= CFG.FINALE_AT; }

  think(t) {
    const exit = this.escapeFrom(t), swarm = !exit && this.swarmNear(t);
    if (swarm) return this.flee(t, swarm);
    if (this.isAlly(t)) return exit ? this.setMode(t, 'evacuate', null, exit) : this.thinkAlly(t);
    const now = this.time.now;
    const pack = this.packOf(t), vanguard = !!pack && pack.vanguard;
    const hunter = t.info.type === 'hunter' || this.isFinale();
    const seen = this.look(t).filter((o) => !this.isPartner(t, o));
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

    if (this.isOpening() && !t.aggro) return this.thinkOpening(t, seen, pack);

    // one of their own just fell: the pack backs away from the killer
    if (pack && now < pack.shakenUntil && pack.killer && pack.killer.alive && dist(t, pack.killer) < 420) {
      t.aggro = null;
      return this.flee(t, pack.killer);
    }

    // animals: keep clear of them, and fight only when armed and healthy
    const beast = this.nearest(this.aliveAnimals().filter((a) => a.kind !== 'rabbit'), t, 130);
    if (t.aggro && t.aggro.isAnimal) return this.rank(t) > 0 && t.hp > 45 ? this.setMode(t, 'fight', t.aggro) : this.flee(t, t.aggro);
    if (beast && !t.aggro && !vanguard) return this.flee(t, beast);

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
      if (hunter || (this.rank(t) > 0 && t.hp > t.aggro.hp - 20)) return this.pursue(t, t.aggro);
      return this.flee(t, t.aggro);
    }
    const call = this.isScouting() ? CFG.PACK_CALL_SCOUTING : CFG.PACK_CALL;
    if (pack && (hunter || this.rank(t) > 0) && pack.target && pack.target.alive && !this.hazardAt(pack.target) && now < pack.until && dist(t, pack.target) < call) {
      if (now > t.chaseUntil && t.mode !== 'fight' && t.mode !== 'search') t.chaseUntil = now + CFG.CHASE_MS;
      if (!this.beaten(t, pack.target)) return this.pursue(t, pack.target);
      this.callOff(t, pack.target);
    }
    t.lost = null; // not after anyone

    if (near && nd < 280 && (!hunter || (this.rank(t) > 0 && this.outmatched(t, near)))) return this.flee(t, near);
    if (!near && this.vanguardSleep(t)) return;
    if (this.isCampTime(t) && this.campOf(t) && t.thirst > 25 && t.hunger > 15 && !near) return this.thinkCamp(t); // settled for the night
    this.useBag(t, near);
    if (this.fetchGift(t)) return;
    if (t.feasting && this.thinkFeast(t)) return;
    // supplies in a closing zone aren't worth dying for
    const items = this.items.filter((i) => !this.doomedAt(i));
    const bushes = this.ripeFor(t);
    if (t.thirst < 45 || (t.mode === 'drink' && t.thirst < 95)) return this.setMode(t, 'drink', null, this.nearestPondPoint(t));
    if (t.hunger < 45) {
      const food = this.nearest([...items.filter((i) => FOODS.includes(i.kind)), ...bushes], t, 900);
      if (food) return this.setMode(t, 'goto', null, food);
      const rabbit = this.rank(t) > 0 && this.nearest(this.aliveAnimals().filter((a) => a.kind === 'rabbit' && !this.doomedAt(a)), t, 300);
      if (rabbit) return this.setMode(t, 'fight', rabbit);
    }
    // look for a better weapon (hunters search the whole arena, hiders only nearby and only if unarmed)
    if (hunter || !t.weapon) {
      const mine = this.rank(t);
      const packHolds = !vanguard && !this.isFinale() && Object.values(this.packs).some((p) => p.vanguard && !p.broken);
      const open = items.filter((i) => !(packHolds && Math.hypot(i.x - CENTER, i.y - CENTER) < CFG.STOCKPILE_AREA));
      const better = open.filter((i) => this.rankFor(t, i) > mine || (i.kind === 'arrows' && t.weapon === 'bow' && t.arrows < 4));
      const pick = this.nearest(better, t, hunter ? (mine === 0 ? 2600 : 700) : 420);
      if (pick) return this.setMode(t, 'goto', null, pick);
    }

    const resting = now < t.restUntil || (pack && now < pack.restUntil);
    const leads = !pack || this.squad(t)[0] === t, range = leads && !vanguard ? CFG.CHORE_RANGE : CFG.BAND_RANGE;
    if (!near && this.thinkChores(t, { only: (chore) => chore.urgent, range: vanguard ? CFG.BAND_RANGE : CFG.CHORE_RANGE })) return;
    if (!vanguard && !this.isFinale() && this.isDusk() && this.thinkTheft(t, seen)) return;
    if (this.isCampTime(t) && !near) return this.thinkCamp(t);

    if (hunter && this.rank(t) > 0 && !resting) {
      const reach = CFG.HUNT_RANGE * (1 + 0.2 * (this.day - 1)); // bolder every day
      if (near && nd < reach * this.appeal(t, near) && this.wantsFight(t, near)) {
        if (pack) Object.assign(pack, { target: near, until: now + CFG.CHASE_MS });
        this.provoke(t, near);
        return this.pursue(t, near);
      }
      // half-noticed you, or heard someone: go and take a look
      const hunch = this.hunch(t);
      if (hunch) return this.setMode(t, 'search', hunch.who, hunch.at);
    }

    if (t.hunger < 75 || t.thirst < 75) {
      const snack = this.nearest([...items.filter((i) => FOODS.includes(i.kind) || (i.kind === 'water' && i.count !== 0)), ...bushes], t, 350);
      if (snack) return this.setMode(t, 'goto', null, snack);
    }
    const spare = this.spareSupply(t, items, 260);
    if (spare) return this.setMode(t, 'goto', null, spare);

    // smoke or noise: hunters go and see what's there
    if (hunter && !resting && leads) {
      const d = this.disturbanceFor(t);
      if (d) return this.investigate(t, d);
    }

    // a quiet moment: make something of it
    if (!near && (!hunter || resting) && !this.isFinale()) {
      if (!vanguard && ((leads && this.thinkCache(t)) || this.thinkSnare(t, range))) return;
      if (this.thinkChores(t, { only: (chore) => !vanguard || chore.quick, range })) return;
    }

    // pack members follow their leader in a loose formation
    if (pack) {
      const members = this.squad(t);
      const leader = members[0];
      if (leader !== t) {
        const i = members.indexOf(t);
        t.mode = 'follow';
        t.target = null;
        t.dest = { x: leader.x + Math.cos(i * 2.2 + 1) * 46, y: leader.y + Math.sin(i * 2.2 + 1) * 46 };
        return;
      }
    }
    if (!vanguard && (!hunter || this.isDusk() || t.hp < 60 || now < t.restUntil)) {
      return this.hide(t); // lie low; loners go to ground at dusk
    }
    this.prowl(t);
  }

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

  // Go after someone; if they slip out of sight, search where they were last seen.
  pursue(t, foe) {
    const visible = foe.isAnimal || dist(t, foe) <= this.spotRange(t, foe) || dist(t, foe) < 60;
    if (visible || !t.lastSeen[foe.index]) {
      if (t.lost) Object.assign(t, { lost: null, chaseUntil: foe.up ? t.chaseUntil : this.time.now + CFG.CHASE_MS }); // found them. Up a tree, that's no use
      return this.setMode(t, 'fight', foe);
    }
    if (t.lost !== foe || this.heardAgain(t, foe) || this.followTrail(t, foe)) this.startSearch(t, foe); // a sound or fresh blood starts it over
    this.setMode(t, 'search', foe, this.searchSpot(t));
  }

  // Hunters patrol the places people need: water, supplies, cover. At dusk the pack camps at the Stockpile.
  prowl(t) {
    if (t.mode === 'wander' && t.dest && dist(t, t.dest) >= 40 && this.time.now < t.prowlUntil) return;
    t.prowlUntil = this.time.now + 25000;
    const pack = this.packOf(t), camp = pack && pack.vanguard && this.isDusk() && !this.isNight();
    const roll = this.rnd.frac();
    let spot;
    if (this.isFinale()) spot = { x: CENTER + this.rnd.between(-420, 420), y: CENTER + this.rnd.between(-420, 420) };
    else if (camp) spot = { x: PACK_CAMP.x + this.rnd.between(-80, 80), y: PACK_CAMP.y + this.rnd.between(-25, 45) };
    else if (roll < 0.3) spot = this.nearestPondPoint({ x: this.rnd.between(0, CFG.WORLD), y: this.rnd.between(0, CFG.WORLD) });
    else if (roll < 0.55) spot = this.rnd.pick(this.standingGrass());
    else if (roll < 0.75) spot = this.rnd.pick([this.somewhereIn('forest', false), this.somewhereIn('forest', true), this.cave, this.cache]);
    else spot = { x: this.rnd.between(300, CFG.WORLD - 300), y: this.rnd.between(300, CFG.WORLD - 300) };
    if (this.doomedAt(spot)) spot = this.nearestPondPoint(t);
    this.setMode(t, 'wander', null, { x: spot.x, y: spot.y });
  }

  setMode(t, mode, target = null, dest = null) {
    t.mode = mode;
    t.target = target;
    if (dest) t.dest = this.inPond(dest.x, dest.y) ? { ...dest, ...this.ashore(dest.x, dest.y) } : dest;
  }

  updateAI(t, dt) {
    const now = this.time.now;
    if (now >= t.thinkAt) { this.think(t); t.thinkAt = now + 300; }

    if (t.mode === 'goto' && t.dest) {
      if (dist(t, t.dest) < 30) {
        if (this.items.includes(t.dest)) this.pickUp(t, t.dest);
        else if (this.bushes.includes(t.dest) && t.dest.berries > 0) this.eatBush(t, t.dest);
        t.dest = null;
        t.mode = 'wander';
      } else if (t.dest.kind && !this.items.includes(t.dest)) {
        t.dest = null; t.mode = 'wander'; // someone else took it
      }
    }
    if (t.mode === 'drink' && this.inPond(t.x, t.y, 1.35)) {
      t.thirst = Math.min(100, t.thirst + 30 * dt);
      if (t.bag.bottle) t.bag.bottle.full = true;
      if (t.thirst > 95) t.mode = 'wander';
    }

    this.updateBinding(t, t.mode === 'bind', dt);
    this.updateJob(t, dt);
    t.sneaking = this.isCreeping(t);
    if (t.mode !== 'camp') t.asleep = false;
    this.updatePerch(t, dt);

    let tx = t.x, ty = t.y, speed = CFG.AI_SPEED * this.skill(t).speed;
    if (t.mode !== 'fight' || !t.target) { this.dropWindup(t); this.lowerGuard(t); }
    if (t.mode === 'wander') speed *= 0.65; // stroll, don't sprint
    if (t.mode === 'fight' && t.target) [tx, ty, speed] = this.fightMove(t, speed);
    else if (t.mode === 'flee' && t.target) {
      const goal = t.refuge && dist(t, t.target) > 90 ? t.refuge : null;
      const a = Phaser.Math.Angle.Between(t.target.x, t.target.y, t.x, t.y);
      [tx, ty] = goal ? [goal.x, goal.y] : [t.x + Math.cos(a) * 200, t.y + Math.sin(a) * 200];
    } else if (t.dest) {
      tx = t.dest.x; ty = t.dest.y;
      const arrived = dist(t, t.dest) < 16;
      if (t.mode === 'drink' && this.inPond(t.x, t.y, 1.35)) { tx = t.x; ty = t.y; }
      if (t.mode === 'follow') speed *= dist(t, t.dest) > 120 ? 1.1 : 0.72;
      if (t.mode === 'hide') speed *= dist(t, t.dest) < 90 ? 0.6 : 0.85;
      if (t.mode === 'search') speed *= 0.8;
      if (t.sneaking) speed *= CFG.SNEAK;
      if (t.mode === 'parley') t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, Phaser.Math.Angle.Between(t.x, t.y, this.player.x, this.player.y), 0.15));
      if (t.mode === 'evacuate') speed *= 1.14;
      if (arrived && t.mode === 'camp' && !t.asleep) t.rotation += dt * 1.1; // on watch, all the way round
      if (arrived && (t.mode === 'search' || t.mode === 'hide' || t.mode === 'investigate')) t.rotation += Math.sin(now / 700 + t.index) * 0.03; // look around
    }

    t.running = this.wantsToRun(t);
    if (t.running) speed = this.runSpeed(t);

    if (this.isDodging(t)) this.dodgeVelocity(t);
    else if (!(t.knockUntil && now < t.knockUntil)) {
      let ang = Phaser.Math.Angle.Between(t.x, t.y, tx, ty);
      const want = Math.hypot(tx - t.x, ty - t.y) > (t.mode === 'follow' ? 18 : t.mode === 'drink' ? 2 : t.mode === 'work' ? t.job.reach - 10 : 10); // drinkers go right up to the bank
      if (now >= t.stuckCheckAt) {
        if (want && dist(t, t.lastPos) < 10) { t.detourUntil = now + 700; t.detourAngle = (this.rnd.frac() < 0.5 ? 1 : -1) * Math.PI / 2; }
        t.lastPos = { x: t.x, y: t.y };
        t.stuckCheckAt = now + 600;
      }
      if (now < t.detourUntil) ang += t.detourAngle;
      else if (!(t.mode === 'drink' && dist(t, t.dest) < 70)) ang = this.steerClear(t, ang, Math.min(50, Math.hypot(tx - t.x, ty - t.y)));
      ang = this.skirtHazard(t, ang);
      if (want) {
        const s = speed * this.moveScale(t);
        t.setVelocity(Math.cos(ang) * s, Math.sin(ang) * s);
        if (t.mode !== 'fight' && now >= t.listenUntil) t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, ang, 0.2));
      } else t.setVelocity(0, 0);
    }
    if (now < t.listenUntil && t.mode !== 'fight' && !t.asleep) t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, t.listenAngle, 0.15)); // a look over the shoulder
    if (this.isHeld(t) || t.up || t.climbing) t.setVelocity(0, 0);
    this.drawTag(t);
    this.drawSleep(t);
  }

  // Footwork: step in to swing, back out while recovering, and circle. Archers kite.
  fightMove(t, speed) {
    const foe = t.target, w = this.stats(t), d = dist(t, foe);
    const now = this.time.now;
    if (t.windupUntil) { // committed: the aim is locked, so stepping aside works. Someone who ran in keeps running.
      if (now >= t.windupUntil) this.landBlow(t, foe);
      const lunge = this.blowOf(t).ranged ? 0 : 60;
      return [t.x + Math.cos(t.rotation) * lunge, t.y + Math.sin(t.rotation) * lunge, speed * CFG.WINDUP_LUNGE];
    }
    this.updateRivalStance(t, foe);
    const windUp = () => { if (this.recovered(t) && !t.guarding && !this.isDodging(t) && now > t.openUntil && !this.isStaggered(t) && !this.inPond(t.x, t.y)) this.windUp(t); };
    if (this.wantsMove(t, foe, d) && this.faces(t, foe, 0.2)) { this.startMove(t); return [t.x, t.y, speed]; }
    const facing = Phaser.Math.Angle.Between(t.x, t.y, foe.x, foe.y);
    t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, facing, 0.15));
    const at = (angle, r) => [t.x + Math.cos(angle) * r, t.y + Math.sin(angle) * r];
    const side = facing + (Math.PI / 2) * t.strafe;
    if (this.rnd.frac() < 0.006) t.strafe *= -1;

    if (w.ranged) {
      const lead = d / w.speed + w.windup / 1000; // aim where they're going
      const aim = Phaser.Math.Angle.Between(t.x, t.y, foe.x + foe.body.velocity.x * lead, foe.y + foe.body.velocity.y * lead);
      if (d < 420) {
        t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, aim, 0.15));
        if (Math.abs(Phaser.Math.Angle.Wrap(aim - t.rotation)) < 0.08) windUp();
      }
      if (d < 170) return [...at(facing + Math.PI, 100), speed];
      if (d > CFG.ARCHER_RANGE) return [foe.x, foe.y, speed];
      return [...at(side, 60), speed * 0.6];
    }

    // only a couple press the attack at once; the rest circle and wait for an opening
    const ahead = this.contenders.filter((o) => o.alive && o !== t && !o.isPlayer && o.mode === 'fight' && o.target === foe && !this.stats(o).ranged && dist(o, foe) < d).length;
    const ready = now - t.lastAttack > this.cooldown(t) - 250 && ahead < CFG.MAX_ATTACKERS;
    const close = w.range * CFG.STRIKE_FROM;
    if (d < close && ahead < CFG.MAX_ATTACKERS && Math.abs(Phaser.Math.Angle.Wrap(facing - t.rotation)) < 0.3) windUp();
    if (ready) {
      if (d <= close - 4) return [t.x, t.y, speed];
      // weave while closing on an archer
      if (this.stats(foe).ranged && d > 110) return [...at(facing + Math.sin(this.time.now / 260 + t.index) * 0.8, 100), speed * 1.1];
      return [foe.x, foe.y, speed * 1.1];
    }
    const hold = ahead < CFG.MAX_ATTACKERS ? w.range + 28 : 130;
    if (d < hold - 12) return [...at(facing + Math.PI - 0.7 * t.strafe, 80), speed];
    if (d > hold + 40) return [foe.x, foe.y, speed * 1.1];
    return [...at(side, 60), speed * 0.7];
  }

  // Bend the path around ponds, trees and rocks, no farther ahead than `reach`.
  // `steerSide` remembers which way they went round, so they don't dither in front of something.
  steerClear(t, ang, reach = 50) {
    const ahead = Math.min(45, reach), px = t.x + Math.cos(ang) * ahead, py = t.y + Math.sin(ang) * ahead;
    const pond = this.ponds.find((p) => this.pondValue(p, px, py) < 1.1);
    if (pond) {
      const out = Math.atan2(t.y - pond.y, t.x - pond.x);
      if (this.pondValue(pond, t.x, t.y) < 1) return out; // fell in: climb out
      const off = Phaser.Math.Angle.Wrap(ang - out);
      if (!t.steerSide || Math.abs(off) < 2.4) t.steerSide = off >= 0 ? 1 : -1; // straight across, either way will do
      return out + t.steerSide * 1.45;
    }
    const near = this.trees.filter((tr) => dist(tr, t) < 60);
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
  }

  // Alert rivals may sidestep an arrow they can see coming.
  dodgeArrow(arrow) {
    const v = arrow.body.velocity;
    for (const t of this.aliveContenders()) {
      if (t.isPlayer || t === arrow.owner || (arrow.checked && arrow.checked.has(t)) || dist(t, arrow) > 170) continue;
      (arrow.checked = arrow.checked || new Set()).add(t);
      const heading = Phaser.Math.Angle.Between(arrow.x, arrow.y, t.x, t.y);
      const flight = Math.atan2(v.y, v.x);
      const off = Phaser.Math.Angle.Wrap(heading - flight);
      if (Math.abs(off) > 0.3 || !(t.notice[arrow.owner.index] >= 1) || this.rnd.frac() > 0.5) continue;
      this.dodge(t, flight + (off >= 0 ? 1 : -1) * Math.PI / 2);
    }
  }

  // You judge a rival by how they move, bleed and what they hold. Names show only up close, and someone hiding gives nothing away.
  drawTag(t) {
    const ally = this.isAlly(t), d = dist(t, this.player), now = this.time.now;
    const unseen = !ally && t.concealed && d > (t.up ? CFG.CLIMB_REACH : 100);
    t.alpha += ((unseen ? 0 : 1) - t.alpha) * 0.15;
    t.shadow.setAlpha(t.alpha);
    t.label.setPosition(t.x, t.y - 30);
    recolor(t.label, ally ? '#9fd68a' : '#ffffff');
    t.label.alpha += ((ally || (d < (this.isPartner(t, this.player) ? CFG.PARTNER_NAME_RANGE : CFG.NAME_RANGE) && !unseen) ? 1 : 0) - t.label.alpha) * 0.15;
    if (t.winded && !unseen && now > (t.puffAt || 0)) { // out of breath
      t.puffAt = now + 420;
      this.breathFx.explode(3, t.x + Math.cos(t.rotation) * 14, t.y + Math.sin(t.rotation) * 14);
    }
    t.blowG.clear();
    this.drawGuard(t, t.blowG);
    if (t.windupUntil) this.drawWindup(t, t.blowG, t.move ? 0xffa02e : 0xff5a4f);
  }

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

  // ----- days and nights -----
  endDay(reason) {
    if (reason === 'victory') Run.finish(this);
    if (reason === 'dead') Run.markUnderway();
    this.over = true;
    this.result = reason; // for automated checks
    this.physics.pause();
    this.setHint('');
    const night = reason === 'nightfall' ? this.nightOutcome() : null;
    this.time.delayedCall(reason === 'nightfall' ? 200 : 1200, () => {
      if (reason === 'nightfall') this.scene.pause();
      this.scene.launch('dayEnd', {
        reason, seed: this.seed, day: this.day, night, trouble: night && this.sleepTrouble(), snapshot: this.snapshot, retries: this.retries, story: this.story,
        fallen: this.fallen.filter((f) => reason !== 'nightfall' || f.day === this.day)
          .map((f) => ({ key: f.info.key, name: f.info.name, region: f.info.region, cause: f.cause, isPlayer: f.info === PLAYER_INFO })),
        remaining: this.aliveContenders().length,
      });
      this.scene.bringToTop('dayEnd');
    });
  }

  // Called from the nightfall screen: the night passes and the next day begins.
  nextDay() {
    const p = this.player;
    const night = this.nightOutcome();
    if (night.fatal) { // still today, so that's the day to retry
      this.over = false;
      this.scene.resume();
      this.kill(p, night.cause);
      return;
    }
    p.hp = night.sheltered ? Math.min(100, p.hp + night.heal) : p.hp - night.cost;
    if (night.cost) p.hurtBy = 'cold';
    const left = this.nightLeft();
    if (left > 0) p.tired = false;
    this.clearBlood();
    this.tracks = [];
    this.aliveContenders().forEach((t) => {
      t.wounds = this.freshWounds(); // closed by dawn
      t.hunger = Math.max(0, t.hunger - CFG.NIGHT_DRAIN * left);
      t.thirst = Math.max(0, t.thirst - CFG.NIGHT_DRAIN * left);
      Object.assign(t, { stamina: 100, winded: false, lost: null, down: null });
      if (!t.isPlayer) { t.hp = Math.max(10, t.hp - (this.campOf(t) || t.cloak ? 0 : CFG.AI_COLD_DAMAGE)); t.aggro = null; t.notice = {}; t.hideUntil = 0; t.mode = 'wander'; }
    });
    this.craftingNight();
    this.campNight();
    this.allyNight(night.sheltered);
    this.day += 1;
    this.elapsed = 0;
    this.awake = false;
    this.result = null;
    this.duskWarned = false;
    this.aiKills = 0;
    this.douseCampfire();
    this.bushes.forEach((b) => { b.berries = Math.min(CFG.BERRIES_PER_BUSH, b.berries + 1); this.showBush(b); });
    this.replenishAnimals();
    this.regrowPlants();
    this.gifts.slice().forEach((g) => this.landGift(g));
    this.updateStory();
    this.snapshot = this.takeSnapshot();
    this.underway = false;
    Run.save(this);
    this.over = false;
    this.physics.resume();
    this.scene.resume();
    this.announceDawn();
    if (this.isFinale()) this.log('So few left. The survivors are closing in on the Cornucopia.');
  }

  // Everything needed to restart the current day from dawn.
  takeSnapshot() {
    return JSON.parse(JSON.stringify({
      day: this.day,
      tired: !!this.player.tired,
      contenders: this.contenders.map((t) => ({ alive: t.alive, x: t.x, y: t.y, r: t.rotation, hp: t.hp, hunger: t.hunger, thirst: t.thirst, weapon: t.weapon, arrows: t.arrows, bag: t.bag.slots, cloak: t.cloak, grudge: t.grudge, owes: t.owes })),
      items: this.items.map((i) => ({ kind: i.kind, x: i.x, y: i.y, count: i.count ?? null })),
      bushes: this.bushes.map((b) => b.berries),
      biomes: this.biomeSnapshot(),
      explored: [...this.explored],
      crafting: this.craftingSnapshot(),
      camps: this.campsSnapshot(),
      zones: this.zones.map((z) => z.at),
      nests: this.nestSnapshot(),
      jays: this.jaySnapshot(),
      show: this.showSnapshot(),
      story: this.story,
      animals: this.aliveAnimals().map((a) => ({ kind: a.kind, x: a.x, y: a.y, hp: a.hp, pack: a.pack })),
      shelter: this.shelter ? { x: this.shelter.x, y: this.shelter.y } : null,
      fallen: this.fallen.map((f) => ({ index: ALL_CONTENDERS.indexOf(f.info), cause: f.cause, day: f.day, time: f.time, witnessed: f.witnessed })),
      pact: this.pact && { ally: this.pact.ally.index, loyalty: this.pact.loyalty, warned: this.pact.warned },
      packs: Object.fromEntries(Object.entries(this.packs).map(([k, v]) => [k, v.broken])),
    }));
  }

  restore(s) {
    this.day = s.day;
    this.items.slice().forEach((i) => this.removeItem(i));
    s.items.forEach((i) => { const it = this.addItem(i.kind, i.x, i.y); if (i.count !== null) it.count = i.count; });
    this.bushes.forEach((b, i) => { b.berries = s.bushes[i]; this.showBush(b); });
    this.restoreBiomes(s.biomes);
    s.contenders.forEach((st, i) => {
      const t = this.contenders[i];
      Object.assign(t, { hp: st.hp, hunger: st.hunger, thirst: st.thirst, weapon: st.weapon, arrows: st.arrows, bag: Pack.load(st.bag), cloak: !!st.cloak, grudge: st.grudge, owes: st.owes, mode: 'wander', dest: null });
      t.body.reset(st.x, st.y);
      t.setRotation(st.r);
      t.setTexture(this.sheet(t), 'w0');
      if (!st.alive) this.kill(t, '', null, true);
    });
    this.fallen = s.fallen.map((f) => ({ info: ALL_CONTENDERS[f.index], cause: f.cause, day: f.day, time: f.time, witnessed: f.witnessed }));
    Object.entries(s.packs).forEach(([k, broken]) => { if (this.packs[k]) this.packs[k].broken = broken; });
    if (s.shelter) this.placeShelter(s.shelter.x, s.shelter.y);
  }
}

Object.assign(GameScene.prototype, AnimalMixin, AllyMixin, ClosingMixin, ExploreMixin, WoundMixin, StaminaMixin, CombatMixin, BiomeMixin, CraftingMixin, AbilityMixin, PackMixin, CampMixin, ChoreMixin, NightMixin, ShowMixin, StoryMixin, HearingMixin, JackerMixin, WeatherMixin, TrackMixin, NightlockMixin, MockingjayMixin, DownedMixin);
