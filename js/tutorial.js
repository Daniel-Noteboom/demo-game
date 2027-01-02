// Runs a tutorial (js/lessons.js) in the arena, under the same rules as in the Games: you and, where a step needs somebody, your partner from
// home or a stranger, with whatever the step puts out on the practice ground (js/practice-ground.js). It stops the arena at the right moment, asks for a key, and
// goes on once you press it. Nobody is killed here.
// The arena asks it only to play a frame, where the partner steps, and to look at each blow. CoachScene, below, draws what it says.

// What the partner can be doing. blow: what they strike with, of a weapon.
const SPARRING = {
  stands: {},
  paces: { circles: true },
  guards: { guards: true },
  slashes: { blow: () => null },
  thrusts: { blow: (weapon) => weapon.thrust },
  heaves: { blow: (weapon) => weapon.move },
  waits: { stays: true },
  hides: { stays: true }, // where nobody sees them
  walks: { stays: true, walks: true }, // to wherever the step says
  meets: { mode: 'parley' }, // they hear you out
  sleeps: { mode: 'camp', asleep: true },
  lies: { mode: 'down' }, // where you put them, until they get up
};
// Keys that the arena doesn't listen for itself, by what is drawn on them. Browsers don't agree on the last two.
const KEY_CODES = { Tab: [9], C: [67], M: [77], '-': [189, 173], '=': [187, 61], ...Object.fromEntries([...'0123456789'].map((n) => [n, [48 + Number(n)]])) };
// What you can be asked to press: whether it's down, its keys as drawn, and what it sets off, where the arena wouldn't see it for itself.
const PRESSES = {
  click: { keys: ['mouse'], down: (a) => a.holdsBlow(), act: (a) => a.startSwing(a.player) },
  guard: { keys: ['X'], down: (a) => a.wantsGuard() },
  thrust: { keys: ['X', 'mouse'], down: (a) => a.wantsGuard() && a.holdsBlow(), act: (a) => a.startSwing(a.player) },
  heavy: { keys: ['Q'], down: (a) => a.keys.Q.isDown },
  roll: { keys: ['Space'], down: (a) => a.keys.SPACE.isDown },
  item: { keys: ['1'], down: (a) => a.tutorial.isDown('1'), act: (a) => a.pressNumber(0) },
  drop: { keys: ['G', '1'], down: (a) => a.keys.G.isDown && a.tutorial.isDown('1'), act: (a) => a.pressNumber(0) },
  lock: { keys: ['Tab'], down: (a) => a.tutorial.isDown('Tab'), act: (a) => a.view.controls.lockOnto(a.tutorial.foe) },
  use: { keys: ['E'], down: (a) => a.keys.E.isDown },
  bind: { keys: ['F'], down: (a) => a.keys.F.isDown },
  build: { keys: ['B'], down: (a) => a.keys.B.isDown, act: (a) => a.buildShelter() },
  climb: { keys: ['R'], down: (a) => a.keys.R.isDown },
  lie: { keys: ['H'], down: (a) => a.keys.H.isDown, act: (a) => a.toggleLying(a.player) },
  aside: { keys: ['A or D', 'Space'], down: (a) => a.keys.SPACE.isDown && a.view.controls.steering() !== null },
  bindwalk: { keys: ['Shift', 'F'], down: (a) => a.keys.SHIFT.isDown && a.keys.F.isDown },
  jump: { keys: ['V'], down: (a) => a.keys.V.isDown, act: (a) => a.tryJump(a.player) },
  talk: { keys: ['T'], down: (a) => a.keys.T.isDown },
  sleep: { keys: ['Z'], down: (a) => a.keys.Z.isDown, act: (a) => a.trySleep() },
  map: { keys: ['M'], down: (a) => a.tutorial.isDown('M') }, // the HUD listens for it
  panel: { keys: ['C'], down: (a) => a.tutorial.isDown('C'), act: (a) => { a.craftOpen = true; } },
  ...Object.fromEntries(RECIPES.map(({ id }, i) => [`make-${id}`, { keys: [RECIPE_KEYS[i]], down: (a) => a.tutorial.isDown(RECIPE_KEYS[i]), act: (a) => a.pressNumber(i) }])),
};
const SPAR = {
  FROM_CENTER: 220, // px from the Cornucopia
  HELP_AFTER: 2, // misses before the game stops for you again
  FIRST_BLOW_MS: 1800, // for you to read what is coming
  BLOW_EVERY_MS: 1300,
  ASK_AGAIN_MS: 7000, // without you trying anything
  HEAL_MS: 1500, // without a blow, and everyone is well again
  HEAVY_REST_MS: 1200, // the most you wait for a heavy move here
  NEXT_MS: 1100, // between one step and the next
  STRAYS: 420, // px apart, before they come and find you
};

