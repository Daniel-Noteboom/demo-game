// The arena: the Games, day after day, until one tribute is left.
const dist = (a, b) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
const clamp = Phaser.Math.Clamp;
const PACK_CAMP = { x: CENTER, y: CENTER + 110 };
const SWING_RIM = 12; // a swing reaches this far past its range, but only grazes there
const K = CFG.WORLD / 2000; // layout distances were tuned for a 2000px arena

const PLATE_STEP = 7; // shares no factor with the number of tributes, so everyone gets their own plate

class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  init(data) {
    this.seed = (data && data.seed) || 'arena-1';
    this.snapshot = (data && data.snapshot) || null; // the dawn a retry goes back to; null means the very start
    this.saved = structuredClone(this.snapshot); // our own copy, so this attempt can't change that dawn
    this.retries = (data && data.retries) || 0;
    // Set if this isn't the Games: { id, lesson } for a tutorial (js/tutorial.js), or { visit } for the Training Centre (js/hall.js). Whichever runs it is `tutorial`.
    this.lesson = (data && data.tutorial) || null;
    if (this.lesson && !this.lesson.visit) setDifficulty('medium');
    this.tutorial = null;
    this.indoors = false; // in the hall of the Training Centre, with none of the land
    this.prelude = structuredClone({ ...noPrelude(), ...(data && data.prelude) }); // what you promised whom there (js/promises.js)
    this.wasPaused = false;
    this.keepTime();
    this.rnd = new Phaser.Math.RandomDataGenerator([this.seed]);
    castGames(this.seed);
    this.over = false;
    this.frozen = !this.saved && !this.lesson && CFG.COUNTDOWN > 0;
    this.countdown = null; // while it runs: ms left, when it was last looked at, the number last called
    this.day = 1;
    this.elapsed = 0;
    this.fallen = [];
    this.items = [];
    this.bushes = [];
    this.ponds = [];
    this.dial = null; // and no hours strike, in most arenas (js/hours.js)
    this.hour = null;
    this.river = null; // dug once everything has grown
    this.relaid = 0; // how many times the land has changed
    this.trees = [];
    this.grass = [];
    this.plates = []; // where the tributes stand at the start
    this.aiKills = 0; // rivals killed by rivals today
    this.tributes = [];
    this.logLines = [];
    this.shelter = null;
    this.campfire = null;
    this.packs = {};
    this.result = null;
    this.duskWarned = false;
    this.bloodbathOver = !!this.saved;
    this.nextCannonAt = 0;
    this.awake = false; // up during the night
  }

  preload() { preloadView(this); }

  create() {
    const W = CFG.WORLD, saved = this.saved || {};
    this.physics.world.setBounds(0, 0, W, W);

    this.site = this.lesson ? ARENAS.wilds : arenaOf(this.seed); // which of ARENAS this is
    this.layoutPonds();
    this.layoutLake();
    this.setupBiomes();
    this.buildArena();
    this.setupWounds();
    this.setupBodies();
    this.setupCauses();
    this.setupRoosts();
    this.setupSoundscape();
    this.setupTracks();
    this.setupWeather();
    this.setupStorm();
    this.spawnTributes();
    this.setupClosing(saved.zones, saved.zoneKinds);
    this.setupExploring(saved.explored);
    this.setupAnimals(saved.animals);
    this.setupRims();
    this.setupLookout();
    this.setupBinoculars();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,F,B,G,H,T,Q,R,V,X,Z,SHIFT,SPACE,UP,DOWN,LEFT,RIGHT');
    this.setupHearing();
    this.setupScore();
    [Announcer, TributeVoices].forEach((voice) => voice.hush()); // whatever was being said in the game before this one
    this.setupPartner();
    this.setupJackers(saved.nests);
    this.setupMinds(saved.minds);
    this.setupRuses();
    this.setupMockingjays(saved.jays);
    this.setupMines(saved.mines);
    this.setupHoard(saved.hoard);
    this.setupNightlock();
    this.setupCamps(saved.camps);
    this.setupCrafting(saved.crafting);
    this.setupFlood(saved.day);
    this.setupDrought(saved.day);
    this.setupSnow(saved.day);
    if (this.saved) this.restore(this.saved);
    this.setupHours();
    this.setupAllies(saved.pact);
    this.setupShow(saved.show);
    this.setupHideouts(saved.stays);
    this.setupStagedFights();
    this.player.tired = !!saved.tired;
    this.setupStory(saved.story);
    this.setupPromises();
    if (!this.lesson) Run.save(this);
    this.underway = false; // far enough into the day that going back to dawn is a retry

    if (this.lesson) this.tutorial = this.lesson.visit ? new TrainingHall(this) : new Tutorial(this, this.lesson.id);
    if (this.indoors) paintHall(this); else generateGround(this);
    this.view = createView(this);
    if (this.tutorial) this.tutorial.begin(this.lesson.lesson);

    this.input.keyboard.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard.on('keydown-P', () => this.pauseGame());
    this.input.keyboard.on('keydown-B', () => this.buildShelter());
    this.input.keyboard.on('keydown-V', () => this.tryJump(this.player));
    this.input.keyboard.on('keydown-H', () => this.toggleLying(this.player));
    this.input.keyboard.on('keydown-Z', () => this.trySleep());
    this.input.on('pointerdown', (p) => {
      initAudio();
      if (p.button === 0 && !this.over && !this.frozen && !(this.indoors && !this.tutorial.wantsBlows)) this.startSwing(this.player);
    });
    this.input.mouse.disableContextMenu(); // the right button guards
    this.onBlur = () => this.pauseGame();
    this.game.events.on('blur', this.onBlur);
    this.events.on('resume', () => { this.wasPaused = true; this.input.keyboard.resetKeys(); });
    this.events.once('shutdown', () => this.game.events.off('blur', this.onBlur));

    this.hintText = '';
    this.centerText = '';
    this.centerSub = '';
    const over = (...scenes) => scenes.forEach((name) => { this.scene.launch(name); this.events.once('shutdown', () => this.scene.stop(name)); });
    over(...(this.indoors ? ['hall'] : this.tutorial ? ['hud', 'coach'] : ['hud']));
    if (!this.lesson && !this.saved) this.remindOfPromises();
    if (this.tutorial) { /* it says what there is to do */ } else if (this.frozen) this.runCountdown();
    else if (this.saved) this.announceDawn();
    else this.log('The Games begin. Rush the Cornucopia, or run.');

    window.__arena = this; // handy for debugging in the console
  }

  pauseGame() {
    if (this.over || !this.scene.isActive() || (this.indoors && !(this.tutorial.open && this.tutorial.open.must) && this.tutorial.close())) return; // what you have open there closes first
    this.scene.pause();
    Music.play('calm');
    this.scene.launch('pause', { seed: this.seed });
    this.scene.bringToTop('pause');
  }

  isDusk() { return this.elapsed > CFG.DAY_SECONDS * CFG.DUSK; }
  moveScale(t) { return this.ability(t, 'speed', CFG.SPEED_PACE) * this.woundPace(t) * this.stancePace(t) * this.groundScale(t) * this.slopePace(t) * (t.winded ? CFG.WINDED_SPEED : 1) * (t.glassing ? CFG.BINOCULARS_PACE : 1) * (1 - CFG.CHILL_SLOW * (t.chill / CFG.CHILL_MAX)); }

  // ----- tributes -----
  spawnTributes() {
    this.tributeGroup = this.physics.add.group();
    const bands = this.formBands();
    const offset = this.rnd.realInRange(0, Math.PI * 2);
    ALL_TRIBUTES.forEach((info, i) => {
      const a = offset + (Math.PI * 2 * i * PLATE_STEP) / ALL_TRIBUTES.length; // partners and packs don't start side by side
      const x = CENTER + Math.cos(a) * this.startRadius, y = CENTER + Math.sin(a) * this.startRadius;
      this.plates.push({ x, y });
      const s = this.addBody(this.tributeGroup, x, y, 11);
      s.setCollideWorldBounds(true).setRotation(a + Math.PI); // face the Cornucopia
      Object.assign(s, {
        info, index: i, isPlayer: info.type === 'player', alive: true,
        hp: 100, mending: 0, hunger: 100, thirst: 100, weapon: null, arrows: 0, flame: 0, lastAttack: -9999, attackingUntil: 0,
        mode: 'wander', dest: null, target: null, aggro: null, thinkAt: 0,
        wounds: this.freshWounds(), windupUntil: 0, stuckCheckAt: 0, lastPos: { x, y }, detourUntil: 0, detourAngle: 0, restUntil: 0,
        bag: null, cloak: false, job: null, asleep: false, wokenUntil: 0, up: null, climbing: null, leap: null, lying: 0, liesDown: false, haltsFirst: false, post: null, onWatch: false, watchUntil: 0, watchAgainAt: 0, landedAt: -Infinity, swims: false, fords: false, lean: 0, sway: 0, beam: null, hidden: false, concealed: false, paint: 0, stirredAt: 0, goggled: false, dazzledUntil: 0, sheltered: false, sneaking: false, revealedUntil: 0, chill: 0, fumes: 0,
        notice: {}, lastSeen: {}, chaseUntil: 0, stareUntil: -Infinity, staringAt: null, prowlUntil: 0, strafe: i % 2 ? 1 : -1, hideUntil: 0, dodgeUntil: 0, effort: { x: 0, y: 0, at: -Infinity }, heldUntil: 0, snareImmuneUntil: 0,
        stamina: 100, winded: false, running: false, ranAt: -Infinity, lost: null, searchSpots: [], lookedAt: 0,
        ...this.freshStance(), down: null, track: null, grudge: false, debt: null, standsUntil: 0, parleyUntil: -Infinity, truceUntil: 0,
      });
      this.joinPack(s, info.pack || bands[info.key] || null);
      if (!s.isPlayer) {
        // The pack and the bold rush the Cornucopia; everyone else runs for the trees.
        s.rushes = !!info.pack || !!info.bold;
        if (s.rushes) s.dest = { x: CENTER + this.rnd.between(-100, 100), y: CENTER + this.rnd.between(-100, 100) };
        else s.dest = this.ashore(CENTER + Math.cos(a) * 760 * K, CENTER + Math.sin(a) * 760 * K);
        s.mode = 'goto';
      } else this.player = s;
      this.tributes.push(s);
    });
    this.tributes.filter((t) => t.rushes && !t.info.pack).sort((a, b) => b.info.stats.speed - a.info.stats.speed).slice(0, CFG.SPRINTERS).forEach((t) => { t.sprints = true; });
    this.arrowGroup = this.physics.add.group();
    this.physics.add.overlap(this.arrowGroup, this.tributeGroup, (arrow, t) => this.arrowHit(arrow, t), (arrow, t) => this.arrowMeets(arrow, t));
    this.physics.add.collider(this.arrowGroup, this.obstacles, (arrow) => this.arrowStuck(arrow),
      (arrow, solid) => !solid.hurdle && !this.aliveTributes().some((t) => t.up && t.up.solid === solid && t !== arrow.owner)); // aimed up at someone in a tree, it clears the trunk
    this.blockTributes();
    this.physics.add.collider(this.tributeGroup, this.tributeGroup, null, (a, b) => this.jostle(a, b));
  }

  get partner() { return this.tributes.find((t) => !t.isPlayer && t.info.district === this.player.info.district); }
  aliveTributes() { return this.tributes.filter((t) => t.alive); }
  // How many are left, for those who wonder whom to trust. A tutorial is as early in the Games as it gets.
  fieldLeft() { return this.tutorial ? this.tributes.length : this.aliveTributes().length; }

  // Something that moves and gets in the way: a circle, r across from the middle. The view draws whoever is in it.
  addBody(group, x, y, r) {
    const thing = group.create(x, y).setVisible(false);
    thing.body.setCircle(r, thing.width / 2 - r, thing.height / 2 - r);
    return thing;
  }

  // Badly hurt and standing still, a rival is unsteady on their feet.
  sway(t) {
    const now = this.time.now;
    if (t.isPlayer || t.hp >= CFG.HURT_LOOK || t.mode === 'fight' || now < t.attackingUntil || t.body.velocity.length() > CFG.STRIDE) return;
    t.rotation += Math.sin(now / 260 + t.index) * 0.012;
  }

  // ----- times of day -----
  isScouting() { return this.elapsed > CFG.DAY_SECONDS * CFG.SCOUT_FROM && (!this.isDusk() || this.isNight()) && !this.isFinale(); }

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
    return p.concealed ? 'hidden' : this.isFlat(p) ? 'flat' : p.sneaking ? 'sneaking' : 'exposed';
  }

  runCountdown() {
    let n = CFG.COUNTDOWN;
    this.centerText = String(n);
    const { name } = this.partner.info, pond = `by day at the pond to the ${this.meetingPlace()}`, [sworn] = this.promisesMade('ally');
    this.centerSub = `Every weapon is at the Cornucopia${this.lake ? ', on the island. Cross by a beam, or swim' : '. Rush it, or run'}.\nPulling one free takes you ${secondsText(this.gripSeconds(this.player))}, a hunter ${secondsText(CFG.PULL_SECONDS.trained)}.\n${this.pact ? `${name}, from your own district, runs with you from the gong.` : `${sworn ? `${sworn.info.name}, who promised to join you, and ${name}` : name}, from your own district, will wait for you ${pond}.\nListen for a whistle.`}`;
    this.countdown = { left: n * 1000, at: null, said: null };
  }
  // Called each frame until the gong. It keeps real time, because the game's own clock lags while a new arena's first frames are slow to draw.
  updateCountdown(time) {
    const count = this.countdown;
    if (count.at !== null) { // the first frame hasn't been seen yet
      count.left -= Math.min(time - count.at, CFG.COUNTDOWN_FRAME_MS);
      const n = Math.max(0, Math.ceil(count.left / 1000));
      if (n !== count.said) this.countTo(n);
      count.said = n;
    }
    count.at = time;
  }
  countTo(n) {
    if (n) {
      this.centerText = String(n);
      Announcer.say(`count-${n}`);
      return;
    }
    Object.assign(this, { centerText: 'GO', centerSub: '', frozen: false });
    this.time.delayedCall(1000, () => { if (this.centerText === 'GO') this.centerText = ''; });
    SFX.gong();
    this.keepStill('gong', 900);
    this.log('The gong sounds. The Games begin.');
  }

  announceDawn() {
    this.announce(`Day ${this.day}`, `${this.aliveTributes().length} tributes remain`);
    this.log(`Dawn breaks on day ${this.day}.`);
  }
  // Big words across the middle of the screen, for a moment.
  announce(title, sub) {
    Object.assign(this, { centerText: title, centerSub: sub });
    this.time.delayedCall(2600, () => { if (this.centerText === title) Object.assign(this, { centerText: '', centerSub: '' }); });
  }

  // ----- hands and pockets -----
  // Takes up a weapon, leaving the old one on the ground.
  wield(t, kind) {
    if (t.weapon) this.dropWeapon(t, { x: t.x - Math.cos(t.rotation) * 18, y: t.y - Math.sin(t.rotation) * 18 });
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
      t.arrows += Pack.contents(item).arrows;
    } else if (k === 'arrows') t.arrows += Pack.contents(item).arrows;
    else if (FOODS.includes(k)) this.stow(t, k) || this.eat(t, k);
    else if (k === 'water') this.stow(t, k) || this.drinkBottle(t);
    else this.stow(t, k, true, Pack.contents(item).n);
    this.removeItem(item);
  }

  eatBush(t, b) {
    b.berries -= 1;
    this.view.picked(b);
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

  isFinale() { return this.day > 1 && !this.isDusk() && this.aliveTributes().length <= CFG.FINALE_AT; }

  updateArrows() {
    this.arrowGroup.getChildren().slice().forEach((ar) => {
      if (!this.tutorial) this.dodgeArrow(ar);
      if (this.time.now - ar.born <= ar.life && !(ar.thrown && this.leftArena(ar))) return;
      this.missed(ar);
      ar.destroy();
    });
  }

  // ----- main loop -----
  update(time, delta) {
    const dt = Math.min(delta, 100) / 1000;
    if (this.tutorial) this.tutorial.listen();
    if (!this.over) this.play(time, dt);
    this.view.update(this.tutorial && this.tutorial.cue ? 0 : dt);
  }
  // The arena's own time, which wind-ups and the like are measured in. It stands still while you're paused or a tutorial waits for you, so
  // whatever Phaser's clock is set to, `time.now` leaves out the time it stood.
  keepTime() {
    let now = this.time.now, stood = 0;
    Object.defineProperty(this.time, 'now', {
      configurable: true,
      get: () => now,
      set: (time) => {
        if (this.wasPaused || (this.tutorial && this.tutorial.cue)) stood = time - now;
        this.wasPaused = false;
        now = time - stood;
      },
    });
  }

  play(time, dt) {
    this.aliveTributes().forEach((t) => this.sway(t));
    if (this.frozen) {
      if (this.countdown) this.updateCountdown(time);
      this.tributes.forEach((t) => t.body && t.setVelocity(0, 0));
      this.view.controls.turn(this.player, dt);
      return;
    }
    if (this.tutorial) return this.tutorial.play(dt);

    this.elapsed += dt;
    if (!this.bloodbathOver && !this.isBloodbath()) this.endBloodbath();
    this.updateWeather();
    this.updateBlood();
    this.updateBodies(dt);
    this.updateTracks();
    this.updatePact(dt);
    this.updateTrust(dt);
    this.updateHours(dt);
    this.updateClosing();
    this.updateBait();
    this.updateBrindles();
    this.updateShow(dt);
    for (const t of this.aliveTributes()) this.updateCover(t);
    this.updatePlayer(dt);
    this.updateCrafting(dt);
    this.updateCamps();
    this.updateBiomes();
    this.updateHearing();
    this.updateMockingjays();
    this.updatePartner();
    this.updateRoosts();
    this.updateSoundscape(dt);
    this.updateScore();
    this.updateJackers(dt);
    this.updateExploring();
    this.updateLookout();
    this.updateBinoculars();
    this.updateWearing(dt);
    this.updateBranches(dt);
    this.updateMines();
    this.updateRuses();
    this.updateHoard();
    this.updateArrows();

    for (const t of this.aliveTributes()) {
      const appetite = (t.isPlayer ? 1 : t.info.pack ? CFG.CAREER_APPETITE : CFG.AI_APPETITE) * dt, night = this.isNight() && CFG.NIGHT_DRAIN / CFG.NIGHT_SECONDS; // a night awake costs what a night asleep does
      t.hunger = Math.max(0, t.hunger - (night || CFG.HUNGER_PER_DAY / CFG.DAY_SECONDS) * appetite);
      t.thirst = Math.max(0, t.thirst - (night || CFG.THIRST_PER_DAY / CFG.DAY_SECONDS) * appetite * this.thirstPace(t));
      if (t.hunger <= 0 || t.thirst <= 0) {
        if (t.thirst <= 0) this.harm(t, CFG.STARVE_DPS * dt, 'thirst', 'died of thirst');
        else this.harm(t, CFG.STARVE_DPS * dt, 'hunger', 'starved');
      } else if (t.hunger > 50 && t.thirst > 50 && t.hp < 100 && !this.isFreezing(t)) {
        t.hp = Math.min(100, t.hp + CFG.HP_REGEN_PER_SEC * (t.sheltered ? 3 : 1) * (this.knows(t, 'healing') ? 1.5 : 1) * this.healPace(t) * (this.isSnowy() && t.chill > 1 ? CFG.SNOW_HEAL : 1) * dt);
      }
      if (t.alive) this.updateChill(t, dt);
      if (t.alive) this.updateHazard(t, dt);
      if (t.alive) this.updateWounds(t, dt);
      if (t.alive) this.updatePoison(t, dt);
      if (t.alive) { this.updateHeights(t, dt); this.updateSwim(t); }
      if (t.alive && t.down) this.updateDowned(t);
      else if (t.alive && !t.isPlayer) this.updateAI(t, dt);
      if (t.alive) this.updateStamina(t, dt);
    }
    this.aliveAnimals().forEach((a) => {
      this.updateAnimal(a);
      this.hurtAnimal(a, dt);
    });

    for (const b of this.bushes) {
      if (b.frozen || b.berries >= CFG.BERRIES_PER_BUSH) continue;
      b.regen += dt;
      if (b.regen > CFG.BERRY_REGROW_SECONDS) { b.regen = 0; b.berries += 1; }
    }

    this.updateStory();
    if (!this.underway && this.elapsed > 10) { this.underway = true; Run.markUnderway(); }
    if (!this.duskWarned && this.isDusk()) {
      this.duskWarned = true;
      this.lightCampfire();
      this.log(this.shelter ? 'Dusk. Get back to your shelter before nightfall.' : `Dusk. Without a shelter the night will cost you ${this.nightCold(this.player)} health.`);
    }

    this.updateNight(dt);
    if (this.over) return; // dawn came
    if (!this.player.alive) return this.endDay('dead');
    if (this.aliveTributes().length === 1) return this.endDay('victory');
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
mixInto(GameScene, AnimalMixin, BrindleMixin, BaitMixin, ColdMixin, AllyMixin, PartnerMixin, DebtMixin, PromiseMixin, ClosingMixin, ExploreMixin, WoundMixin, StaminaMixin, CombatMixin, ThrowingMixin, BranchMixin, AimMixin, HintMixin, BiomeMixin, LakeMixin, RiverMixin, FloodMixin, DroughtMixin, SnowMixin, StormMixin, HeatMixin, HourMixin, ItemMixin, CraftingMixin, AbilityMixin, PackMixin, CampMixin, ChoreMixin, MindMixin, RuseMixin, ForesightMixin, ChoiceMixin, PlanMixin, TacticMixin, NightMixin, ShowMixin, HideoutMixin, StagedFightMixin, StoryMixin, StillMixin, HearingMixin, JackerMixin, WeatherMixin, TrackMixin, NightlockMixin, MockingjayMixin, DownedMixin, HarmMixin, BloodbathMixin, PlayerMixin, WorldMixin, HillMixin, HurdleMixin, CragMixin, LookoutMixin, BinocularMixin, WearingMixin, MineMixin, HoardMixin, HoldingMixin, RivalMixin, FootworkMixin, DayMixin, BodyMixin, HowItHappenedMixin, RoostMixin, SoundscapeMixin, VoiceMixin, ScoreMixin);
