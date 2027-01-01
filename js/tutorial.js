// Runs a tutorial (js/lessons.js) in the arena: you and a sparring partner, your partner from home, on open ground and under the same rules as
// in the Games. It stops the arena at the right moment, asks for a key, and goes on once you press it. Nobody is killed here.
// The arena asks it only to play a frame, where the partner steps, and to look at each blow. CoachScene, below, draws what it says.

// What the partner can be doing. blow: what they strike with, of a weapon.
const SPARRING = {
  stands: {},
  paces: { circles: true },
  guards: { guards: true },
  slashes: { blow: () => null },
  thrusts: { blow: (weapon) => weapon.thrust },
  heaves: { blow: (weapon) => weapon.move },
};
// What you can be asked to press: whether it's down, its keys as drawn, and what it sets off, where the arena wouldn't see it for itself.
const PRESSES = {
  click: { keys: ['mouse'], down: (a) => a.holdsBlow(), act: (a) => a.startSwing(a.player) },
  guard: { keys: ['X'], down: (a) => a.wantsGuard() },
  thrust: { keys: ['X', 'mouse'], down: (a) => a.wantsGuard() && a.holdsBlow(), act: (a) => a.startSwing(a.player) },
  heavy: { keys: ['Q'], down: (a) => a.keys.Q.isDown },
  roll: { keys: ['Space'], down: (a) => a.keys.SPACE.isDown },
  item: { keys: ['1'], down: (a) => a.tutorial.oneKey.isDown, act: (a) => a.useItem(0) },
  lock: { keys: ['Tab'], down: (a) => a.tutorial.tabKey.isDown, act: (a) => a.view.controls.lockOnto(a.tutorial.foe) },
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
    Object.assign(this, { arena, id, lessons: TUTORIALS[id].lessons, foe: arena.partner, cue: null });
    const { ONE, TAB } = Phaser.Input.Keyboard.KeyCodes, { keyboard } = arena.input;
    Object.assign(this, { oneKey: keyboard.addKey(ONE), tabKey: keyboard.addKey(TAB) });
    this.clearGround();
  }
  get you() { return this.arena.player; }
  get step() { return this.steps[this.at]; }
  get title() { return `${TUTORIALS[this.id].label}: ${this.lesson.label}`; }
  get isLast() { return this.index === this.lessons.length - 1; }

  // Just the two of you, by day and in fair weather.
  clearGround() {
    const { arena, foe, you } = this;
    arena.aliveTributes().filter((t) => t !== you && t !== foe).forEach((t) => arena.kill(t, '', null, true));
    Object.assign(arena, { animals: [], mines: [], logLines: [], bloodbathOver: true, elapsed: CFG.BLOODBATH_SECONDS + 1, forecast: { day: arena.day, spells: [] } });
    Object.assign(foe, { thinkAt: Infinity, truceUntil: Infinity }); // they do as they're told
  }
  // Every lesson starts here: you may have chased each other in among the trees, where nobody can lock on.
  backToTheMiddle() {
    const start = { x: CENTER, y: CENTER + SPAR.FROM_CENTER };
    this.put(this.you, start, -Math.PI / 2);
    this.put(this.foe, { x: start.x, y: start.y - 90 }, Math.PI / 2);
  }
  put(t, { x, y }, facing) { t.body.reset(x, y); t.setPosition(x, y).setRotation(facing); }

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
    const { arena, you, foe, lesson } = this;
    this.release();
    Object.assign(this, { at, count: 0, misses: 0, cued: 0, advice: '', nextAt: 0, nextBlow: arena.time.now + SPAR.FIRST_BLOW_MS, triedAt: arena.time.now, helping: true });
    if (!this.step.keeps) {
      arena.arrowGroup.clear(true, true);
      arena.items = [];
      you.weapon = lesson.weapon;
      you.pack.slots.fill(null);
      this.rearm(foe);
    }
    this.supply();
    [you, foe].forEach((t) => { arena.dropWindup(t); arena.lowerGuard(t); this.heal(t); Object.assign(t, { stamina: 100, winded: false, lastAttack: -Infinity, moveReadyAt: 0, riposteUntil: 0, heldUntil: 0 }); });
  }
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
    const { arena, you, foe } = this;
    Object.assign(this, { cue, armed: !PRESSES[cue.press].down(arena) });
    arena.frozen = true;
    arena.physics.pause();
    if (!you.windupUntil) you.setRotation(Phaser.Math.Angle.Between(you.x, you.y, foe.x, foe.y));
  }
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
    you.setRotation(Phaser.Math.Angle.Between(you.x, you.y, foe.x, foe.y));
    Object.assign(you, { guardDownAt: -Infinity }); // rested, so that it can parry
    Object.assign(arena, { spaceSince: 0, moveHeld: false });
    if (lands) foe.windupUntil = Math.min(foe.windupUntil, arena.time.now + lands);
    if (act) act(arena);
  }
  // Whether it's time to stop for the next of this step's cues.
  watchForCue() {
    const { now } = this.arena.time;
    if (now - this.triedAt > SPAR.ASK_AGAIN_MS) Object.assign(this, { helping: true, cued: 0, triedAt: now });
    const cue = this.helping && (this.step.cues || [])[this.cued];
    if (!cue || !cue.when(this)) return;
    this.cued += 1;
    this.triedAt = now;
    this.hold(cue);
  }

  // ----- a frame of it -----
  play(dt) {
    const { arena, you, foe } = this, now = arena.time.now, both = [you, foe];
    arena.craftOpen = false; // the number keys throw
    Object.assign(foe, { mode: 'fight', target: you, aggro: you });
    foe.notice[you.index] = 1;
    this.sawBlow = false;
    const struckAt = { foe: foe.windupUntil };
    both.forEach((t) => arena.updateCover(t));
    arena.updatePlayer(dt);
    arena.setHint(''); // the lesson says what to do
    arena.logLines = [];
    arena.updateCrafting(dt);
    arena.updateSoundscape(dt);
    arena.updateScore();
    arena.updateArrows();
    both.forEach((t) => { arena.updateHeights(t, dt); arena.updateSwim(t); });
    arena.updateAI(foe, dt);
    both.forEach((t) => arena.updateStamina(t, dt));
    if (struckAt.foe && !foe.windupUntil && foe.lastAttack === now && !this.sawBlow) this.judge({ mine: false, missed: true, hit: {}, def: {} });
    if (you.lastAttack === now && !this.sawBlow && !arena.stats(you).ranged) this.judge({ mine: true, missed: true, hit: {}, def: {} });

    this.keepFit(now);
    if (this.nextAt) { if (now > this.nextAt) this.moveOn(); return; }
    if (this.finished) return;
    if (this.step.until && this.step.until(this, this.lesson)) return this.done();
    this.watchForCue();
  }
  // Nothing here runs out, and nobody stays hurt.
  keepFit(now) {
    const { you, foe } = this;
    if (now - (this.struckAt || 0) > SPAR.HEAL_MS) [you, foe].forEach((t) => this.heal(t));
    you.moveReadyAt = Math.min(you.moveReadyAt, now + SPAR.HEAVY_REST_MS);
    if (this.canRiposte) you.riposteUntil = now + CFG.RIPOSTE_MS; // it waits until you've used it
    foe.stamina = 100;
    foe.winded = false;
    if (this.struckAt && now - this.struckAt < SPAR.HEAL_MS) return;
    this.supply();
    if (!this.step.keeps && !foe.windupUntil) this.rearm(foe);
  }
  heal(t) { t.hp = 100; Object.assign(t.wounds, { bleed: null, legUntil: 0 }); }
  supply() {
    const { you, arena } = this, { pack = {}, weapon } = this.lesson;
    if (weapon === 'bow') you.arrows = Math.max(you.arrows, ARROWS_WITH_BOW);
    if (weapon === 'branch') you.flame = CFG.BRANCH_SECONDS;
    Object.entries(pack).forEach(([kind, n]) => {
      if (you.pack.count(kind) || you.windupUntil) return;
      arena.items = arena.items.filter((i) => i.kind !== kind);
      you.pack.add(kind, n);
    });
  }
  // Theirs is back in their hand, if you had it off them.
  rearm(foe) {
    const kind = this.step.armed || 'knife', { arena } = this;
    if (foe.weapon === kind) return;
    foe.weapon = kind;
    if (kind !== this.lesson.weapon) arena.items = arena.items.filter((i) => i.kind !== kind);
  }

  // ----- what the arena asks -----
  // A blow landed on one of you: how it was judged.
  saw(t, src, hit, { def }) {
    this.sawBlow = true;
    this.struckAt = this.arena.time.now;
    this.judge({ mine: src === this.you, hit, def });
  }
  judge(blow) {
    if (this.nextAt || this.finished) return;
    const { step, arena, you } = this, seen = { ...blow, rolled: arena.time.now < you.dodgeReadyAt };
    if (step.done && step.done(seen)) return this.done();
    if (step.sets && step.sets(seen)) { this.advice = ''; return; }
    if (this.canRiposte || seen.hit.parried) return; // half way there
    if (!seen.mine && (!SPARRING[step.foe].blow || seen.missed)) return;
    this.miss(seen.mine && seen.missed ? 'Out of reach. Step closer, and point at them.' : seen.hit.graze ? 'Only a graze: too near or too far for a clean hit.' : step.advice);
  }
  // Where your partner goes now, as fightMove says it: [x, y, speed].
  footwork(t, speed) {
    const { arena, you, step } = this, now = arena.time.now, w = arena.stats(t), d = dist(t, you), facing = Phaser.Math.Angle.Between(t.x, t.y, you.x, you.y);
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
    if (d > SPAR.STRAYS) this.put(t, { x: you.x, y: you.y - 120 }, Math.PI / 2);
    const pace = Math.min(speed * 1.1, Math.abs(d - gap) * 4); // not past it, however slow the frames come
    if (d > gap + close) return [you.x, you.y, pace];
    if (d < gap - close) return [...at(facing + Math.PI, 60), pace];
    return way.circles ? [...at(facing + (Math.PI / 2) * t.strafe, 60), speed * 0.6] : [t.x, t.y, speed];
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
    this.prompt = [];
    this.shown = null;
    this.asked = null;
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
  }
  drawCard(t) {
    const { x, width, back } = this.card, { step, finished } = t;
    this.heading.setText(`${t.title}   ${t.index + 1} of ${t.lessons.length}`);
    this.name.setText(finished ? 'Well done' : step.name);
    this.say.setText(finished ? (t.isLast ? 'That was the last lesson. You have practised every move and every weapon.' : `Keep practising for as long as you like. Next: ${t.lessons[t.index + 1].label}.`) : t.words(step.say));
    let y = this.say.y + this.say.height + 8;
    this.advice.setText(finished ? '' : t.advice || step.todo || '').setY(y);
    if (this.advice.text) y += this.advice.height + 8;
    this.dots.clear();
    if (!finished) for (let i = 0; i < t.times; i++) this.dots.fillStyle(i < t.count ? 0xffd166 : 0x4a463c, 1).fillCircle(x + 22 + i * 18, y + 9, 6);
    recolor(this.foot.setText(finished ? `Enter  ${t.isLast ? 'Finish' : 'Next lesson'}` : 'N  Skip this lesson').setOrigin(finished ? 0 : 1, 0).setPosition(finished ? x + 16 : x + width - 16, y), finished ? UI.gold : UI.muted);
    back.clear().fillStyle(0x0c100b, 1).fillRoundedRect(x, 12, width, Math.max(186, y + 16), 12).lineStyle(1.5, 0xc9a54a, 0.6).strokeRoundedRect(x, 12, width, Math.max(186, y + 16), 12); // no shorter than what it covers
  }
  // The keys to press, and what they'll do.
  drawPrompt(t) {
    this.prompt.forEach((part) => part.destroy());
    this.prompt = [];
    this.shade.setVisible(!!t.cue);
    if (!t.cue) return;
    const { keys } = PRESSES[t.cue.press], y = CFG.HEIGHT - 200, cx = CFG.WIDTH / 2, words = this.add.text(0, y, t.words(t.cue.say), { ...textStyle(20, false, UI.gold), fontStyle: 'bold' }).setOrigin(0, 0.5);
    const wide = (key) => (key === 'mouse' ? 34 : Math.max(38, 20 + key.length * 9)), caps = keys.reduce((sum, key) => sum + wide(key) + 12, 0), total = caps + words.width + 8;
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