// The lessons you've finished, kept in this browser.
const Learned = {
  KEY: 'arena-lessons',
  all() { try { return JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch (e) { return {}; } },
  has(tutorial, id) { return (this.all()[tutorial] || []).includes(id); },
  add(tutorial, id) {
    const all = this.all();
    if (this.has(tutorial, id)) return;
    try { localStorage.setItem(this.KEY, JSON.stringify({ ...all, [tutorial]: [...(all[tutorial] || []), id] })); } catch (e) { /* private window */ }
  },
  // The first one you haven't finished, or the very first.
  next(tutorial) { return Math.max(0, TUTORIALS[tutorial].lessons.findIndex(({ id }) => !this.has(tutorial, id))); },
};

class Tutorial {
  // What the arena needs to start one.
  static start(id, lesson = Learned.next(id)) { return { seed: 'practice', tutorial: { id, lesson } }; }

  constructor(arena, id) {
    Object.assign(this, { arena, id, subject: TUTORIALS[id], lessons: TUTORIALS[id].lessons, foe: arena.partner, cue: null, memo: {}, moves: 0 });
    this.ground = new PracticeGround(arena);
    this.keys = Object.fromEntries(Object.entries(KEY_CODES).map(([name, codes]) => [name, codes.map((code) => arena.input.keyboard.addKey(code))]));
  }
  isDown(name) { return this.keys[name].some((key) => key.isDown); }
  get you() { return this.arena.player; }
  get step() { return this.steps[this.at]; }
  get title() { return `${this.subject.label}: ${this.lesson.label}`; }
  get exit() { return { label: 'Choose a Lesson', to: ['lessons', { tutorial: this.id }] }; } // where the pause screen takes you from here
  get isLast() { return this.index === this.lessons.length - 1; }

  // Where you should be going now, or null.
  get goal() { const { goal } = this.step; return (!this.finished && !this.nextAt && goal && goal(this)) || null; }
  // What the step is about hitting, or looking at.
  get mark() { const { aim, foe } = this.step; return aim ? aim(this) : foe ? this.foe : null; }

  // Every lesson starts here: you may have chased each other in among the trees, where nobody can lock on.
  backToTheMiddle() {
    const start = { x: CENTER, y: CENTER + SPAR.FROM_CENTER };
    this.ground.put(this.you, start, -Math.PI / 2);
    this.ground.put(this.foe, { x: start.x, y: start.y - 90 }, Math.PI / 2);
  }
  // Takes you to where a step starts, and puts out what it needs.
  setOut() {
    const { ground, you, foe, step, arena } = this, place = step.at || this.subject.at;
    this.memo = {};
    if (place) {
      const spot = place(ground), { facing = you.rotation } = spot;
      ground.put(you, spot, facing);
      arena.view.cutTo(facing);
      if (step.foe) {
        const at = step.foeAt ? step.foeAt(spot, ground) : { x: spot.x + Math.cos(facing) * 90, y: spot.y + Math.sin(facing) * 90 };
        ground.put(foe, at, at.facing ?? facing + Math.PI);
      }
      this.moves += 1;
    }
  }

  // ----- lessons and steps -----
  begin(index) {
    this.index = index;
    this.lesson = this.lessons[index];
    this.steps = this.lesson.steps.filter(({ needs }) => !needs || needs(this.arena));
    this.finished = false;
    this.backToTheMiddle();
    this.startStep(0);
  }
  startStep(at) {
    const { arena, you } = this;
    this.release();
    Object.assign(this, { at, slept: false, struckAt: 0, count: 0, misses: 0, cued: 0, advice: '', nextAt: 0, nextBlow: arena.time.now + SPAR.FIRST_BLOW_MS, triedAt: arena.time.now, startedAt: arena.time.now, helping: true });
    this.foe = this.step.who === 'stranger' ? this.ground.stranger : arena.partner;
    const { foe } = this;
    if (!this.step.keeps) {
      this.ground.clear();
      you.weapon = this.weapon;
      you.pack.slots.fill(null);
      this.rearm(foe);
      this.setOut();
    }
    this.supply(true);
    [you, foe].forEach((t) => { arena.dropWindup(t); arena.lowerGuard(t); this.heal(t); Object.assign(t, { stamina: 100, winded: false, lastAttack: -Infinity, moveReadyAt: 0, riposteUntil: 0, heldUntil: 0 }); });
    if (this.step.set) this.step.set(this);
  }
  get weapon() { const { step, lesson } = this; return (step.weapon === undefined ? lesson.weapon : step.weapon) || null; }
  done() {
    this.count += 1;
    Object.assign(this, { misses: 0, cued: 0, helping: false, advice: '', triedAt: this.arena.time.now });
    this.you.riposteUntil = 0;
    SFX.pickup();
    if (this.count >= this.times) this.nextAt = this.arena.time.now + SPAR.NEXT_MS;
  }
  // You've earned a riposte, and it's what this step is for.
  get canRiposte() { return this.step.done === struckBack && this.arena.time.now < this.you.riposteUntil; }
  get times() { return this.step.times || 2; }
  miss(advice) {
    Object.assign(this, { advice, triedAt: this.arena.time.now });
    this.misses += 1;
    if (this.misses < SPAR.HELP_AFTER) return;
    Object.assign(this, { misses: 0, cued: 0, helping: true });
  }
  moveOn() {
    if (this.at < this.steps.length - 1) return this.startStep(this.at + 1);
    this.nextAt = 0;
    this.finished = true;
    Learned.add(this.id, this.lesson.id);
  }
  // Enter goes on once a lesson is done, and N leaves it out. Returns false if there is nothing left to go on to.
  goOn() {
    if (this.isLast) return false;
    this.begin(this.index + 1);
    return true;
  }

  // ----- stopping the arena -----
  hold(cue) {
    const { arena, you } = this;
    Object.assign(this, { cue, armed: !PRESSES[cue.press].down(arena) });
    arena.frozen = true;
    arena.physics.pause();
    if (!you.windupUntil) this.faceMark();
  }
  faceMark() { const { you, mark } = this; if (mark) you.setRotation(Phaser.Math.Angle.Between(you.x, you.y, mark.x, mark.y)); }
  release() {
    if (!this.cue) return;
    this.cue = null;
    this.arena.frozen = false;
    this.arena.physics.resume();
  }
  // Called first thing each frame: whether you've pressed what was asked. It has to be pressed afresh.
  listen() {
    if (!this.cue) return;
    const { arena, you, foe } = this, { down, act } = PRESSES[this.cue.press], { lands } = this.cue, pressed = down(arena);
    if (!pressed) { this.armed = true; return; }
    if (!this.armed) return;
    this.release();
    this.faceMark();
    Object.assign(you, { guardDownAt: -Infinity }); // rested, so that it can parry
    Object.assign(arena, { spaceSince: 0, moveHeld: false });
    if (lands) foe.windupUntil = Math.min(foe.windupUntil, arena.time.now + lands);
    if (act) act(arena);
  }
  // Whether it's time to stop for the next of this step's cues.
  watchForCue() {
    const { now } = this.arena.time, { you, step: { cues = [] } } = this;
    if (you.action || you.gather || you.filling || you.wounds.binding) this.triedAt = now; // you're at it
    if (now - this.triedAt > SPAR.ASK_AGAIN_MS) Object.assign(this, { helping: true, cued: 0, triedAt: now });
    while (cues[this.cued] && cues[this.cued].unless && cues[this.cued].unless(this)) this.cued += 1;
    const cue = this.helping && cues[this.cued];
    if (!cue || !cue.when(this)) return;
    this.cued += 1;
    this.triedAt = now;
    this.hold(cue);
  }

  // ----- a frame of it -----
  play(dt) {
    const { arena, you, foe, step, subject, ground: { others } } = this, now = arena.time.now;
    const present = others.filter((t) => arena.isAlly(t) || (t === foe && step.foe)), both = [you, ...present];
    if (!this.lesson.crafts) arena.craftOpen = false; // the number keys use what you carry
    if (step.timed) arena.elapsed += dt;
    this.sawBlow = false;
    const struckAt = { foe: foe.windupUntil };
    others.forEach((t) => this.direct(t));
    both.forEach((t) => arena.updateCover(t));
    arena.updatePlayer(dt);
    if (!subject.log) { arena.setHint(''); arena.logLines = []; } // the lesson says what to do
    this.runArena(dt);
    both.forEach((t) => { arena.updateChill(t, dt); arena.updateHazard(t, dt); arena.updateWounds(t, dt); arena.updatePoison(t, dt); arena.updateHeights(t, dt); arena.updateSwim(t); });
    others.forEach((t) => { if (!present.includes(t)) this.ground.sendAway(t); else if (!t.down) arena.updateAI(t, dt); });
    both.forEach((t) => { if (t.down) arena.updateDowned(t); });
    both.forEach((t) => arena.updateStamina(t, dt));
    if (step.each) step.each(this, dt);
    arena.aliveAnimals().forEach((a) => arena.updateAnimal(a));
    if (struckAt.foe && !foe.windupUntil && foe.lastAttack === now && !this.sawBlow) this.judge({ mine: false, missed: true, hit: {}, def: {} });
    if (you.lastAttack === now && !this.sawBlow && !arena.stats(you).ranged) this.judge({ mine: true, missed: true, hit: {}, def: {} });

    this.keepFit(now);
    if (this.nextAt) { if (now > this.nextAt) this.moveOn(); return; }
    if (this.finished) return;
    if (step.until && step.until(this, this.lesson)) return this.done();
    if (step.lost && step.lost(this)) return this.startOver();
    const warning = step.warns && step.warns(this);
    if (warning) this.advice = warning;
    this.watchForCue();
  }
  // What the others have in mind this frame. An ally of yours thinks for themselves.
  direct(t) {
    const { arena, you, foe, step } = this;
    if (arena.isAlly(t)) { if (t.thinkAt === Infinity) t.thinkAt = 0; return; }
    t.thinkAt = Infinity; // the rest do as they're told
    if (t.down) return;
    const { mode = 'fight', asleep = false } = (t === foe && SPARRING[step.foe]) || { mode: 'wander' }, fights = mode === 'fight';
    Object.assign(t, { mode, asleep, target: fights || mode === 'parley' ? you : null, aggro: fights ? you : null, dest: fights ? t.dest : null });
    t.notice[you.index] = t === foe && step.foe && !step.unseen && !asleep ? 1 : 0;
  }
  // Whatever of the arena goes on by itself. What the Gamemakers do, and the passing of the day, a step brings about where it needs them.
  runArena(dt) {
    const { arena } = this;
    arena.updateWeather();
    arena.updateBlood();
    arena.updateTracks();
    arena.updatePact(dt);
    arena.updateClosing();
    arena.updateBrindles();
    arena.updateGifts();
    arena.updateCrafting(dt);
    arena.updateHearing();
    arena.updateMockingjays();
    arena.updatePartner();
    arena.updateRoosts();
    arena.updateSoundscape(dt);
    arena.updateScore();
    arena.updateJackers(dt);
    arena.updateExploring();
    arena.updateLookout();
    arena.updateBinoculars();
    arena.updateWearing(dt);
    arena.updateBranches(dt);
    arena.updateMines();
    arena.updateArrows();
  }
  // The step has gone wrong: the same again from the top, keeping what you've done of it and why it went wrong.
  startOver() {
    const { count } = this, advice = this.step.advice || this.advice;
    this.startStep(this.at);
    Object.assign(this, { count, advice });
  }
  // Nothing here runs out, and nobody stays hurt.
  keepFit(now) {
    const { you, foe } = this;
    const hurts = this.step.hurts && !this.nextAt && !this.finished;
    if (now - (this.struckAt || 0) > SPAR.HEAL_MS) (hurts ? [foe] : [you, foe]).forEach((t) => this.heal(t));
    you.moveReadyAt = Math.min(you.moveReadyAt, now + SPAR.HEAVY_REST_MS);
    if (this.canRiposte) you.riposteUntil = now + CFG.RIPOSTE_MS; // it waits until you've used it
    Object.assign(foe, { stamina: 100, winded: false });
    if (this.struckAt && now - this.struckAt < SPAR.HEAL_MS) return;
    this.supply();
    if (!this.step.keeps && !foe.windupUntil) this.rearm(foe);
  }
  heal(t) { if (!t.down) t.hp = 100; Object.assign(t.wounds, { bleed: null, legUntil: 0, poisonUntil: 0 }); }
  // What you hold and carry, at the start of a step and again once it's used up.
  supply(first = false) {
    const { you, arena, step, lesson, weapon } = this, pack = (step.makes && step.makes.cost) || step.pack || lesson.pack || {};
    if (weapon === 'bow' && !(step.makes && step.makes.id === 'arrows')) you.arrows = Math.max(you.arrows, ARROWS_WITH_BOW);
    if (weapon === 'branch') you.flame = CFG.BRANCH_SECONDS;
    if (!first && step.again && !step.again(this)) return;
    Object.entries(pack).forEach(([kind, n]) => {
      const held = you.pack.count(kind);
      if (held >= (step.makes ? n : 1) || you.windupUntil || you.action) return;
      arena.items = arena.items.filter((i) => i.kind !== kind);
      you.pack.add(kind, n - held);
      if (kind === 'water') you.pack.bottle.full = true;
    });
  }
  // Theirs is back in their hand, if you had it off them.
  rearm(foe) {
    const kind = this.step.armed || 'knife', { arena } = this;
    if (foe.weapon === kind || foe.down) return;
    foe.weapon = kind;
    if (kind !== this.weapon) arena.items = arena.items.filter((i) => i.kind !== kind);
  }

  // ----- what the arena asks -----
  // A blow landed on one of you: how it was judged.
  saw(t, src, hit, { def }) {
    if (src !== this.you && src !== this.foe) { if (this.arena.isAlly(src)) this.memo.helped = true; return; }
    this.sawBlow = true;
    this.struckAt = this.arena.time.now;
    this.judge({ mine: src === this.you, hit, def });
  }
  judge(blow) {
    if (this.nextAt || this.finished) return;
    const { step, arena, you } = this;
    if (!step.done) { if (!blow.mine && !blow.missed && step.advice) this.advice = step.advice; return; }
    const seen = { ...blow, rolled: arena.time.now < you.dodgeReadyAt };
    if (step.done && step.done(seen)) return this.done();
    if (step.sets && step.sets(seen)) { this.advice = ''; return; }
    if (this.canRiposte || seen.hit.parried) return; // half way there
    if (!seen.mine && (!SPARRING[step.foe].blow || seen.missed)) return;
    this.miss(seen.mine && seen.missed ? 'Out of reach. Step closer, and point at them.' : seen.hit.graze ? 'Only a graze: too near or too far for a clean hit.' : step.advice);
  }
  // Where your partner goes now, as fightMove says it: [x, y, speed].
  footwork(t, speed) {
    const { arena, you, step } = this, now = arena.time.now, w = arena.stats(t), d = dist(t, you), facing = Phaser.Math.Angle.Between(t.x, t.y, you.x, you.y);
    if (SPARRING[step.foe].stays) return this.errand(t, SPARRING[step.foe], speed);
    const way = SPARRING[this.nextAt || this.finished || this.canRiposte ? 'stands' : step.foe], at = (angle, r) => [t.x + Math.cos(angle) * r, t.y + Math.sin(angle) * r];
    t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, facing, 0.15));
    arena.setGuard(t, !!way.guards);
    t.parryUntil = 0;
    const blow = way.blow && way.blow(w), reach = (blow || w).range;
    if (way.blow && t.weapon && now > this.nextBlow && d < reach - 5 && arena.canStrike(t) && !arena.isHeld(t) && !arena.isCommitted(you) && arena.faces(t, you, 0.2)) {
      this.nextBlow = now + SPAR.BLOW_EVERY_MS + CFG.CHARGE_MS;
      arena.windUp(t, blow);
      return [t.x, t.y, speed];
    }
    const mine = arena.stats(you), close = way.blow ? 6 : 12, gap = way.blow ? reach - 14 : this.canRiposte ? mine.range * 0.7 : step.gap || (mine.ranged ? 190 : mine.tooClose ? (mine.tooClose + mine.range) / 2 : mine.range * 0.75);
    if (d > SPAR.STRAYS) this.ground.put(t, { x: you.x, y: you.y - 120 }, Math.PI / 2);
    const pace = Math.min(speed * 1.1, Math.abs(d - gap) * 4); // not past it, however slow the frames come
    if (d > gap + close) return [you.x, you.y, pace];
    if (d < gap - close) return [...at(facing + Math.PI, 60), pace];
    return way.circles ? [...at(facing + (Math.PI / 2) * t.strafe, 60), speed * 0.6] : [t.x, t.y, speed];
  }
  // Somewhere of their own, whatever you do.
  errand(t, way, speed) {
    const to = way.walks && this.step.walksTo(this);
    this.arena.setGuard(t, false);
    if (to) t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, Phaser.Math.Angle.Between(t.x, t.y, to.x, to.y), 0.15));
    return to ? [to.x, to.y, speed * 0.7] : [t.x, t.y, speed];
  }

  // ----- what to show -----
  words(text) { return text.replaceAll('{name}', this.foe.info.name); }
}

// What the tutorial says, over the HUD: the lesson at the top right, where the day is in the Games, and what to press in the middle while it waits.
class CoachScene extends Phaser.Scene {
  constructor() { super('coach'); }
  create() {
    layOut(this);
    const x = CFG.WIDTH - 322, width = 310, style = (size, color = UI.cream) => ({ ...textStyle(size, false, color), wordWrap: { width: width - 32 } });
    this.arena = this.scene.get('game');
    this.card = { x, width, back: this.add.graphics() };
    this.heading = this.add.text(x + 16, 20, '', textStyle(13, false, UI.muted));
    this.name = this.add.text(x + 16, 40, '', { fontFamily: UI.title, fontSize: '24px', color: UI.gold });
    this.say = this.add.text(x + 16, 72, '', style(14));
    this.advice = this.add.text(x + 16, 0, '', style(14, '#ffa866'));
    this.foot = this.add.text(x + 16, 0, '', textStyle(13, false, UI.muted));
    this.dots = this.add.graphics();
    this.shade = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x05070a, 0.28).setOrigin(0).setDepth(-1);
    this.goalMark = this.add.graphics().setDepth(-1);
    this.curtain = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x000000).setOrigin(0).setDepth(5).setAlpha(0);
    Object.assign(this, { prompt: [], shown: null, asked: null, moves: 0 });
    this.input.keyboard.on('keydown-ENTER', () => { if (this.tutorial.finished) this.next(); });
    this.input.keyboard.on('keydown-N', () => this.next());
  }
  get tutorial() { return this.arena.tutorial; }
  next() {
    if (!this.arena.scene.isActive() || this.tutorial.goOn()) return;
    this.scene.stop('game');
    this.scene.start('lessons', { tutorial: this.tutorial.id });
  }
  update() {
    const { tutorial: t } = this;
    if (!t) return;
    const state = [t.index, t.at, t.count, t.advice, t.finished].join();
    if (state !== this.shown) { this.shown = state; this.drawCard(t); }
    if (t.cue !== this.asked) { this.asked = t.cue; this.drawPrompt(t); }
    if (t.moves !== this.moves) { // you're somewhere else
      this.moves = t.moves;
      this.tweens.add({ targets: this.curtain, alpha: { from: 1, to: 0 }, delay: 250, duration: 350 });
    }
    this.drawGoal(t);
  }
  // A ring on the ground where you should go, or an arrow at the side it's on while it's out of view.
  drawGoal({ goal, cue }) {
    const g = this.goalMark.clear(), { view } = this.arena;
    if (!goal || cue) return;
    const at = view.toScreen(goal, view.groundAt(goal)), beat = (this.time.now % 1100) / 1100;
    if (view.shows(goal)) {
      g.lineStyle(3, 0xffd166, 1 - beat).strokeEllipse(at.x, at.y, 30 + beat * 44, 18 + beat * 26);
      g.fillStyle(0x000000, 0.5).fillTriangle(at.x - 13, at.y - 50, at.x + 13, at.y - 50, at.x, at.y - 29).fillStyle(0xffd166, 1).fillTriangle(at.x - 10, at.y - 48, at.x + 10, at.y - 48, at.x, at.y - 32);
      return;
    }
    const angle = Phaser.Math.Angle.Between(CFG.WIDTH / 2, CFG.HEIGHT / 2, at.x, at.y), x = CFG.WIDTH / 2 + Math.cos(angle) * 300, y = CFG.HEIGHT / 2 + Math.sin(angle) * 150;
    const corner = (turn, r) => [x + Math.cos(angle + turn) * r, y + Math.sin(angle + turn) * r];
    g.fillStyle(0x000000, 0.5).fillTriangle(...corner(0, 21), ...corner(2.3, 18), ...corner(-2.3, 18)).fillStyle(0xffd166, 1).fillTriangle(...corner(0, 16), ...corner(2.3, 13), ...corner(-2.3, 13));
  }
  drawCard(t) {
    const { x, width, back } = this.card, { step, finished } = t;
    this.heading.setText(`${t.title}   ${t.index + 1} of ${t.lessons.length}`);
    this.name.setText(finished ? 'Well done' : step.name);
    this.say.setText(finished ? (t.isLast ? `That was the last lesson. ${t.subject.end}` : `Keep practising for as long as you like. Next: ${t.lessons[t.index + 1].label}.`) : t.words(step.say));
    let y = this.say.y + this.say.height + 8;
    this.advice.setText(finished ? '' : t.words(t.advice || step.todo || '')).setY(y);
    if (this.advice.text) y += this.advice.height + 8;
    this.dots.clear();
    if (!finished) for (let i = 0; i < t.times; i++) this.dots.fillStyle(i < t.count ? 0xffd166 : 0x4a463c, 1).fillCircle(x + 22 + i * 18, y + 9, 6);
    recolor(this.foot.setText(finished ? `Enter  ${t.isLast ? 'Finish' : 'Next lesson'}` : 'N  Skip this lesson').setOrigin(finished ? 0 : 1, 0).setPosition(finished ? x + 16 : x + width - 16, y), finished ? UI.gold : UI.muted);
    back.clear().fillStyle(0x0c100b, 1).fillRoundedRect(x, 12, width, Math.max(208, y + 16), 12).lineStyle(1.5, 0xc9a54a, 0.6).strokeRoundedRect(x, 12, width, Math.max(208, y + 16), 12); // no shorter than what it covers
  }
  // The keys to press, and what they'll do.
  drawPrompt(t) {
    this.prompt.forEach((part) => part.destroy());
    this.prompt = [];
    this.shade.setVisible(!!t.cue);
    if (!t.cue) return;
    const { keys } = PRESSES[t.cue.press], y = CFG.HEIGHT - 200, words = this.add.text(0, y, t.words(t.cue.say), { ...textStyle(20, false, UI.gold), fontStyle: 'bold' }).setOrigin(0, 0.5);
    const wide = (key) => (key === 'mouse' ? 34 : Math.max(38, 20 + key.length * 9)), caps = keys.reduce((sum, key) => sum + wide(key) + 12, 0), total = caps + words.width + 8;
    const cx = this.arena.craftOpen ? Math.max(CFG.WIDTH / 2, 365 + total / 2) : CFG.WIDTH / 2; // beside the crafting panel
    const back = this.add.graphics().fillStyle(0x0c100b, 0.92).fillRoundedRect(cx - total / 2 - 22, y - 34, total + 44, 68, 16).lineStyle(2, 0xffd166, 0.9).strokeRoundedRect(cx - total / 2 - 22, y - 34, total + 44, 68, 16);
    let x = cx - total / 2;
    const drawn = keys.flatMap((key) => {
      const w = wide(key), parts = key === 'mouse' ? [mouseIcon(this, x + w / 2, y)] : keyCap(this, x + w / 2, y + 2, key, { w });
      x += w + 12;
      return parts;
    });
    words.setX(x + 8).setDepth(1);
    this.prompt = [back, ...drawn, words];
  }
}

// Where you pick a lesson. Every tutorial is a place at the left, with its lessons beside it and the next one lit.
class LessonsScene extends Phaser.Scene {
  constructor() { super('lessons'); }
  init(data) { this.chosen = (data && data.tutorial) || Object.keys(TUTORIALS)[0]; this.made = []; }
  create() {
    layOut(this);
    new Backdrop(this, 'pageShade');
    this.input.keyboard.on('keydown-ESC', () => this.close());
    this.input.keyboard.on('keydown-ENTER', () => this.learn(Learned.next(this.chosen)));
    Music.play('anthem');
    this.show();
  }
  show() {
    const { chosen } = this, { label, about, lessons } = TUTORIALS[chosen], next = Learned.next(chosen), gap = 14, width = (PAGE.width - gap) / 2, per = Math.ceil(lessons.length / 2);
    const places = Object.fromEntries(Object.entries(TUTORIALS).map(([id, tutorial]) => [id, tutorial.label]));
    this.made.forEach((o) => o.destroy());
    this.made = [
      ...pageFrame(this, 'Tutorial', places, chosen, (id) => { this.chosen = id; this.show(); }), pageTitle(this, label),
      this.add.text(PAGE.x, 74, about, { ...textStyle(16, false, '#d3d6c8'), wordWrap: { width: PAGE.width } }),
      ...lessons.flatMap((lesson, i) => this.lessonButton(lesson, i, PAGE.x + (width + gap) * Math.floor(i / per), 136 + (i % per) * 56, width, i === next)),
      flatButton(this, PAGE.left, 578, 'Close', () => this.close(), { width: 110 }),
      flatButton(this, PAGE.x + PAGE.width - 200, 578, next ? `Go on: ${lessons[next].label}` : 'Start', () => this.learn(next), { width: 200, lit: true }),
    ];
  }
  lessonButton({ id, label, steps }, i, x, y, width, next) {
    const back = flatButton(this, x, y, '', () => this.learn(i), { width, height: 48 }), done = Learned.has(this.chosen, id);
    const name = this.add.text(x + 16, y + 24, `${i + 1}  ${label}`, { ...textStyle(17, false, next ? UI.gold : UI.cream), fontStyle: 'bold' }).setOrigin(0, 0.5);
    return [back, name, this.add.text(x + width - 16, y + 24, done ? 'Done' : `${steps.length} to practise`, textStyle(13, false, done ? '#9fd68a' : UI.muted)).setOrigin(1, 0.5)];
  }
  learn(lesson) { initAudio(); this.scene.start('game', Tutorial.start(this.chosen, lesson)); }
  close() { this.scene.start('title'); }
}
